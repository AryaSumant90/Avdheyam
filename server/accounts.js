import bcrypt from "bcryptjs";
import { OAuth2Client } from "google-auth-library";
import nodemailer from "nodemailer";
import { ensure, token, hash, raw, limit, isAdminEmail } from "./store.js";
export async function account(db, req, res, b) {
  const env = process.env,
    users = db.collection("users"),
    sessions = db.collection("avSessions");
  const cookie = (t) =>
    res.setHeader(
      "Set-Cookie",
      "avsession=" +
        t +
        "; Path=/; Max-Age=" +
        (t ? 604800 : 0) +
        "; HttpOnly; SameSite=Lax" +
        (env.VERCEL || req.headers["x-forwarded-proto"] === "https"
          ? "; Secure"
          : ""),
    );
  const logout = async () => {
    if (raw(req)) await sessions.deleteOne({ _id: hash(raw(req)) });
    cookie("");
  };
  const a = b.action;
  if (a === "logout") {
    await logout();
    return {};
  }
  await limit(db, req, a, a === "forgot" ? 3 : 18);
  let email = typeof b.email === "string" ? b.email.trim().toLowerCase() : "",
    name = String(b.name || "").trim(),
    password = b.password;
  if (a === "google") {
    ensure(
      env.GOOGLE_CLIENT_ID && typeof b.credential === "string",
      "Google sign-in unavailable",
    );
    let profile;
    try {
      profile = (
        await new OAuth2Client().verifyIdToken({
          idToken: b.credential,
          audience: env.GOOGLE_CLIENT_ID,
        })
      ).getPayload();
    } catch {}
    ensure(profile?.email_verified, "Verify your Google account first.", 403);
    email = profile.email.toLowerCase();
    name = profile.name || email.split("@")[0];
  }
  if (["signup", "reset", "login"].includes(a))
    ensure(
      typeof password === "string" &&
        password.length > 0 &&
        Buffer.byteLength(password) <= 72 &&
        (a === "login" || password.length >= 8),
      "Password must be at least 8 characters and at most 72 bytes.",
    );
  if (a === "reset") {
    ensure(
      typeof b.token === "string" && b.token.length === 64,
      "Invalid reset link.",
    );
    const u = await users.findOneAndUpdate(
      { avReset: hash(b.token), avExpiry: { $gt: new Date() } },
      {
        $set: { password: await bcrypt.hash(password, 12) },
        $unset: { avReset: 1, avExpiry: 1 },
      },
    );
    ensure(u, "Expired or invalid link.");
    await sessions.deleteMany({ userId: u._id });
    return {};
  }
  ensure(
    email.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email),
    "Enter a valid email address.",
  );
  let user = await users.findOne({ email });
  if (a === "forgot") {
    ensure(
      env.SMTP_HOST && env.SMTP_USER && env.SMTP_PASSWORD,
      "Email setup pending.",
      503,
    );
    if (user) {
      const secret = token();
      await users.updateOne(
        { _id: user._id },
        {
          $set: {
            avReset: hash(secret),
            avExpiry: new Date(Date.now() + 1800000),
          },
        },
      );
      const port = Number(env.SMTP_PORT || 587);
      await nodemailer
        .createTransport({
          host: env.SMTP_HOST,
          port,
          secure: port === 465,
          auth: { user: env.SMTP_USER, pass: env.SMTP_PASSWORD },
        })
        .sendMail({
          from: env.FROM_EMAIL || env.SMTP_USER,
          to: email,
          subject: "Reset your Avdheyam password",
          text:
            "Open this link within 30 minutes to reset your password. " +
            (env.APP_URL || "https://avdheyam-sanskrit.vercel.app") +
            "/#reset=" +
            secret,
        });
    }
    return {};
  }
  if (a === "signup" || (a === "google" && !user)) {
    ensure(
      a !== "signup" || !isAdminEmail(email),
      "Use Google sign-in for this address.",
      403,
    );
    ensure(!user, "Account already exists. Log in instead.", 409);
    ensure(name && name.length <= 60, "Enter your full name.");
    const fields = {
      name,
      email,
      role: "student",
      provider: a === "google" ? "google" : "credentials",
      enrolledCourses: [],
      purchasedQuizzes: [],
      purchasedLectures: [],
      purchasedPyqs: [],
      purchasedResources: [],
      createdAt: new Date(),
      updatedAt: new Date(),
    };
    if (a === "signup") fields.password = await bcrypt.hash(password, 12);
    const result = await users.insertOne(fields);
    user = { _id: result.insertedId };
  } else if (a === "login") {
    ensure(
      user?.password && (await bcrypt.compare(password, user.password)),
      "Email or password incorrect.",
      401,
    );
  }
  ensure(user, "Login failed", 401);
  await logout();
  const secret = token();
  await sessions.insertOne({
    _id: hash(secret),
    userId: user._id,
    expires: new Date(Date.now() + 604800000),
  });
  cookie(secret);
  return {};
}
