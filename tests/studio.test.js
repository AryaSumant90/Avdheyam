import test from "node:test";
import assert from "node:assert/strict";
import handler, { notesWithinLimit } from "../api/agent.js";
import { bank, courses } from "../src/content.js";
test("question bank", () => {
  for (const c of courses) {
    const a = bank(c.lessons, 15);
    assert.equal(a.length, 15);
    for (const q of a) {
      assert.equal(new Set(q.options).size, 4);
      assert.ok(q.why.includes(q.options[q.correct]));
    }
  }
});
test("quiz source notes allow 100,000 characters without widening Ask Guru's limit", () => {
  assert.equal(notesWithinLimit("x".repeat(100000), true), true);
  assert.equal(notesWithinLimit("x".repeat(100001), true), false);
  assert.equal(notesWithinLimit("x".repeat(12000), false), true);
  assert.equal(notesWithinLimit("x".repeat(12001), false), false);
});
test("mock provider, validation and access code", async (t) => {
  process.env.OPENROUTER_API_KEY = "mock";
  process.env.STUDIO_CODE = "code";
  const questions = bank(courses[0].lessons, 5);
  t.mock.method(globalThis, "fetch", async () => ({
    ok: true,
    json: async () => ({
      choices: [
        { message: { content: JSON.stringify({ title: "Mock", questions }) } },
      ],
    }),
  }));
  const req = {
    headers: { "content-type": "application/json" },
    method: "POST",
    body: {
      topic: "sandhi",
      count: 5,
      level: "Advanced",
      language: "Hindi",
      mode: "quiz",
    },
  };
  const res = {
    setHeader() {},
    json: (x) => x,
    status(s) {
      return { json: () => s };
    },
  };
  assert.equal(await handler(req, res), 403);
  req.body.code = "code";
  assert.equal(await handler(req, res), 403);
});
import { buildQuiz } from "../src/quizBatch.js";
test("100-question mixed bank and resumable AI batches with duplicate filtering", async () => {
  const all = bank(
    courses.flatMap((c) => c.lessons),
    100,
  );
  assert.equal(new Set(all.map((q) => q.question)).size, 100);
  let partial,
    attempts = 0;
  const request = async ({ previous, count }) => {
    attempts++;
    if (attempts === 3) throw Error("rate limited");
    const i = previous.length - (attempts === 2 ? 1 : 0);
    return { title: "Test", questions: all.slice(i, i + count) };
  };
  const run = () =>
    buildQuiz({ count: 100 }, request, (x) => (partial = x), partial);
  await assert.rejects(run, /rate limited/);
  assert.equal(partial.questions.length, 19);
  const result = await run();
  assert.deepEqual(result.questions, all);
});

import { readPaper } from "../src/paper.js";
test("keyed paper import keeps numbering and skips ambiguous answers", () => {
  const paper = readPaper(
    "1. एकम् (a) A (b) B (c) C (d) D Answer: (c) 2. Missing (a) A (b) B (c) C (d) D\n3 . त्रीणि (a) A (b) B (c) C (d) D ExamBharo exambharo.com · previous papers Page 1 of 2\nउत्तर: (b) 4. Duplicate (a) A (b) A (c) C (d) D Answer: (d)",
  );
  assert.deepEqual(paper.skipped, [2, 4]);
  assert.deepEqual(
    paper.questions.map((q) => [q.sourceNumber, q.correct, q.options[3]]),
    [
      [1, 2, "D"],
      [3, 1, "D"],
    ],
  );
});
test("long Sanskrit notes use bounded excerpts and recover partial batches", async () => {
  const notes = "START" + "अ".repeat(99992) + "END";
  const calls = [];
  let n = 0;
  const result = await buildQuiz(
    { notes, count: 100, language: "Sanskrit" },
    async (b) => {
      calls.push(b);
      if (calls.length === 1)
        throw Object.assign(Error("timeout"), { status: 504 });
      return {
        title: "Test",
        questions: Array.from(
          { length: calls.length === 2 ? 2 : b.count },
          () => ({ question: "Question number " + ++n }),
        ),
      };
    },
    () => {},
  );
  assert.equal(result.questions.length, 100);
  assert.ok(calls[0].notes.startsWith("START"));
  assert.ok(calls.at(-1).notes.endsWith("END"));
  assert.equal(calls[1].count, 3);
  assert.ok(
    calls.every(
      (c) => c.count <= 5 && c.notes.length <= 3000 && c.previous.length <= 8,
    ),
  );
});
test("125-question option, separate answer key and contradictory answers", async () => {
  const { sizes } = await import("../src/quizBatch.js");
  assert.equal(Math.max(...sizes), 125);
  const { questions, skipped } = readPaper(
    "Q1. One? A. first B. second C. third D. fourth Q2. Two? (a) red (b) green (c) blue (d) white Answer: (d)\nAnswer Key: 1-B 2-C",
  );
  assert.equal(questions.length, 1);
  assert.equal(questions[0].correct, 1);
  assert.deepEqual(skipped, [2]);
  let i = 0;
  const result = await buildQuiz(
    { count: 125, language: "Sanskrit", notes: "नमः".repeat(9000) },
    async ({ count, total }) => {
      assert.equal(total, 125);
      return {
        questions: Array.from({ length: count }, () => ({
          question: "Test " + ++i,
        })),
      };
    },
    () => {},
  );
  assert.equal(result.questions.length, 125);
});
