import agent from "../api/agent.js";
import test from "node:test";
import assert from "node:assert/strict";
import { createHmac, randomBytes } from "node:crypto";
import { MongoClient } from "mongodb";
import handler from "../api/portal.js";
import { bank, courses } from "../src/content.js";
test(
  "Staff publishing and checkout on a temporary localhost database",
  { skip: !process.env.LOCAL_TEST_PORT },
  async (t) => {
    const port = Number(process.env.LOCAL_TEST_PORT);
    const uri =
      "mongodb://127.0.0.1:" +
      port +
      "/avtest_" +
      randomBytes(8).toString("hex");
    process.env.MONGODB_URI = uri;
    process.env.KEY_ID = "local-test";
    process.env.KEY_SECRET = "local-fixture";
    const client = await new MongoClient(uri).connect();
    const db = client.db();
    t.after(async () => {
      await db.dropDatabase();
      await client.close();
      const { disconnect } = await import("../server/store.js");
      await disconnect();
    });
    const call = async (cookie, action, args = {}, expected = 200) => {
      let status = 200;
      const headers = {};
      const result = await handler(
        {
          headers: { cookie, "content-type": "application/json" },
          method: "POST",
          body: { action, ...args },
        },
        {
          setHeader(k, v) {
            headers[k] = v;
          },
          status(v) {
            status = v;
            return this;
          },
          json(x) {
            return JSON.parse(JSON.stringify(x));
          },
        },
      );
      assert.equal(status, expected, JSON.stringify(result));
      return { ...result, cookie: headers["Set-Cookie"]?.split(";")[0] };
    };
    const user = {
      name: "Student",
      email: "student@example.invalid",
      password: "local-test-123",
    };
    const admin = {
      ...user,
      name: "Faculty",
      email: "faculty@example.invalid",
    };
    const student = (await call("", "signup", { ...user, role: "admin" }))
      .cookie;
    await call(student, "admin", {}, 403);
    await call("", "signup", admin);
    await db
      .collection("users")
      .updateOne({ email: admin.email }, { $set: { role: "admin" } });
    const teacher = (await call("", "login", admin)).cookie;
    const kind = "quizzes",
      data = {
        title: "Practice",
        category: "UG",
        duration: 10,
        questions: bank(courses[0].lessons, 5),
        price: 125,
        isPublished: false,
      };
    await call(student, "save", { kind, data }, 403);
    process.env.GROQ_API_KEY = "mock";
    process.env.ADMIN_EMAIL = admin.email;
    const models = [];
    const fake = t.mock.method(globalThis, "fetch", async (_, opts) => {
      models.push(JSON.parse(opts.body).model);
      if (models.length < 4)
        return {
          ok: false,
          status: 429,
          headers: new Headers({ "retry-after": "2" }),
        };
      return {
        ok: true,
        json: async () => ({
          choices: [
            {
              message: {
                content: JSON.stringify({ questions: data.questions }),
              },
            },
          ],
        }),
      };
    });
    const generate = (cookie) =>
      agent(
        {
          method: "POST",
          headers: { cookie, "content-type": "application/json" },
          body: {
            mode: "quiz",
            topic: "sandhi",
            count: 5,
            level: "Beginner",
            language: "Hindi",
          },
        },
        {
          setHeader() {},
          status(s) {
            return { json: () => s };
          },
          json: (x) => x,
        },
      );
    assert.equal(await generate(student), 403);
    assert.equal((await generate(teacher)).questions.length, 5);
    assert.equal(new Set(models).size, 4);
    fake.mock.restore();
    data.questions = bank(
      courses.flatMap((c) => c.lessons),
      100,
    );
    const { id } = await call(teacher, "save", { kind, data });
    assert.equal((await call("", "catalog")).quizzes.length, 0);
    await call(teacher, "visibility", { kind, id, publish: true });
    await call(student, "price", { kind, id, price: 0 }, 403);
    await call(teacher, "price", { kind, id, price: 1.001 }, 400);
    await call(teacher, "price", { kind, id, price: 0 });
    assert.equal((await call("", "catalog")).quizzes[0].isPaid, false);
    await call(teacher, "price", { kind, id, price: 125 });
    await call(student, "order", { kind, id, expectedPaise: 100 }, 409);
    assert.equal((await call("", "catalog")).quizzes[0].questions, undefined);
    await call(student, "open", { kind, id }, 403);
    const order = "order_Local01",
      pid = "pay_Local01";
    let capture = false;
    t.mock.method(globalThis, "fetch", async (url, opts) => ({
      ok: true,
      json: async () =>
        opts.body
          ? { ...JSON.parse(opts.body), id: order }
          : {
              id: pid,
              order_id: order,
              currency: "INR",
              amount: 12500,
              status: capture ? "captured" : "authorized",
            },
    }));
    const checkout = await call(student, "order", { id, kind, amount: 1 });
    assert.equal(checkout.amount, 12500);
    const result = {
      razorpay_order_id: order,
      razorpay_payment_id: pid,
      razorpay_signature: createHmac("sha256", process.env.KEY_SECRET)
        .update(order + "|" + pid)
        .digest("hex"),
    };
    await call(teacher, "verify", result, 404);
    await call(student, "verify", { ...result, razorpay_signature: "00" }, 403);
    await call(student, "verify", result, 409);
    capture = true;
    await call(student, "verify", result);
    await call(student, "verify", result);
    assert.equal((await call(student, "receipts")).payments.length, 1);
    assert.equal(
      (await call(student, "open", { id, kind })).questions.length,
      100,
    );
    const course = await call(teacher, "save", {
      kind: "courses",
      data: {
        title: "Grammar",
        level: "UG",
        description: "Introduction",
        subject: "Language",
        isPublished: true,
        price: 100,
      },
    });
    await call(teacher, "save", {
      kind: "lectures",
      data: {
        title: "Lesson",
        courseId: course.id,
        type: "video",
        videoUrl: "https://example.org/video",
      },
    });
    const slideOrder = ["lesson-2", course.id];
    for (const action of ["featuredAdmin", "featuredOrder", "featuredBanner"]) {
      await call(student, action, { order: slideOrder }, 403);
    }
    await call(
      teacher,
      "featuredOrder",
      { order: ["lesson-0", "lesson-0"] },
      400,
    );
    await call(teacher, "featuredOrder", { order: ["invalid"] }, 400);
    await call(teacher, "featuredOrder", { order: slideOrder });
    const key = course.id;
    await call(teacher, "featuredBanner", { key, image: "dGVzdA==" }, 400);
    const image =
      "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=";
    const { path } = await call(teacher, "featuredBanner", { key, image });
    assert.match(path, /asset=[0-9a-f]{24}$/);
    assert.deepEqual((await call("", "catalog")).featured, {
      order: slideOrder,
      banners: { [key]: path },
    });
    await call(teacher, "visibility", {
      kind: "courses",
      id: key,
      publish: false,
    });
    assert.deepEqual((await call("", "catalog")).featured, {
      order: ["lesson-2"],
      banners: {},
    });
    await call(teacher, "featuredOrder", { order: slideOrder }, 400);
    await call(teacher, "visibility", {
      kind: "courses",
      id: key,
      publish: true,
    });
    await call(teacher, "featuredOrder", { order: [] });
    assert.deepEqual((await call("", "catalog")).featured, {
      order: [],
      banners: {},
    });
    assert.equal((await call(teacher, "featuredAdmin")).banners[key], path);
    await call(teacher, "featuredBanner", { key, remove: true });
    assert.equal(await db.collection("avUploads").countDocuments({}), 0);
    const lessons = () =>
      call(student, "open", { id: course.id, kind: "courses" });
    assert.equal((await lessons()).lectures.length, 0);
    await db
      .collection("users")
      .updateOne(
        { email: user.email },
        { $addToSet: { enrolledCourses: course.id.toString() } },
      );
    assert.equal((await lessons()).lectures.length, 1);
    const batch = await Promise.all(
      Array.from({ length: 1000 }, () => call("", "catalog")),
    );
    assert.ok(
      batch.every(
        (r) =>
          r.quizzes.length === 1 &&
          r.courses.length === 1 &&
          !r.quizzes[0].questions,
      ),
    );
    await call(teacher, "logout");
    await call(teacher, "admin", {}, 401);
  },
);
