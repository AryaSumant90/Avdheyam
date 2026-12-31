import agent from "../api/agent.js";
import test from "node:test";
import assert from "node:assert/strict";
import { createHmac, randomBytes } from "node:crypto";
import { MongoClient, ObjectId } from "mongodb";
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
    const get = async (cookie, url) => {
      let status = 200;
      const result = await handler(
        { headers: { cookie }, method: "GET", url },
        {
          setHeader() {},
          status(value) {
            status = value;
            return this;
          },
          json(value) {
            return value;
          },
          end(value) {
            return value;
          },
        },
      );
      return { status, result };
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
    const originalQuestions = data.questions;
    data.questions = [
      originalQuestions[0],
      originalQuestions[0],
      { question: "Invalid" },
      originalQuestions[1],
    ];
    assert.equal((await generate(teacher)).questions.length, 2);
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
    const paymentFetch = t.mock.method(globalThis, "fetch", async (url, opts) => ({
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
    paymentFetch.mock.restore();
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
    const lockedPreview=(await lessons()).lectures[0];
    assert.equal(lockedPreview.locked,true);
    assert.equal(lockedPreview.videoUrl,undefined);
    await db
      .collection("users")
      .updateOne(
        { email: user.email },
        { $addToSet: { enrolledCourses: course.id.toString() } },
      );
    assert.equal((await lessons()).lectures[0].videoUrl, "https://example.org/video");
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
    const accessCourse = await call(teacher, "save", {
      kind: "courses",
      data: {
        title: "Optional pricing",
        level: "UG",
        description: "Pricing access test",
        subject: "Language",
        isPublished: true,
        price: "",
      },
    });
    const paidLecture = await call(teacher, "save", {
      kind: "lectures",
      data: {
        title: "Paid lecture",
        courseId: accessCourse.id,
        type: "video",
        videoUrl: "https://example.org/paid-video",
        price: 0,
      },
    });
    const paidPyq = await call(teacher, "save", {
      kind: "pyqs",
      data: {
        title: "Paid paper",
        category: "UG",
        year: 2025,
        pdf: Buffer.from("%PDF-paper").toString("base64"),
      },
    });
    const paidResource = await call(teacher, "save", {
      kind: "avResources",
      data: {
        title: "Paid notes",
        resourceType: "ebook",
        category: "UG",
        pdf: Buffer.from("%PDF-notes").toString("base64"),
        isPublished: true,
      },
    });
    for (const [itemKind, itemId] of [
      ["lectures", paidLecture.id],
      ["pyqs", paidPyq.id],
      ["avResources", paidResource.id],
    ]) {
      await call(teacher, "price", { kind: itemKind, id: itemId, price: 25 });
    }
    const catalog = await call("", "catalog");
    assert.equal(
      catalog.courses.find((o) => o._id === accessCourse.id).price,
      0,
    );
    await db.collection("users").updateOne(
      { email: user.email },
      { $addToSet: { enrolledCourses: new ObjectId(accessCourse.id) } },
    );
    assert.equal(catalog.pyqs.find((o) => o._id === paidPyq.id).fileUrl, undefined);
    const resourceCard = catalog.resources.find((o) => o._id === paidResource.id);
    assert.equal(resourceCard.fileUrl, undefined);
    assert.equal(resourceCard.price, 25);
    const coursePreview = await call(student, "open", {
      kind: "courses",
      id: accessCourse.id,
    });
    assert.equal(coursePreview.lectures[0].locked, true);
    assert.equal(coursePreview.lectures[0].videoUrl, undefined);
    await call(student, "open", { kind: "lectures", id: paidLecture.id }, 403);
    await call(student, "open", { kind: "pyqs", id: paidPyq.id }, 403);
    await call(
      student,
      "open",
      { kind: "avResources", id: paidResource.id },
      403,
    );
    const paidPaperPath = db
      .collection("pyqs")
      .findOne({ _id: new ObjectId(paidPyq.id) });
    const [paperRecord, resourceRecord] = await Promise.all([
      paidPaperPath,
      db.collection("avResources").findOne({ _id: new ObjectId(paidResource.id) }),
    ]);
    assert.equal((await get("", paperRecord.fileUrl)).status, 404);
    assert.equal((await get("", resourceRecord.fileUrl)).status, 404);
    let extraOrder = 0;
    const paymentsById = new Map();
    const paymentIdsByOrder = new Map();
    const extraPaymentFetch = t.mock.method(
      globalThis,
      "fetch",
      async (url, opts) => {
        if (opts.body) {
          const data = JSON.parse(opts.body);
          const orderId = "order_Extra" + ++extraOrder;
          const paymentId = "pay_Extra" + extraOrder;
          paymentIdsByOrder.set(orderId, paymentId);
          paymentsById.set(paymentId, {
            id: paymentId,
            order_id: orderId,
            amount: data.amount,
            currency: "INR",
            status: "captured",
          });
          return { ok: true, json: async () => ({ ...data, id: orderId }) };
        }
        const paymentId = new URL(url).pathname.split("/").pop();
        return { ok: true, json: async () => paymentsById.get(paymentId) };
      },
    );
    for (const [itemKind, itemId] of [
      ["lectures", paidLecture.id],
      ["pyqs", paidPyq.id],
      ["avResources", paidResource.id],
    ]) {
      const order = await call(student, "order", {
        kind: itemKind,
        id: itemId,
        expectedPaise: 2500,
      });
      const paymentId = paymentIdsByOrder.get(order.order_id);
      await call(student, "verify", {
        razorpay_order_id: order.order_id,
        razorpay_payment_id: paymentId,
        razorpay_signature: createHmac("sha256", process.env.KEY_SECRET)
          .update(order.order_id + "|" + paymentId)
          .digest("hex"),
      });
    }
    assert.equal(
      (await call(student, "open", { kind: "lectures", id: paidLecture.id }))
        .videoUrl,
      "https://example.org/paid-video",
    );
    assert.match((await call(student, "open", { kind: "pyqs", id: paidPyq.id })).fileUrl, /paper=/);
    assert.match(
      (await call(student, "open", { kind: "avResources", id: paidResource.id }))
        .fileUrl,
      /asset=/,
    );
    assert.equal((await get(student, paperRecord.fileUrl)).status, 200);
    assert.equal((await get(student, resourceRecord.fileUrl)).status, 200);
    extraPaymentFetch.mock.restore();
    await call(teacher, "logout");
    await call(teacher, "admin", {}, 401);
  },
);
