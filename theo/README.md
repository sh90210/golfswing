# Theo's World

One app for everything Theo learns with: **Math**, the **Theo Times**, the **Explorer**, the **Essay Lab**, the **Word Vault** and the **Score Hub**. The home screen is a football pitch. Every shirt is a place to go, and "Today's three plays" suggests an order he can ignore.

Plain HTML, CSS and JavaScript, no build step. Works offline once opened.

```
npm run serve   # http://localhost:8080
npm test        # Node 20+, nothing to install
```

## How it changes with him

| When | What happens | Where |
|---|---|---|
| Every answer | Updates how sure the app is about that skill, names the likely mistake, picks the next question | `js/engine/model.js`, `planner.js` |
| The same slip twice | Steps back to the earlier skill that causes it | `planner.js`, `TAGS` in `curriculum.js` |
| Days pass | Learned skills fade a little and come back for a quick check before he forgets | `model.js` |
| Every day | Chooses three plays from what is due, what he likes and what he hasn't touched lately | `js/engine/today.js` |
| Across areas | A word tapped in a story goes to the Word Vault, an opinion can become an essay, a league table becomes math | `js/views/*` |
| Every week or so | A **tune-up**: Claude reads his real mistakes and writes new questions, lessons, skills and topics. A grown-up approves it | `docs/TUNEUP.md`, `js/tuner.js` |

There are 63 built-in math skills, matched to the Korean grade 3 textbook units (2022 curriculum), with some grade 4 and 5 reach. Each has a question generator, so questions don't run out.

## Grown-ups

Hold the 어른용 button for two seconds: this week, the math map, tune-ups, writing, and settings (Claude key, database, school year, backup).

Three ways to run a tune-up:
1. **On the tablet**, with the Claude key the Explorer already uses.
2. **By copy and paste**: copy the report, give it to Claude with `docs/TUNEUP.md`, paste the answer back.
3. **Through the database**, see `docs/DATABASE.md`.

## Good to know

- Paper and scores are read from the apps at `sh90210.github.io/news` and `/VC`. Served from that same address, this app also picks up Theo's progress from the old ones the first time it opens. It never changes the old data.
- **This repository is public.** Never commit Theo's results, a tune-up written about him, the family code or a Claude key.
- After changing app files, bump `VERSION` in `sw.js`, or tablets keep the old copy.
- Skill ids (`tt`, `x21`, ...) are stored in his progress. Don't rename them.
