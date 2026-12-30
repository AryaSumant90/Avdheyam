import test from "node:test";
import assert from "node:assert/strict";
import handler from "../api/agent.js";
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
  assert.deepEqual((await handler(req, res)).questions, questions);
  questions[0].correct = 99;
  assert.equal(await handler(req, res), 502);
});
