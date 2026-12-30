import { createHmac, timingSafeEqual } from "node:crypto";
import { ensure, id, limit } from "./store.js";
import { ObjectId } from "mongodb";
export const items = {
  courses: ["enrolledCourses", "courseId"],
  quizzes: ["purchasedQuizzes", "quizId"],
};
export const owns = (u, kind, item) =>
  u?.[items[kind][0]]?.some((v) => String(v) === String(item._id));
export const cost = (kind, item) =>
  kind === "quizzes" && item.isPaid === false ? 0 : Number(item.price || 0);
async function razor(path, data) {
  const { KEY_ID, KEY_SECRET } = process.env;
  ensure(KEY_ID && KEY_SECRET, "Razorpay setup pending.", 503);
  const response = await fetch("https://api.razorpay.com/v1/" + path, {
    method: data ? "POST" : "GET",
    headers: {
      "Content-Type": "application/json",
      Authorization:
        "Basic " + Buffer.from(KEY_ID + ":" + KEY_SECRET).toString("base64"),
    },
    body: data ? JSON.stringify(data) : undefined,
    signal: AbortSignal.timeout(12000),
  });
  ensure(
    response.ok,
    "Razorpay could not confirm this request. Check purchases before retrying.",
    502,
  );
  return response.json();
}
export async function commerce(db, u, req, b) {
  await limit(db, req, "checkout", 30);
  const orders = db.collection("avOrders"),
    users = db.collection("users"),
    userId = u._id;
  if (b.action === "order") {
    const kind = b.kind;
    ensure(["courses", "quizzes"].includes(kind));
    const item = await db
      .collection(kind)
      .findOne({ _id: id(b.id), isPublished: true });
    ensure(item, "Unavailable.", 404);
    const amount = Math.round(cost(kind, item) * 100);
    ensure(!owns(u, kind, item), "Already unlocked.");
    ensure(Number.isSafeInteger(amount) && amount >= 0);
    if (!amount) {
      await users.updateOne(
        { _id: userId },
        { $addToSet: { [items[kind][0]]: item._id } },
      );
      return { free: true };
    }
    const receipt = new ObjectId().toString();
    const result = await razor("orders", {
      amount,
      currency: "INR",
      receipt,
      notes: { [items[kind][1]]: String(item._id), userId: String(userId) },
    });
    ensure(result.id && result.amount === amount && result.currency === "INR");
    await orders.insertOne({
      _id: result.id,
      userId,
      kind,
      itemId: item._id,
      title: item.title,
      amount,
      createdAt: new Date(),
      paid: false,
    });
    return {
      key: process.env.KEY_ID,
      order_id: result.id,
      amount,
      currency: "INR",
    };
  }
  const order = await orders.findOne({
    _id: String(b.razorpay_order_id),
    userId,
  });
  ensure(order, "Order not found.", 404);
  let payment;
  if (b.action === "verify") {
    const pid = b.razorpay_payment_id;
    ensure(typeof pid === "string" && /^pay_[a-zA-Z0-9]+$/.test(pid));
    const expected = createHmac("sha256", process.env.KEY_SECRET)
      .update(order._id + "|" + pid)
      .digest();
    const supplied = Buffer.from(String(b.razorpay_signature), "hex");
    ensure(
      expected.length === supplied.length &&
        timingSafeEqual(expected, supplied),
      "Payment signature invalid.",
      403,
    );
    payment = await razor("payments/" + pid);
    ensure(payment.id === pid);
  } else {
    payment = (await razor("orders/" + order._id + "/payments")).items?.find(
      (p) => p.status === "captured",
    );
  }
  ensure(
    payment?.status === "captured" &&
      payment.order_id === order._id &&
      payment.amount === order.amount &&
      payment.currency === "INR",
    "No matching captured payment yet. Check again in Purchases.",
    409,
  );
  const [field, key] = items[order.kind];
  await db
    .collection("payments")
    .updateOne(
      { _id: order._id },
      {
        $setOnInsert: {
          userId,
          name: u.name,
          email: u.email,
          [key]: order.itemId,
          amount: order.amount,
          orderId: order._id,
          paymentId: payment.id,
          createdAt: new Date(),
        },
      },
      { upsert: true },
    );
  await users.updateOne(
    { _id: userId },
    { $addToSet: { [field]: order.itemId } },
  );
  await orders.updateOne({ _id: order._id }, { $set: { paid: true } });
  return { paid: true };
}
