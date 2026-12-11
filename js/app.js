/* App controller: shell, routing, session boot, language re-render. */
import { api, PREVIEW } from "./api.js";
import { getSession, isLoggedIn, clearSession, setSession } from "./session.js";
import { onLangChange, setLang, getLang } from "./i18n.js";
import { el, clear, renderChrome } from "./ui.js";
import { renderLogin } from "./auth.js";
import { renderHome, renderPlay, renderResults } from "./game.js";
import { renderDiscover } from "./discover.js";
import { renderInvestigate } from "./investigate.js";
import { renderStations, stationsVisible } from "./stations.js";
import { renderProofs, proofsOpen } from "./proofs.js";
import { renderDynamic, dynamicVisible } from "./dynamic.js";
import { renderEweMap, renderEweRound, eweVisible } from "./ewe.js";
import { renderCutscene } from "./cutscene.js";
import { renderLeaderboard } from "./leaderboard.js";
import { renderAdventures, renderAdventure } from "./adventure.js";
import { renderFixMistakes } from "./mistakes.js";
import { renderDaily } from "./daily.js";
import { registerServiceWorker } from "./pwa.js";
import { renderInstall } from "./install.js";
import { renderSurvey } from "./survey.js";
import { flushPendingSubmits } from "./sync.js";
import { renderCustomizeLink } from "./profile.js";

const app = {
  root: null,
  state: null,
  screen: "login",
  params: {},

  async boot() {
    this.root = document.getElementById("app");
    registerServiceWorker();                     // make the app installable (fire-and-forget)
    setLang(getLang());                          // sync <html lang> + persisted choice
    onLangChange(() => this.render());           // re-render current screen on toggle

    // Teacher "view as learner" preview (opened from the admin dashboard):
    // an in-memory session only (persist=false, never clobbers a real login),
    // every round unlocked, nothing saved. See PreviewBackend in api.js.
    if (PREVIEW) {
      setSession("Teacher Preview", "preview", false);
      this.previewBanner();
      await this.refreshState();
      this.go("home");
      return;
    }

    if (isLoggedIn()) {
      // Push any round passes that were queued offline last session BEFORE we
      // pull state, so the home map reflects them and no pass is left stranded.
      try { await flushPendingSubmits(); } catch { /* will retry next boot */ }
      const ok = await this.refreshState();
      if (!ok) clearSession();
    }
    this.go(isLoggedIn() ? "home" : "login");

    // When the device regains connectivity, flush queued passes and refresh.
    window.addEventListener("online", async () => {
      if (PREVIEW || !isLoggedIn()) return;
      try {
        const synced = await flushPendingSubmits();
        if (synced) { await this.refreshState(); this.render(); }
      } catch { /* stays queued for next time */ }
    });
  },

  async refreshState() {
    const s = getSession();
    if (!s) return false;
    try {
      const r = await api.getState(s.name, s.password);
      if (!r.ok) return false;
      this.state = r;
      // enrich with rank + weekly XP for the chrome / home
      try {
        const lb = await api.leaderboard(s.name, s.password);
        if (lb.ok) {
          this.state.rank = lb.myAllTime ? lb.myAllTime.rank : null;
          this.state.weeklyXp = lb.myWeekly ? lb.myWeekly.xp : 0;
          this.state.weekly = lb.weekly || [];      // full board → Star-of-the-Week popups (weekly.js)
          this.state.myWeekly = lb.myWeekly || null;
          this.state.allTime = lb.allTime || [];    // all-time board → first rally shows all-time XP (weekly.js)
          this.state.myAllTime = lb.myAllTime || null;
          // The learner's OWN class, as the server reads it off their row
          // (cgg_leaderboard, phase21) — never the ?class= link. Only the
          // Gr12 Eweredigheid card reads it (js/ewe.js eweVisible); if this
          // call fails it stays unset, and that card simply stays hidden.
          this.state.cohort = lb.cohort || null;
        }
      } catch { /* ignore */ }
      return true;
    } catch { return false; }
  },

  go(screen, params) {
    this.screen = screen;
    this.params = params || {};
    window.scrollTo(0, 0);
    this.render();
  },

  logout() {
    // Take a copy of the credentials before the session goes, so a round still
    // sitting in the offline queue gets one last chance to reach the server on
    // the way out. The queue stores no password (see sync.js), so anything that
    // still can't be sent is safe to leave for this learner's next sign-in.
    const who = getSession();
    clearSession();
    this.state = null;
    this.go("login");
    if (who && !PREVIEW) flushPendingSubmits(who).catch(() => { /* stays queued */ });
  },

  // A persistent strip making it unmistakable this is the teacher preview and
  // that nothing here is saved. "Close" simply closes the preview tab.
  previewBanner() {
    if (document.getElementById("preview-banner")) return;
    const bar = el("div", "preview-banner");
    bar.id = "preview-banner";
    bar.innerHTML = `<span>👁️ Teacher preview — all rounds unlocked, nothing is saved</span>`;
    const close = el("button", "pv-close", "✕ Close");
    close.addEventListener("click", () => window.close());
    bar.appendChild(close);
    document.body.appendChild(bar);
    document.body.classList.add("has-preview-banner");
  },

  render() {
    clear(this.root);
    if (this.screen !== "login" && this.state) this.root.appendChild(renderChrome(this));
    const view = el("main", "view");
    this.root.appendChild(view);
    switch (this.screen) {
      case "login": renderLogin(this, view); break;
      case "home": renderHome(this, view); renderCustomizeLink(this, view); break;
      case "play": renderPlay(this, view, this.params); break;
      case "discover": renderDiscover(this, view, this.params); break;
      // Proofs (kind "proof", g7) came OFF the main quest map on 2026-08-11
      // (FIX-ROUND-1.md item 1) into their own grouped entry, reached from the
      // ALWAYS-visible home-screen card (js/proofs.js's proofsCard) — never
      // gated like "investigate" below, because there is nothing to hide: every
      // learner can open pr0 from day one, independent of main-map progress.
      // EXCEPT for a Gr11 learner before the adventures (GOALPOSTS-PLAN.md
      // rule 5, js/proofs.js proofsOpen): both routes then land on home, so a
      // results "Next proof", the round's own back button or any other call
      // into these screens can never reach a closed proof.
      case "proofs":
        if (!proofsOpen(this)) { this.screen = "home"; this.params = {}; renderHome(this, view); renderCustomizeLink(this, view); break; }
        renderProofs(this, view); break;
      case "proof":
        if (!proofsOpen(this)) { this.screen = "home"; this.params = {}; renderHome(this, view); renderCustomizeLink(this, view); break; }
        renderInvestigate(this, view, this.params); break;
      // Dynamic Geometry (kind "dynamic", g8) — its own grouped entry off the
      // main map (DYNAMIC-GEO-PLAN.md), but bounced home like the station
      // routes below while CONFIG.dynamicLive is false (shipped dark,
      // unreviewed — her call, 2026-09-04). `?dynamic=1` opens it for review.
      case "dynamics":
        if (!dynamicVisible()) { renderHome(this, view); renderCustomizeLink(this, view); break; }
        renderDynamic(this, view); break;
      case "dynamic":
        if (!dynamicVisible()) { renderHome(this, view); renderCustomizeLink(this, view); break; }
        renderInvestigate(this, view, this.params); break;
      // Eweredigheid (kind "ewe", g9) — Gr12 only. Bounced home unless the
      // learner's own class is gr12 AND (CONFIG.eweLive or ?ewe=1); see
      // js/ewe.js eweVisible. Its own player: renderEweRound, not
      // renderInvestigate (the reason is in js/ewe.js's header).
      case "ewes":
        if (!eweVisible(this)) { renderHome(this, view); renderCustomizeLink(this, view); break; }
        renderEweMap(this, view); break;
      case "ewe":
        if (!eweVisible(this)) { renderHome(this, view); renderCustomizeLink(this, view); break; }
        renderEweRound(this, view, this.params); break;
      // Both station routes bounce home while the line is hidden from learners
      // (CONFIG.stationsLive) — the train strip is already gone, and this closes
      // the other way in, so a guessed or shared URL cannot reach an unreleased
      // station either. `?stations=1` opens them again for review.
      case "stations":
        if (!stationsVisible(this)) { renderHome(this, view); renderCustomizeLink(this, view); break; }
        renderStations(this, view); break;
      case "investigate":
        if (!stationsVisible(this)) { renderHome(this, view); renderCustomizeLink(this, view); break; }
        renderInvestigate(this, view, this.params); break;
      case "cutscene": renderCutscene(this, view, this.params); break;
      case "results": renderResults(this, view, this.params); break;
      case "adventures": renderAdventures(this, view); break;
      case "adventure": renderAdventure(this, view, this.params); break;
      case "fix": renderFixMistakes(this, view); break;
      case "daily": renderDaily(this, view); break;
      case "install": renderInstall(this, view); break;
      case "survey": renderSurvey(this, view); break;
      case "leaderboard": renderLeaderboard(this, view); break;
      default: renderHome(this, view);
    }
  },
};

app.boot();
window.__APP__ = app;   // handy for debugging / headless checks
