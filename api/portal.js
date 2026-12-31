import { courses as builtIns } from "../src/content.js";
import { ObjectId } from "mongodb";
import { database, current, ensure, id, staff } from "../server/store.js";
import { account } from "../server/accounts.js";
import {
  commerce,
  owns,
  cost,
  checkedPrice,
  checkoutEnabled,
} from "../server/commerce.js";
const str = (v, n = 200, optional = false) => {
  ensure(
    typeof v === "string" && v.length <= n && (optional || v.trim()),
    "Check the length of your fields.",
  );
  return v.trim();
};
const url = (v) => {
  if (!v) return "";
  ensure(
    typeof v === "string" && /^https:\/\//i.test(v) && v.length < 2048,
    "Enter a secure HTTPS link.",
  );
  return v;
};
const assetPattern = /^\/api\/portal\?asset=[a-f0-9]{24}$/;
async function uploadAsset(db, encoded, type) {
  const maxBytes = type === "pdf" ? 3000000 : 1500000;
  ensure(typeof encoded === "string" && encoded.length <= Math.ceil(maxBytes / 3) * 4, type === "pdf" ? "PDF must be 3 MB or smaller." : "Image must be 1.5 MB or smaller.");
  const bytes = Buffer.from(encoded, "base64");
  ensure(bytes.length > 0 && bytes.length <= maxBytes, "Invalid file size.");
  const mime = type === "pdf"
    ? bytes.subarray(0,5).toString() === "%PDF-" ? "application/pdf" : ""
    : bytes.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10])) ? "image/png"
      : bytes.subarray(0,3).equals(Buffer.from([255,216,255])) ? "image/jpeg"
      : bytes.subarray(0,4).toString() === "RIFF" && bytes.subarray(8,12).toString() === "WEBP" ? "image/webp" : "";
  ensure(mime, type === "pdf" ? "Select a valid PDF." : "Select a valid JPG, PNG or WebP image.");
  const result = await db.collection("avUploads").insertOne({ bytes, mime, createdAt: new Date() });
  return "/api/portal?asset=" + result.insertedId;
}
async function keepAsset(collection, recordId, field, value) {
  ensure(recordId && await collection.findOne({ _id: id(recordId), [field]: value }, { projection: { _id: 1 } }), "Upload the file again.");
  return value;
}
const levels = ["UG", "PG", "UGC_NET", "TGT", "PGT", "DSSSB", "GATE", "ASSISTANT_PROFESSOR"];
async function save(db, user, b) {
  const { kind, data: d } = b;
  ensure(["courses", "quizzes", "pyqs", "lectures", "avResources"].includes(kind) && d);
  const collection = db.collection(kind);
  const doc = {
    title: str(d.title),
    price: checkedPrice(d.price === "" || d.price == null ? 0 : d.price),
    updatedAt: new Date(),
  };
  if (kind === "courses" || kind === "quizzes") {
    doc.isPublished = d.isPublished === true;
  }
  if (kind === "avResources") {
    ensure(["video", "ebook", "syllabus"].includes(d.resourceType), "Choose a resource type.");
    ensure([...levels, "General"].includes(d.category), "Choose a category.");
    let fileUrl;
    if (d.resourceType !== "video" && d.pdf) fileUrl = await uploadAsset(db, d.pdf, "pdf");
    else if (d.resourceType !== "video" && assetPattern.test(d.fileUrl)) fileUrl = await keepAsset(collection, b.id, "fileUrl", d.fileUrl);
    else fileUrl = url(d.fileUrl);
    ensure(fileUrl, d.resourceType === "video" ? "Enter a public video link." : "Upload a PDF or enter a public HTTPS link.");
    Object.assign(doc, {
      resourceType: d.resourceType,
      category: d.category,
      description: str(d.description || "", 5000, true),
      fileUrl,
      isPublished: d.isPublished === true,
    });
  }
  if (kind === "courses") {
    ensure(levels.includes(d.level));
    Object.assign(doc, {
      description: str(d.description, 5000),
      level: d.level,
      subject: str(d.subject),
      thumbnail: d.thumbnailData ? await uploadAsset(db, d.thumbnailData, "image") : assetPattern.test(d.thumbnail) ? await keepAsset(collection, b.id, "thumbnail", d.thumbnail) : url(d.thumbnail),
    });
  }
  if (kind === "quizzes") {
    ensure(
      [...levels, "General"].includes(d.category) &&
        Number.isInteger(d.duration) &&
        d.duration > 0 &&
        d.duration <= 360,
      "Check category and duration.",
    );
    ensure(
      Array.isArray(d.questions) &&
        d.questions.length > 0 &&
        d.questions.length <= 150,
      "Use between 1 and 150 questions.",
    );
    Object.assign(doc, {
      category: d.category,
      duration: d.duration,
      isPaid: d.price > 0,
      questions: d.questions.map((q) => {
        ensure(
          Array.isArray(q.options) &&
            q.options.length === 4 &&
            Number.isInteger(q.correct) &&
            q.correct >= 0 &&
            q.correct < 4,
          "Check every answer.",
        );
        const options = q.options.map((v) => str(v, 1000));
        ensure(new Set(options).size === 4, "Answers must be distinct.");
        return {
          _id: new ObjectId(),
          topic: str(q.topic || "", 100, true),
          questionText: str(q.question, 3000),
          options,
          correctOption: q.correct,
          explanation: str(q.why || "", 3000, true),
        };
      }),
    });
  }
  if (kind === "lectures" || (kind === "quizzes" && d.courseId)) {
    doc.courseId = id(d.courseId);
    ensure(
      await db.collection("courses").findOne({ _id: doc.courseId }),
      "Choose a course.",
    );
  } else if (kind === "quizzes") doc.courseId = null;
  if (kind === "lectures") {
    ensure(["video", "live"].includes(d.type));
    const scheduledAt = d.type === "live" && d.scheduledAt ? new Date(d.scheduledAt) : null;
    ensure(!scheduledAt || Number.isFinite(scheduledAt.valueOf()), "Enter a valid class time.");
    Object.assign(doc, {
      type: d.type,
      videoUrl: url(d.videoUrl),
      meetUrl: url(d.meetUrl),
      scheduledAt,
      notesUrl: url(d.notesUrl),
      description: str(d.description || "", 5000, true),
      order: Number(d.order) || 0,
      isFree: !!d.isFree,
    });
    if (d.type === "live") ensure(doc.meetUrl, "Enter a meeting link.");
    ensure(
      doc.videoUrl || doc.meetUrl || doc.notesUrl,
      "Add at least one lecture link.",
    );
  }
  if (kind === "pyqs") {
    ensure(
      levels.includes(d.category) &&
        Number.isInteger(d.year) &&
        d.year >= 1900 &&
        d.year <= 2100,
      "Check category and year.",
    );
    Object.assign(doc, {
      category: d.category,
      year: d.year,
      description: str(d.description || "", 5000, true),
    });
    if (d.pdf) {
      ensure(
        typeof d.pdf === "string" && d.pdf.length <= 4000000,
        "PDF must be 3 MB or smaller.",
      );
      const bytes = Buffer.from(d.pdf, "base64");
      ensure(
        bytes.subarray(0, 5).toString() === "%PDF-",
        "Select a valid PDF.",
      );
      const file = await db
        .collection("avPapers")
        .insertOne({ bytes, createdAt: new Date() });
      doc.fileUrl = "/api/portal?paper=" + file.insertedId;
    } else if (
      !b.id ||
      !/^\/api\/portal\?paper=[a-f0-9]{24}$/.test(d.fileUrl)
    ) {
      doc.fileUrl = url(d.fileUrl);
      ensure(doc.fileUrl, "Enter a PDF link or upload a file.");
    }
  }
  if (b.id) {
    const result = await collection.updateOne({ _id: id(b.id) }, { $set: doc });
    ensure(result.matchedCount, "Record unavailable.", 404);
    return { id: b.id };
  }
  const r = await collection.insertOne({
    ...doc,
    createdBy: user._id,
    createdAt: new Date(),
  });
  return { id: r.insertedId };
}
const builtinKeys = builtIns.map((c) => "lesson-" + c.i);
async function featured(db, courses, includeHidden = false) {
  const settings = await db
    .collection("avSettings")
    .findOne({ _id: "featured" });
  const available = new Set([
    ...courses.map((c) => String(c._id)),
    ...builtinKeys,
  ]);
  const order = (settings?.order ?? [...available]).filter((key) =>
    available.has(key),
  );
  const visible = includeHidden ? available : new Set(order);
  const banners = Object.fromEntries(
    Object.entries(settings?.banners ?? {}).filter(([key]) => visible.has(key)),
  );
  return { order, banners };
}
async function editFeatured(db, b) {
  const settings = db.collection("avSettings");
  const courses = await db
    .collection("courses")
    .find(
      { isPublished: true },
      { projection: { title: 1, thumbnail: 1, level: 1, price: 1 } },
    )
    .sort({ createdAt: -1 })
    .toArray();
  const valid = new Set([...courses.map((c) => String(c._id)), ...builtinKeys]);
  if (b.action === "featuredAdmin")
    return { courses, ...(await featured(db, courses, true)) };
  if (b.action === "featuredOrder") {
    ensure(
      Array.isArray(b.order) &&
        b.order.length === new Set(b.order).size &&
        b.order.every((key) => valid.has(key)),
      "Choose published courses only. Refresh and retry.",
    );
    await settings.updateOne(
      { _id: "featured" },
      { $set: { order: b.order } },
      { upsert: true },
    );
    return { order: b.order };
  }
  ensure(valid.has(b.key), "Choose a published course.");
  const field = "banners." + b.key;
  const path =
    b.remove === true ? null : await uploadAsset(db, b.image, "image");
  const previous = await settings.findOneAndUpdate(
    { _id: "featured" },
    path ? { $set: { [field]: path } } : { $unset: { [field]: 1 } },
    { upsert: true, returnDocument: "before", includeResultMetadata: false },
  );
  const old = previous?.banners?.[b.key];
  if (old && assetPattern.test(old))
    await db.collection("avUploads").deleteOne({ _id: id(old.split("=")[1]) });
  return { path };
}
async function readCatalog(db) {
  const [courses, quizzes, allPyqs] = await Promise.all(
    ["courses", "quizzes", "pyqs"].map((kind) =>
      db
        .collection(kind)
        .find(kind === "pyqs" ? {} : { isPublished: true }, {
          projection: { questions: 0 },
        })
        .sort(kind === "pyqs" ? { year: -1 } : { createdAt: -1 })
        .toArray(),
    ),
  );
  const publishedIds = courses.map((o) => o._id);
  const [allResources, liveCourseIds, lectures] = await Promise.all([
    db.collection("avResources").find({ isPublished: true }, {
      projection: { title: 1, description: 1, category: 1, resourceType: 1, fileUrl: 1, price: 1 },
    }).sort({ createdAt: -1 }).toArray(),
    db.collection("lectures").distinct("courseId", {
      courseId: { $in: publishedIds }, type: "live",
    }),
    db.collection("lectures").find({
      courseId: { $in: publishedIds },
      videoUrl: { $type: "string", $ne: "" },
    }, { projection: { title: 1, description: 1, courseId: 1, videoUrl: 1, price: 1, isFree: 1 } }).toArray(),
  ]);
  const courseMap = new Map(courses.map((o) => [String(o._id), o]));
  const pyqs = allPyqs.map((o) => {
    if (cost("pyqs", o) === 0) return o;
    const { fileUrl, ...item } = o;
    return item;
  });
  const resources = allResources.map((o) => {
    if (cost("avResources", o) === 0) return o;
    const { fileUrl, ...item } = o;
    return item;
  });
  return {
    courses, quizzes, pyqs,
    featured: await featured(db,courses),
    liveCourseIds: liveCourseIds.map(String),
    resources: [...resources, ...lectures.filter((l) =>
      cost("lectures", l) === 0 &&
      (l.isFree || cost("courses", courseMap.get(String(l.courseId))) === 0),
    ).map((l) => ({
      _id: "lecture-" + l._id,
      itemKind: "lectures",
      itemId: l._id,
      courseId: l.courseId,
      resourceType: "video",
      title: l.title,
      description: l.description,
      category: courseMap.get(String(l.courseId))?.level,
      fileUrl: l.videoUrl,
      price: 0,
    }))],
  };
}

let cached,
  expires = 0;
function catalogFor(db) {
  if (!cached || Date.now() > expires) {
    expires = Date.now() + 2000;
    cached = readCatalog(db).catch((err) => {
      cached = null;
      throw err;
    });
  }
  return cached;
}
export default async function handler(req, res) {
  res.setHeader("Cache-Control", "private, no-store");
  try {
    if (req.method === "GET") {
      const params = new URL(req.url, "https://local.invalid").searchParams;
      const asset = params.get("asset");
      if (asset) {
        const assetId = id(asset);
        const db = await database();
        const path = "/api/portal?asset=" + asset;
        const user = await current(req);
        const resource = await db
          .collection("avResources")
          .findOne({ fileUrl: path, isPublished: true });
        const thumbnail = await db
          .collection("courses")
          .findOne(
            { thumbnail: path, isPublished: true },
            { projection: { _id: 1 } },
          );
        let visible =
          staff(user) ||
          !!thumbnail ||
          (!!resource &&
            (cost("avResources", resource) === 0 ||
              owns(user, "avResources", resource)));
        if (!visible) {
          const config = await db
            .collection("avSettings")
            .findOne({ _id: "featured" });
          const key = Object.keys(config?.banners || {}).find(
            (k) => config.banners[k] === path,
          );
          if (key && (!config.order || config.order.includes(key)))
            visible =
              builtinKeys.includes(key) ||
              !!(await db.collection("courses").findOne({
                _id: id(key),
                isPublished: true,
              }));
        }
        ensure(visible, "File unavailable.", 404);
        const file = await db.collection("avUploads").findOne({ _id: assetId });
        ensure(file && ["application/pdf", "image/png", "image/jpeg", "image/webp"].includes(file.mime), "File unavailable.", 404);
        res.setHeader("Content-Type", file.mime);
        res.setHeader("X-Content-Type-Options", "nosniff");
        if (file.mime === "application/pdf") res.setHeader("Content-Disposition", 'attachment; filename="study-resource.pdf"');
        return res.end(Buffer.isBuffer(file.bytes) ? file.bytes : Buffer.from(file.bytes.buffer));
      }
      const paper = params.get("paper");
      if (paper) {
        const db = await database();
        const path = "/api/portal?paper=" + paper;
        const item = await db.collection("pyqs").findOne({ fileUrl: path });
        const user = await current(req);
        ensure(
          item &&
            (staff(user) ||
              owns(user, "pyqs", item) ||
              cost("pyqs", item) === 0),
          "Paper unavailable.",
          404,
        );
        const file = await db.collection("avPapers").findOne({ _id: id(paper) });
        ensure(file, "Paper unavailable.", 404);
        res.setHeader("Content-Type", "application/pdf");
        res.setHeader(
          "Content-Disposition",
          'attachment; filename="paper.pdf"',
        );
        res.setHeader("X-Content-Type-Options", "nosniff");
        return res.end(Buffer.from(file.bytes.buffer));
      }
      return res.json({
        configured: await database()
          .then(() => true)
          .catch(() => false),
        user: await current(req),
        google: process.env.GOOGLE_CLIENT_ID || "",
        checkout: checkoutEnabled(),
        reset: !!(
          process.env.SMTP_USER &&
          process.env.SMTP_HOST &&
          process.env.SMTP_PASSWORD
        ),
      });
    }
    ensure(
      req.method === "POST" &&
        req.headers["content-type"]?.startsWith("application/json") &&
        (!req.headers.origin ||
          new URL(req.headers.origin).host === req.headers.host),
      "Request denied.",
      403,
    );
    const db = await database(),
      b = req.body || {},
      a = b.action;
    if (["login", "signup", "logout", "forgot", "reset", "google"].includes(a))
      return res.json(await account(db, req, res, b));
    if (a === "catalog") return res.json(await catalogFor(db));
    const user = await current(req),
      isStaff = staff(user);
    if (a === "open") {
      const kind = b.kind;
      ensure(
        ["courses", "quizzes", "lectures", "pyqs", "avResources"].includes(
          kind,
        ),
      );
      const item = await db
        .collection(kind)
        .findOne({
          _id: id(b.id),
          ...(!isStaff && ["courses", "quizzes", "avResources"].includes(kind)
            ? { isPublished: true }
            : {}),
        });
      ensure(item, "No longer available.", 404);
      if (kind === "courses") {
        const lectures = await db
            .collection("lectures")
            .find({ courseId: item._id })
            .sort({ order: 1 })
            .toArray();
        return res.json({
          lectures: lectures.map((lecture) => {
            const allowed =
              isStaff ||
              (cost("courses", item) > 0 && owns(user, "courses", item)) ||
              owns(user, "lectures", lecture) ||
              (cost("lectures", lecture) === 0 &&
                (cost("courses", item) === 0 || lecture.isFree));
            if (allowed) return { ...lecture, locked: false };
            const {
              videoUrl,
              meetUrl,
              notesUrl,
              ...preview
            } = lecture;
            return { ...preview, locked: true };
          }),
        });
      }
      if (kind === "lectures") {
        const course = await db.collection("courses").findOne({
          _id: item.courseId,
          ...(!isStaff ? { isPublished: true } : {}),
        });
        ensure(course, "No longer available.", 404);
        const allowed =
          isStaff ||
          (cost("courses", course) > 0 && owns(user, "courses", course)) ||
          owns(user, "lectures", item) ||
          (cost("lectures", item) === 0 &&
            (cost("courses", course) === 0 || item.isFree));
        ensure(allowed, "Purchase required.", 403);
        return res.json({
          videoUrl: item.videoUrl,
          meetUrl: item.meetUrl,
          notesUrl: item.notesUrl,
        });
      }
      const allowed =
        isStaff || owns(user, kind, item) || cost(kind, item) === 0;
      ensure(allowed, "Purchase required.", 403);
      if (kind === "pyqs" || kind === "avResources")
        return res.json({ fileUrl: item.fileUrl });
      return res.json({
        title: item.title,
        duration: item.duration,
        questions: item.questions.map((q) => ({
          topic: q.topic || "",
          question: q.questionText,
          options: q.options,
          correct: q.correctOption,
          why: q.explanation || "",
        })),
      });
    }
    ensure(user, "Sign in first.", 401);
    if (["order", "verify", "reconcile"].includes(a))
      return res.json(await commerce(db, user, req, b));
    if (a === "receipts")
      return res.json({
        payments: await db
          .collection("payments")
          .find(
            { userId: { $in: [user._id, String(user._id)] } },
            { projection: { signature: 0 } },
          )
          .sort({ createdAt: -1 })
          .toArray(),
        pending: await db
          .collection("avOrders")
          .find({ userId: user._id, paid: false })
          .sort({ createdAt: -1 })
          .limit(30)
          .toArray(),
      });
    ensure(isStaff, "Staff access required.", 403);
    if (b.kind === "quizzes")
      ensure(user.role === "admin", "Only admins can publish quizzes.", 403);
    if (["featuredAdmin","featuredOrder","featuredBanner"].includes(a)) {
      ensure(user.role==="admin","Admin access required.",403);
      const result=await editFeatured(db,b);
      if(a!=="featuredAdmin") cached=null;
      return res.json(result);
    }
    if (a === "price") {
      ensure(user.role === "admin", "Admin access required.", 403);
      ensure(
        ["courses", "quizzes", "lectures", "pyqs", "avResources"].includes(
          b.kind,
        ),
      );
      const price = checkedPrice(b.price);
      const changed = await db
        .collection(b.kind)
        .updateOne(
          { _id: id(b.id) },
          {
            $set: {
              price,
              updatedAt: new Date(),
              ...(b.kind === "quizzes" ? { isPaid: price > 0 } : {}),
            },
          },
        );
      ensure(changed.matchedCount, "Item unavailable.", 404);
      cached = null;
      return res.json({ price });
    }
    if (a === "admin") {
      const kinds = [
        "courses",
        "lectures",
        "pyqs",
        "avResources",
        ...(user.role === "admin" ? ["quizzes"] : []),
        ...(user.role === "admin" ? ["users", "payments"] : []),
      ];
      return res.json(
        Object.fromEntries(
          await Promise.all(
            kinds.map(async (k) => [
              k,
              await db
                .collection(k)
                .find(
                  {},
                  {
                    projection:
                      k === "users"
                        ? { name: 1, email: 1, role: 1, createdAt: 1 }
                        : k === "payments"
                          ? { signature: 0 }
                          : { questions: 0 },
                  },
                )
                .sort({ createdAt: -1 })
                .limit(500)
                .toArray(),
            ]),
          ),
        ),
      );
    }
    if (a === "save") {
      const result = await save(db, user, b);
      cached = null;
      return res.json(result);
    }
    if (a === "visibility") {
      ensure(["courses", "quizzes", "avResources"].includes(b.kind));
      await db
        .collection(b.kind)
        .updateOne(
          { _id: id(b.id) },
          { $set: { isPublished: b.publish === true, updatedAt: new Date() } },
        );
      cached = null;
      return res.json({});
    }
    if (a === "remove") {
      ensure(
        user.role === "admin" && ["lectures", "pyqs"].includes(b.kind),
        "Admin required.",
        403,
      );
      await db.collection(b.kind).deleteOne({ _id: id(b.id) });
      cached = null;
      return res.json({});
    }
    ensure(false);
  } catch (e) {
    return res
      .status(e.publicMessage ? e.statusCode : e.code === 11000 ? 409 : 503)
      .json({
        error:
          e.publicMessage ||
          (e.code === 11000
            ? "Account or record already exists."
            : "Service unavailable. Check database or provider settings."),
      });
  }
}
