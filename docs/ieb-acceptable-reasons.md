# IEB acceptable reasons — audit of `js/i18n.js` `REASONS`

**Source of truth:** *Appendix G: Euclidean Geometry: Acceptable Reasons*, IEB SAGs 2026
(`27. MATHEMATICS SAGs 2026`, pp. 29–32). The SAGs say the shortened forms below are the
encouraged ones, and markers work from this list.

**Scope note (corrected 9 Dec 2026).** This audit (29 Jul 2026) first said the IEB publishes
the appendix in English only. That was wrong: the next day (commit `aff0ad3`, 30 Jul 2026) the
Afrikaans column was aligned with the IEB's own Afrikaans appendix, `27. WISKUNDE SAGs 2026`
pp. 29-32, as the `js/i18n.js` header says. Since 9 Dec 2026 Megan's own rulings sit on top of
that for the Afrikaans column: see **Afrikaans: Megan's rulings (9 Dec 2026)** at the end.

Status key: ✅ already exact · ✏️ wording changed · ➕ added · ⚠️ needs a decision

---

## Circles

| Appendix G accepted reason(s) | App code | Was | Now | |
|---|---|---|---|---|
| `tan ⊥ radius` | `tanRadius` | `tan ⊥ radius` | — | ✅ |
| `tan ⊥ diameter` | `tanDiameter` | `tan ⊥ diameter` | — | ✅ |
| `line ⊥ radius` OR `converse tan ⊥ radius` OR `converse tan ⊥ diameter` | `tanRadiusConv` | `converse tan ⊥ radius` | — | ✅ |
| `line from centre to midpt of chord` | `centreMidChord` | exact | — | ✅ |
| `line from centre ⊥ to chord` | `centrePerpChord` | exact | — | ✅ |
| `perp bisector of chord` | `perpBisChord` | *absent* | `perp bisector of chord` | ➕ |
| `∠ at centre = 2 × ∠ at circumference` | `centreDouble` | exact | — | ✅ |
| `∠s in semi-circle` OR `diameter subtends right angle` OR `∠ in ½⊙` | `semiCircle` | `∠ in semi-circle` | `∠s in semi-circle` | ✏️ |
| `chord subtends 90º` OR `converse ∠s in semi-circle` | `semiCircleConv` | *absent* | `converse ∠s in semi-circle` | ➕ |
| `∠s in the same seg` | `sameSeg` | `∠s in same seg` | `∠s in the same seg` | ✏️ |
| `line subtends equal ∠s` OR `converse ∠s in the same seg` | `sameSegConv` | `converse ∠s in same seg` | `converse ∠s in the same seg` | ✏️ |
| `equal chords; equal ∠s` (at circumference **and** at centre — same reason both ways) | `equalChords` | `equal chords subtend equal ∠s` | `equal chords; equal ∠s` | ✏️ |
| `equal circles; equal chords; equal ∠s` | `equalCirclesChords` | *absent* | added | ➕ |
| `opp ∠s of cyclic quad` | `cyclicOpp` | exact | — | ✅ |
| `opp ∠s quad supp` OR `converse opp ∠s of cyclic quad` | `cyclicOppConv` | exact | — | ✅ |
| `ext ∠ of cyclic quad` | `cyclicExt` | exact | — | ✅ |
| `ext ∠ = int opp ∠` OR `converse ext ∠ of cyclic quad` | `cyclicExtConv` | exact | — | ✅ |
| `Tans from common pt` OR `Tans from same pt` | `tansCommonPt` | `tans from same pt` | — | ✅ (both accepted) |
| `tan chord theorem` | `tanChord` | `tan-chord theorem` | `tan chord theorem` | ✏️ |
| `converse tan chord theorem` OR `∠ between line and chord` | `tanChordConv` | `converse tan-chord` | `converse tan chord theorem` | ✏️ |

**On `equalChords`:** Appendix G lists the same accepted reason — `equal chords; equal ∠s` —
for the circumference form *and* the centre form. One code covers both, which is what the app
already does. Note the app's Afrikaans (`gelyke koorde; gelyke ∠e`) was already in the
semicolon form; the English was the only one out of step.

---

## Lines

| Appendix G accepted reason(s) | App code | Was | Now | |
|---|---|---|---|---|
| `∠s on a str line` | `straightLine` | exact | — | ✅ |
| `adj ∠s supp` | `adjSupp` | *absent* | `adj ∠s supp` | ➕ |
| `∠s round a pt` OR `∠s in a rev` | `roundPt` | `∠s around a point` | `∠s round a pt` | ✏️ |
| `vert opp ∠s =` | `vertOpp` | *absent* | `vert opp ∠s =` | ➕ |
| `alt ∠s; AB \|\| CD` | `altAngles` | `alt ∠s ; lines ∥` | — | ⚠️ see below |
| `corresp ∠s; AB \|\| CD` | `correspAngles` | `corresp ∠s ; lines ∥` | — | ⚠️ |
| `co-int ∠s; AB \|\| CD` | `coIntAngles` | `co-int ∠s ; lines ∥` | — | ⚠️ |
| `alt ∠s =` (converse — proves lines parallel) | — | *absent* | *not added* | ⚠️ |
| `corresp ∠s =` (converse) | — | *absent* | *not added* | ⚠️ |
| `coint ∠s supp` (converse) | — | *absent* | *not added* | ⚠️ |

### ⚠️ The parallel-lines reasons need a code change, not a string change

Appendix G writes these with **the actual line names**: `alt ∠s; AB || CD`. The app's
`reason(code)` returns one fixed string, so it can only produce a generic `lines ∥` form.
No rename fixes that — matching the SAGs exactly means `reason()` needs to accept an
argument:

```js
reason("altAngles", "AB || CD")   // → "alt ∠s; AB || CD"
```

That is a small change to `js/i18n.js` plus every call site that uses one of the three
parallel-line reasons. **Not done in this pass** — it touches question data across many
rounds and deserves its own commit. Until then the generic form stands; a marker would
accept it in context but it is not the published form.

Two smaller judgement calls, both left as-is:

- **`∥` vs `||`.** The app uses `∥` (U+2225); the SAGs PDF renders `||`. This is a
  typesetting artifact, not a mathematical difference, and both are universally accepted.
  Recommend keeping `∥`.
- **Spacing.** The app writes `alt ∠s ; lines ∥` with a space before the semicolon;
  Appendix G has no space. Will be fixed when the templating change above lands.

### ⚠️ The three converses are deliberately not added

`alt ∠s =`, `corresp ∠s =`, `coint ∠s supp` prove that two lines *are* parallel. Nothing in
the app currently asks a learner to prove lines parallel, so adding them now would put
unused chips in reason-pickers and make those questions harder for the wrong reason. Add
them the day a round needs them.

---

## Triangles

| Appendix G accepted reason(s) | App code | Was | Now | |
|---|---|---|---|---|
| `∠sum in Δ` OR `sum of ∠s in Δ` OR `Int ∠s Δ` | `triSum` | `int ∠s of Δ` | `Int ∠s Δ` | ✏️ |
| `ext ∠ of Δ` | `triExt` | exact | — | ✅ |
| `∠s opp equal sides` | `isosBase` | exact | — | ✅ |
| `sides opp equal ∠s` | `sidesOppAngles` | exact | — | ✅ |
| `Pythagoras` OR `Theorem of Pythagoras` | `pythagoras` | `Pythagoras` | — | ✅ |
| `SSS` | `sss` | *absent* | `SSS` | ➕ |
| `SAS` OR `S∠S` | `sas` | *absent* | `SAS` | ➕ |
| `AAS` OR `∠∠S` | `aas` | *absent* | `AAS` | ➕ |
| `RHS` OR `90°HS` | `rhs` | `RHS` | — | ✅ |

`Int ∠s Δ` was chosen over the other two accepted forms because the existing Afrikaans
(`binne-∠e van Δ` — "interior ∠s of Δ") already matches that sense, so the English change
does not force an unverified Afrikaans change.

---

## Suspect entries — resolved

| Code | Problem | Action |
|---|---|---|
| `diamMidChord` | `"line from centre to midpt of chord ⊥ chord"` is not an Appendix G reason — it welds two separate theorems together. Its `af` string was byte-identical to `centrePerpChord`'s, which is what gave it away. | Removed. `LEGACY` entry added so any imported data using the old phrase resolves to `centrePerpChord`. **Verify no round data references it before merging.** |
| `radiiEqual` | Near-duplicate of `radii` (`"radii equal"` vs `"radii"`). Appendix G-adjacent convention is `radii`. | Removed. `LEGACY["radii equal"] → radii`. |
| header comment | Claimed the whole table follows the DBE list. | Corrected to: English follows IEB Appendix G, Afrikaans follows the DBE list (IEB publishes English only). |

---

## Afrikaans: the July second pass (done)

The July list of Afrikaans to-dos (SHS/HHS, "semi sirkel", the missing "stelling" in the
tan-chord converse, the new entries) was settled on 30 Jul 2026 in `aff0ad3` against the IEB
Afrikaans appendix. The 9 Dec 2026 rulings below then changed some of those forms again.

---

## Not a wording problem

Megan is seeing gaps in **prior** geometry — alternate angles, angles opposite equal
sides — rather than in circle theorems. Worth separating the two issues:

- `isosBase` (`∠s opp equal sides`) and `sidesOppAngles` were **already exact**. Nothing
  in the app was teaching those wrong.
- But `vert opp ∠s =` and `adj ∠s supp` were **missing entirely**, so a learner could
  never pick them in a reason-picker even when they were the right answer. Both are now
  present. That is a small but real gap in the foundation layer the circle theorems sit on.

If the gap persists, the cheapest fix is a short foundations round in front of Investigation
Station — the reason-picker questions in `js/questions.js` (`type: "reason"`) already do
exactly this job and would need content, not code.

---

## Afrikaans: Megan's rulings (9 Dec 2026)

**Why.** The Afrikaans column now follows the forms in Megan's own Afrikaans geometry notes
(her Graad 11 *Meetkunde* booklet), so the app, her booklet and her class say the same thing.
Her rulings, in her words, are kept in
`Tutoring Workshop\Boekies 2027\_kaart\G11-07-REDES-VERSKILLE.md`, sections E and G; the DBE list
they were checked against is `RIGLYNE-REDES-AF.md` in the same folder.
The English column did not change.

The rulings:
- an omgekeerde reason is **"omgek." + the ordinary reason**, not "omgekeerde ..."
- **"rkl-koord stelling"** and **"omgek. rkl-koord stelling"**, with "stelling" kept
- **"∠e in semi ⊙"** stays ("semi" is also in the DBE guideline's own text: "Hoeke in half- of semi-sirkels")
- **"mdpt"**, never "midpt"
- **RSS**, not RHS (Regte hoek, Skuinssy, Sy)
- proof words: **Konstruksie**, radii, gegee, uit ≡, gemeen

| code | was | now |
|---|---|---|
| `tanChord` | raaklyn koord stelling | rkl-koord stelling |
| `tanChordConv` | omgekeerde raaklyn koord stelling | omgek. rkl-koord stelling |
| `semiCircle` | ∠ in halwe sirkel | ∠e in semi ⊙ |
| `semiCircleConv` | omgekeerde ∠ in halwe sirkel | omgek. ∠e in semi ⊙ |
| `tanRadiusConv` | omgekeerde raaklyn ⊥ radius | omgek. raaklyn ⊥ radius |
| `cyclicOppConv` | omgekeerde teenoorst. ∠e van kvh | omgek. teenoorst. ∠e van kvh |
| `cyclicExtConv` | omgekeerde buite∠ van kvh | omgek. buite ∠ van kvh (spaced like `cyclicExt`) |
| `sameSegConv` | omgekeerde ∠e in dieselfde segment | omgek. ∠e in dieselfde segment |
| `centreDouble` | Midpt∠ = 2 × Omtreks∠ | Mdpt∠ = 2 × Omtreks∠ |
| `centrePerpChord` | lyn vanuit midpt ⊥ op koord | lyn vanuit mdpt ⊥ op koord |
| `centreMidChord` | lyn vanuit midpt na midpt van koord | lyn vanuit mdpt na mdpt van koord |
| `rhs` | RHS | RSS |
| `construction` | konstruksie | Konstruksie |

`given` (gegee), `radii` (radii) and `commonSide` (gemeen) already matched. The three
LEGACY compound entries in `js/i18n.js` follow the same changes.

**Hand-typed copies.** 66 Afrikaans strings in 19 files (18 round/adventure files plus
`js/why.js`) typed these reasons out by hand instead of calling `reason()`; all were changed the same way, plus one bracket in
`proof8b-t4-join-pairs.js`. Only reasons were changed: where a sentence names a theorem in
ordinary words ("die raaklyn-koord-hoek", "die omgekeerde van ...") it was left as written.
In `converse-intro.js` the two lines that teach "the reason must start with *omgekeerde*"
now say "omgek." (with "(omgekeerde)" once, so the full word is still taught), and
"omgekeerde ∠e in selfde segm." became the table's "omgek. ∠e in dieselfde segment". In
`invest04-prove-it.js` the accepted-wordings note now lists "∠ in halwe sirkel" as still accepted.

**Long forms are still right answers.** Reason pickers and chips mark by code or by a
`correct: true` flag, never by the words on the button, so no right answer changed. Typed
answers go to the server-side checker (`check-answer`), which marks by meaning. Its only memo
that lists Afrikaans forms is `s4p5` in `supabase/phase16.sql`. On 9 Dec 2026 "∠e in semi ⊙"
was added in front of "hoek in halwe sirkel / middellyn onderspan regte hoek" (file and live
database both); a learner typing the long official form is still accepted.

**Left as they were, on purpose:**
- the English column, including the English text in `invest04-prove-it.js` that quotes the
  Afrikaans "∠ in halwe sirkel";
- forms where her notes are shorter than the list but no ruling covers them, asked on
  9 Dec 2026; she said they are good as they are, so they stay: `congTri` (≡ Δe, or "uit ≡"?), `tanRadius` / `tanDiameter`
  (rkl ⟂ rad?), `tansCommonPt` (rkl vanuit dieselfde pt?), `sameSeg` (∠e in dies seg?),
  `cyclicOpp` (t.o. ∠e van kvh?), and the rest of the mdpt reasons (lyn van mdpt ...?).
