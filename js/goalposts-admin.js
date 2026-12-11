/* ============================================================
   GOAL POSTS, TEACHER SIDE (GOALPOSTS-PLAN.md queue item 4)
   ------------------------------------------------------------
   Pure helpers for the admin grid's "Goal post" column and the
   summary line above it. Every rule comes from js/goalposts.js
   (reached, due, rounds still to go); this file only decides which
   post the admin compares against and what the cell says.

   "The due post" = the latest post whose date has come (Monday
   00:00 local). Before the first date it is goal post 1.

   Reached versus not yet, as of `now`. NOT on time versus late: the
   game does not keep the moment a round was first passed. Calm
   words only: no "late", no countdown, nothing red.

   Learners whose class does not see goal posts (gr12, no cohort)
   get null: an empty cell, and they are not counted.
   ============================================================ */
import { POSTS, postMoment, isDue, currentPost, roundsToReach, goalPostsFor } from "./goalposts.js";

/* The post Megan holds the class to today. */
export function duePost(now) {
  let due = POSTS[0] || null;
  POSTS.forEach(p => {
    if (isDue(p, now) && (!due || postMoment(p).getTime() >= postMoment(due).getTime())) due = p;
  });
  return due;
}

/* One learner's cell, or null for a class without goal posts.
     { state: "there",    k, text: "✓ Goal post k" }
       k = the furthest post reached (every post up to k reached);
     { state: "notYet",   k: j, n, text: "Goal post j: n to go" }
       j = the first post not reached, n = rounds still to pass to
       reach the DUE post (all earlier open rounds included). */
export function goalPostCell(cohort, progress, now) {
  if (!goalPostsFor(cohort, false)) return null;
  const due = duePost(now);
  if (!due) return null;
  const first = currentPost(progress || {});
  if (!first || first.n > due.n) {
    const k = first ? first.n - 1 : POSTS[POSTS.length - 1].n;
    return { state: "there", k, text: `✓ Goal post ${k}` };
  }
  const n = roundsToReach(due, progress || {});
  return { state: "notYet", k: first.n, n, text: `Goal post ${first.n}: ${n} to go` };
}

/* The class line's numbers: how many of these learners are at the due
   post. Rows are admin rows ({ cohort, rounds }); rows from a class
   without goal posts are left out of both counts. */
export function goalPostSummary(rows, now) {
  const due = duePost(now);
  let x = 0, y = 0;
  (rows || []).forEach(r => {
    const c = goalPostCell(r.cohort, r.rounds, now);
    if (!c) return;
    y++;
    if (c.state === "there") x++;
  });
  return { post: due, x, y };
}
