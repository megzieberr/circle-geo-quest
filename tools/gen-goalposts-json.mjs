/* Writes goalposts.json: the server's copy of the goal posts (PUSH-GOALPOST-PLAN.md).
   ------------------------------------------------------------------
   The send-push edge function fetches goalposts.json from the live site
   each Sunday to decide the goal post note. It holds:
     · cohorts and skip_sundays  (js/config.js GOAL_POSTS)
     · every post with its date and round ids  (js/goalposts.js POSTS,
       the same list the learner's goal posts card uses)
     · the note's words in English and Afrikaans  (js/i18n.js gpPushToGo,
       gpPushToGo1)
   Only dates, round ids and the note's words: nothing private.

   Run after ANY change to GOAL_POSTS, the round order or that wording:
     node tools/gen-goalposts-json.mjs
   tools/check-goalposts.mjs fails while the file is out of date. */
import { writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { POSTS } from "../js/goalposts.js";
import { GOAL_POSTS } from "../js/config.js";

// js/i18n.js reads localStorage when it loads; node has none.
if (typeof globalThis.localStorage === "undefined") {
  const mem = new Map();
  globalThis.localStorage = {
    getItem: k => (mem.has(k) ? mem.get(k) : null),
    setItem: (k, v) => mem.set(k, String(v)),
    removeItem: k => mem.delete(k),
  };
}
const { uiPair } = await import("../js/i18n.js");

export const GOALPOSTS_JSON = new URL("../goalposts.json", import.meta.url);

export function goalpostsData() {
  const many = uiPair("gpPushToGo"), one = uiPair("gpPushToGo1");
  return {
    version: 1,
    cohorts: GOAL_POSTS.cohorts,
    skip_sundays: GOAL_POSTS.skipSundayNote || [],
    text: {
      en: { one: one.en, many: many.en },
      af: { one: one.af, many: many.af },
    },
    posts: POSTS.map(p => ({ n: p.n, date: p.date, kind: p.kind, ids: p.ids })),
  };
}

export function goalpostsJson() {
  return JSON.stringify(goalpostsData(), null, 1) + "\n";
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  writeFileSync(GOALPOSTS_JSON, goalpostsJson());
  console.log("goalposts.json written");
}
