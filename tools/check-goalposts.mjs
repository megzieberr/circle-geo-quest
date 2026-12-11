/* Goal posts: do the data and the status helper still say what she agreed?
   ------------------------------------------------------------------
   GOALPOSTS-PLAN.md, "The calendar". Checks:
     · posts 1 to 9 hold 7, 6, 5, 7, 5, 5, 3, 3, 2 rounds and cover all 43
       main-quest rounds exactly once, in play order;
     · post 10 is all 25 adventures, post 11 all 11 proof rounds;
     · every date is a real Monday;
     · the status helper: nothing played, post 1 on time, post 1 late,
       everything done;
     · the proofs gate (Gr11 closed until all adventures or post 10's date);
     · the nested home list (on for gr11 up to the end of GOAL_POSTS.nestedUntil)
       and which goal post section starts open.

     · the Sunday note: every skipped Sunday is a Sunday before a post, and
       goalposts.json (the server's copy) is up to date.

   Run: node tools/check-goalposts.mjs        (exit 1 on any failure) */
import { readFileSync } from "node:fs";
import { MAIN_ROUNDS, PROOFS } from "../js/rounds/index.js";
import { ADVENTURES } from "../js/adventures/index.js";
import { GOAL_POSTS } from "../js/config.js";
import {
  POSTS, postMoment, roundsDone, isReached, currentPost, postStatus,
  reachedOnTime, isDue, postOfRound, goalPostsFor,
  mondayOfWeek, mondayAfter, postDatedOn, roundsToReach, rallyGoalLine, crownGoalLine,
  proofsOpenFor, proofsOpenMoment,
  nestedEndMoment, nestedListOn, nextMainRound, defaultOpenPost,
} from "../js/goalposts.js";
import { duePost, goalPostCell, goalPostSummary } from "../js/goalposts-admin.js";

const fails = [];
let passes = 0;
function check(ok, what) { if (ok) passes++; else fails.push(what); }

/* ---- the shape ---- */
const WANT = [7, 6, 5, 7, 5, 5, 3, 3, 2];
check(POSTS.length === 11, `11 posts (got ${POSTS.length})`);
check(MAIN_ROUNDS.length === 43, `43 main rounds (got ${MAIN_ROUNDS.length})`);
const mainPosts = POSTS.filter(p => p.kind === "main");
check(mainPosts.length === 9, `posts 1 to 9 are main-quest slices (got ${mainPosts.length})`);
mainPosts.forEach((p, i) => {
  check(p.n === i + 1, `post at index ${i} is numbered ${i + 1} (got ${p.n})`);
  check(p.ids.length === WANT[i], `post ${p.n} has ${WANT[i]} rounds (got ${p.ids.length})`);
  check(p.ids[p.ids.length - 1] === p.last, `post ${p.n} ends on ${p.last}`);
});
const covered = mainPosts.flatMap(p => p.ids);
check(covered.length === 43 && covered.every((id, i) => id === MAIN_ROUNDS[i].id),
  "posts 1 to 9 cover the 43 main rounds exactly once, in play order");
check(new Set(covered).size === covered.length, "no main round sits in two posts");
MAIN_ROUNDS.forEach(r => check(!!postOfRound(r.id), `round ${r.id} belongs to a post`));

const adv = POSTS[9], prf = POSTS[10];
check(adv.n === 10 && adv.kind === "adventures", "post 10 is the adventures");
check(ADVENTURES.length === 25 && adv.ids.length === 25, `post 10 has 25 adventures (got ${adv.ids.length})`);
check(prf.n === 11 && prf.kind === "proofs", "post 11 is the proof rounds");
check(PROOFS.length === 11 && prf.ids.length === 11, `post 11 has 11 proof rounds (got ${prf.ids.length})`);

/* ---- the dates ---- */
let prev = -Infinity;
GOAL_POSTS.posts.forEach(p => {
  const ok = /^\d{4}-\d{2}-\d{2}$/.test(p.date);
  check(ok, `post ${p.n} date "${p.date}" is YYYY-MM-DD`);
  if (!ok) return;
  const d = postMoment(p);
  const [y, m, dd] = p.date.split("-").map(Number);
  check(d.getFullYear() === y && d.getMonth() === m - 1 && d.getDate() === dd, `post ${p.n} date ${p.date} is a real date`);
  check(d.getDay() === 1, `post ${p.n} date ${p.date} is a Monday`);
  check(d.getHours() === 0 && d.getMinutes() === 0, `post ${p.n} counts at 00:00`);
  check(d.getTime() > prev, `post ${p.n} comes after post ${p.n - 1}`);
  prev = d.getTime();
});

/* ---- the status helper ---- */
const P1 = POSTS[0];
const at = s => new Date(s);               // local time
const passAll = (ids, when) => Object.fromEntries(ids.map(id => [id, { passed: true, best_score: 1, attempts: 1, passed_at: when }]));

// 1. nothing played
{
  const st = postStatus({}, at("2027-01-13T10:00:00"));
  check(st.every(r => !r.reached && r.done === 0), "nothing played: no post reached, no round done");
  check(currentPost({}).n === 1, "nothing played: current post is 1");
  check(st[0].current && st.filter(r => r.current).length === 1, "nothing played: exactly post 1 is lit");
  check(st[0].total === 7, "nothing played: post 1 shows 0 of 7");
  check(!st[0].due, "13 Jan: post 1 is not due yet");
  check(reachedOnTime(P1, {}) === null, "nothing played: on time is unknown (null)");
}

// 2. post 1 done on time (last pass Sun 17 Jan 23:59)
{
  const prog = passAll(P1.ids, at("2027-01-17T23:59:00").getTime());
  check(isReached(P1, prog), "post 1 on time: reached");
  check(reachedOnTime(P1, prog) === true, "post 1 on time: reachedOnTime true");
  check(currentPost(prog).n === 2, "post 1 on time: current post is 2");
  check(roundsDone(POSTS[1], prog) === 0, "post 1 on time: post 2 shows 0 done");
  check(isDue(P1, at("2027-01-18T00:00:00")), "Mon 18 Jan 00:00: post 1 is due");
  check(!isDue(P1, at("2027-01-17T23:59:59")), "Sun 17 Jan 23:59:59: post 1 not yet due");
}

// 3. post 1 done late (last pass Wed 20 Jan): still reached, still ticked
{
  const prog = passAll(P1.ids, at("2027-01-17T09:00:00").toISOString());
  prog[P1.ids[6]].passed_at = at("2027-01-20T15:00:00").toISOString();
  const st = postStatus(prog, at("2027-01-20T16:00:00"));
  check(st[0].reached, "post 1 late: still reached (ticked)");
  check(reachedOnTime(P1, prog) === false, "post 1 late: reachedOnTime false");
  check(st[1].current, "post 1 late: post 2 is current");
  // half-done late post: not reached, nothing locks
  const half = passAll(P1.ids.slice(0, 3), Date.now());
  const st2 = postStatus(half, at("2027-03-03T12:00:00"));
  check(!st2[0].reached && st2[0].current && st2[0].done === 3, "post 1 3/7 on 3 Mar: open, current, 3 done");
}

// 4. everything done
{
  const ids = POSTS.flatMap(p => p.ids);
  const prog = passAll(ids, at("2027-01-15T08:00:00").getTime());
  const st = postStatus(prog, at("2027-04-12T08:00:00"));
  check(st.every(r => r.reached && r.done === r.total), "everything done: every post reached");
  check(currentPost(prog) === null && !st.some(r => r.current), "everything done: no current post");
  check(POSTS.every(p => reachedOnTime(p, prog) === true), "everything done early: all on time");
}

/* ---- the weekly popup lines (queue item 2) ---- */
{
  const ymd = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  // which Monday each popup looks at
  check(ymd(mondayAfter(at("2027-01-15T10:00:00"))) === "2027-01-18", "Fri 15 Jan: the rally's Monday is 18 Jan");
  check(ymd(mondayAfter(at("2027-01-16T10:00:00"))) === "2027-01-18", "Sat 16 Jan: the rally's Monday is 18 Jan");
  check(ymd(mondayAfter(at("2027-01-17T23:59:00"))) === "2027-01-18", "Sun 17 Jan 23:59: the rally's Monday is 18 Jan");
  check(ymd(mondayOfWeek(at("2027-01-18T00:00:00"))) === "2027-01-18", "Mon 18 Jan 00:00: the crown's Monday is 18 Jan");
  check(ymd(mondayOfWeek(at("2027-01-19T15:00:00"))) === "2027-01-18", "Tue 19 Jan: the crown's Monday is 18 Jan");
  check(postDatedOn(at("2027-01-18T12:00:00")).n === 1, "18 Jan carries post 1");
  check(postDatedOn(at("2027-03-15T12:00:00")).n === 9, "15 Mar carries post 9");
  check(postDatedOn(at("2027-03-22T12:00:00")) === null, "22 Mar carries no post");
  check(postDatedOn(at("2027-01-19T12:00:00")) === null, "a Tuesday carries no post");

  const fri = at("2027-01-15T18:00:00"), mon = at("2027-01-18T09:00:00");
  // the Friday before a post, nothing played: 7 rounds to go
  check(JSON.stringify(rallyGoalLine({}, fri)) === JSON.stringify({ kind: "toGo", post: POSTS[0], n: 7 }),
    "Fri before post 1, nothing played: 7 rounds to Monday's goal post");
  // six of seven done: the singular case
  const six = passAll(P1.ids.slice(0, 6), 1);
  const r6 = rallyGoalLine(six, fri);
  check(r6.kind === "toGo" && r6.n === 1, "Fri before post 1, 6 of 7 done: 1 round to go");
  // done before the weekend: already there
  const p1 = passAll(P1.ids, 1);
  check(rallyGoalLine(p1, fri).kind === "already" && rallyGoalLine(p1, fri).post.n === 1,
    "Fri before post 1, post 1 done: already at Monday's goal post");
  // a learner a post behind: the count covers the earlier post too
  const half = passAll(P1.ids.slice(0, 3), 1);
  const r2 = rallyGoalLine(half, at("2027-01-22T18:00:00"));
  check(r2.kind === "toGo" && r2.post.n === 2 && r2.n === 4 + 6, "Fri before post 2, post 1 at 3/7: 10 rounds to go");
  check(roundsToReach(POSTS[1], half) === 10, "roundsToReach counts earlier open posts");

  // the Monday of a post: the crown
  check(crownGoalLine(p1, mon).kind === "reached" && crownGoalLine(p1, mon).post.n === 1, "Mon 18 Jan, post 1 done: post 1 reached");
  const c0 = crownGoalLine({}, mon);
  check(c0.kind === "open" && c0.post.n === 1 && c0.n === 7, "Mon 18 Jan, nothing played: post 1 open, 7 to go");
  const c6 = crownGoalLine(six, at("2027-01-19T09:00:00"));
  check(c6.kind === "open" && c6.n === 1, "Tue 19 Jan, 6 of 7: post 1 open, 1 to go");
  check(crownGoalLine(p1, at("2027-03-22T09:00:00")) === null, "Mon 22 Mar (no post): no crown line");

  // a weekend with no post the next Monday (20 to 21 Mar): the current post and its date
  const main = passAll(POSTS.filter(p => p.kind === "main").flatMap(p => p.ids), 1);
  const rn = rallyGoalLine(main, at("2027-03-20T10:00:00"));
  check(rn.kind === "next" && rn.post.n === 10, "Sat 20 Mar, all main rounds done: next goal post is 10");
  const rn1 = rallyGoalLine(p1, at("2027-03-19T10:00:00"));
  check(rn1.kind === "next" && rn1.post.n === 2, "Fri 19 Mar, only post 1 done: next goal post is 2");

  // everything reached: no rally line (even on a post's weekend)
  const all = passAll(POSTS.flatMap(p => p.ids), 1);
  check(rallyGoalLine(all, at("2027-03-20T10:00:00")) === null, "everything reached: no rally line (no-post weekend)");
  check(rallyGoalLine(all, fri) === null, "everything reached: no rally line (post weekend)");
  check(crownGoalLine(all, mon).kind === "reached", "everything reached: the crown still ticks the post");
}

/* ---- who sees it ---- */
check(goalPostsFor("gr11", false) === true, "gr11 sees goal posts");
check(goalPostsFor("gr12", false) === false, "gr12 does not");
check(goalPostsFor(null, false) === false, "no cohort does not");
check(goalPostsFor("gr12", true) === true, "the preview flag shows them to anyone");

/* ---- the nested home list (her ruling 11 Dec 2026) ---- */
{
  check(GOAL_POSTS.nestedUntil === "2027-03-19", `nestedUntil is 2027-03-19 (got ${GOAL_POSTS.nestedUntil})`);
  const end = nestedEndMoment();
  check(end && end.getFullYear() === 2027 && end.getMonth() === 2 && end.getDate() === 20 && end.getHours() === 0,
    "the nested list ends at Sat 20 Mar 2027 00:00 local");
  check(nestedListOn("gr11", false, at("2027-01-13T10:00:00")) === true, "gr11, 13 Jan: nested");
  check(nestedListOn("gr11", false, at("2026-12-11T10:00:00")) === true, "gr11, today (11 Dec 2026): nested");
  ["00:00:00", "12:00:00", "23:59:59"].forEach(tm =>
    check(nestedListOn("gr11", false, at(`2027-03-19T${tm}`)) === true, `gr11, Fri 19 Mar ${tm}: nested`));
  check(nestedListOn("gr11", false, at("2027-03-20T00:00:00")) === false, "gr11, Sat 20 Mar 00:00: plain list");
  check(nestedListOn("gr11", false, at("2027-03-20T12:00:00")) === false, "gr11, Sat 20 Mar: plain list");
  check(nestedListOn("gr11", false, at("2027-05-01T12:00:00")) === false, "gr11, 1 May: plain list");
  ["2027-01-13T10:00:00", "2027-03-19T12:00:00", "2027-03-20T12:00:00"].forEach(d => {
    check(nestedListOn("gr12", false, at(d)) === false, `gr12 never nested (${d})`);
    check(nestedListOn(null, false, at(d)) === false, `no cohort never nested (${d})`);
  });
  check(nestedListOn("gr12", true, at("2027-01-13T10:00:00")) === true, "the preview flag: nested for anyone");
  check(nestedListOn(null, true, at("2027-03-19T23:00:00")) === true, "the preview flag, 19 Mar: nested");
  check(nestedListOn("gr12", true, at("2027-03-20T00:00:00")) === false, "the preview flag, 20 Mar: plain list too");

  // which section starts open: the post holding the next round
  check(nextMainRound({}) && nextMainRound({}).id === MAIN_ROUNDS[0].id, "nothing played: next round is the first main round");
  check(defaultOpenPost({}) === 1, "nothing played: goal post 1 starts open");
  check(defaultOpenPost(undefined) === 1, "no progress object: goal post 1 starts open, no crash");
  const p3 = POSTS[2];
  const mid3 = passAll([...POSTS[0].ids, ...POSTS[1].ids, ...p3.ids.slice(0, 2)], 1);
  check(nextMainRound(mid3) && nextMainRound(mid3).id === p3.ids[2], "mid post 3: next round is post 3's third round");
  check(defaultOpenPost(mid3) === 3, "mid post 3: goal post 3 starts open");
  const end2 = passAll([...POSTS[0].ids, ...POSTS[1].ids], 1);
  check(defaultOpenPost(end2) === 3, "posts 1 and 2 done: goal post 3 starts open");
  const allMainDone = passAll(POSTS.filter(p => p.kind === "main").flatMap(p => p.ids), 1);
  check(nextMainRound(allMainDone) === null, "main quest finished: no next round");
  check(defaultOpenPost(allMainDone) === null, "main quest finished: every section starts shut");
}

/* ---- the proofs gate (queue item 3, rule 5) ---- */
{
  const ymd = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  check(ymd(proofsOpenMoment()) === GOAL_POSTS.posts.find(p => p.all === "adventures").date,
    "the proofs open on goal post 10's own date");
  check(proofsOpenMoment().getHours() === 0, "the proofs open at 00:00");
  const before = at("2027-03-28T23:59:59"), on = at("2027-03-29T00:00:00"), after = at("2027-04-20T10:00:00");
  const early = at("2027-02-10T10:00:00");
  check(proofsOpenFor("gr11", {}, early) === false, "gr11, nothing done, 10 Feb: proofs closed");
  check(proofsOpenFor("gr11", {}, before) === false, "gr11, nothing done, Sun 28 Mar 23:59:59: proofs closed");
  check(proofsOpenFor("gr11", {}, on) === true, "gr11, nothing done, Mon 29 Mar 00:00: proofs open");
  check(proofsOpenFor("gr11", {}, after) === true, "gr11, nothing done, after 29 Mar: proofs open");
  const allMain = passAll(POSTS.filter(p => p.kind === "main").flatMap(p => p.ids), 1);
  check(proofsOpenFor("gr11", allMain, early) === false, "gr11, all main rounds but no adventures, before the date: closed");
  const advAll = { ...allMain, ...passAll(POSTS[9].ids, 1) };
  check(proofsOpenFor("gr11", advAll, early) === true, "gr11, all adventures passed before the date: open");
  const advMost = { ...allMain, ...passAll(POSTS[9].ids.slice(0, 24), 1) };
  check(proofsOpenFor("gr11", advMost, early) === false, "gr11, 24 of 25 adventures before the date: closed");
  const oneProof = passAll([PROOFS[0].id], 1);
  check(proofsOpenFor("gr11", oneProof, early) === true, "gr11, one proof round already passed: open");
  const notPassed = { [PROOFS[0].id]: { passed: false, attempts: 1 } };
  check(proofsOpenFor("gr11", notPassed, early) === false, "gr11, a proof round tried but not passed: closed");
  [early, before, on].forEach(d => {
    check(proofsOpenFor("gr12", {}, d) === true, `gr12 always open (${ymd(d)})`);
    check(proofsOpenFor(null, {}, d) === true, `no cohort always open (${ymd(d)})`);
    check(proofsOpenFor(undefined, {}, d) === true, `undefined cohort always open (${ymd(d)})`);
  });
  check(proofsOpenFor("gr11", undefined, early) === false, "gr11 with no progress object: closed, no crash");
}

/* ---- the admin grid (queue item 4): due post, cell text, class line ---- */
{
  const ids = n => POSTS.filter(p => p.n <= n).flatMap(p => p.ids);
  const upTo = n => passAll(ids(n), 1);
  const cell = (coh, prog, s) => goalPostCell(coh, prog, at(s));

  // the due post
  check(duePost(at("2027-01-13T10:00:00")).n === 1, "admin: before the first date the due post is 1");
  check(duePost(at("2027-01-17T23:59:59")).n === 1, "admin: Sun 17 Jan 23:59:59 the due post is still 1");
  check(duePost(at("2027-01-18T00:00:00")).n === 1, "admin: Mon 18 Jan 00:00 the due post is 1");
  check(duePost(at("2027-01-24T23:59:59")).n === 1, "admin: Sun 24 Jan 23:59:59 the due post is 1");
  check(duePost(at("2027-01-25T00:00:00")).n === 2, "admin: Mon 25 Jan 00:00 the due post is 2");
  check(duePost(at("2027-02-01T09:00:00")).n === 3, "admin: on 1 Feb the due post is 3");
  check(duePost(at("2027-03-22T09:00:00")).n === 9, "admin: 22 Mar (holiday gap) the due post is 9");
  check(duePost(at("2027-03-29T00:00:00")).n === 10, "admin: Mon 29 Mar 00:00 the due post is 10");
  check(duePost(at("2027-05-01T09:00:00")).n === 11, "admin: after the last date the due post is 11");

  // before the first date
  const c0 = cell("gr11", {}, "2027-01-13T10:00:00");
  check(c0 && c0.state === "notYet" && c0.text === "Goal post 1: 7 to go", `admin: nothing played, 13 Jan: "Goal post 1: 7 to go" (got ${c0 && c0.text})`);
  const c0b = cell("gr11", upTo(1), "2027-01-13T10:00:00");
  check(c0b && c0b.state === "there" && c0b.text === "✓ Goal post 1", `admin: post 1 done before its date: "✓ Goal post 1" (got ${c0b && c0b.text})`);
  const c0c = cell("gr11", passAll(P1.ids.slice(0, 4), 1), "2027-01-13T10:00:00");
  check(c0c && c0c.text === "Goal post 1: 3 to go", `admin: 4 of 7 before the date: "Goal post 1: 3 to go" (got ${c0c && c0c.text})`);

  // on a post's date
  const c1 = cell("gr11", upTo(2), "2027-01-25T00:00:00");
  check(c1 && c1.state === "there" && c1.text === "✓ Goal post 2", `admin: posts 1-2 done on 25 Jan: "✓ Goal post 2" (got ${c1 && c1.text})`);
  const c1b = cell("gr11", upTo(1), "2027-01-25T00:00:00");
  check(c1b && c1b.state === "notYet" && c1b.text === "Goal post 2: 6 to go", `admin: post 1 only on 25 Jan: "Goal post 2: 6 to go" (got ${c1b && c1b.text})`);

  // a learner behind: counts every open round up to the DUE post
  const c2 = cell("gr11", upTo(1), "2027-02-01T09:00:00");
  check(c2 && c2.text === "Goal post 2: 11 to go", `admin: behind by two posts on 1 Feb: "Goal post 2: 11 to go" (got ${c2 && c2.text})`);
  const c2b = cell("gr11", {}, "2027-03-15T09:00:00");
  check(c2b && c2b.text === "Goal post 1: 43 to go", `admin: nothing played on 15 Mar: "Goal post 1: 43 to go" (got ${c2b && c2b.text})`);
  const c2c = cell("gr11", upTo(9), "2027-03-29T09:00:00");
  check(c2c && c2c.text === "Goal post 10: 25 to go", `admin: no adventures on 29 Mar: "Goal post 10: 25 to go" (got ${c2c && c2c.text})`);
  const tried = { ...upTo(1), [POSTS[1].ids[0]]: { passed: false, attempts: 3 } };
  check(cell("gr11", tried, "2027-01-25T09:00:00").text === "Goal post 2: 6 to go", "admin: a tried but unpassed round still counts as to go");

  // a learner ahead: furthest post reached
  const c3 = cell("gr11", upTo(4), "2027-01-25T09:00:00");
  check(c3 && c3.state === "there" && c3.text === "✓ Goal post 4", `admin: ahead on 25 Jan: "✓ Goal post 4" (got ${c3 && c3.text})`);
  const c3b = cell("gr11", { ...upTo(4), ...passAll(POSTS[5].ids, 1) }, "2027-01-25T09:00:00");
  check(c3b && c3b.text === "✓ Goal post 4", `admin: post 6 done but 5 open: furthest unbroken is 4 (got ${c3b && c3b.text})`);
  const c3c = cell("gr11", upTo(11), "2027-01-18T09:00:00");
  check(c3c && c3c.text === "✓ Goal post 11", `admin: everything done: "✓ Goal post 11" (got ${c3c && c3c.text})`);
  check(!/late|overdue|behind/i.test([c0, c1b, c2, c2b, c2c].map(c => c.text).join(" ")), "admin: no late wording in any cell");

  // gr12 and no cohort: empty cell, not counted
  check(cell("gr12", upTo(3), "2027-02-01T09:00:00") === null, "admin: a gr12 learner gets an empty cell");
  check(cell("gr12", {}, "2027-02-01T09:00:00") === null, "admin: a gr12 learner with nothing played: empty cell");
  check(cell(null, {}, "2027-02-01T09:00:00") === null, "admin: no cohort: empty cell");

  // the class line
  const rowsMix = [
    { cohort: "gr11", rounds: upTo(3) },
    { cohort: "gr11", rounds: upTo(4) },
    { cohort: "gr11", rounds: upTo(1) },
    { cohort: "gr11", rounds: {} },
    { cohort: "gr12", rounds: upTo(9) },
  ];
  const s = goalPostSummary(rowsMix, at("2027-02-01T09:00:00"));
  check(s.post.n === 3 && s.x === 2 && s.y === 4, `admin: class line on 1 Feb: post 3, 2 of 4 there, gr12 not counted (got post ${s.post.n}, ${s.x} of ${s.y})`);
  const s0 = goalPostSummary(rowsMix, at("2027-01-13T09:00:00"));
  check(s0.post.n === 1 && s0.x === 3 && s0.y === 4, `admin: class line before the first date: post 1, 3 of 4 (got post ${s0.post.n}, ${s0.x} of ${s0.y})`);
  const sNone = goalPostSummary([{ cohort: "gr12", rounds: {} }], at("2027-02-01T09:00:00"));
  check(sNone.x === 0 && sNone.y === 0, "admin: a gr12-only list counts nobody");
}

/* ---- the Sunday note (unit 5): the skip list and the server's copy ---- */
{
  const skips = GOAL_POSTS.skipSundayNote;
  check(Array.isArray(skips), "GOAL_POSTS.skipSundayNote is a list");
  (skips || []).forEach(s => {
    const ok = /^\d{4}-\d{2}-\d{2}$/.test(s);
    check(ok, `skipped Sunday "${s}" is YYYY-MM-DD`);
    if (!ok) return;
    const [y, m, dd] = s.split("-").map(Number);
    const d = new Date(y, m - 1, dd);
    check(d.getFullYear() === y && d.getMonth() === m - 1 && d.getDate() === dd, `skipped Sunday ${s} is a real date`);
    check(d.getDay() === 0, `skipped Sunday ${s} is a Sunday`);
    const next = new Date(y, m - 1, dd + 1);
    check(!!postDatedOn(next), `skipped Sunday ${s} is the day before a goal post (else it skips nothing: a typo?)`);
  });
  check((skips || []).includes("2027-03-28"), "Easter Sunday 28 Mar 2027 is skipped (her ruling 11 Dec 2026)");

  const { goalpostsJson, GOALPOSTS_JSON } = await import("./gen-goalposts-json.mjs");
  let onDisk = "";
  try { onDisk = readFileSync(GOALPOSTS_JSON, "utf8").replace(/\r\n/g, "\n"); } catch { /* missing */ }
  check(onDisk === goalpostsJson(),
    "goalposts.json matches GOAL_POSTS, the rounds and the note's wording (if not: node tools/gen-goalposts-json.mjs)");
}

if (fails.length) {
  console.log(`✗ ${fails.length} goal post check(s) failed (${passes} passed):`);
  fails.forEach(f => console.log("   · " + f));
  process.exit(1);
}
console.log(`✓ goal posts: ${passes} checks passed.`);
