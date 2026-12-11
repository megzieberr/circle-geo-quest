/* ============================================================
   GOAL POSTS: the status helper (GOALPOSTS-PLAN.md).
   ------------------------------------------------------------
   Pure functions. Everything that depends on the learner or on the
   day takes it as an argument (progress, now): there is no hidden
   `new Date()` in here, so node tools can test any day they like.

   The rules this encodes (her rulings):
     · a post is REACHED when every one of its rounds is passed;
     · the CURRENT post is the first one not yet reached;
     · a post's moment is 00:00 local time on its date (a Monday);
     · nothing locks when a date passes, and a late post still gets
       its tick. Learners never see late versus on time: only the
       admin side may ask reachedOnTime().

   The data (dates, which round ends each post) lives in
   js/config.js GOAL_POSTS. The screens live in js/game.js.
   ============================================================ */
import { GOAL_POSTS } from "./config.js";
import { MAIN_ROUNDS, PROOFS, unlockedIds } from "./rounds/index.js";
import { ADVENTURES } from "./adventures/index.js";

/* Each post with its round ids, built once from the data. Posts 1 to 9
   are contiguous slices of MAIN_ROUNDS in play order. A `last` id that
   is not on the main quest gives an empty post (the check script fails
   on that), never a crash on a learner's phone. */
function buildPosts() {
  const mainIds = MAIN_ROUNDS.map(r => r.id);
  let start = 0;
  return GOAL_POSTS.posts.map(p => {
    let ids = [];
    if (p.all === "adventures") ids = ADVENTURES.map(a => a.id);
    else if (p.all === "proofs") ids = PROOFS.map(r => r.id);
    else {
      const end = mainIds.indexOf(p.last, start);
      if (end >= 0) { ids = mainIds.slice(start, end + 1); start = end + 1; }
    }
    return { n: p.n, date: p.date, kind: p.all || "main", last: p.last || null, ids };
  });
}
export const POSTS = buildPosts();

/* Which post a main-quest round belongs to (null for anything else). */
const POST_OF_ROUND = {};
POSTS.forEach(p => { if (p.kind === "main") p.ids.forEach(id => { POST_OF_ROUND[id] = p; }); });
export function postOfRound(roundId) { return POST_OF_ROUND[roundId] || null; }

/* The moment a post counts: 00:00 local time on its date. */
export function postMoment(post) {
  const [y, m, d] = String(post.date).split("-").map(Number);
  return new Date(y, m - 1, d, 0, 0, 0, 0);
}

const isPassed = (progress, id) => !!(progress && progress[id] && progress[id].passed);

/* How many of a post's rounds are passed. */
export function roundsDone(post, progress) {
  return post.ids.filter(id => isPassed(progress, id)).length;
}

/* Reached = every round passed. An empty post is never reached. */
export function isReached(post, progress) {
  return post.ids.length > 0 && roundsDone(post, progress) === post.ids.length;
}

/* The current post: the first one not yet reached (null when all are). */
export function currentPost(progress) {
  return POSTS.find(p => !isReached(p, progress)) || null;
}

/* Has the post's moment arrived by `now`? For the later units (popup lines,
   admin, Sunday note). The learner's card never shows it. */
export function isDue(post, now) {
  return now.getTime() >= postMoment(post).getTime();
}

/* When was the post reached? The latest pass time of its rounds, read from
   a `passed_at` on each progress row (ms or an ISO string). Null when the
   post is not reached or any pass time is unknown. */
function toMs(v) {
  if (v == null) return null;
  const ms = typeof v === "number" ? v : Date.parse(v);
  return Number.isFinite(ms) ? ms : null;
}
export function reachedAt(post, progress) {
  if (!isReached(post, progress)) return null;
  let latest = -Infinity;
  for (const id of post.ids) {
    const ms = toMs(progress[id].passed_at);
    if (ms == null) return null;
    if (ms > latest) latest = ms;
  }
  return latest;
}

/* ADMIN ONLY: was it reached before its moment? true / false, or null when
   it is not reached yet or the pass times are not known. */
export function reachedOnTime(post, progress) {
  const at = reachedAt(post, progress);
  if (at == null) return null;
  return at < postMoment(post).getTime();
}

/* Everything the home page's goal post headings need, in one pass. `now` only feeds
   `due`, which the learner screens do not show. */
export function postStatus(progress, now) {
  const cur = currentPost(progress);
  return POSTS.map(p => ({
    post: p,
    done: roundsDone(p, progress),
    total: p.ids.length,
    reached: isReached(p, progress),
    current: !!(cur && cur.n === p.n),
    due: isDue(p, now),
  }));
}

/* ---------- the weekly popup lines (queue item 2) ----------
   The rally (Fri to Sun) looks at the Monday that FOLLOWS; the crown
   (Mon, Tue) looks at the Monday that STARTS the current week. Both
   take `now` as an argument. They return plain data; js/weekly.js
   turns it into words. No countdown, no "days left": only a count of
   rounds and, at most, a plain date. */
const ymd = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

/* Monday 00:00 local of the week containing `now`. */
export function mondayOfWeek(now) {
  const x = new Date(now);
  x.setHours(0, 0, 0, 0);
  x.setDate(x.getDate() - ((x.getDay() + 6) % 7));
  return x;
}

/* The next Monday strictly after `now`'s day (Fri, Sat, Sun: the coming
   Monday; a Monday gives the Monday a week later). */
export function mondayAfter(now) {
  const x = new Date(now);
  x.setHours(0, 0, 0, 0);
  x.setDate(x.getDate() + ((8 - x.getDay()) % 7 || 7));
  return x;
}

/* The post dated on `day`'s calendar date, or null. */
export function postDatedOn(day) {
  const key = ymd(day);
  return POSTS.find(p => p.date === key) || null;
}

/* Rounds still to pass to get to a post: the post's own open rounds plus
   any still open in the posts before it (play order), so the number is the
   honest amount of work, also for a learner who is a post behind. */
export function roundsToReach(post, progress) {
  return POSTS.filter(p => p.n <= post.n)
    .reduce((sum, p) => sum + (p.ids.length - roundsDone(p, progress)), 0);
}

/* RALLY line: { kind: "toGo", post, n } | { kind: "already", post }
   | { kind: "next", post } | null (every post reached). */
export function rallyGoalLine(progress, now) {
  const cur = currentPost(progress);
  if (!cur) return null;
  const p = postDatedOn(mondayAfter(now));
  if (!p) return { kind: "next", post: cur };
  if (isReached(p, progress)) return { kind: "already", post: p };
  return { kind: "toGo", post: p, n: roundsToReach(p, progress) };
}

/* CROWN line: { kind: "reached", post } | { kind: "open", post, n }
   | null (no post dated this Monday). */
export function crownGoalLine(progress, now) {
  const p = postDatedOn(mondayOfWeek(now));
  if (!p) return null;
  if (isReached(p, progress)) return { kind: "reached", post: p };
  return { kind: "open", post: p, n: roundsToReach(p, progress) };
}

/* Who sees goal posts: a learner whose own class is listed in
   GOAL_POSTS.cohorts, or anyone when `preview` (the URL flag) is set. */
export function goalPostsFor(cohort, preview) {
  return !!preview || GOAL_POSTS.cohorts.includes(cohort);
}

/* ---------- the nested home list (her ruling 11 Dec 2026) ----------
   Up to and including GOAL_POSTS.nestedUntil (a date, the whole day in
   local time) a learner who sees goal posts gets the main rounds nested
   under goal post 1 to 9 headings on the home page. From 00:00 the day
   after, and always for everyone else, the plain flat list as it was
   before goal posts. No `nestedUntil` in the config = never nested. */
export function nestedEndMoment() {
  const until = GOAL_POSTS.nestedUntil;
  if (!until || !/^\d{4}-\d{2}-\d{2}$/.test(until)) return null;
  const [y, m, d] = until.split("-").map(Number);
  return new Date(y, m - 1, d + 1, 0, 0, 0, 0);   // 00:00 the day after
}

export function nestedListOn(cohort, preview, now) {
  if (!goalPostsFor(cohort, preview)) return false;
  const end = nestedEndMoment();
  return !!end && now.getTime() < end.getTime();
}

/* The next main-quest round to play: the first unlocked one not yet passed
   (the round the home page's Continue card points at). Null when the main
   quest is finished. */
export function nextMainRound(progress) {
  const p = progress || {};
  const unlocked = unlockedIds(p);
  return MAIN_ROUNDS.find(r => unlocked.has(r.id) && !isPassed(p, r.id)) || null;
}

/* Which goal post section starts OPEN on the nested home list: the one that
   holds the next round. Null (all shut) when the main quest is finished. */
export function defaultOpenPost(progress) {
  const r = nextMainRound(progress);
  const post = r ? postOfRound(r.id) : null;
  return post ? post.n : null;
}

/* ---------- the proofs gate (queue item 3, plan rule 5) ----------
   For a class that sees goal posts, the proofs stay CLOSED until the
   first of these is true:
     · every adventure is passed (goal post 10 reached), or
     · goal post 10's moment has come (its date, 00:00 local), or
     · the learner has already passed at least one proof round (safety:
       nobody who has started the proofs is ever locked out again).
   Everyone else (gr12, no cohort) is always open. The cohort is read with
   goalPostsFor(cohort, false): the ?goalposts=1 flag alone never closes
   anything. The date is read from goal post 10 itself, so moving that one
   date moves the opening. */
const ADVENTURE_POST = POSTS.find(p => p.kind === "adventures") || null;

/* The moment the proofs open for everyone (goal post 10's date), or null. */
export function proofsOpenMoment() {
  return ADVENTURE_POST ? postMoment(ADVENTURE_POST) : null;
}

export function proofsOpenFor(cohort, progress, now) {
  if (!goalPostsFor(cohort, false)) return true;
  if (PROOFS.some(r => isPassed(progress, r.id))) return true;
  if (!ADVENTURE_POST) return true;              // no post 10 in the data: never lock
  if (isReached(ADVENTURE_POST, progress)) return true;
  return isDue(ADVENTURE_POST, now);
}
