import { MongoClient, ObjectId } from "mongodb";
import { createHash, randomBytes } from "node:crypto";
let pool,
  retryAt = 0;
export function ensure(ok, message = "Invalid request", status = 400) {
  if (!ok)
    throw Object.assign(new Error(message), {
      statusCode: status,
      publicMessage: message,
    });
}
export const id = (v) => {
  ensure(typeof v === "string" && /^[a-f0-9]{24}$/i.test(v), "Invalid record");
  return new ObjectId(v);
};
export const hash = (t) => createHash("sha256").update(t).digest("hex");
export const token = () => randomBytes(32).toString("hex");
export const raw = (req) =>
  req.headers.cookie?.match(/(?:^|; *)avsession=([a-f0-9]{64})(?:;|$)/)?.[1];
export async function database() {
  ensure(
    process.env.MONGODB_URI,
    "Database setup pending. The free learning library is available.",
    503,
  );
  ensure(Date.now() >= retryAt, "Database temporarily unavailable.", 503);
  if (!pool)
    pool = (async () => {
      const client = await new MongoClient(process.env.MONGODB_URI, {
        maxPoolSize: 8,
        maxIdleTimeMS: 30000,
        waitQueueTimeoutMS: 5000,
        serverSelectionTimeoutMS: 6000,
      }).connect();
      const db = client.db();
      await Promise.all([
        db
          .collection("avSessions")
          .createIndex({ expires: 1 }, { expireAfterSeconds: 0 }),
        db.collection("users").createIndex({ email: 1 }, { unique: true }),
        db
          .collection("avLimits")
          .createIndex({ expires: 1 }, { expireAfterSeconds: 0 }),
      ]);
      return db;
    })().catch((e) => {
      retryAt = Date.now() + 15000;
      pool = null;
      throw e;
    });
  return pool;
}
export async function current(req) {
  const t = raw(req);
  if (!t) return null;
  const db = await database();
  const s = await db
    .collection("avSessions")
    .findOne({ _id: hash(t), expires: { $gt: new Date() } });
  if (!s) return null;
  const u = await db.collection("users").findOne(
    { _id: s.userId },
    {
      projection: {
        name: 1,
        email: 1,
        role: 1,
        enrolledCourses: 1,
        purchasedQuizzes: 1,
        purchasedLectures: 1,
        purchasedPyqs: 1,
        purchasedResources: 1,
      },
    },
  );
  return configuredRole(u);
}
export function configuredRole(u) {
  if (u && process.env.ADMIN_EMAIL) {
    const owner = isAdminEmail(u.email);
    if (owner) u.role = "admin";
    else if (u.role === "admin") u.role = "student";
  } else if (u && process.env.ADMIN_USER_ID === String(u._id)) {
    u.role = "admin";
  }
  return u;
}
export const staff = (u) => ["admin", "teacher"].includes(u?.role);
export async function limit(db, req, action, max, byUser = false) {
  const now = Date.now();
  const key = hash(
    [
      byUser ? "account" : req.headers["x-real-ip"] || "local",
      action,
      Math.floor(now / 600000),
    ].join(":"),
  );
  const row = await db.collection("avLimits").findOneAndUpdate(
    { _id: key },
    {
      $inc: { count: 1 },
      $setOnInsert: { expires: new Date(now + 1200000) },
    },
    { upsert: true, returnDocument: "after" },
  );
  ensure(
    row.count <= max,
    "Too many requests. Please try again in 10 minutes.",
    429,
  );
}
export async function disconnect() {
  if (pool) await (await pool).client.close();
  pool = null;
}

export function isAdminEmail(email) {
  return (
    !!email &&
    (process.env.ADMIN_EMAIL || "")
      .split(",")
      .some((v) => v.trim().toLowerCase() === email.trim().toLowerCase())
  );
}
