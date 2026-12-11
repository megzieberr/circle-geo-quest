/* The Sunday goal post note: do the decisions say what she agreed?
   ------------------------------------------------------------------
   PUSH-GOALPOST-PLAN.md, her decisions of 11 Dec 2026. No Supabase, no
   network: it runs the pure code the edge function uses
   (supabase/functions/send-push/goalpost-logic.js) against the real
   goalposts.json, then the real sw.js push handler in a sandbox, then the
   language hand-over in js/i18n.js.

   Run: node tools/check-goalpost-push.mjs        (exit 1 on any failure) */
import { readFileSync } from "node:fs";
import vm from "node:vm";
import {
  addDays, goalPostsProblem, noteText, sundayPost, needsProgress, decideLearner,
  goalpostPlan, notePayload, goalpostEventAction, GOALPOST_TAG,
} from "../supabase/functions/send-push/goalpost-logic.js";
import { POSTS, roundsToReach, rallyGoalLine } from "../js/goalposts.js";

const fails = [];
let passes = 0;
function check(ok, what) { if (ok) passes++; else fails.push(what); }
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

const gp = JSON.parse(readFileSync(new URL("../goalposts.json", import.meta.url), "utf8"));
const P = n => gp.posts.find(p => p.n === n);
const upTo = n => gp.posts.filter(p => p.n <= n).flatMap(p => p.ids);
const kid = (id, cohort, devices, passed = []) => ({ student_id: id, cohort, devices, passed });

/* ---- the file and the small helpers ---- */
check(goalPostsProblem(gp) === null, `goalposts.json has the shape the server needs (${goalPostsProblem(gp)})`);
check(goalPostsProblem({ ...gp, text: { en: gp.text.en } }) === "no af text", "a file without Afrikaans words is refused");
check(goalPostsProblem({ ...gp, version: 2 }) === "unknown version", "an unknown file version is refused");
check(goalPostsProblem(null) !== null, "an unreadable file is refused");
check(addDays("2027-01-17", 1) === "2027-01-18", "addDays: Sun 17 Jan + 1 = 18 Jan");
check(addDays("2027-01-31", 1) === "2027-02-01", "addDays across a month");
check(addDays("2026-12-31", 1) === "2027-01-01", "addDays across a year");
check(goalpostEventAction("2027-01-17") === "push_goalpost:2027-01-17", "the daily run's skip marker");
check(noteText(gp, "en", 7) === "🥅 7 rounds to tomorrow's goal post", "English, 7 rounds");
check(noteText(gp, "af", 7) === "🥅 Nog 7 rondtes tot môre se goal post", "Afrikaans, 7 rounds");
check(noteText(gp, "en", 1) === "🥅 1 round to tomorrow's goal post", "English, singular");
check(noteText(gp, "af", 1) === "🥅 Nog 1 rondte tot môre se goal post", "Afrikaans, singular");
check(noteText(gp, "zz", 3) === noteText(gp, "en", 3), "an unknown language falls back to English");
const allWords = [gp.text.en.one, gp.text.en.many, gp.text.af.one, gp.text.af.many].join(" ");
check(!/\bdays?\b|\bdae\b|\bleft\b|\boor\b|hurry|gou|late|laat|only|net\b|—/i.test(allWords),
  "no countdown, no pressure words, no em-dash in the note");
check(!/doelpaal/i.test(allWords) && gp.text.af.many.includes("goal post"), "Afrikaans keeps \"goal post\" in English");

/* ---- 1. a normal Sunday: 17 Jan 2027, the day before post 1 ---- */
{
  const s = sundayPost(gp, "2027-01-17");
  check(s.post && s.post.n === 1 && s.tomorrow === "2027-01-18" && !s.skipped, "Sun 17 Jan: tomorrow's post is 1, not skipped");
  const out = goalpostPlan(gp, "2027-01-17", [kid("a", "gr11", 1)]);
  check(out.post === 1 && out.post_date === "2027-01-18", "Sun 17 Jan: the plan names post 1, 18 Jan");
  check(out.plan.length === 1 && out.plan[0].n === 7, "nothing played: 7 rounds");
  check(out.plan[0].en === "🥅 7 rounds to tomorrow's goal post" && out.plan[0].af === "🥅 Nog 7 rondtes tot môre se goal post",
    "nothing played: both texts carried");
  check(same(Object.keys(out.plan[0]).sort(), ["af", "devices", "en", "n", "student_id"]), "a plan row holds an id, never a name");
  const six = goalpostPlan(gp, "2027-01-17", [kid("b", "gr11", 2, P(1).ids.slice(0, 6))]);
  check(six.plan[0].n === 1 && six.plan[0].en === "🥅 1 round to tomorrow's goal post" && six.plan[0].devices === 2,
    "6 of 7 done: \"1 round\", both devices");
}

/* ---- 2. a Sunday with no post the next day: 21 Mar 2027 (holiday gap) ---- */
{
  const s = sundayPost(gp, "2027-03-21");
  check(s.post === null && !s.skipped && s.allIds.length === 0, "Sun 21 Mar: no post tomorrow");
  const out = goalpostPlan(gp, "2027-03-21", [kid("a", "gr11", 1), kid("b", "gr11", 1, upTo(3))]);
  check(out.post === null && out.plan.length === 0, "Sun 21 Mar: nobody gets a note, even learners behind");
  // a weekday (what a real call on any other day sees)
  check(goalpostPlan(gp, "2026-12-11", [kid("a", "gr11", 1)]).plan.length === 0, "Fri 11 Dec 2026 (today): nobody");
  check(goalpostPlan(gp, "2027-01-18", [kid("a", "gr11", 1)]).plan.length === 0, "a Monday (post day itself): nobody");
}

/* ---- 3. the skipped Easter Sunday: 28 Mar 2027, the day before post 10 ---- */
{
  const s = sundayPost(gp, "2027-03-28");
  check(s.post && s.post.n === 10 && s.skipped === true, "Sun 28 Mar: post 10 is tomorrow but the Sunday is skipped");
  const out = goalpostPlan(gp, "2027-03-28", [kid("a", "gr11", 1), kid("b", "gr11", 1, upTo(9))]);
  check(out.skipped && out.plan.length === 0, "Easter Sunday: nobody gets a note");
  // every other post's Sunday does send: 11 posts, 1 skipped, 10 note Sundays
  const sundays = gp.posts.map(p => addDays(p.date, -1));
  const noting = sundays.filter(d => goalpostPlan(gp, d, [kid("a", "gr11", 1)]).plan.length === 1);
  check(noting.length === 10 && !noting.includes("2027-03-28"), `10 note Sundays, Easter not among them (got ${noting.length})`);
}

/* ---- 4. a learner already there ---- */
{
  const done2 = P(2).ids;                       // post 2 done, post 1 NOT done
  const out = goalpostPlan(gp, "2027-01-24", [kid("a", "gr11", 1, done2)]);
  check(out.post === 2 && out.plan.length === 0 && out.left_out.already_there === 1,
    "post 2's rounds all passed (post 1 still open): already there, no note (same as the rally line)");
  check(rallyGoalLine(Object.fromEntries(done2.map(id => [id, { passed: true }])), new Date(2027, 0, 22, 18)).kind === "already",
    "and the in-app rally line agrees: already");
  const ahead = goalpostPlan(gp, "2027-01-17", [kid("b", "gr11", 1, upTo(4))]);
  check(ahead.plan.length === 0 && ahead.left_out.already_there === 1, "a learner ahead of the posts: no note");
}

/* ---- 5. a learner behind on earlier posts ---- */
{
  const passed = P(1).ids.slice(0, 3);
  const out = goalpostPlan(gp, "2027-01-24", [kid("a", "gr11", 1, passed)]);
  check(out.plan.length === 1 && out.plan[0].n === 4 + 6, "Sun 24 Jan, post 1 at 3 of 7: 10 rounds (earlier post counted)");
  const prog = Object.fromEntries(passed.map(id => [id, { passed: true }]));
  check(out.plan[0].n === roundsToReach(POSTS[1], prog), "the count equals the in-app roundsToReach");
  const zero = goalpostPlan(gp, "2027-02-28", [kid("b", "gr11", 1)]);
  check(zero.plan[0].n === 7 + 6 + 5 + 7 + 5 + 5 + 3, "nothing played on the Sunday before post 7: 38 rounds (posts 1 to 7)");
  const adv = goalpostPlan(gp, "2027-04-04", [kid("c", "gr11", 1, upTo(9))]);
  check(adv.post === 11 && adv.plan[0].n === 25 + 11, "Sun 4 Apr, no adventures: 36 rounds (adventures + proofs)");
  // a passed round outside posts 1..P never lowers the count
  const extra = goalpostPlan(gp, "2027-01-17", [kid("d", "gr11", 1, P(5).ids)]);
  check(extra.plan[0].n === 7, "rounds of a later post do not count toward post 1");
}

/* ---- 6. a gr12 learner, and no class at all ---- */
{
  const out = goalpostPlan(gp, "2027-01-17", [kid("a", "gr12", 3), kid("b", null, 1), kid("c", undefined, 1)]);
  check(out.plan.length === 0 && out.left_out.not_in_class === 3, "gr12 and no class: no note");
  check(!needsProgress(gp, kid("a", "gr12", 3)), "gr12: the server does not even read their progress");
}

/* ---- 7. a learner with no subscription ---- */
{
  const out = goalpostPlan(gp, "2027-01-17", [kid("a", "gr11", 0)]);
  check(out.plan.length === 0 && out.left_out.no_device === 1, "gr11 with no device: no note");
  check(!needsProgress(gp, kid("a", "gr11", 0)) && needsProgress(gp, kid("b", "gr11", 1)), "progress read only for gr11 with a device");
}

/* ---- a whole class at once ---- */
{
  const cls = [
    kid("a", "gr11", 1), kid("b", "gr11", 2, P(1).ids), kid("c", "gr11", 1, P(1).ids.slice(0, 5)),
    kid("d", "gr11", 0), kid("e", "gr12", 1), kid("f", "gr11", 1, P(1).ids.slice(0, 6)),
  ];
  const out = goalpostPlan(gp, "2027-01-17", cls);
  check(same(out.plan.map(p => [p.student_id, p.n]), [["a", 7], ["c", 2], ["f", 1]]), "class on 17 Jan: a 7, c 2, f 1");
  check(same(out.left_out, { not_in_class: 1, no_device: 1, already_there: 1 }), "class on 17 Jan: 1 gr12, 1 no device, 1 already there");
}

/* ---- the payload ---- */
{
  const pl = notePayload({ en: "E", af: "A" });
  check(same(pl, { title: "Circle Quest", body: "E", af: { title: "Circle Quest", body: "A" }, url: "./", tag: GOALPOST_TAG }),
    "payload: English on top, af copy beside it, own tag");
  check(GOALPOST_TAG !== "circle-quest-daily", "the goal post note never replaces the daily note on the phone");
}

/* ---- sw.js: the real push handler, in a sandbox ---- */
async function runPush(payload, cachedLang, cachesBreak = false) {
  const handlers = {}, shown = [];
  const store = new Map();
  if (cachedLang) store.set("cgg-prefs|https://circle-quest.invalid/lang", cachedLang);
  const caches = {
    open: async name => {
      if (cachesBreak) throw new Error("no caches");
      return { match: async url => (store.has(`${name}|${url}`) ? { text: async () => store.get(`${name}|${url}`) } : undefined) };
    },
  };
  const self = {
    addEventListener: (t, fn) => { handlers[t] = fn; },
    skipWaiting() {}, clients: { claim: async () => {} },
    registration: { showNotification: async (title, opts) => { shown.push({ title, ...opts }); } },
  };
  vm.runInNewContext(readFileSync(new URL("../sw.js", import.meta.url), "utf8"), { self, caches, Object, console });
  let wait;
  handlers.push({
    data: payload === undefined ? null : { json: () => payload },
    waitUntil: p => { wait = p; },
  });
  await wait;
  return shown;
}
{
  const gpNote = notePayload({ en: "🥅 7 rounds to tomorrow's goal post", af: "🥅 Nog 7 rondtes tot môre se goal post" });
  const daily = { title: "Circle Quest", body: "Keep your streak alive — your daily quest is waiting! 🔵", url: "./", tag: "circle-quest-daily" };
  let s = await runPush(gpNote, "af");
  check(s.length === 1 && s[0].body === gpNote.af.body && s[0].tag === GOALPOST_TAG, "sw: game in Afrikaans shows the Afrikaans note");
  s = await runPush(gpNote, "en");
  check(s.length === 1 && s[0].body === gpNote.body, "sw: game in English shows the English note");
  s = await runPush(gpNote, null);
  check(s.length === 1 && s[0].body === gpNote.body, "sw: language never saved shows English");
  s = await runPush(gpNote, "af", true);
  check(s.length === 1 && s[0].body === gpNote.body, "sw: Cache Storage broken still shows the English note");
  s = await runPush(daily, "af");
  check(s.length === 1 && s[0].body === daily.body && s[0].tag === "circle-quest-daily" && s[0].renotify === true,
    "sw: the daily reminder is unchanged, also for an Afrikaans learner");
  s = await runPush(undefined, "af");
  check(s.length === 1 && s[0].title === "Circle Quest" && s[0].tag === "circle-quest-daily", "sw: an empty push still shows the default");
  check(s[0].data.url === "./", "sw: a tap still opens the home screen");
}

/* ---- js/i18n.js: setLang hands the language to sw.js ---- */
{
  const store = new Map();
  globalThis.localStorage ??= { _m: new Map(), getItem(k) { return this._m.get(k) ?? null; }, setItem(k, v) { this._m.set(k, String(v)); } };
  globalThis.document ??= { documentElement: {} };
  globalThis.caches = { open: async name => ({ put: async (url, res) => { store.set(`${name}|${url}`, await res.text()); } }) };
  const { setLang, PUSH_LANG_CACHE, PUSH_LANG_URL } = await import("../js/i18n.js");
  const sw = readFileSync(new URL("../sw.js", import.meta.url), "utf8");
  check(sw.includes(`'${PUSH_LANG_CACHE}'`) && sw.includes(`'${PUSH_LANG_URL}'`), "sw.js and i18n.js use the same cache name and key");
  setLang("af");
  await new Promise(r => setTimeout(r, 10));
  check(store.get(`${PUSH_LANG_CACHE}|${PUSH_LANG_URL}`) === "af", "setLang(\"af\") saves af for the service worker");
  setLang("en");
  await new Promise(r => setTimeout(r, 10));
  check(store.get(`${PUSH_LANG_CACHE}|${PUSH_LANG_URL}`) === "en", "setLang(\"en\") saves en");
  globalThis.caches = { open: () => { throw new Error("blocked"); } };
  let threw = false;
  try { setLang("af"); } catch { threw = true; }
  check(!threw, "a broken Cache Storage never blocks the language toggle");
  delete globalThis.caches;
  threw = false;
  try { setLang("en"); } catch { threw = true; }
  check(!threw, "no Cache Storage at all (old browser, node) never blocks the toggle");
}

if (fails.length) {
  console.log(`✗ ${fails.length} goal post note check(s) failed (${passes} passed):`);
  fails.forEach(f => console.log("   · " + f));
  process.exit(1);
}
console.log(`✓ goal post note: ${passes} checks passed.`);
