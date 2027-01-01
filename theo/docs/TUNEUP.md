# Writing a tune-up for Theo's World

Theo is a rising third grader in Korea (new school year starts in March), at home in Korean and English, and loves football. His app already adapts after every answer: it keeps a belief for each math skill, reviews before he forgets, and steps back to an earlier skill when a mistake repeats. Your tune-up does what the app can't do alone: understand *why* he misses something, and write new material for it.

Read the report, then decide:

1. **What is the one root problem?** Look at his wrong answers, not just scores. Two or three misses with the same cause matter more than one careless slip. Prefer the earliest skill that explains the trouble.
2. **Focus:** 1 to 4 skills, weight 0.3 (gentle) to 1.2 (strong). Mix one gap with one thing he is close to finishing.
3. **Questions:** 6 to 12 fresh ones for the main focus skill, going from a picture-in-the-head step to the full skill. Vary the wording so he can't pattern-match. Use things from his interests. Check every answer twice by working it out.
4. **Lesson:** replace a lesson only if he had it and still misses. Two to four short steps, one idea each.
5. **New skill:** only if he needs something the map doesn't have.
6. **Hold** a skill only when it is frustrating him now.
7. **Level:** about three in four right is ideal. Above 90% means go harder; below 60% means step back.
8. **Essays, explore, words:** follow what he searched and read. Essay topics need two sides a child could honestly argue. If an essay is in the report, give one true compliment that quotes him and one next step; don't rewrite it.

Be honest in `forParent`: what you saw, what you changed, how sure you are, and one thing to try away from the screen. If there are fewer than about 30 math answers, say the evidence is thin and keep changes small.

## Format

One JSON object. Every field is optional except `forParent`. Anything that breaks these rules is dropped by the app.

```
{
  "forParent": "3 to 6 plain sentences.",
  "forTheo": "One warm, specific sentence (max 200 characters). No scores.",
  "focus": { "tt": 1.0, "est": 0.5 },
  "hold": ["col32"],
  "questions": {
    "tt": [
      { "q": "A stadium block has 30 rows of 20 seats. How many seats?", "answer": 600, "unit": "seats", "explain": "3 tens × 2 tens = 6 hundreds. That is 600." },
      { "q": "Which is the same as 40 × 30?", "options": ["12 hundreds", "12 tens", "7 tens"], "answer": 0, "explain": "Tens × tens makes hundreds." }
    ]
  },
  "lessons": { "tt": ["First short step.", "Second short step."] },
  "skills": [
    { "id": "c_money_change", "name": "Making change", "strand": "story", "kr": "", "pre": ["sub3"], "lesson": ["…"], "questions": [ at least 4, same shape as above ] }
  ],
  "essays": [ { "t": "Topic question", "a": "one side", "b": "other side" } ],
  "essayNotes": [ { "id": "essay id from the report", "good": "…", "fix": "…" } ],
  "explore": ["short search words, up to 8"],
  "words": [ { "word": "stubborn", "lang": "en", "ko": "고집이 센", "en": "not wanting to change your mind", "example": "The stubborn goat would not move." } ],
  "prior": {}
}
```

- Typed answers (`answer` without `options`) must be whole numbers from 0 up. With `options` (2 to 4, all different), `answer` is the position of the right one, counting from 0.
- Skill ids come from the report. New ones start with `c_`. Strands: tens, sense, addsub, mult, check, div, frac, shape, measure, story.
- `prior` (0.05 to 0.9 per skill id) is only for what is known from outside the app, such as a test. It changes only skills he hasn't tried here.
- Questions are in simple English; Korean is fine when the word is a school term.
