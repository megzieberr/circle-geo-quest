/* Game screens: the progress map (home), the play loop, and results. */
import { ROUNDS, MAIN_ROUNDS, STATIONS, ROUND_BY_ID, unlockedIds, FINAL_QUEST_ROUND_ID } from "./rounds/index.js";
import { CONFIG, GROUPS, LADDER_GROUPS } from "./config.js";
import { api } from "./api.js";
import { getSession } from "./session.js";
import { t, tx, reason, shortDate } from "./i18n.js";
import { el, clear, mount, progressBar, shuffled } from "./ui.js";
import { showCelebration } from "./celebrate.js";
import { mountQuestion } from "./questions.js";
import { sfx } from "./sound.js";
import { addMistake, clearMistake, mistakeCount } from "./mistakes.js";
import { getDaily, dailyUnlocked, isDoneToday, syncStreakOnce } from "./daily.js";
import { maybeShowWeekly } from "./weekly.js";
import { pushState, enablePush, disablePush } from "./push.js";
import { proofsCard, nextProofToPlay } from "./proofs.js";
import { dynamicCard, dynamicVisible, nextDynamicToPlay } from "./dynamic.js";
import { eweCard, eweVisible } from "./ewe.js";
import { installEntryButton, maybeShowInstallPopup } from "./install.js";
import { maybeShowBoostAnnounce, maybeShowReplayAnnounce } from "./announce.js";
import { feedbackCard, maybeShowSurveyPopup } from "./survey.js";
import { submitRoundReliable } from "./sync.js";
import { initPiMascot, piCameo } from "./pi.js";
import { trainStrip } from "./stations.js";
import { postStatus, postMoment, POSTS, nestedListOn, defaultOpenPost, goalPostsFor } from "./goalposts.js";

/* ---------------- GOAL POSTS (Gr11, GOALPOSTS-PLAN.md) ----------------
   Shown to a learner whose own class is in GOAL_POSTS.cohorts (config.js).
   `?goalposts=1` shows them to anyone (teacher preview, a Gr12 login), for
   checking. `?gpdate=YYYY-MM-DD` pretends today is that date, and ONLY when
   the URL also carries `?local=1` (the offline demo backend), so it can never
   act on a real learner's screen.
   Her ruling 11 Dec 2026: up to and including GOAL_POSTS.nestedUntil the
   main rounds sit NESTED under goal post 1 to 9 headings (fold sections);
   after that date the plain round list comes back, as before goal posts.
   Nothing locks because of a date, no countdown, no late marks. */
function urlParam(name) {
  try { return new URLSearchParams(location.search).get(name); } catch { return null; }
}
function goalPostsVisible(app) {
  return goalPostsFor(app && app.state ? app.state.cohort : null, urlParam("goalposts") === "1");
}
function goalPostsNow() {
  const want = urlParam("gpdate");
  if (want && urlParam("local") === "1" && /^\d{4}-\d{2}-\d{2}$/.test(want)) {
    const [y, m, d] = want.split("-").map(Number);
    return new Date(y, m - 1, d, 12, 0, 0, 0);
  }
  return new Date();
}
function nestedHome(app, now) {
  return nestedListOn(app && app.state ? app.state.cohort : null, urlParam("goalposts") === "1", now);
}

/* Which sections the learner opened or shut, per learner: a small JSON map
   { "3": true, "5": false } that overrides the default (only the post with
   the next round starts open). */
const gpOpenKey = app => `cgg.gpopen.${(app && app.state && app.state.student && app.state.student.id) || "anon"}`;
function gpOpenMap(app) {
  try {
    const m = JSON.parse(localStorage.getItem(gpOpenKey(app)) || "{}");
    return m && typeof m === "object" ? m : {};
  } catch { return {}; }
}
function gpSaveOpen(app, n, open) {
  try {
    const m = gpOpenMap(app);
    m[n] = !!open;
    localStorage.setItem(gpOpenKey(app), JSON.stringify(m));
  } catch { /* ignore */ }
}

/* One goal post section on the home page: a heading button that folds open
   a round-grid with that post's real round cards. */
function goalPostSection(app, row, open, cards) {
  const n = row.post.n;
  const sec = el("section", "gp-sec" + (row.reached ? " reached" : "") + (open ? " open" : ""));
  sec.dataset.post = String(n);
  const head = el("button", "gp-sec-head");
  head.type = "button";
  head.setAttribute("aria-expanded", String(open));
  head.setAttribute("aria-controls", "gp-sec-body-" + n);
  head.innerHTML = `
    <span class="gp-chev" aria-hidden="true"></span>
    <span class="gp-sec-text">
      <span class="gp-sec-tag">🥅 ${t("goalPost")} ${n} · ${shortDate(postMoment(row.post))}</span>
      <span class="gp-sec-name">${t("gpName" + n)}</span>
      <span class="gp-sec-count">${row.done} ${t("of")} ${row.total} ${t("roundsDone")}</span>
    </span>
    ${row.reached ? '<span class="gp-sec-tick" aria-hidden="true">✓</span>' : ""}`;
  const body = el("div", "round-grid gp-sec-body");
  body.id = "gp-sec-body-" + n;
  body.hidden = !open;
  cards.forEach(c => body.appendChild(c));
  head.addEventListener("click", () => {
    const isOpen = head.getAttribute("aria-expanded") !== "true";
    head.setAttribute("aria-expanded", String(isOpen));
    body.hidden = !isOpen;
    sec.classList.toggle("open", isOpen);
    gpSaveOpen(app, n, isOpen);
  });
  sec.appendChild(head);
  sec.appendChild(body);
  return sec;
}

/* The plain heading line above the adventures banner (post 10) and the
   proofs card (post 11) during the nested period. Not a fold. */
function goalPostHeadLine(kind) {
  const post = POSTS.find(p => p.kind === kind);
  if (!post) return null;
  return el("div", "gp-head-line", `<span class="gp-sec-tag">🥅 ${t("goalPost")} ${post.n} · ${shortDate(postMoment(post))}</span>`);
}

/* which screen a round plays on */
function screenFor(round) {
  if (round.kind === "cutscene") return "cutscene";
  if (round.kind === "discover") return "discover";
  if (round.kind === "investigate") return "investigate";
  if (round.kind === "proof") return "proof";
  if (round.kind === "dynamic") return "dynamic";
  return "play";
}
// Investigation stations are deliberately NOT "learning" rounds: they pay XP and
// earn a badge, so they render as scored cards like any graded round.
const isLearningRound = r => r.kind === "cutscene" || r.kind === "discover";

/* the next round to play: the first unlocked round not yet passed (i.e. where
   the learner should continue). MAIN LINE ONLY — the Investigation Station is
   reached through the train strip, never through "continue your quest", so a
   learner who finishes round 43 is finished, not quietly pushed onto a branch
   they didn't choose. Null only when every unlocked main round is done. */
function nextRoundToPlay(progress) {
  const unlocked = unlockedIds(progress);
  for (const r of MAIN_ROUNDS) {
    if (unlocked.has(r.id) && !(progress[r.id] && progress[r.id].passed)) return r;
  }
  return null;
}

/* the same, along the branch line: the next station that is open and unvisited */
function nextStationToPlay(progress) {
  const unlocked = unlockedIds(progress);
  for (const r of STATIONS) {
    if (unlocked.has(r.id) && !(progress[r.id] && progress[r.id].passed)) return r;
  }
  return null;
}

/* badge groups: each group's rounds, how many passed, and whether earned */
function groupStatus(progress) {
  return GROUPS.map(group => {
    const rounds = ROUNDS.filter(r => r.group === group.id);
    const passed = rounds.filter(r => progress[r.id] && progress[r.id].passed).length;
    const total = rounds.length;
    return { ...group, passed, total, available: total > 0, earned: total > 0 && passed === total };
  });
}

/* One main-quest round card, the same on the plain list and inside a goal
   post section: number, lock, tick, kind tag, title, blurb, best score,
   Play/Replay/Explore/Watch button, "up next" tag. */
function roundCard(app, r, progress, unlocked, nextR) {
  const p = progress[r.id];
  const isUnlocked = unlocked.has(r.id);
  const passed = !!(p && p.passed);
  const learn = isLearningRound(r);
  const isCurrent = !!(nextR && r.id === nextR.id);
  const card = el("article", "round-card" + (isUnlocked ? "" : " locked") + (passed ? " done" : "") + (learn ? " learn" : "") + (isCurrent ? " current" : ""));
  card.style.setProperty("--accent", r.accent);
  const best = p ? Math.round(p.best_score * 100) : 0;
  const kindTag = r.kind === "cutscene" ? `<span class="rc-kind">▶ ${t("watch")}</span>`
                : r.kind === "discover" ? `<span class="rc-kind">🔭 ${t("discover")}</span>`
                : r.kind === "investigate" ? `<span class="rc-kind">🚂 ${tx({ en: "Investigate", af: "Ondersoek" })}</span>`
                : r.kind === "proof" ? `<span class="rc-kind">🔗 ${tx({ en: "Proof", af: "Bewys" })}</span>` : "";
  card.innerHTML = `
    <div class="rc-top">
      <span class="rc-num">${r.n}</span>
      ${passed ? '<span class="rc-badge" title="Done">✓</span>' : (isUnlocked ? "" : '<span class="rc-lock">🔒</span>')}
    </div>
    ${kindTag}
    <h3>${tx(r.title)}</h3>
    <p>${tx(r.blurb)}</p>
    <div class="rc-foot"></div>`;
  if (isCurrent) card.querySelector(".rc-top").appendChild(el("span", "rc-next-tag", t("upNext")));
  const foot = card.querySelector(".rc-foot");
  if (isUnlocked) {
    // A proof round always submits `score: 1` (finish() in js/investigate.js:
    // "completing IS passing", same as the Investigation Station) — so its
    // best_score is trivially 100% on every play, and a "Best score: 100%"
    // badge would be true but meaningless. Suppressed the same way a
    // learning round's badge is, without folding proof rounds into `learn`
    // (they still say "Play"/"Replay", not "Explore"/"Watch").
    const scoreIsMeaningful = !learn && r.kind !== "proof";
    if (scoreIsMeaningful && p && p.attempts) foot.appendChild(el("span", "rc-best", `${t("bestScore")} ${best}%`));
    const label = learn
      ? (passed ? t("replay") : (r.kind === "cutscene" ? t("watch") : t("explore")))
      : (p && p.attempts ? t("replay") : t("play"));
    const play = el("button", "btn primary small", label);
    play.addEventListener("click", () => app.go(screenFor(r), { roundId: r.id }));
    foot.appendChild(play);
  } else {
    foot.appendChild(el("span", "muted small", t("passPrev")));
  }
  return card;
}

/* ---------------- HOME / PROGRESS MAP ---------------- */
export function renderHome(app, host) {
  clear(host);
  const st = app.state;
  const progress = st.progress || {};
  const unlocked = unlockedIds(progress);
  const groups = groupStatus(progress);
  // Ladder badges only — the station badge is earned and celebrated, but it is
  // deliberately not part of the 5-badge climb to Circle Grand Master.
  const badgesEarned = groups.filter(g => g.earned && !g.hidden).length;

  const head = el("div", "home-head");
  head.innerHTML = `
    <span class="eyebrow">${t("yourQuest")}</span>
    <h1>${tx({ en: "Hi", af: "Hallo" })}, ${st.student.name.split(" ")[0]} 👋</h1>`;
  const stats = el("div", "home-stats");
  stats.appendChild(el("div", "hstat", `<b>${st.totalXp}</b><span>${t("totalXp")}</span>`));
  stats.appendChild(el("div", "hstat", `<b>${badgesEarned}/${LADDER_GROUPS.length}</b><span>${t("badges")}</span>`));
  if (st.rank) stats.appendChild(el("div", "hstat", `<b>#${st.rank}</b><span>${t("rank")}</span>`));
  const lb = el("button", "btn ghost", "🏆 " + t("leaderboard"));
  lb.addEventListener("click", () => app.go("leaderboard"));
  stats.appendChild(lb);
  head.appendChild(stats);
  host.appendChild(head);
  initPiMascot(head);   // Pi the mascot idles in the head's open corner (js/pi.js)

  // "Continue your quest" — a one-tap jump to the current round, right at the
  // top, so a learner never has to scroll the map to find where they're up to.
  const nextR = nextRoundToPlay(progress);
  if (nextR) {
    const total = MAIN_ROUNDS.length;
    const doneCount = MAIN_ROUNDS.filter(r => progress[r.id] && progress[r.id].passed).length;
    const anyDone = doneCount > 0;
    const cont = el("div", "card continue-card");
    cont.style.setProperty("--accent", nextR.accent);
    cont.innerHTML = `
      <div class="cont-body">
        <span class="eyebrow">${anyDone ? t("continueQuest") : t("startHere")}</span>
        <h3>${nextR.n}. ${tx(nextR.title)}</h3>
        <span class="cont-progress">${doneCount} / ${total} ${t("roundsDone")}</span>
      </div>
      <div class="cont-foot"></div>`;
    const go = el("button", "btn primary", "▶ " + (anyDone ? t("resume") : t("start")));
    go.addEventListener("click", () => app.go(screenFor(nextR), { roundId: nextR.id }));
    cont.querySelector(".cont-foot").appendChild(go);
    host.appendChild(cont);
  }

  // Goal posts 🥅 (Gr11 only, GOALPOSTS-PLAN.md): up to GOAL_POSTS.nestedUntil
  // the round list below is nested under goal post headings. `nested` false =
  // the plain list, exactly as before goal posts.
  const gpNow = goalPostsNow();
  const nested = nestedHome(app, gpNow);

  // The Investigation Station 🚂 — a full-width tappable strip, and the only
  // way in. It sits directly above the badge panel (Megan's ruling, 2026-07-30).
  // Null while the line is hidden from learners (CONFIG.stationsLive), and
  // appendChild(null) throws, so this is guarded rather than inlined.
  const strip = trainStrip(app);
  if (strip) host.appendChild(strip);

  // Proofs 🔗 — a standing invitation (FIX-ROUND-1.md item 1): every learner
  // can open pr0 from day one, whatever their main-map progress. EXCEPT a
  // class with goal posts before its proofs open (js/proofs.js proofsOpen):
  // then proofsCard returns null and nothing is shown (her ruling 11 Dec 2026).
  // During the nested period a goal post learner gets the goal post 11 line above
  // it, and the card moves down to sit AFTER the adventures banner, so the page
  // reads goal post 10 then 11 (foreman review, 11 Dec 2026). See below.
  const pCard = proofsCard(app);
  if (pCard && !nested) host.appendChild(pCard);

  // Dynamic Geometry 🧲 — the same standing-invitation pattern, one card
  // below Proofs (DYNAMIC-GEO-PLAN.md, build session 1) — but gated on
  // dynamicVisible() while the group ships dark, unreviewed (her call,
  // 2026-09-04; see CONFIG.dynamicLive). `?dynamic=1` previews it.
  if (dynamicVisible()) host.appendChild(dynamicCard(app));

  // Eweredigheid 📏 — Gr12 only (EWEREDIGHEID-PLAN.md): shown only when the
  // learner's own class is gr12 AND (CONFIG.eweLive or ?ewe=1). A Gr11
  // learner never gets it, flag or no flag. See js/ewe.js eweVisible.
  if (eweVisible(app)) host.appendChild(eweCard(app));

  const ladder = renderRankLadder(progress);
  if (ladder) host.appendChild(ladder);            // hidden until the first badge is earned

  // Daily Challenge + Fix-My-Mistakes — the two "come back and practise" hooks
  host.appendChild(renderPracticeStrip(app));

  // Permanent, anonymous "tell your teacher how it's going" card
  host.appendChild(feedbackCard(app));

  // "Turn on daily reminders" — only appears once notifications are usable
  // (configured + a supported browser; hidden in a plain iPhone Safari tab).
  host.appendChild(remindersCard(app));

  // "How to install" entry — hidden once the app is already installed
  const installBtn = installEntryButton(app);
  if (installBtn) { const row = el("div", "install-entry-row"); row.appendChild(installBtn); host.appendChild(row); }

  // Adventure (Grand Master bonus) — only shown once every badge is earned, so
  // the locked teaser never pushes the rounds down for a beginner.
  const isGM = LADDER_GROUPS.length > 0 && badgesEarned === LADDER_GROUPS.length;
  if (isGM) {
    const advBanner = el("div", "card adventure-banner");
    advBanner.innerHTML = `
      <div class="adv-bn-icon">🗺️</div>
      <div class="adv-bn-text">
        <span class="eyebrow">${t("grandMasterArena")}</span>
        <h3>${t("adventures")}</h3>
        <p class="muted small">${t("adventuresBlurb")}</p>
      </div>
      <div class="adv-bn-foot"></div>`;
    const go = el("button", "btn primary", "▶ " + t("play"));
    go.addEventListener("click", () => app.go("adventures"));
    advBanner.querySelector(".adv-bn-foot").appendChild(go);
    // During the nested period a goal post learner gets the goal post 10 line above it.
    if (nested) { const hl = goalPostHeadLine("adventures"); if (hl) host.appendChild(hl); }
    host.appendChild(advBanner);
  }

  // Nested period: the proofs card sits here, under the adventures, with its
  // goal post 11 line (see the note where pCard is made).
  if (pCard && nested) {
    const hl = goalPostHeadLine("proofs");
    if (hl) host.appendChild(hl);
    host.appendChild(pCard);
  }

  // The whole main line is shown — including locked rounds — so learners can see
  // how many rounds there are and plan their pace. The Continue card above still
  // jumps them straight to their current spot, so the longer list is no problem.
  // The six investigation stations are NOT here: they live behind the train
  // strip, so no round appears in two places.
  const card = r => roundCard(app, r, progress, unlocked, nextR);
  if (nested) {
    // Nested (her ruling 11 Dec 2026, until GOAL_POSTS.nestedUntil): goal posts
    // 1 to 9 as fold sections, each holding its own real round cards. Only the
    // post with the next round starts open, unless the learner chose otherwise.
    // Display only: every round keeps its number, order and unlock chain.
    const openN = defaultOpenPost(progress);
    const chosen = gpOpenMap(app);
    const secs = el("div", "gp-secs");
    postStatus(progress, gpNow).filter(row => row.post.kind === "main").forEach(row => {
      const key = String(row.post.n);
      const open = typeof chosen[key] === "boolean" ? chosen[key] : row.post.n === openN;
      const ids = new Set(row.post.ids);
      secs.appendChild(goalPostSection(app, row, open, MAIN_ROUNDS.filter(r => ids.has(r.id)).map(card)));
    });
    host.appendChild(secs);
  } else {
    const grid = el("div", "round-grid");
    MAIN_ROUNDS.forEach(r => grid.appendChild(card(r)));
    host.appendChild(grid);
  }

  // First-login nudge to install the app (one-time, hidden if already installed).
  try { maybeShowInstallPopup(app); } catch { /* non-critical */ }

  // Star-of-the-Week: Fri–Sun rally / Mon–Tue crown. No-ops off-day or if already seen.
  // Never let a popup glitch blank the home screen.
  // The goal post line in it follows the goal posts rule (Gr11, or ?goalposts=1).
  try { maybeShowWeekly(app, { show: goalPostsVisible(app), now: gpNow }); } catch { /* non-critical */ }

  /* One-time announcements. Each runs last so it politely waits for the next
     login whenever the install or weekly popup got there first, and each bails
     out if a popup is already on screen — so these can never stack. */
  try { maybeShowReplayAnnounce(app); } catch { /* non-critical */ }
  try { maybeShowBoostAnnounce(app); } catch { /* non-critical */ }
}

/* the badge ladder: only the badges the learner has actually EARNED — locked
   ones stay hidden so a beginner isn't faced with a wall of them and can find
   where to start. Returns null until the first badge is unlocked. */
function renderRankLadder(progress) {
  // `hidden` groups are excluded: the rank is read as the LAST earned badge, so
  // the station badge joining this list would demote a finisher off 🏆 Circle
  // Grand Master. It is shown on the station map instead (js/stations.js).
  const earned = groupStatus(progress).filter(g => g.earned && !g.hidden);
  if (!earned.length) return null;
  const rank = earned[earned.length - 1];
  const card = el("div", "card rank-card");
  card.innerHTML = `<div class="rank-head"><span class="eyebrow">${t("rankLabel")}</span><h3>${rank.icon} ${rank.name}</h3></div>`;
  const row = el("div", "rank-row");
  earned.forEach(g => {
    const item = el("div", "rank-tier earned");
    item.innerHTML = `<div class="rank-icon">${g.icon}</div><div class="rank-name">${g.name}</div><div class="rank-foot"><span class="rank-done">✓ ${t("rankEarned")}</span></div>`;
    item.title = tx(g.blurb);
    row.appendChild(item);
  });
  card.appendChild(row);
  return card;
}

/* the two daily-habit hooks: the Daily Challenge streak + the Fix pile */
function renderPracticeStrip(app) {
  const strip = el("div", "practice-strip");
  strip.appendChild(dailyCard(app));
  strip.appendChild(fixCard(app));
  return strip;
}

function dailyCard(app) {
  const unlocked = dailyUnlocked(app);
  const done = unlocked && isDoneToday(app);
  const streak = (getDaily(app).streak) || 0;
  const card = el("div", "card practice-card daily-pc" + (done ? " done" : "") + (unlocked ? "" : " locked"));
  const icon = streak > 0 ? `🔥<span class="pc-streak">${streak}</span>` : "📅";
  card.innerHTML = `
    <div class="pc-icon">${icon}</div>
    <div class="pc-body">
      <span class="eyebrow">${t("dailyChallenge")}</span>
      <p class="muted small">${!unlocked ? t("dailyLocked") : (done ? t("dailyDoneToday") : t("dailyBlurb"))}</p>
    </div>
    <div class="pc-foot"></div>`;
  const foot = card.querySelector(".pc-foot");
  if (unlocked && !done) {
    const b = el("button", "btn primary small", "▶ " + t("dailyStart"));
    b.addEventListener("click", () => app.go("daily"));
    foot.appendChild(b);
  } else if (done) {
    foot.appendChild(el("span", "pc-streaknote", `🔥 ${streak} ${t("dayStreak")}`));
  } else {
    foot.appendChild(el("span", "rc-lock", "🔒"));
  }
  // First home render of the session: pull the server's cross-device streak
  // (phase19) and redraw this card if it answered. On a fresh device the
  // local number is 0/stale; syncStreakOnce resolves null on every later
  // call, so the rebuild below cannot loop.
  syncStreakOnce(app).then(r => {
    if (r && card.isConnected) card.replaceWith(dailyCard(app));
  });
  return card;
}

function fixCard(app) {
  const n = mistakeCount(app);
  const card = el("div", "card practice-card fix-pc" + (n ? "" : " calm"));
  card.innerHTML = `
    <div class="pc-icon">🩹${n ? `<span class="pc-streak warn">${n}</span>` : ""}</div>
    <div class="pc-body">
      <span class="eyebrow">${t("fixMistakes")}</span>
      <p class="muted small">${n ? t("fixCardBlurb") : t("fixNone")}</p>
    </div>
    <div class="pc-foot"></div>`;
  const foot = card.querySelector(".pc-foot");
  if (n) {
    const b = el("button", "btn primary small", `${t("fixStart")} (${n})`);
    b.addEventListener("click", () => app.go("fix"));
    foot.appendChild(b);
  } else {
    foot.appendChild(el("span", "pc-streaknote", "✓"));
  }
  return card;
}

/* The opt-in daily-reminder card. Self-hides unless push is usable on this
   device (configured VAPID key + a supporting browser; in an iPhone Safari
   tab PushManager is absent, so it stays hidden until the app is installed). */
function remindersCard(app) {
  const card = el("div", "card reminders-card");
  card.hidden = true;                       // revealed by paint() only when usable
  card.innerHTML = `
    <div class="pc-icon">🔔</div>
    <div class="rc2-body">
      <span class="eyebrow">${t("remindTitle")}</span>
      <p class="muted small rc2-status">${t("remindBlurb")}</p>
    </div>
    <div class="rc2-foot"></div>`;
  const statusEl = card.querySelector(".rc2-status");
  const foot = card.querySelector(".rc2-foot");

  async function paint() {
    const st = await pushState();
    if (st === "unsupported" || st === "unconfigured") { card.hidden = true; return; }
    card.hidden = false;
    foot.innerHTML = "";
    card.classList.toggle("on", st === "on");
    if (st === "on") {
      statusEl.textContent = "🔔 " + t("remindOn");
      const off = el("button", "btn ghost small", t("remindTurnOff"));
      off.addEventListener("click", async () => {
        const s = getSession();
        off.disabled = true;
        await disablePush(s.name, s.password);
        paint();
      });
      foot.appendChild(off);
    } else if (st === "blocked") {
      statusEl.textContent = t("remindBlocked");
    } else {                                 // "off" — can ask
      statusEl.textContent = t("remindBlurb");
      const on = el("button", "btn primary small", t("remindEnable"));
      on.addEventListener("click", async () => {
        const s = getSession();
        on.disabled = true; on.textContent = t("remindAsking");
        const r = await enablePush(s.name, s.password);
        if (!r.ok && r.reason !== "denied" && r.reason !== "default") {
          statusEl.textContent = t("remindFail");
        }
        paint();                             // reflect the real resulting state
      });
      foot.appendChild(on);
    }
  }
  paint();
  return card;
}

/* the learning round (cutscene/discovery) closest BEFORE a graded round —
   where "See the lesson again" goes when a learner keeps failing it */
function nearestLesson(round) {
  const i = ROUNDS.findIndex(r => r.id === round.id);
  for (let k = i - 1; k >= 0; k--) {
    if (ROUNDS[k].kind === "cutscene" || ROUNDS[k].kind === "discover") return ROUNDS[k];
  }
  return null;
}

/* collapsible "Which reason?" guide, for rounds that declare a `guide`.
   Open by default in Boost mode; otherwise collapsed behind an inviting label. */
function guideCard(round, open) {
  if (!round.guide || !Array.isArray(round.guide.rows)) return null;
  const d = document.createElement("details");
  d.className = "card guide-card";
  if (open) d.open = true;
  const rows = round.guide.rows.map(r => `
    <div class="gd-row">
      <span class="gd-cell gd-given"><b>${t("guideGiven")}:</b> ${tx(r.given)}</span>
      <span class="gd-cell"><b>${t("guideConclude")}:</b> ${tx(r.conclude)}</span>
      <span class="gd-cell gd-reason"><b>${t("guideReason")}:</b> <i>${reason(r.code)}</i></span>
    </div>`).join("");
  d.innerHTML = `<summary>${t("guideBtn")}</summary>
    <div class="gd-body">${rows}${round.guide.tip ? `<p class="gd-tip">⭐ ${tx(round.guide.tip)}</p>` : ""}</div>`;
  return d;
}

/* ---------------- PLAY LOOP (graded exercise rounds) ---------------- */
export function renderPlay(app, host, params) {
  const round = ROUND_BY_ID[params.roundId];
  if (!round) return app.go("home");

  /* Replays PAY now (2026-07-30). A passed round used to award 0 forever; plays
     2 and 3 pay half, the 4th onwards nothing. The anti-farming ceiling moved
     to the server (cgg_submit_round, phase18.sql) because that count is the one
     an honest learner could otherwise grind — the client only previews it. */
  const prev = (app.state && app.state.progress) ? app.state.progress[round.id] : null;
  const alreadyPassed = !!(prev && prev.passed);

  // Boost mode — the rescue ramp for a learner failing the same round over and
  // over: hints open automatically and every question gives a second chance
  // (half credit). Kicks in after `rescueAfterFails` failed attempts. Teachers
  // can preview it any time with ?boost=1.
  const failedTries = (!alreadyPassed && prev) ? (prev.attempts || 0) : 0;
  const forceBoost = (() => { try { return new URLSearchParams(location.search).get("boost") === "1"; } catch { return false; } })();
  const boost = forceBoost || (!alreadyPassed && failedTries >= CONFIG.rescueAfterFails);

  const n = round.questionsPerPlay || round.questions.length;
  const set = shuffled(round.questions).slice(0, n).map(q => {
    const copy = { ...q };
    if (q.options) copy.options = shuffled(q.options);
    if (q.tap) copy.tap = { ...q.tap, targets: shuffled(q.tap.targets) };
    return copy;
  });

  const state = { i: 0, correct: 0, score: 0, xp: 0, streak: 0, total: set.length };
  const items = [];   // per-question results for the teacher's item-analytics report

  clear(host);
  const screen = el("div", "play");
  screen.style.setProperty("--accent", round.accent);
  const top = el("div", "play-top");
  top.innerHTML = `<button class="link-btn quit">✕</button>
    <div class="play-title">${round.n}. ${tx(round.title)}</div>
    <div class="play-count"></div>`;
  top.querySelector(".quit").addEventListener("click", () => app.go("home"));
  const bar = progressBar(0);
  const qhost = el("div", "q-host");
  const footer = el("div", "play-foot");
  const xpline = el("div", "xp-pop");
  const next = el("button", "btn primary big next", t("next"));
  next.hidden = true;
  footer.appendChild(xpline); footer.appendChild(next);
  mount(screen, top, bar, qhost, footer);
  if (alreadyPassed) screen.insertBefore(el("div", "card replay-note", "🔁 " + t("replayHalfXp")), qhost);
  if (boost) screen.insertBefore(el("div", "card boost-banner", `<span class="boost-icon">🛟</span><div><b>${t("boostTitle")}</b><p>${t("boostBlurb")}</p></div>`), qhost);
  const guide = guideCard(round, boost);
  if (guide) screen.insertBefore(guide, qhost);
  host.appendChild(screen);

  function showQuestion() {
    const q = set[state.i];
    top.querySelector(".play-count").textContent = `${t("question")} ${state.i + 1} ${t("of")} ${state.total}`;
    bar.querySelector("i").style.width = Math.round((state.i / state.total) * 100) + "%";
    next.hidden = true;
    xpline.textContent = "";
    xpline.className = "xp-pop";

    mountQuestion(qhost, q, (isCorrect, qScore, chosen) => {
      const score = (qScore != null) ? qScore : (isCorrect ? 1 : 0);
      state.score += score;
      // remember misses for the Fix-My-Mistakes pile; a clean correct clears it
      if (isCorrect) clearMistake(app, q.id);
      else if (score === 0) addMistake(app, q.id, round.id);
      // record this question's result for the teacher item-analytics report
      // (firstTry = a genuine first-pass attempt, not a replay of a passed round)
      items.push({ qid: q.id, correct: isCorrect, firstTry: !alreadyPassed, chosen: isCorrect ? null : (chosen || null) });
      let gained = 0;
      const lines = [];
      if (isCorrect) {
        sfx.correct();
        state.correct++;
        state.streak++;
        gained += CONFIG.xpPerCorrect;
        gained += CONFIG.firstTryBonus;
        const sb = CONFIG.streakStep * Math.min(state.streak - 1, CONFIG.streakCap);
        gained += sb;
        if (alreadyPassed) {
          // On a replay the breakdown would be three halved numbers that don't
          // visibly add up, so show the one figure the play is actually worth.
          lines.push(`+${Math.round(gained * CONFIG.replayXpFactor)} ${t("correct").replace("!", "")}`);
        } else {
          lines.push(`+${CONFIG.xpPerCorrect} ${t("correct").replace("!", "")}`);
          lines.push(`+${CONFIG.firstTryBonus} ${t("firstTry")}`);
          if (sb > 0) lines.push(`+${sb} ${t("streak")} ×${state.streak}`);
        }
        xpline.classList.add("good");
      } else if (score > 0) {
        sfx.correct();
        state.streak = 0;
        gained += Math.round(CONFIG.xpPerCorrect * score);
        lines.push(`+${alreadyPassed ? Math.round(gained * CONFIG.replayXpFactor) : gained} · ${Math.round(score * 100)}%`);
        xpline.classList.add("good");
      } else {
        sfx.wrong();
        state.streak = 0;
        xpline.classList.add("bad");
        lines.push(t("notQuite"));
      }
      state.xp += gained;
      xpline.textContent = lines.join("   ");
      next.hidden = false;
      next.textContent = state.i + 1 < state.total ? t("next") : t("finish");
      next.focus();
    }, { autoHint: boost, secondChance: boost });
  }

  next.addEventListener("click", async () => {
    sfx.tick();
    state.i++;
    if (state.i < state.total) showQuestion();
    else {
      next.disabled = true;
      const frac = state.total ? state.score / state.total : 0;
      // Comeback: finally passing on the 3rd+ attempt earns a bonus on top —
      // persistence is the exact behaviour we want to celebrate.
      const comeback = !alreadyPassed && failedTries >= CONFIG.rescueAfterFails && frac >= CONFIG.passThreshold;
      if (comeback) state.xp += CONFIG.comebackBonus;
      const sess = getSession();
      // Retry on a dropped connection; if it still can't reach the server the
      // pass is queued (sync.js) and `res.ok` is false, so results won't let the
      // learner skip ahead on a round the server never recorded.
      const res = await submitRoundReliable(sess.name, sess.password, round.id, {
        score: frac, xpGained: state.xp, total: state.total, correct: state.correct,
      });
      try { await api.logItems(sess.name, sess.password, round.id, items); } catch { /* analytics is best-effort */ }
      await app.refreshState();
      /* The SERVER decides what was banked — it holds the paid-play count, so a
         4th play pays 0 however much the client proposed. Fall back to the
         client's own figure only when the submit never reached the server (the
         pass is queued in sync.js), where an estimate beats showing nothing. */
      const awarded = (res && res.ok && typeof res.xpAwarded === "number")
        ? res.xpAwarded
        : (alreadyPassed ? Math.round(state.xp * CONFIG.replayXpFactor) : state.xp);
      app.go("results", {
        roundId: round.id, correct: state.correct, total: state.total, xp: awarded, frac,
        badgeEarned: !!(res && res.badgeEarned), alreadyPassed,
        comeback, tries: failedTries + 1, prevBest: prev ? (prev.best_score || 0) : 0,
        saved: !!(res && res.ok),       // false → pass is only queued locally, not yet on the server
      });
    }
  });

  showQuestion();
}

/* ---------------- RESULTS ---------------- */
export function renderResults(app, host, params) {
  const round = ROUND_BY_ID[params.roundId];
  if (!round) return app.go("home");
  clear(host);
  const screen = el("div", "results");
  screen.style.setProperty("--accent", round.accent);

  // did this completion finish a whole group (earn a badge)?
  const group = groupStatus(app.state.progress || {}).find(g => g.id === round.group);
  const groupEarned = params.badgeEarned && group && group.earned;
  const groupPop = groupEarned
    ? `<div class="rank-pop">${group.icon} ${t("badgeEarned")}<br><b>${group.name}</b></div>` : "";

  if (params.discovery) {
    // Learning round (cutscene / discovery): no score. Cutscenes and discovery
    // rounds pay no XP either and pass xp: 0, so the pill below stays hidden for
    // them — but an Investigation Station (and now a proof round) reuses this
    // branch and DOES pay, per panel. It was banking 50, and now 10 a panel,
    // while this screen said nothing about it: the learner's total jumped and
    // the screen that was supposed to celebrate it stayed quiet. Gated on the
    // number rather than on the round kind, so whatever pays, shows.
    const isCut = round.kind === "cutscene";
    // "Theorem discovered!" under a 🔭 reads wrong for a proof round — P0
    // proves nothing itself, and the telescope belongs to the OTHER kind of
    // exploring. Its own heading (added 2026-08-11, PROOF-ROUNDS-PLAN.md).
    const isProof = round.kind === "proof";
    // Dynamic Geometry rounds (kind "dynamic", DYNAMIC-GEO-PLAN.md) get the
    // same own-heading treatment as proof rounds, same reasoning: nothing
    // was "discovered" here, it was watched move and then answered.
    const isDyn = round.kind === "dynamic";
    const emoji = isCut ? "🎬" : isProof ? "🔗" : isDyn ? "🧲" : "🔭";
    const heading = isCut ? t("introDone") : isProof ? t("proofComplete") : isDyn ? t("dynamicComplete") : t("discoverComplete");
    const xpPill = params.xp > 0
      ? `<div class="result-pills"><span class="pill xp">★ +${params.xp} ${t("xpEarned")}</span></div>` : "";
    screen.innerHTML = `
      <div class="result-card card">
        <div class="result-emoji">${emoji}</div>
        <h1>${heading}</h1>
        <p class="muted">${tx(round.title)}</p>
        ${xpPill}
        <div class="result-msg good">${params.alreadyPassed ? (params.xp > 0 ? t("replayHalfMsg") : t("replayDoneMsg")) : t("discoverUnlocked")}</div>
        ${groupPop}
        <div class="result-actions"></div>
      </div>`;
  } else {
    const frac = (params.frac != null) ? params.frac : (params.total ? params.correct / params.total : 0);
    const passed = frac >= CONFIG.passThreshold;
    const pct = Math.round(frac * 100);
    const comeback = passed && params.comeback;
    const comebackPill = comeback ? `<span class="pill comeback">💪 +${CONFIG.comebackBonus} ${t("comebackBonus")}</span>` : "";
    const comebackMsg = comeback
      ? `<div class="result-msg comeback">🏅 <b>${t("comebackTitle")}</b> ${t("comebackBlurb").replace("{n}", params.tries)}</div>` : "";
    screen.innerHTML = `
      <div class="result-card card">
        <div class="result-emoji">${comeback ? "🏅" : (passed ? "🎉" : "💪")}</div>
        <h1>${t("roundComplete")}</h1>
        <div class="big-score">${pct}%</div>
        <p class="muted">${t("youScored")} ${params.correct}/${params.total}</p>
        <div class="result-pills"><span class="pill xp">★ +${params.xp} ${t("xpEarned")}</span>${comebackPill}</div>
        ${comebackMsg}
        <div class="result-msg ${passed ? "good" : "warn"}">${passed ? t("roundPassed") : t("notPassedYet")}</div>
        ${params.alreadyPassed ? `<div class="result-msg note">🔁 ${params.xp > 0 ? t("replayHalfMsg") : t("replayDoneMsg")}</div>` : ""}
        ${groupPop}
        <div class="result-actions"></div>
      </div>`;
  }

  const frac = (params.frac != null) ? params.frac : (params.total ? params.correct / params.total : 0);
  const passed = params.discovery || params.alreadyPassed || frac >= CONFIG.passThreshold;
  // Pi's one purposeful cameo: a thumbs-up on a passed graded round
  if (passed && !params.discovery) {
    const card = screen.querySelector(".result-card");
    if (card) piCameo(card);
  }
  // Only advance once the SERVER has the pass. The graded path sets saved:false
  // when the submit could only be queued — advancing on that is exactly what let
  // an unsaved round get skipped before.
  const saved = params.saved !== false;
  // Where "next" goes: the first round that still NEEDS playing, read from the
  // freshly-refreshed server progress — never a blind index+1. So a learner is
  // never sent back into a round they've already cleared (e.g. after re-clearing
  // an earlier gap they jump straight to their real frontier, not the round after).
  const nextRound = nextRoundToPlay(app.state.progress || {});
  const showNext = saved && passed && !!nextRound && nextRound.id !== round.id;
  // A station belongs to the branch line, so its results stay on the branch:
  // "next" is the next STOP, and "back" returns to the station map, never to
  // the main round map the learner didn't come from.
  const isStation = round.kind === "investigate";
  const nextStation = isStation ? nextStationToPlay(app.state.progress || {}) : null;
  // A proof round belongs to its own grouped entry off the main map
  // (FIX-ROUND-1.md item 1) — "next" is the next proof round, and "back"
  // returns to the proofs map, never home directly and never the main
  // quest's own "next round" (nextRound above, computed from MAIN_ROUNDS,
  // no longer even contains a proof round to point at).
  const isProofRound = round.kind === "proof";
  const nextProof = isProofRound ? nextProofToPlay(app.state.progress || {}) : null;
  // A dynamic round follows the exact same pattern, its own grouped entry
  // (js/dynamic.js, DYNAMIC-GEO-PLAN.md) — "next" is the next dynamic round,
  // "back" returns to the dynamic map, never home directly.
  const isDynamicRound = round.kind === "dynamic";
  const nextDynamic = isDynamicRound ? nextDynamicToPlay(app.state.progress || {}) : null;

  const actions = screen.querySelector(".result-actions");
  const mkBtn = (label, primary, fn) => { const b = el("button", "btn " + (primary ? "primary" : "ghost"), label); b.addEventListener("click", fn); actions.appendChild(b); };
  const goNext = () => app.go(screenFor(nextRound), { roundId: nextRound.id });
  const goHome = () => app.go("home");
  const goStations = () => app.go("stations");
  const goRetry = () => app.go(screenFor(round), { roundId: round.id });
  const stationMapLabel = "🚂 " + tx({ en: "Station map", af: "Stasiekaart" });
  if (isStation) {
    if (nextStation && nextStation.id !== round.id) {
      mkBtn("▶ " + tx({ en: "Next station", af: "Volgende stasie" }), true,
        () => app.go("investigate", { roundId: nextStation.id }));
      mkBtn(stationMapLabel, false, goStations);
    } else {
      mkBtn(stationMapLabel, true, goStations);
    }
    // NOT t("backHome") — that reads "Back to map", which next to "Station map"
    // would leave the learner with two buttons both claiming to be a map.
    mkBtn("🏠 " + tx({ en: "Home", af: "Tuis" }), false, goHome);
  } else if (isProofRound) {
    const proofMapLabel = "🔗 " + tx({ en: "Proofs map", af: "Bewyse-kaart" });
    if (nextProof && nextProof.id !== round.id) {
      mkBtn("▶ " + tx({ en: "Next proof", af: "Volgende bewys" }), true,
        () => app.go("proof", { roundId: nextProof.id }));
      mkBtn(proofMapLabel, false, () => app.go("proofs"));
    } else {
      mkBtn(proofMapLabel, true, () => app.go("proofs"));
    }
    mkBtn("🏠 " + tx({ en: "Home", af: "Tuis" }), false, goHome);
  } else if (isDynamicRound) {
    const dynamicMapLabel = "🧲 " + tx({ en: "Dynamic map", af: "Dinamiese kaart" });
    if (nextDynamic && nextDynamic.id !== round.id) {
      mkBtn("▶ " + tx({ en: "Next round", af: "Volgende rondte" }), true,
        () => app.go("dynamic", { roundId: nextDynamic.id }));
      mkBtn(dynamicMapLabel, false, () => app.go("dynamics"));
    } else {
      mkBtn(dynamicMapLabel, true, () => app.go("dynamics"));
    }
    mkBtn("🏠 " + tx({ en: "Home", af: "Tuis" }), false, goHome);
  } else if (!saved && !params.discovery) {
    // The pass is only queued locally — be honest and don't let them move on as
    // if it counted. It will sync automatically; retry is the clearest action.
    const warn = el("div", "result-msg warn");
    warn.innerHTML = "📶 " + tx({
      en: "We couldn't reach the server, so this round isn't saved yet. Your progress is kept and will sync automatically — please retry or check your connection before moving on.",
      af: "Ons kon nie die bediener bereik nie, dus is hierdie rondte nog nie gestoor nie. Jou vordering word behou en sal outomaties sinkroniseer — probeer asseblief weer of kontroleer jou verbinding voordat jy aangaan.",
    });
    screen.querySelector(".result-card").insertBefore(warn, actions);
    mkBtn(t("tryAgain"), true, goRetry);
    mkBtn(t("backHome"), false, goHome);
  } else if (showNext) {
    mkBtn(t("nextRound"), true, goNext);
    mkBtn(t("backHome"), false, goHome);
    if (!params.discovery) mkBtn(t("tryAgain"), false, goRetry);
  } else if (!params.discovery && !passed) {
    // Failed exercise — retry is the main action. From the second fail onwards,
    // wrap it in encouragement: name the improvement, point back at the lesson,
    // and tell them Boost mode is waiting so retrying feels NEW, not the same wall.
    const p = (app.state.progress || {})[round.id];
    const fails = (p && !p.passed) ? (p.attempts || 0) : 0;   // includes this attempt
    const boostNext = fails >= CONFIG.rescueAfterFails;
    if (fails >= 2) {
      const enc = el("div", "result-msg encourage");
      const bestYet = frac > 0 && frac > (params.prevBest || 0);
      enc.innerHTML = `💛 ${t("failEncourage")}`
        + (bestYet ? `<br>📈 <b>${t("bestYet")}</b>` : "")
        + (boostNext ? `<br>🛟 ${t("boostReady")}` : "");
      screen.querySelector(".result-card").insertBefore(enc, actions);
    }
    mkBtn(boostNext ? "🛟 " + t("tryAgainBoost") : t("tryAgain"), true, goRetry);
    const lesson = fails >= 2 ? nearestLesson(round) : null;
    if (lesson) mkBtn("🔭 " + t("seeAgain"), false, () => app.go(screenFor(lesson), { roundId: lesson.id }));
    mkBtn(t("backHome"), false, goHome);
  } else {
    mkBtn(t("backHome"), true, goHome);            // last round, nothing after
    if (!params.discovery) mkBtn(t("tryAgain"), false, goRetry);
  }
  host.appendChild(screen);

  if (groupEarned) {
    showCelebration({
      emoji: group.icon,
      title: group.name,
      body: tx(group.blurb),
      cta: t("continue"),
    });
  }

  // Finishing the very last round of the quest → one-time anonymous survey popup.
  // (No-ops if they've already given feedback or been prompted before.)
  // PINNED to FINAL_QUEST_ROUND_ID (r21) rather than read off "the last entry
  // in MAIN_ROUNDS" — belt and braces (FIX-ROUND-1.md item 1): MAIN_ROUNDS
  // ends on r21 again now that proof rounds left it for their own grouped
  // entry, but this pin costs nothing and means the survey trigger can never
  // silently drift again if the main quest's own ORDER ever changes shape.
  // The class has already met this survey; it must fire exactly once, on
  // finishing the 43 main rounds, and never again on a proof round.
  const isFinalRound = round.id === FINAL_QUEST_ROUND_ID;
  if (isFinalRound && passed && !params.discovery) {
    try { maybeShowSurveyPopup(app); } catch { /* non-critical */ }
  }
}
