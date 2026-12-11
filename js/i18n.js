/* ============================================================
   BILINGUAL LAYER (English / Afrikaans)
   ------------------------------------------------------------
   Every learner-facing string lives here as { en, af }.
   - tx(obj)        : resolve an inline {en, af} object
   - t(key)         : resolve a UI string by key
   - reason(code)   : resolve a CAPS reason by code
   - getLang/setLang/onLangChange : the toggle

   Afrikaans is filled for the whole UI and every reason. Where a
   round imports legacy English-only data (Round 10), reasonAuto()
   maps the known reason phrases to Afrikaans and falls back to the
   English string for anything not yet translated.
   ============================================================ */

const KEY = "cgg.lang";
let lang = localStorage.getItem(KEY) || "en";
const listeners = new Set();

export function getLang() { return lang; }
export function setLang(l) {
  lang = (l === "af") ? "af" : "en";
  localStorage.setItem(KEY, lang);
  document.documentElement.lang = lang;
  saveLangForPush(lang);
  listeners.forEach(fn => fn(lang));
}

/* The service worker cannot read localStorage, so the language is also
   kept in Cache Storage, where sw.js reads it when a push arrives and
   shows the Afrikaans copy of the Sunday goal post note
   (PUSH-GOALPOST-PLAN.md). Every app open calls setLang, so this stays
   fresh. Never blocks the toggle; node tools have no `caches`. */
export const PUSH_LANG_CACHE = "cgg-prefs";
export const PUSH_LANG_URL = "https://circle-quest.invalid/lang";
function saveLangForPush(l) {
  try {
    if (typeof caches === "undefined") return;
    caches.open(PUSH_LANG_CACHE)
      .then(c => c.put(PUSH_LANG_URL, new Response(l)))
      .catch(() => {});
  } catch { /* never block the toggle */ }
}

/* Both languages of one UI string, for tools/gen-goalposts-json.mjs
   (the Sunday note's wording travels to the server in goalposts.json). */
export function uiPair(key) {
  const o = UI[key];
  return o ? { en: o.en, af: o.af } : null;
}
export function onLangChange(fn) { listeners.add(fn); return () => listeners.delete(fn); }

/** Resolve an inline {en, af} string object (falls back to en). */
export function tx(obj) {
  if (obj == null) return "";
  if (typeof obj === "string") return obj;
  return obj[lang] ?? obj.en ?? "";
}

/* ---------- UI strings ---------- */
const UI = {
  appName:        { en: "Circle Quest", af: "Circle Quest" },
  tagline:        { en: "Grade 11 Circle Geometry", af: "Graad 11 Sirkelmeetkunde" },

  // login
  chooseName:     { en: "Who are you?", af: "Wie is jy?" },
  chooseNameSub:  { en: "Tap your name to begin.", af: "Klik op jou naam om te begin." },
  searchName:     { en: "Search your name…", af: "Soek jou naam…" },
  setPassword:    { en: "Create your password", af: "Skep jou wagwoord" },
  setPasswordSub: { en: "First time here. Pick a password you'll remember — you'll use it every time you log in.", af: "Eerste keer hier. Kies 'n wagwoord wat jy sal onthou — jy gebruik dit elke keer wat jy inteken." },
  enterPassword:  { en: "Enter your password", af: "Tik jou wagwoord in" },
  password:       { en: "Password", af: "Wagwoord" },
  confirmPassword:{ en: "Confirm password", af: "Bevestig wagwoord" },
  login:          { en: "Log in", af: "Teken in" },
  start:          { en: "Start", af: "Begin" },
  back:           { en: "Back", af: "Terug" },
  logOut:         { en: "Log out", af: "Teken uit" },
  wrongPassword:  { en: "That password isn't right. Try again, or ask your teacher.", af: "Daardie wagwoord is verkeerd. Probeer weer, of vra jou onderwyser." },
  loginLocked:    { en: "Too many tries — wait {n} min and try again, or ask your teacher.", af: "Te veel probeerslae — wag {n} minute en probeer weer, of vra jou onderwyser." },
  passwordsDiffer:{ en: "The two passwords don't match.", af: "Die twee wagwoorde stem nie ooreen nie." },
  passwordTooShort:{ en: "Use at least 4 characters.", af: "Gebruik ten minste 4 karakters." },
  offline:        { en: "Can't reach the server. Check your connection.", af: "Kan nie die bediener bereik nie. Kontroleer jou verbinding." },

  // home / map
  home:           { en: "Home", af: "Tuis" },
  yourQuest:      { en: "Your quest", af: "Jou soektog" },
  totalXp:        { en: "Total XP", af: "Totale XP" },
  badges:         { en: "Badges", af: "Badges" },
  rank:           { en: "Rank", af: "Rang" },
  locked:         { en: "Locked", af: "Gesluit" },
  passPrev:       { en: "Pass the round before to unlock.", af: "Slaag die vorige rondte om oop te sluit." },
  startHere:      { en: "Start here", af: "Begin hier" },
  continueQuest:  { en: "Continue your quest", af: "Gaan voort met jou soektog" },
  resume:         { en: "Continue", af: "Gaan voort" },
  upNext:         { en: "Up next", af: "Volgende" },
  roundsDone:     { en: "rounds done", af: "rondtes klaar" },
  moreToCome:     { en: "More rounds unlock as you go 🔓", af: "Meer rondtes ontsluit soos jy vorder 🔓" },
  play:           { en: "Play", af: "Speel" },
  replay:         { en: "Replay", af: "Speel weer" },
  watch:          { en: "Watch", af: "Kyk" },
  discover:       { en: "Discover", af: "Ontdek" },
  explore:        { en: "Explore", af: "Verken" },
  passed:         { en: "Passed", af: "Geslaag" },
  bestScore:      { en: "Best", af: "Beste" },
  leaderboard:    { en: "Leaderboard", af: "Leaderboard" },

  // round / play
  question:       { en: "Question", af: "Vraag" },
  of:             { en: "of", af: "van" },
  check:          { en: "Check", af: "Kontroleer" },
  next:           { en: "Next", af: "Volgende" },
  finish:         { en: "Finish", af: "Voltooi" },
  correct:        { en: "Correct!", af: "Korrek!" },
  notQuite:       { en: "Not quite.", af: "Nie heeltemal nie." },
  theAnswer:      { en: "Answer", af: "Antwoord" },
  reasonLabel:    { en: "Reason", af: "Rede" },
  tapToAnswer:    { en: "Tap the diagram to answer.", af: "Klik op die diagram om te antwoord." },
  yes:            { en: "Yes", af: "Ja" },
  no:             { en: "No", af: "Nee" },
  firstTry:       { en: "First try!", af: "Eerste poging!" },
  streak:         { en: "Streak", af: "Streak" },
  replayNoXp:     { en: "Replay — Badge already earned, so no XP this time.", af: "Herhaling — Badge reeds verdien, dus geen XP hierdie keer nie." },
  /* 2026-07-30: replays pay again. The banner can't promise an amount — the
     client doesn't know how many paid plays the server has already counted —
     so it states the RULE, and the results screen shows the real number. */
  replayHalfXp:   { en: "Second look — a round you've passed pays half XP, for up to three goes.", af: "Tweede kyk — 'n rondte wat jy geslaag het betaal die helfte van die XP, vir tot drie beurte." },

  // results
  roundComplete:  { en: "Round complete", af: "Rondte voltooi" },
  youScored:      { en: "You scored", af: "Jy het behaal" },
  xpEarned:       { en: "XP earned", af: "XP verdien" },
  badgeEarned:    { en: "Badge earned!", af: "Badge verdien!" },
  roundPassed:    { en: "Round passed — next round unlocked!", af: "Rondte geslaag — volgende rondte oopgesluit!" },
  notPassedYet:   { en: "So close! Reach 80% to pass and unlock the next round.", af: "So naby! Behaal 80% om te slaag en die volgende rondte oop te sluit." },
  replayNoXpMsg:  { en: "You've already mastered this round, so no XP this time — but great practice! 💪", af: "Jy het hierdie rondte reeds bemeester, dus geen XP hierdie keer nie — maar goeie oefening! 💪" },
  replayHalfMsg:  { en: "A second look at a round you've passed — half XP. 💪", af: "'n Tweede kyk na 'n rondte wat jy geslaag het — die helfte van die XP. 💪" },
  replayDoneMsg:  { en: "You've had your paid goes at this one, so no XP this time — but it's still great practice. 💪", af: "Jy het jou betaalde beurte by hierdie een gehad, dus geen XP hierdie keer nie — maar dit bly goeie oefening. 💪" },
  backHome:       { en: "Back to map", af: "Terug na kaart" },
  tryAgain:       { en: "Try again", af: "Probeer weer" },
  nextRound:      { en: "Go to next round →", af: "Gaan na volgende rondte →" },

  // leaderboard
  weekly:         { en: "This week", af: "Hierdie week" },
  allTime:        { en: "All time", af: "Algeheel" },
  you:            { en: "You", af: "Jy" },
  yourRank:       { en: "Your rank", af: "Jou rang" },
  noScores:       { en: "No scores yet — be the first!", af: "Nog geen tellings nie — wees eerste!" },

  // rank tiers
  rankLabel:      { en: "Your rank", af: "Jou rang" },
  rankEarned:     { en: "Earned", af: "Verdien" },
  rankProgress:   { en: "rounds", af: "rondtes" },
  newRank:        { en: "New rank unlocked!", af: "Nuwe rang oopgesluit!" },

  // discovery rounds
  continue:       { en: "Continue", af: "Gaan voort" },
  notQuiteTry:    { en: "Not quite — try again.", af: "Nie heeltemal nie — probeer weer." },
  notQuiteThink:  { en: "Not quite. Use the diagram and the hint below.", af: "Nie heeltemal nie. Gebruik die diagram en die wenk hieronder." },
  // Same message for a panel with no diagram to look at (js/investigate.js
  // picks between the two) — the proof rounds are the first to have those.
  notQuiteThinkNoFig: { en: "Not quite. Have a look at the hint below.", af: "Nie heeltemal nie. Kyk na die wenk hieronder." },
  hereIsAnswer:   { en: "Here's the answer — read it through so it makes sense, then carry on. You'll get the next one!", af: "Hier is die antwoord — lees dit deur sodat dit sin maak, en gaan dan voort. Jy kry die volgende een reg!" },
  hint:           { en: "Hint", af: "Wenk" },
  youGotIt:       { en: "You've got it!", af: "Jy het dit!" },
  tapBlank:       { en: "Tap a blank above, then choose your answer.", af: "Klik op 'n oop spasie hierbo, kies dan jou antwoord." },
  discoverComplete:{ en: "Theorem discovered!", af: "Stelling ontdek!" },
  // Proof rounds (kind "proof", PROOF-ROUNDS-PLAN.md) reuse the results
  // screen's `params.discovery` branch — same as the Investigation Station —
  // but "Theorem discovered!" reads wrong for an intro round like P0 that
  // proves nothing itself, and the 🔭 telescope belongs to the OTHER kind of
  // exploring. This is that branch's own heading, added 2026-08-11 rather
  // than inventing a new results-screen system (js/game.js picks it by kind).
  proofComplete:  { en: "Nice reasoning!", af: "Goeie redenasie!" },
  // Dynamic Geometry rounds (kind "dynamic", DYNAMIC-GEO-PLAN.md) reuse the
  // same results-screen branch again, same reasoning as proofComplete above:
  // "Theorem discovered!" is wrong here too — nothing was discovered, it was
  // watched move and then answered.
  dynamicComplete:{ en: "Nice moving!", af: "Goed beweeg!" },
  introDone:      { en: "You've met every part!", af: "Jy ken nou elke deel!" },
  discoverUnlocked:{ en: "Nice exploring — the next round is unlocked.", af: "Goed verken — die volgende rondte is oopgesluit." },
  dragHint:       { en: "Drag the dot to explore.", af: "Drag die kol om te verken." },

  // adventures (Grand Master bonus)
  adventures:      { en: "Adventures", af: "Avonture" },
  grandMasterArena:{ en: "Grand Master Arena", af: "Grootmeester-arena" },
  adventuresBlurb: { en: "Bonus challenges for Grand Masters — earn extra XP!", af: "Bonus-uitdagings vir Grootmeesters — verdien ekstra XP!" },
  adventureLocked: { en: "Earn all 5 badges to unlock the Adventures.", af: "Verdien al 5 badges om die Avonture oop te sluit." },
  fillReasons:     { en: "Fill the reasons", af: "Vul die redes in" },
  fillValues:      { en: "Fill the values", af: "Vul die waardes in" },
  fillBoth:        { en: "Value + reason", af: "Waarde + rede" },
  spotError:       { en: "Spot the error", af: "Vind die fout" },
  advReasonsHint:  { en: "Each statement is given. Tap a row, then choose its reason.", af: "Elke stelling is gegee. Klik 'n ry, kies dan sy rede." },
  advValuesHint:   { en: "Each reason is given. Tap a row, then type the angle.", af: "Elke rede is gegee. Klik 'n ry, tik dan die hoek." },
  advMixedHint:    { en: "Fill in BOTH the angle and its reason for every row.", af: "Vul BEIDE die hoek en sy rede vir elke ry in." },
  advSpotHint:     { en: "One line of the solution is wrong. Tap the line you think is the mistake.", af: "Een reël van die oplossing is verkeerd. Klik die reël wat jy dink die fout is." },
  advSpotCorrect:  { en: "Spotted it — that line is the mistake.", af: "Reg gesien — daardie reël is die fout." },
  advSpotWrong:    { en: "Not that one — the real mistake is highlighted.", af: "Nie daardie een nie — die werklike fout is uitgelig." },
  advPickReason:   { en: "tap to choose a reason…", af: "klik om 'n rede te kies…" },
  sayIt:           { en: "Say it like the examiner", af: "Sê dit soos die eksaminator" },
  advSayHint:      { en: "Build each reason from the pieces — in the EXACT words the exam wants. Tap pieces in order; tap a placed piece to take it back.", af: "Bou elke rede uit die stukkies — in PRESIES die woorde wat die eksamen wil hê. Klik stukkies in volgorde; klik 'n geplaasde stukkie om dit terug te vat." },
  whyBtn:          { en: "Why?", af: "Hoekom?" },
  correctRows:     { en: "correct", af: "korrek" },
  advCleared:      { en: "Adventure cleared! 🏆", af: "Avontuur voltooi! 🏆" },
  advTryAgainMsg:  { en: "Give it another go to clear it (80%).", af: "Probeer weer om dit te voltooi (80%)." },

  // hints (graded rounds)
  needHint:       { en: "Stuck? Get a hint", af: "Vasgeval? Kry 'n wenk" },
  anotherHint:    { en: "Another hint", af: "Nog 'n wenk" },
  hintThink:      { en: "Think about", af: "Dink aan" },
  hintNoMore:     { en: "That's every hint — give it your best shot!", af: "Dis al die wenke — gee dit jou beste poging!" },

  // Boost mode (struggling-learner support) + comeback
  boostTitle:     { en: "Boost mode is ON", af: "Boost mode is AAN" },
  boostBlurb:     { en: "Hints open by themselves and every question gives you a second chance. You've got this!", af: "Wenke maak vanself oop en elke vraag gee jou 'n tweede kans. Jy het dit!" },
  secondChance:   { en: "Not that one — take another look. One more try!", af: "Nie daardie een nie — kyk weer mooi. Nog een probeerslag!" },
  gotItSecond:    { en: "Got it on the second try (½ XP)", af: "Reg met die tweede probeerslag (½ XP)" },
  seeAgain:       { en: "See the lesson again", af: "Kyk weer na die les" },
  failEncourage:  { en: "Tough round — but every try makes you stronger. You're closer than you think.", af: "Moeilike rondte — maar elke probeerslag maak jou sterker. Jy is nader as wat jy dink." },
  bestYet:        { en: "That's your BEST score on this round yet!", af: "Dis jou BESTE telling nog op hierdie rondte!" },
  boostReady:     { en: "Boost mode will be on when you try again: hints open by themselves and every question gives a second chance.", af: "Boost mode sal aan wees as jy weer probeer: wenke maak vanself oop en elke vraag gee 'n tweede kans." },
  tryAgainBoost:  { en: "Try again with Boost", af: "Probeer weer met Boost" },
  comebackTitle:  { en: "You never gave up!", af: "Jy het nooit opgegee nie!" },
  comebackBlurb:  { en: "Passed after {n} tries — that's real Grand Master grit.", af: "Geslaag ná {n} probeerslae — dis ware Grootmeester-deursettingsvermoë." },
  comebackBonus:  { en: "comeback bonus", af: "terugkeer-bonus" },

  // one-time "the game now has your back" announcement (Boost mode launch)
  newsEyebrow:    { en: "New in Circle Quest", af: "Nuut in Circle Quest" },
  newsTitle:      { en: "The game now has your back!", af: "Die game ondersteun jou nou!" },
  newsIntro:      { en: "Stuck on a round? From now on the quest helps you through it:", af: "Vasgeval op 'n rondte? Van nou af help die avontuur jou daardeur:" },
  news1:          { en: "Try a round twice and <b>Boost mode</b> switches on — hints open all by themselves.", af: "Probeer 'n rondte twee keer en <b>Boost mode</b> skakel aan — wenke maak vanself oop." },
  news2:          { en: "In Boost mode a wrong answer isn't the end: you get a <b>second chance</b> for half marks.", af: "In Boost mode is 'n verkeerde antwoord nie die einde nie: jy kry 'n <b>tweede kans</b> vir halfpunte." },
  news3:          { en: "The tricky “which reason?” rounds now have a built-in <b>guide</b> you can open any time.", af: "Die lastige “watter rede?”-rondtes het nou 'n ingeboude <b>gids</b> wat jy enige tyd kan oopmaak." },
  news4:          { en: "Pass a round after a few tries and you earn a <b>+40 comeback bonus</b>.", af: "Slaag 'n rondte ná 'n paar probeerslae en jy verdien 'n <b>+40 terugkeer-bonus</b>." },
  newsOutro:      { en: "Every try makes you stronger — you've got this! 💛", af: "Elke probeerslag maak jou sterker — jy het dit! 💛" },
  newsGo:         { en: "Let's go!", af: "Kom ons gaan!" },
  /* Replays pay again (2026-07-30). Deliberately does NOT say "half of 25 XP" or
     any specific number — a round's XP depends on streaks and how you play it,
     and the server is the one that decides. Promise the rule, show the number
     on the results screen. */
  replayNewsTitle:{ en: "Rounds you've passed pay XP again!", af: "Rondtes wat jy geslaag het betaal weer XP!" },
  replayNewsIntro:{ en: "Going back over a round used to be worth nothing. Not any more — a second look now pays.", af: "Om 'n rondte weer te doen was vroeër niks werd nie. Nie meer nie — 'n tweede kyk betaal nou." },
  replayNews1:    { en: "Replay a round you've already passed and you earn half XP for it.", af: "Speel 'n rondte weer wat jy reeds geslaag het en jy verdien die helfte van die XP daarvoor." },
  replayNews2:    { en: "That works for your 2nd and 3rd go at a round. After that it's practice only.", af: "Dit werk vir jou 2de en 3de beurt by 'n rondte. Daarna is dit net oefening." },
  replayNews3:    { en: "Your badge and your best score stay exactly as they are — a replay can never take them away.", af: "Jou badge en jou beste telling bly presies soos hulle is — 'n herhaling kan dit nooit wegvat nie." },
  replayNewsOutro:{ en: "Go back to a favourite and see what you remember. 💛", af: "Gaan terug na 'n gunsteling en kyk wat jy onthou. 💛" },

  // "Which reason?" guide card (rounds that declare a `guide`)
  guideBtn:       { en: "🧭 Not sure which reason? Open the guide", af: "🧭 Onseker watter rede? Maak die gids oop" },
  guideGiven:     { en: "Given", af: "Gegee" },
  guideConclude:  { en: "Conclude", af: "Lei af" },
  guideReason:    { en: "Reason", af: "Rede" },
  hintUsedNote:   { en: "Hints are free here — use them to learn, not to lose marks.", af: "Wenke is gratis hier — gebruik dit om te leer." },

  // fix-my-mistakes
  fixMistakes:    { en: "Fix your mistakes", af: "Maak jou foute reg" },
  fixCardBlurb:   { en: "Re-try the questions you missed. Get one right and it leaves the pile.", af: "Probeer weer die vrae wat jy gemis het. Kry een reg en dit verlaat die stapel." },
  fixToFix:       { en: "to fix", af: "om reg te maak" },
  fixStart:       { en: "Fix them", af: "Maak reg" },
  fixNone:        { en: "Nothing to fix — you're all caught up! 🎉", af: "Niks om reg te maak nie — jy is op datum! 🎉" },
  fixEmptyHint:   { en: "Miss a question in a round and it lands here so you can master it.", af: "Mis 'n vraag in 'n rondte en dit beland hier sodat jy dit kan bemeester." },
  fixComplete:    { en: "Mistakes session done", af: "Foute-sessie klaar" },
  fixCleared:     { en: "cleared", af: "reggemaak" },
  fixStillToGo:   { en: "still to fix", af: "nog reg te maak" },
  fixFromRound:   { en: "From round", af: "Uit rondte" },
  fixAllClear:    { en: "Every mistake cleared — brilliant! 🌟", af: "Elke fout reggemaak — briljant! 🌟" },

  // daily challenge
  dailyChallenge: { en: "Daily Challenge", af: "Daaglikse Uitdaging" },
  dailyBlurb:     { en: "10 exam-style riders — find the angle, and know your reason.", af: "10 eksamen-styl vraagstukke — vind die hoek, en ken jou rede." },
  dailyStart:     { en: "Start today's 10", af: "Begin vandag se 10" },
  // typed-answer questions (Daily riders)
  typeAngleLabel: { en: "Your answer", af: "Jou antwoord" },
  typeAnglePh:    { en: "angle", af: "hoek" },
  pickReason:     { en: "…and choose the reason:", af: "…en kies die rede:" },
  pickReasonFirst:{ en: "Choose a reason too, then check.", af: "Kies ook 'n rede, en kontroleer dan." },
  typeAngleFirst: { en: "Type the angle first.", af: "Tik eers die hoek in." },
  angleRight:     { en: "Angle ✓", af: "Hoek ✓" },
  angleWrong:     { en: "Angle ✗", af: "Hoek ✗" },
  reasonRight:    { en: "Reason ✓", af: "Rede ✓" },
  reasonWrong:    { en: "Reason ✗", af: "Rede ✗" },
  halfMark:       { en: "Half marks — one part right.", af: "Halfpunte — een deel reg." },
  yourScore:      { en: "Your score", af: "Jou telling" },
  dailyDoneToday: { en: "Done for today 🎉 Come back tomorrow!", af: "Klaar vir vandag 🎉 Kom môre terug!" },
  dailyReplay:    { en: "Practise again", af: "Oefen weer" },
  dayStreak:      { en: "day streak", af: "dag-streak" },
  streakBest:     { en: "best", af: "beste" },
  dailyLocked:    { en: "Pass your first round to unlock the Daily Challenge.", af: "Slaag jou eerste rondte om die Daaglikse Uitdaging oop te sluit." },
  dailyComplete:  { en: "Daily Challenge complete!", af: "Daaglikse Uitdaging voltooi!" },
  dailyStreakUp:  { en: "day streak — keep it alive tomorrow!", af: "dag-streak — hou dit môre lewendig!" },
  dailyStreakNew: { en: "Streak started! Come back tomorrow to build it.", af: "Streak begin! Kom môre terug om dit te bou." },
  dailyKeptFresh: { en: "Great retrieval practice — this is how it sticks. 🧠", af: "Goeie oefening — só bly dit vassteek. 🧠" },

  // weekly hype — "Star of the Week" (weekly.js)
  // -- Friday–Sunday rally (live standings + weekend push) --
  wkRallyEyebrow: { en: "Weekend rally", af: "Naweek-jaag" },
  wkRallyTitle:   { en: "The board locks soon!", af: "Die telbord sluit binnekort!" },
  wkLockHook:     { en: "The weekly board locks Sunday night.", af: "Die week-telbord sluit Sondagaand." },
  wkYouAreNum:    { en: "You're", af: "Jy is" },                         // …followed by "#4"
  wkOnly:         { en: "only", af: "net" },
  wkBehind:       { en: "behind", af: "agter" },                         // "only 20 XP behind #3"
  wkClimbHook:    { en: "One good round could do it!", af: "Een goeie rondte kan dit doen!" },
  wkRallyClimb:   { en: "climb the board before it locks!", af: "klim die telbord voor dit sluit!" },
  wkTopNow:       { en: "You're #1 this week — defend your crown! 👑", af: "Jy is #1 hierdie week — verdedig jou kroon! 👑" },
  wkNoScoreYet:   { en: "You haven't scored this week yet — a quick Daily Challenge bumps you up.", af: "Jy het nog nie hierdie week punte verdien nie — 'n vinnige Daaglikse Uitdaging stoot jou op." },
  // -- Monday–Tuesday crown (last week's settled results) --
  wkCrownEyebrow: { en: "Results day", af: "Uitslagdag" },
  wkCrownTitle:   { en: "Last week's results", af: "Verlede week se uitslae" },
  wkAwardStar:    { en: "Star of the Week", af: "Ster van die Week" },
  wkAwardImproved:{ en: "Most Improved", af: "Meeste Verbeter" },        // Phase B
  wkAwardStreak:  { en: "On Fire", af: "Aan die Brand" },                // Phase B
  wkAwardPerfect: { en: "Perfect Week", af: "Perfekte Week" },           // everyone with 7/7 dailies — not winner-take-all
  wkAwardChampion:{ en: "Circle Champion", af: "Sirkel Kampioen" },       // teacher's-choice honour for playing the game the way it's meant to be played
  wkChampionSub:  { en: "Teacher's honour — for playing the way the game was meant to be played: every day, steady, all the way through.",
                    af: "Onderwyser se eer — vir speel soos die spel bedoel is: elke dag, standvastig, heelpad deur." },
  dailyPerfectWeek:{ en: "PERFECT WEEK — every single day this week!", af: "PERFEKTE WEEK — elke enkele dag hierdie week!" },
  wkYouAreStar:   { en: "You're the Star of the Week! 🌟", af: "Jy is die Ster van die Week! 🌟" },
  wkFinishedNum:  { en: "You finished", af: "Jy het geëindig" },         // "You finished #4 last week — …"
  wkLastWeek:     { en: "last week", af: "verlede week" },
  wkUp:           { en: "up", af: "op" },                                // "up 2 spots 🔼"
  wkSteady:       { en: "holding steady 💪", af: "hou steady 💪" },
  wkBounceBack:   { en: "a fresh week to climb 💪", af: "'n vars week om te klim 💪" },
  wkBestWeek:     { en: "your best week yet! 🌟", af: "jou beste week tot dusver! 🌟" },
  wkFirstWeek:    { en: "your first full week — welcome aboard!", af: "jou eerste volle week — welkom aan boord!" },
  wkSatOut:       { en: "You sat last week out — this week's a clean slate. Jump in!", af: "Jy het verlede week oorgeslaan — hierdie week is 'n skoon lei. Spring in!" },
  // -- shared buttons --
  wkLetsGo:       { en: "Let's go →", af: "Kom ons gaan →" },
  wkNice:         { en: "Nice! 🎉", af: "Lekker! 🎉" },
  wkSeeBoard:     { en: "See full board →", af: "Sien volle telbord →" },

  // daily reminders (push notifications)
  remindTitle:    { en: "Daily reminder", af: "Daaglikse onthounota" },
  remindBlurb:    { en: "Get a friendly ping to do your daily quest.", af: "Kry 'n vriendelike por om jou daaglikse soektog te doen." },
  remindEnable:   { en: "🔔 Turn on", af: "🔔 Skakel aan" },
  remindAsking:   { en: "Just a sec…", af: "Net 'n oomblik…" },
  remindOn:       { en: "Reminders on", af: "Onthounotas aan" },
  remindTurnOff:  { en: "Turn off", af: "Skakel af" },
  remindBlocked:  { en: "Notifications are blocked. Turn them on in your phone's settings, then reopen the app.", af: "Kennisgewings is geblokkeer. Skakel dit aan in jou foon se instellings en maak die app weer oop." },
  remindFail:     { en: "Couldn't turn on reminders. Try again.", af: "Kon nie onthounotas aanskakel nie. Probeer weer." },
  remindIosHint:  { en: "On iPhone: add Circle Quest to your home screen and open it from there first.", af: "Op iPhone: voeg Circle Quest by jou tuisskerm en maak dit eers daar oop." },

  // install / "add to home screen" guide
  installBtn:     { en: "📱 How to install on your phone", af: "📱 Hoe om op jou foon te installeer" },
  installTitle:   { en: "Add Circle Quest to your phone", af: "Voeg Circle Quest by jou foon" },
  installWhy:     { en: "Install it like a normal app — you get a home-screen icon, and you can switch on daily reminders.", af: "Installeer dit soos 'n gewone app — jy kry 'n tuisskerm-ikoon en kan daaglikse onthounotas aanskakel." },
  installIphone:  { en: "iPhone or iPad", af: "iPhone of iPad" },
  installAndroid: { en: "Android phone or tablet", af: "Android-foon of -tablet" },
  installNotifLine:{ en: "Want daily reminders? After installing, open the app, tap 🔔 Turn on, then Allow.", af: "Wil jy daaglikse onthounotas hê? Ná installasie, maak die app oop, tap 🔔 Skakel aan, en kies Toelaat." },
  installAlready: { en: "You've already installed Circle Quest — you're all set! 🎉", af: "Jy het Circle Quest reeds geïnstalleer — alles reg! 🎉" },
  installGotIt:   { en: "Got it!", af: "Reg so!" },

  // anonymous end-of-game feedback survey
  surveyEyebrow:    { en: "Your turn 😄", af: "Jou beurt 😄" },
  surveyCardTitle:  { en: "Tell your teacher how it's going", af: "Vertel jou onderwyser hoe dit gaan" },
  surveyCardBlurb:  { en: "It's anonymous — your teacher won't see who said what. Be honest! 💛", af: "Dit is anoniem — jou onderwyser sal nie sien wie wat gesê het nie. Wees eerlik! 💛" },
  surveyGive:       { en: "Give feedback", af: "Gee terugvoer" },
  surveyChange:     { en: "Change my answer", af: "Verander my antwoord" },
  surveyThanks:     { en: "Thanks for your feedback! 💛", af: "Dankie vir jou terugvoer! 💛" },
  surveyTitle:      { en: "How was Circle Quest for you?", af: "Hoe was Circle Quest vir jou?" },
  surveyAnon:       { en: "100% anonymous — your teacher can't see who said what, so be totally honest.", af: "100% anoniem — jou onderwyser kan nie sien wie wat gesê het nie, wees dus heeltemal eerlik." },
  surveyPickFace:   { en: "Tap the face that fits best", af: "Tap die gesig wat die beste pas" },
  surveyWriteLabel: { en: "Want to tell us more? (optional)", af: "Wil jy ons meer vertel? (opsioneel)" },
  surveyPlaceholder:{ en: "Was it fun or boring? Too easy or too hard? Did you get stuck or confused? Should we keep playing games like this for the rest of the term?", af: "Was dit lekker of vervelig? Te maklik of te moeilik? Het jy vasgehaak of deurmekaar geraak? Moet ons aanhou om sulke games vir die res van die kwartaal te speel?" },
  surveySubmit:     { en: "Send to teacher", af: "Stuur aan onderwyser" },
  surveySending:    { en: "Sending…", af: "Stuur…" },
  surveyPickFirst:  { en: "Tap a face first 🙂", af: "Tap eers 'n gesig 🙂" },
  surveyFail:       { en: "Couldn't send. Check your connection and try again.", af: "Kon nie stuur nie. Kontroleer jou verbinding en probeer weer." },
  surveyDone:       { en: "Thank you! 💛", af: "Dankie! 💛" },
  surveyDoneMsg:    { en: "Your honest feedback helps your teacher make this better for you.", af: "Jou eerlike terugvoer help jou onderwyser om dit vir jou beter te maak." },
  surveyPopupTitle: { en: "You finished Circle Quest! 🎉", af: "Jy het Circle Quest klaar gespeel! 🎉" },
  surveyPopupBlurb: { en: "One last thing — tell your teacher how it felt. It's anonymous.", af: "Nog een ding — vertel jou onderwyser hoe dit gevoel het. Dit is anoniem." },
  surveyLater:      { en: "Maybe later", af: "Dalk later" },
  // the five faces (crying → heart-eyes); labels are for hover/accessibility
  face1:            { en: "Hated it", af: "Het dit gehaat" },
  face2:            { en: "Didn't like it", af: "Nie van gehou nie" },
  face3:            { en: "It was OK", af: "Dit was OK" },
  face4:            { en: "Liked it", af: "Daarvan gehou" },
  face5:            { en: "Loved it!", af: "Mal daaroor!" },

  // goal posts (Gr11, GOALPOSTS-PLAN.md). Her ruling 11 Dec 2026: the
  // Afrikaans build keeps the English words "goal post" / "goal posts".
  // ONE key each, so a later change is one line.
  goalPost:       { en: "Goal post", af: "Goal post" },
  goalPosts:      { en: "Goal posts", af: "Goal posts" },
  // Post names: existing round/group titles, copied word for word.
  gpName1:        { en: "Parts of a circle · Line from the centre to a chord", af: "Dele van 'n sirkel · Lyn van die middelpunt na 'n koord" },
  gpName2:        { en: "Angle at the centre · Angle in a semicircle", af: "Middelpuntshoek · Hoek in 'n halfsirkel" },
  gpName3:        { en: "Angles in the same segment · Equal chords, equal angles", af: "Hoeke in dieselfde segment · Gelyke koorde, gelyke hoeke" },
  gpName4:        { en: "Cyclic quads", af: "Koordevierhoeke" },
  gpName5:        { en: "Tan-chord theorem", af: "Raaklyn-koord-stelling" },
  gpName6:        { en: "Tangent ⊥ radius · Tangents from one point", af: "Raaklyn ⊥ radius · Raaklyne vanaf een punt" },
  gpName7:        { en: "Boss: name that theorem · Multi-step calculations · Converse theorems", af: "Baas: noem daardie stelling · Veelstap-berekeninge · Omgekeerde stellings" },
  gpName8:        { en: "Which theorem makes it true? · Two-chord riders · Diameters & isosceles", af: "Watter stelling maak dit waar? · Twee-koord vraagstukke · Middellyne & gelykbenig" },
  gpName9:        { en: "Mixed exam riders I & II", af: "Gemengde eksamen vraagstukke I & II" },
  gpName10:       { en: "Adventures", af: "Avonture" },
  gpName11:       { en: "Proofs", af: "Bewyse" },
  // goal post line in the weekly popups (rally Fri to Sun, crown Mon and Tue)
  gpRallyToGo:    { en: "{n} rounds to Monday's goal post", af: "Nog {n} rondtes tot Maandag se goal post" },
  gpRallyToGo1:   { en: "1 round to Monday's goal post", af: "Nog 1 rondte tot Maandag se goal post" },
  gpRallyAlready: { en: "You are already at Monday's goal post ✓", af: "Jy is klaar by Maandag se goal post ✓" },
  gpRallyNext:    { en: "Next goal post: Goal post {k} · {date}", af: "Volgende goal post: Goal post {k} · {date}" },
  // the Sunday phone note (unit 5, PUSH-GOALPOST-PLAN.md). Not shown in the
  // app: tools/gen-goalposts-json.mjs copies them into goalposts.json for
  // the server. After a wording change, run that tool.
  gpPushToGo:     { en: "🥅 {n} rounds to tomorrow's goal post", af: "🥅 Nog {n} rondtes tot môre se goal post" },
  gpPushToGo1:    { en: "🥅 1 round to tomorrow's goal post", af: "🥅 Nog 1 rondte tot môre se goal post" },
  gpCrownReached: { en: "Goal post {k} reached ✓", af: "Goal post {k} bereik ✓" },
  gpCrownOpen:    { en: "Goal post {k} is still open: {n} rounds to go", af: "Goal post {k} is nog oop: nog {n} rondtes" },
  gpCrownOpen1:   { en: "Goal post {k} is still open: 1 round to go", af: "Goal post {k} is nog oop: nog 1 rondte" },
  // the locked proofs card (Gr11 only, queue item 3). {date} = shortDate().
  proofsOpensOn:  { en: "Opens when you finish the adventures, or on {date}", af: "Maak oop wanneer jy die avonture klaar het, of op {date}" },
  // misc
  language:      { en: "Afrikaans", af: "English" }, // label shows the OTHER language to switch to
  loading:        { en: "Loading…", af: "Laai…" },
  comingSoon:     { en: "Coming soon", af: "Binnekort beskikbaar" },
};

export function t(key) {
  const o = UI[key];
  if (!o) return key;
  return o[lang] ?? o.en;
}

/* A plain short date, "Mon 18 Jan" / "Ma 18 Jan" (goal posts). No year, no
   "days left": a date is shown as a date and nothing else. */
const DAY_SHORT = {
  en: ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"],
  af: ["So", "Ma", "Di", "Wo", "Do", "Vr", "Sa"],
};
const MONTH_SHORT = {
  en: ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"],
  af: ["Jan", "Feb", "Mrt", "Apr", "Mei", "Jun", "Jul", "Aug", "Sep", "Okt", "Nov", "Des"],
};
export function shortDate(d) {
  const L = lang === "af" ? "af" : "en";
  return `${DAY_SHORT[L][d.getDay()]} ${d.getDate()} ${MONTH_SHORT[L][d.getMonth()]}`;
}

/* ---------- Parts of a circle (Round 1 vocabulary) ---------- */
export const PARTS = {
  centre:        { en: "centre",        af: "middelpunt" },
  radius:        { en: "radius",        af: "radius" },
  diameter:      { en: "diameter",      af: "middellyn" },
  chord:         { en: "chord",         af: "koord" },
  arc:           { en: "arc",           af: "boog" },
  sector:        { en: "sector",        af: "sektor" },
  segment:       { en: "segment",       af: "segment" },
  tangent:       { en: "tangent",       af: "raaklyn" },
  circumference: { en: "circumference", af: "omtrek" },
};

/* ---------- Acceptable-reasons bank ----------
   BOTH languages follow IEB SAGs "Addendum/Appendix G: Euclidean Geometry:
   Acceptable Reasons" — that is what this cohort's markers accept. The IEB
   publishes the appendix in both languages: the English forms come from
   "27. MATHEMATICS SAGs 2026" pp.29-32, the Afrikaans from
   "27. WISKUNDE SAGs 2026" pp.29-32. Where the appendix lists several
   accepted forms we store the most common one and let the checker accept
   the variants.
   Afrikaans column: Megan's rulings of 9 Dec 2026 sit on top of the appendix
   (her own notes' forms): "omgek." + the ordinary reason, "rkl-koord stelling",
   "∠e in semi ⊙", "mdpt" (never "midpt"), RSS (not RHS), "Konstruksie".
   The long official forms stay correct answers: pickers mark by code, and the
   server-side checker marks by meaning.
   Audit + rationale for every change: docs/ieb-acceptable-reasons.md */
export const REASONS = {
  tanChord:      { en: "tan chord theorem",        af: "rkl-koord stelling" },
  straightLine:  { en: "∠s on a str line",         af: "∠e op reguit lyn" },
  triSum:        { en: "Int ∠s Δ",                 af: "binne ∠e Δ" },
  tanRadius:     { en: "tan ⊥ radius",             af: "raaklyn ⊥ radius" },
  tanDiameter:   { en: "tan ⊥ diameter",           af: "raaklyn ⊥ middellyn" },
  // converses — used to PROVE a line is a tangent
  tanRadiusConv: { en: "converse tan ⊥ radius",    af: "omgek. raaklyn ⊥ radius" },
  tanChordConv:  { en: "converse tan chord theorem", af: "omgek. rkl-koord stelling" },
  // Afrikaans: Megan's ruling 9 Dec 2026 ("semi" stays, ∠e plural, as in her notes)
  semiCircle:    { en: "∠s in semi-circle",        af: "∠e in semi ⊙" },
  // converse — used to PROVE a chord is a diameter
  semiCircleConv:{ en: "converse ∠s in semi-circle", af: "omgek. ∠e in semi ⊙" },
  tansCommonPt:  { en: "tans from same pt",        af: "raaklyne vanaf dieselfde punt" },
  sameSeg:       { en: "∠s in the same seg",       af: "∠e in dieselfde segment" },
  isosBase:      { en: "∠s opp equal sides",       af: "∠e teenoor gelyke sye" },
  sidesOppAngles:{ en: "sides opp equal ∠s",       af: "sye teenoor gelyke ∠e" },
  centreDouble:  { en: "∠ at centre = 2 × ∠ at circumference", af: "Mdpt∠ = 2 × Omtreks∠" },
  centrePerpChord:{ en: "line from centre ⊥ to chord", af: "lyn vanuit mdpt ⊥ op koord" },
  centreMidChord:{ en: "line from centre to midpt of chord", af: "lyn vanuit mdpt na mdpt van koord" },
  cyclicOpp:     { en: "opp ∠s of cyclic quad",    af: "teenoorst. ∠e van kvh" },
  cyclicExt:     { en: "ext ∠ of cyclic quad",     af: "buite ∠ van kvh" },
  // converses — used to PROVE a quadrilateral is cyclic ("converse" is essential)
  cyclicOppConv: { en: "converse opp ∠s of cyclic quad", af: "omgek. teenoorst. ∠e van kvh" },
  cyclicExtConv: { en: "converse ext ∠ of cyclic quad",  af: "omgek. buite ∠ van kvh" },
  sameSegConv:   { en: "converse ∠s in the same seg",    af: "omgek. ∠e in dieselfde segment" },
  equalChords:   { en: "equal chords; equal ∠s",   af: "gelyke koorde; gelyke ∠e" },
  equalCirclesChords: { en: "equal circles; equal chords; equal ∠s",
                        af: "gelyke sirkels; gelyke koorde; gelyke ∠e" },
  perpBisChord:  { en: "perp bisector of chord",   af: "middelloodlyn van koord" },
  pythagoras:    { en: "Pythagoras",               af: "Pythagoras" },
  // (removed) radiiEqual — near-duplicate of `radii`, zero usages. See LEGACY below.
  altAngles:     { en: "alt ∠s ; lines ∥",         af: "verw. ∠e ; lyne ∥" },
  coIntAngles:   { en: "co-int ∠s ; lines ∥",      af: "ko-binne ∠e ; lyne ∥" },
  correspAngles: { en: "corresp ∠s ; lines ∥",     af: "ooreenk. ∠e ; lyne ∥" },
  // (removed) diamMidChord — welded two theorems together, was not an IEB reason,
  // and had zero usages. Resolved via LEGACY below. See docs/ieb-acceptable-reasons.md.
  // proof-building reasons
  construction:  { en: "construction",        af: "Konstruksie" },
  given:         { en: "given",               af: "gegee" },
  radii:         { en: "radii",               af: "radii" },
  commonSide:    { en: "common",              af: "gemeen" },
  rhs:           { en: "RHS",                 af: "RSS" },
  congTri:       { en: "≡ Δs",                af: "≡ Δe" },
  triExt:        { en: "ext ∠ of Δ",          af: "buite ∠ van Δ" },
  roundPt:       { en: "∠s round a pt",       af: "∠e om 'n punt" },
  // added 11 Dec 2026: DBE Gr12 Exam Guidelines 2021, quadrilaterals row 1
  // (ENG "sum of ∠s in quad", AFR list V1 "som van ∠e in vierhoek")
  quadSum:       { en: "sum of ∠s in quad",   af: "som van ∠e in vierhoek" },
  // foundation reasons the circle theorems rest on — were missing entirely, so a
  // learner could never pick them in a reason-picker even when they were correct
  vertOpp:       { en: "vert opp ∠s =",       af: "regoorst. ∠e" },
  adjSupp:       { en: "adj ∠s supp",         af: "aangr. ∠e suppl." },
  // Congruency — needed by the prove-cyclic / prove-tangent exercises.
  // The Afrikaans appendix translates the letters (S = sy, H = hoek), so
  // SAS→SHS and AAS→HHS. It also accepts S∠S / ∠∠S, and 90°HS for RHS.
  sss:           { en: "SSS",                 af: "SSS" },
  sas:           { en: "SAS",                 af: "SHS" },
  aas:           { en: "AAS",                 af: "HHS" },
};

export function reason(code) {
  const o = REASONS[code];
  if (!o) return code;
  return o[lang] ?? o.en;
}

/* ---------- Word bank for fill-in-the-blank discovery ----------
   Blanks store a stable id; we display the localized word, so a
   learner can't read the answer off the chip and it works in both
   languages. Any id not listed here is shown as-is. */
export const WORDS = {
  right:          { en: "right",          af: "regte" },
  acute:          { en: "acute",          af: "skerp" },
  obtuse:         { en: "obtuse",         af: "stomp" },
  straight:       { en: "straight",       af: "gestrekte" },
  reflex:         { en: "reflex",         af: "inspringende" },
  equal:          { en: "equal",          af: "gelyke" },
  unequal:        { en: "unequal",        af: "ongelyke" },
  curved:         { en: "curved",         af: "geboë" },
  smaller:        { en: "smaller",        af: "kleiner" },
  larger:         { en: "larger",         af: "groter" },
  perpendicular:  { en: "perpendicular",  af: "loodreg" },
  parallel:       { en: "parallel",       af: "ewewydig" },
  tangent:        { en: "a tangent",      af: "'n raaklyn" },
  opposite:       { en: "opposite",       af: "teenoorgestelde" },
  adjacent:       { en: "adjacent",       af: "aangrensende" },
  alternate:      { en: "alternate",      af: "oorstaande" },
  bisects:        { en: "bisects",        af: "halveer" },
  halves:         { en: "halves",         af: "halveer" },
  double:         { en: "double",         af: "dubbel" },
  twice:          { en: "twice",          af: "twee keer" },
  half:           { en: "half",           af: "die helfte van" },
  triple:         { en: "triple",         af: "driedubbel" },
  same:           { en: "the same as",    af: "dieselfde as" },
  bigger:         { en: "bigger than",    af: "groter as" },
  supplementary:  { en: "supplementary",  af: "supplementêr" },
  complementary:  { en: "complementary",  af: "komplementêr" },
  midpoint:       { en: "midpoint",       af: "middelpunt" },
  centre:         { en: "centre",         af: "middelpunt" },
  constant:       { en: "constant",       af: "konstant" },
  changes:        { en: "changes",        af: "verander" },
  /* Investigation Station 2 — building a PRECISE conjecture. These carry the
     article ("the centre", "die middelpunt") because they drop into a slot
     mid-sentence, where the bare adjectives above would read as broken
     Afrikaans. Kept separate from the chips above so nothing already shipped
     changes wording. */
  atCircumference:{ en: "the circumference", af: "die omtrek" },
  atCentre:       { en: "the centre",        af: "die middelpunt" },
  atArc:          { en: "the arc",           af: "die boog" },
  sideSame:       { en: "the same",          af: "dieselfde" },
  sideOpposite:   { en: "the opposite",      af: "die teenoorgestelde" },
  sideAlternate:  { en: "the alternate",     af: "die oorstaande" },
  /* predicate forms — "is altyd gelyk", not the attributive "gelyke" */
  equalPred:      { en: "equal",             af: "gelyk" },
  unequalPred:    { en: "unequal",           af: "ongelyk" },
  /* Investigation Station 3 — bare nouns for "the one chord it fails for is
     the ___". The `tangent` chip above carries its article ("a tangent"), which
     reads as "is the a tangent" in a slot like that, so these are separate. */
  wDiameter:      { en: "diameter",          af: "middellyn" },
  wRadius:        { en: "radius",            af: "radius" },
  wTangent:       { en: "tangent",           af: "raaklyn" },
  wArc:           { en: "arc",               af: "boog" },
  /* Chunk D, two tangents from a point — "drawn from ___ point ___ a circle".
     The first slot needs a determiner because the noun follows it, so these
     are not reusable as bare adjectives; sideSame ("the same" / "dieselfde")
     already fits that slot and is reused rather than duplicated. */
  ptDifferent:    { en: "a different",       af: "'n ander" },
  posOutside:     { en: "outside",           af: "buite" },
  posInside:      { en: "inside",            af: "binne" },
  posOn:          { en: "on",                af: "op" },
};
export function word(id) {
  const o = WORDS[id];
  if (!o) return id;
  return o[lang] ?? o.en;
}

/* Map a legacy English reason phrase (from imported tan-chord data)
   to the current language. Falls back to the original phrase. */
const LEGACY = {};
for (const k in REASONS) LEGACY[REASONS[k].en] = REASONS[k];
// a few compound / variant phrases used in the imported data:
LEGACY["∠ sum of △"] = REASONS.triSum;
LEGACY["∠s on a str line"] = REASONS.straightLine;
// imported (data-tanchord) phrases must still resolve after the reasons above were renamed:
LEGACY["base ∠s of isos Δ"] = REASONS.isosBase;          // → "∠s opp equal sides"
LEGACY["tans from common pt"] = REASONS.tansCommonPt;     // → "tans from same pt"
LEGACY["tans from common pt; base ∠s of isos △"] = {
  en: "tans from same pt; ∠s opp equal sides",
  af: "raaklyne vanaf dieselfde punt; ∠e teenoor gelyke sye",
};
LEGACY["base ∠s of isos △ (TA = TB)"] = {
  en: "∠s opp equal sides (TA = TB)",
  af: "∠e teenoor gelyke sye (TA = TB)",
};
LEGACY["tan-chord theorem (chord TS at T)"] = {
  en: "tan chord theorem (chord TS at T)",
  af: "rkl-koord stelling (koord TS by T)",
};
LEGACY["alt ∠s, AB ∥ SU"] = { en: "alt ∠s, AB ∥ SU", af: "verw. ∠e ; AB ∥ SU" };

/* --- IEB Appendix G alignment (see docs/ieb-acceptable-reasons.md) ---
   LEGACY is seeded by iterating REASONS[*].en, so renaming an English string
   silently drops its old key. Any imported data still storing the OLD phrase
   would then fall through reasonAuto() untranslated. These restore the keys. */
LEGACY["tan-chord theorem"]              = REASONS.tanChord;
LEGACY["converse tan-chord"]             = REASONS.tanChordConv;
LEGACY["∠ in semi-circle"]               = REASONS.semiCircle;
LEGACY["∠s in same seg"]                 = REASONS.sameSeg;
LEGACY["converse ∠s in same seg"]        = REASONS.sameSegConv;
LEGACY["equal chords subtend equal ∠s"]  = REASONS.equalChords;
LEGACY["int ∠s of Δ"]                    = REASONS.triSum;
LEGACY["∠s around a point"]              = REASONS.roundPt;
// removed codes — keep their phrases resolving
LEGACY["line from centre to midpt of chord ⊥ chord"] = REASONS.centrePerpChord;
LEGACY["radii equal"]                    = REASONS.radii;

/* Section-level `rede:` summaries in data-tanchord.js list several reasons
   joined by "·". They are not single codes, so they never hit LEGACY and were
   rendering the pre-Appendix-G English in BOTH languages. Map them whole. */
LEGACY["tan-chord theorem · ∠s on a str line · ∠ sum of △"] = {
  en: "tan chord theorem · ∠s on a str line · Int ∠s Δ",
  af: "rkl-koord stelling · ∠e op reguit lyn · binne ∠e Δ",
};
LEGACY["tan ⊥ diameter · ∠ in semi-circle · tans from common pt"] = {
  en: "tan ⊥ diameter · ∠s in semi-circle · tans from same pt",
  af: "raaklyn ⊥ middellyn · ∠e in semi ⊙ · raaklyne vanaf dieselfde punt",
};

export function reasonAuto(phrase) {
  if (!phrase) return "";
  const norm = phrase.replace(/△/g, "Δ");
  const hit = LEGACY[phrase] || LEGACY[norm];
  if (hit) return hit[lang] ?? hit.en;
  return phrase; // not yet translated — show as-is (English)
}
