/* Sunday goal post note: every decision, as pure code (PUSH-GOALPOST-PLAN.md).
   ------------------------------------------------------------------
   No Supabase, no fetch, no clock: index.ts hands in today's SA date, the
   goal posts (goalposts.json, made by tools/gen-goalposts-json.mjs from
   js/config.js) and each learner's class, device count and passed rounds.
   tools/check-goalpost-push.mjs runs it under node.

   DEPLOY NOTE: index.ts imports this file, so a deploy of send-push must
   include BOTH files (index.ts and goalpost-logic.js).

   The rules (her decisions, 11 Dec 2026):
     · the note goes on the Sunday before a post, only if a post is dated
       the next day, and never on a Sunday in skip_sundays (Easter 2027);
     · only learners whose class is in `cohorts` (gr11), with a device;
     · a learner who has passed every round of that post is "already there"
       and gets nothing, even if an earlier post still has an open round
       (the same rule as the in-app rally line);
     · the number is every round still open up to AND including that post
       (the same as roundsToReach in js/goalposts.js);
     · one note at most that Sunday: the 18:00 daily run skips anyone logged
       under goalpostEventAction(today). */

export const GOALPOST_TAG = "circle-quest-goalpost";
export const GOALPOST_EVENT_PREFIX = "push_goalpost:";

/** The events.action that marks "got the goal post note on `day`". */
export function goalpostEventAction(day) {
  return GOALPOST_EVENT_PREFIX + day;
}

export function isYmd(s) {
  return typeof s === "string" && /^\d{4}-\d{2}-\d{2}$/.test(s);
}

/** YYYY-MM-DD plus d days, calendar arithmetic only (no time zones). */
export function addDays(ymd, d) {
  const [y, m, dd] = ymd.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, dd + d)).toISOString().slice(0, 10);
}

/** null when goalposts.json has the shape this code needs, else what is wrong. */
export function goalPostsProblem(gp) {
  if (!gp || typeof gp !== "object") return "not an object";
  if (gp.version !== 1) return "unknown version";
  if (!Array.isArray(gp.cohorts) || !gp.cohorts.length) return "no cohorts";
  if (!Array.isArray(gp.skip_sundays) || !gp.skip_sundays.every(isYmd)) return "bad skip_sundays";
  if (!Array.isArray(gp.posts) || !gp.posts.length) return "no posts";
  for (const p of gp.posts) {
    if (!Number.isInteger(p.n) || !isYmd(p.date) || !Array.isArray(p.ids) || !p.ids.length) {
      return `bad post ${p && p.n}`;
    }
  }
  for (const L of ["en", "af"]) {
    const t = gp.text && gp.text[L];
    if (!t || typeof t.one !== "string" || typeof t.many !== "string" || !t.many.includes("{n}")) {
      return `no ${L} text`;
    }
  }
  return null;
}

/** The note's words for n rounds, in "en" or "af". */
export function noteText(gp, lang, n) {
  const t = gp.text[lang] || gp.text.en;
  return n === 1 ? t.one : t.many.split("{n}").join(String(n));
}

/** What `today` (an SA date) means: the post dated tomorrow (or null), whether
    today is a skipped Sunday, and every round id up to and including the post. */
export function sundayPost(gp, today) {
  const tomorrow = addDays(today, 1);
  const post = gp.posts.find((p) => p.date === tomorrow) || null;
  const skipped = !!post && gp.skip_sundays.includes(today);
  const allIds = post && !skipped
    ? gp.posts.filter((p) => p.n <= post.n).flatMap((p) => p.ids)
    : [];
  return { tomorrow, post, skipped, allIds };
}

/** Does index.ts need this learner's progress? (Saves a query for gr12 and
    for learners with no device.) */
export function needsProgress(gp, learner) {
  return gp.cohorts.includes(learner.cohort) && learner.devices > 0;
}

/** One learner: { send: true, n, en, af } or { send: false, why }.
    learner = { cohort, devices, passed: iterable of passed round ids }. */
export function decideLearner(gp, post, allIds, learner) {
  if (!gp.cohorts.includes(learner.cohort)) return { send: false, why: "not_in_class" };
  if (!(learner.devices > 0)) return { send: false, why: "no_device" };
  const done = new Set(learner.passed || []);
  if (post.ids.length > 0 && post.ids.every((id) => done.has(id))) {
    return { send: false, why: "already_there" };
  }
  const n = allIds.filter((id) => !done.has(id)).length;
  return { send: true, n, en: noteText(gp, "en", n), af: noteText(gp, "af", n) };
}

/** The whole Sunday: who gets which words, and how many are left out and why.
    learners = [{ student_id, cohort, devices, passed }]. Ids only, never names. */
export function goalpostPlan(gp, today, learners) {
  const { tomorrow, post, skipped, allIds } = sundayPost(gp, today);
  const out = {
    today, tomorrow,
    post: post ? post.n : null,
    post_date: post ? post.date : null,
    skipped,
    plan: [],
    left_out: { not_in_class: 0, no_device: 0, already_there: 0 },
  };
  if (!post || skipped) return out;
  for (const l of learners) {
    const d = decideLearner(gp, post, allIds, l);
    if (d.send) out.plan.push({ student_id: l.student_id, devices: l.devices, n: d.n, en: d.en, af: d.af });
    else out.left_out[d.why]++;
  }
  return out;
}

/** The push payload for one planned learner. English on top (what an old
    service worker shows); the `af` copy for sw.js to swap in. */
export function notePayload(p) {
  return {
    title: "Circle Quest",
    body: p.en,
    af: { title: "Circle Quest", body: p.af },
    url: "./",
    tag: GOALPOST_TAG,
  };
}
