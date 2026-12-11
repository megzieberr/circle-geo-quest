// Circle Quest — the daily-reminder sender.
//
// One Edge Function (a small program Supabase runs on demand). The pg_cron
// schedule in cron.sql calls it once a day. By default it reminds only the
// learners who have NOT done today's Daily Challenge yet — so nobody who
// already played gets nagged. Send { "test": true } to ping every subscribed
// device regardless (handy for a quick test).
//
// It also supports a TARGETED encouragement: send
//   { "student_id": "<uuid>", "title": "...", "body": "...", "url": "./" }
// to ping just one learner's device(s) with a custom message. Used by the
// teacher to send a personal note (e.g. 'well done, try again this week').
//
// And a BROADCAST mode, for the admin dashboard (2026-08-01): send
//   { "admin_password": "...", "broadcast": true, "title": "...", "body": "...",
//     "exclude_student_ids": ["<uuid>", ...] }
// to ping every subscribed device except the excluded learners. Gated by the
// teacher's own admin password (checked server-side via _cgg_admin_ok, the
// same helper every cgg_admin_* RPC uses) instead of the cron secret, because
// the browser can never hold the cron secret. This is the only mode the admin
// dashboard is allowed to call.
//
// And a GOAL POST mode (2026-12, PUSH-GOALPOST-PLAN.md), called by its own
// Sunday 15:00 SA cron job: send
//   { "type": "goalpost" }
// to note Gr11 learners who are not yet at the goal post dated tomorrow.
// Add "dry_run": true to get back who WOULD get it, with the words, and send
// nothing; only a dry run may also pass "as_of": "YYYY-MM-DD" to pretend
// today is that SA date. The decisions live in goalpost-logic.js (pure,
// tested by tools/check-goalpost-push.mjs). DEPLOY BOTH FILES.
//
// It runs on Deno, so libraries are imported with npm: specifiers.

import { createClient } from "npm:@supabase/supabase-js@2";
import webpush from "npm:web-push@3.6.7";
import {
  goalPostsProblem, goalpostPlan, needsProgress, sundayPost, notePayload,
  goalpostEventAction, isYmd,
} from "./goalpost-logic.js";

// --- Configuration from environment ---------------------------------------
// SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are provided automatically by
// Supabase. The VAPID keys and CRON_SECRET you set yourself (see PUSH-SETUP.md).
const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const SERVICE_ROLE = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const VAPID_PUBLIC = Deno.env.get("VAPID_PUBLIC_KEY")!;
const VAPID_PRIVATE = Deno.env.get("VAPID_PRIVATE_KEY")!;
const VAPID_SUBJECT = Deno.env.get("VAPID_SUBJECT") ?? "mailto:teacher@example.com";
const CRON_SECRET = Deno.env.get("CRON_SECRET")!;

webpush.setVapidDetails(VAPID_SUBJECT, VAPID_PUBLIC, VAPID_PRIVATE);

const admin = createClient(SUPABASE_URL, SERVICE_ROLE);

// Today's date in South African time (YYYY-MM-DD), matching how the app stores
// students.last_daily_day (the learner's local "today").
function saToday() {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Africa/Johannesburg",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
}

// The goal posts as published with the site (tools/gen-goalposts-json.mjs
// makes goalposts.json from js/config.js). Fetched fresh on every goal post
// run, so a moved date needs no Supabase step. Override with a GOALPOSTS_URL
// secret if the site ever moves.
const GOALPOSTS_URL = Deno.env.get("GOALPOSTS_URL")
  ?? "https://megzieberr.github.io/circle-geo-quest/goalposts.json";

// deno-lint-ignore no-explicit-any
async function loadGoalPosts(): Promise<{ gp: any; problem: string | null }> {
  try {
    const r = await fetch(`${GOALPOSTS_URL}?t=${Date.now()}`, { cache: "no-store" });
    if (!r.ok) return { gp: null, problem: `goalposts.json answered ${r.status}` };
    const gp = await r.json();
    return { gp, problem: goalPostsProblem(gp) };
  } catch (_) {
    return { gp: null, problem: "goalposts.json not readable" };
  }
}

// Send one payload to every subscription in `subs`. Drops any the push service
// reports as gone (404 / 410), e.g. the learner uninstalled the app.
async function sendTo(
  subs: Array<{ id: string; subscription: unknown }>,
  payload: Record<string, unknown>,
) {
  let sent = 0;
  let removed = 0;
  for (const row of subs) {
    try {
      await webpush.sendNotification(row.subscription as never, JSON.stringify(payload));
      sent++;
    } catch (err) {
      const code = (err as { statusCode?: number }).statusCode;
      if (code === 404 || code === 410) {
        await admin.from("push_subscriptions").delete().eq("id", row.id);
        removed++;
      }
    }
  }
  return { sent, removed };
}

Deno.serve(async (req) => {
  let body: {
    test?: boolean;
    student_id?: string;
    title?: string;
    body?: string;
    url?: string;
    admin_password?: string;
    broadcast?: boolean;
    exclude_student_ids?: string[];
    type?: string;
    dry_run?: boolean;
    as_of?: string;
  } = {};
  try {
    body = await req.json();
  } catch (_) {
    body = {};
  }

  // Two ways in: the pg_cron job (shared secret header) or the admin
  // dashboard, broadcast mode only (the teacher's own admin password,
  // checked server-side — the browser never holds the cron secret).
  const cronOk = req.headers.get("x-cron-secret") === CRON_SECRET;
  let adminOk = false;
  if (!cronOk && body.broadcast && body.admin_password) {
    const { data } = await admin.rpc("_cgg_admin_ok", { p_admin_password: body.admin_password });
    adminOk = data === true;
  }
  if (!cronOk && !adminOk) {
    return new Response("forbidden", { status: 401 });
  }

  // --- Broadcast mode: everyone subscribed, minus an exclude list ---------
  // Admin-only (adminOk, never cronOk) — the daily cron job has its own mode
  // below and never sets `broadcast`.
  if (adminOk && body.broadcast) {
    const exclude = new Set(body.exclude_student_ids ?? []);
    const { data: subs } = await admin
      .from("push_subscriptions")
      .select("id, student_id, subscription");
    const targets = (subs ?? []).filter((s) => !exclude.has(s.student_id as string));
    const res = await sendTo(targets, {
      title: body.title ?? "Circle Quest",
      body: body.body ?? "A message from your teacher 🌟",
      url: body.url ?? "./",
      tag: "circle-quest-broadcast",
    });
    return Response.json({ ok: true, mode: "broadcast", targets: targets.length, ...res });
  }

  // Everything below is cron-only (the daily reminder + its targeted-note
  // variant) — the broadcast branch above already returned.
  if (!cronOk) {
    return new Response("forbidden", { status: 401 });
  }

  // --- Targeted mode: one learner, custom message -------------------------
  // When a student_id is supplied we ping only that learner's device(s) with
  // the given title/body. Nobody else is touched, and the daily-skip logic is
  // irrelevant here (this is a deliberate personal note, not the reminder).
  if (body.student_id) {
    const { data: subs } = await admin
      .from("push_subscriptions")
      .select("id, student_id, subscription")
      .eq("student_id", body.student_id);

    const res = await sendTo(subs ?? [], {
      title: body.title ?? "Circle Quest",
      body: body.body ?? "A message from your teacher 🌟",
      url: body.url ?? "./",
      tag: "circle-quest-personal",
    });

    return Response.json({ ok: true, mode: "targeted", student_id: body.student_id, found: (subs ?? []).length, ...res });
  }

  // Safety (foreman review, 11 Dec 2026): a dry run only exists in goal post
  // mode, and a mistyped type must never fall through to the daily reminder.
  // The daily cron sends type "daily"; a call with no type is still the daily
  // reminder, as it always was.
  if (body.dry_run !== undefined && body.type !== "goalpost") {
    return Response.json({ ok: false, error: "dry_run only works with type goalpost: nothing sent" }, { status: 400 });
  }
  if (typeof body.type === "string" && body.type !== "daily" && body.type !== "goalpost") {
    return Response.json({ ok: false, error: "unknown type: nothing sent" }, { status: 400 });
  }

  // --- Goal post mode: the Sunday note for learners not yet at tomorrow's post
  // Only when type is exactly "goalpost". as_of is honoured ONLY in a dry run,
  // so a real call always uses the real SA date: on any day that is not the
  // Sunday before a post (or is a skipped Sunday) it finds nothing and sends
  // nothing.
  if (body.type === "goalpost") {
    const dry = body.dry_run === true;
    const today = dry && isYmd(body.as_of) ? body.as_of! : saToday();

    const { gp, problem } = await loadGoalPosts();
    if (problem) {
      return Response.json({ ok: false, mode: "goalpost", dry_run: dry, today, reason: problem });
    }

    // Nothing to do today? Answer before touching any learner data.
    const sp = sundayPost(gp, today);
    if (!sp.post || sp.skipped) {
      return Response.json({
        ok: true, mode: "goalpost", dry_run: dry, today, tomorrow: sp.tomorrow,
        post: sp.post ? sp.post.n : null, skipped: sp.skipped, targets: 0,
      });
    }

    // Every device, and the class of every learner who has one or is in a
    // goal post class (so the dry run can count who is left out and why).
    const { data: allSubs } = await admin.from("push_subscriptions").select("id, student_id, subscription");
    const subs = allSubs ?? [];
    const devices = new Map<string, number>();
    for (const s of subs) devices.set(s.student_id as string, (devices.get(s.student_id as string) ?? 0) + 1);
    const { data: inClass } = await admin.from("students").select("id, cohort").in("cohort", gp.cohorts);
    const { data: withDevice } = devices.size
      ? await admin.from("students").select("id, cohort").in("id", [...devices.keys()])
      : { data: [] };
    const cohortOf = new Map<string, string | null>();
    for (const s of [...(inClass ?? []), ...(withDevice ?? [])]) cohortOf.set(s.id as string, (s.cohort as string) ?? null);

    // Passed rounds, one small query per learner who needs it: a single query
    // over the whole class can pass PostgREST's 1000-row cap and silently cut off.
    // deno-lint-ignore no-explicit-any
    const learners: any[] = [];
    for (const [sid, cohort] of cohortOf) {
      const l = { student_id: sid, cohort, devices: devices.get(sid) ?? 0, passed: [] as string[] };
      if (needsProgress(gp, l)) {
        const { data, error } = await admin.from("progress").select("round_id")
          .eq("student_id", sid).eq("passed", true).in("round_id", sp.allIds);
        if (error) {
          return Response.json({ ok: false, mode: "goalpost", dry_run: dry, today, reason: "progress not readable" });
        }
        l.passed = (data ?? []).map((r) => r.round_id as string);
      }
      learners.push(l);
    }

    const out = goalpostPlan(gp, today, learners);

    if (dry) {
      return Response.json({
        ok: true, mode: "goalpost", dry_run: true, ...out,
        targets: out.plan.length,
        devices: out.plan.reduce((a, p) => a + p.devices, 0),
      });
    }

    let sent = 0, removed = 0, logged = 0;
    for (const p of out.plan) {
      const res = await sendTo(subs.filter((s) => s.student_id === p.student_id), notePayload(p));
      sent += res.sent; removed += res.removed;
      // The log the 18:00 daily run reads, so nobody gets two notes today.
      // Only when a device took it: a learner whose note failed still gets
      // the daily reminder.
      if (res.sent > 0) {
        await admin.from("events").insert({ student_id: p.student_id, action: goalpostEventAction(today) });
        logged++;
      }
    }
    return Response.json({
      ok: true, mode: "goalpost", today, post: out.post, post_date: out.post_date,
      targets: out.plan.length, left_out: out.left_out, sent, removed, logged,
    });
  }

  const date = saToday();

  // Which learners already did today's Daily Challenge? (Skip them — unless
  // this is a test run, which pings everyone.)
  const done = new Set<string>();
  if (body.test !== true) {
    const { data: doneRows } = await admin
      .from("students")
      .select("id")
      .eq("last_daily_day", date);
    for (const r of doneRows ?? []) done.add(r.id as string);

    // Anyone who got the Sunday goal post note today gets no second note
    // (her ruling 11 Dec 2026: at most one note per learner that Sunday).
    const { data: gpRows } = await admin
      .from("events")
      .select("student_id")
      .eq("action", goalpostEventAction(date));
    for (const r of gpRows ?? []) done.add(r.student_id as string);
  }

  const { data: subs } = await admin
    .from("push_subscriptions")
    .select("id, student_id, subscription");

  const targets = (subs ?? []).filter((s) => !done.has(s.student_id as string));

  const res = await sendTo(targets, {
    title: "Circle Quest",
    body: "Keep your streak alive — your daily quest is waiting! 🔵",
    url: "./",
    tag: "circle-quest-daily",
  });

  return Response.json({ ok: true, date, test: body.test === true, targets: targets.length, ...res });
});
