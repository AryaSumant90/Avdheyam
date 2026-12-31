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
