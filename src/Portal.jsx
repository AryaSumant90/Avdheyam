import FeaturedAdmin from "./FeaturedAdmin";
import {Highlights} from "./Shelves";
import { bank, courses as studyCourses } from "./content.js";
import React, { useState as state, useEffect as effect, useRef } from "react";
import {
  ArrowRight,
  ArrowLeft,
  BookOpen,
  GraduationCap,
  ShieldCheck,
  Sparkles,
  Download,
  FileText,
  LogOut,
  UserRound,
} from "lucide-react";
import "./portal.css";
export const roles = (u) => ["admin", "teacher"].includes(u?.role);
const purchaseFields = {
  courses: "enrolledCourses",
  quizzes: "purchasedQuizzes",
  lectures: "purchasedLectures",
  pyqs: "purchasedPyqs",
  avResources: "purchasedResources",
};
const itemPrice = (kind, item) =>
  kind === "quizzes" && item.isPaid === false ? 0 : Number(item.price || 0);
const ownsItem = (user, kind, item) =>
  !!(
    roles(user) ||
    user?.[purchaseFields[kind]]?.some(
      (value) => String(value) === String(item._id),
    )
  );
const old = "https://avdheyam-sanskrit-mastry.vercel.app";
const safe = (url) =>
  /^https:\/\//i.test(url)
    ? url
    : /^\/api\/portal\?(?:paper|asset)=[a-f\d]{24}$/.test(url)
      ? url
      : /^\/uploads\//.test(url)
        ? old + url
        : "";
const courseFallback = "/hero.webp";
function thumbnailFallback(e) {
  if (!e.currentTarget.src.endsWith(courseFallback)) e.currentTarget.src = courseFallback;
}
export const adminTools = [
  { label: "Live Courses", section: "lectures", filter: "live", action: "Create live class" },
  { label: "UGC NET", section: "courses", filter: "UGC_NET", action: "Add UGC NET course" },
  { label: "Assistant Professor", section: "courses", filter: "ASSISTANT_PROFESSOR", action: "Add course" },
  { label: "TGT PGT", section: "courses", filter: "TGT_PGT", action: "Add TGT / PGT course" },
  { label: "Test Series", section: "quizzes", action: "Create quiz", adminOnly: true },
  { label: "Videos", section: "avResources", filter: "video", action: "Add video" },
  { label: "E-books", section: "avResources", filter: "ebook", action: "Upload e-book PDF" },
  { label: "Syllabus", section: "avResources", filter: "syllabus", action: "Upload syllabus PDF" },
  { label: "Previous Year Papers", section: "pyqs", action: "Upload question paper" },
];
export function adminToolUrl(tool, create = false) {
  if (create && tool.section === "quizzes") return "/admin/quizzes/create";
  return "/admin?section=" + tool.section +
    (tool.filter ? "&filter=" + tool.filter : "") +
    (create ? "&new=1" : "");
}
function adminContext(section, filter) {
  return adminTools.find((t) => t.section === section && (t.filter || "") === filter);
}
export const routes = {
  About: "/about",
  Contact: "/contact",
  Terms: "/terms",
  Privacy: "/privacy",
  Denied: "/denied",
  Forgot: "/forgot-password",
  Login: "/login",
  Signup: "/signup",
  Admin: "/admin",
  PYQs: "/pyq",
  Quizzes: "/quizzes",
  Account: "/dashboard",
  Courses: "/courses",
  Resources: "/resources",
};
export const initial = () =>
  location.pathname.startsWith("/courses/")
    ? "Courses"
    : /^\/(quiz|buy)\//.test(location.pathname)
      ? "Quizzes"
      : location.pathname.startsWith("/reset-password/") ||
          location.hash.startsWith("#reset=")
        ? "Reset"
        : location.pathname.startsWith("/admin")
          ? "Admin"
          : Object.keys(routes).find((p) => routes[p] === location.pathname) ||
            "Home";
export async function request(action, payload = {}) {
  const r = await fetch(
    "/api/portal",
    action
      ? {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action, ...payload }),
        }
      : {},
  );
  const d = await r
    .json()
    .catch(() => ({ error: "Unable to complete request. Please retry." }));
  if (d.error || !r.ok) throw Error(d.error || "Service unavailable.");
  return d;
}
const scripts = {};
function script(url) {
  if (!scripts[url])
    scripts[url] = new Promise((yes, no) => {
      const el = document.createElement("script");
      el.src = url;
      el.onload = yes;
      el.onerror = () => {
        delete scripts[url];
        no(Error("Unable to load provider. Try again."));
      };
      document.head.append(el);
    });
  return scripts[url];
}
async function purchaseContent(
  kind,
  item,
  { session, refresh, goto, report, wait, onPurchased },
) {
  if (!session.user) {
    const returnTo =
      kind === "courses"
        ? "/courses/" + item._id
        : kind === "quizzes"
          ? "/buy/" + item._id
          : kind === "lectures"
            ? "/courses/" + item.courseId
            : location.pathname + location.search;
    sessionStorage.setItem("avReturn", returnTo);
    goto("Login");
    return;
  }
  wait(true);
  report("");
  try {
    const order = await request("order", {
      kind,
      id: item._id,
      expectedPaise: Math.round(itemPrice(kind, item) * 100),
    });
    if (order.free) {
      await refresh();
      await onPurchased();
      wait(false);
      return;
    }
    await script("https://checkout.razorpay.com/v1/checkout.js");
    const checkout = new window.Razorpay({
      ...order,
      name: "Avdheyam Sanskrit",
      description: item.title,
      prefill: { name: session.user.name, email: session.user.email },
      theme: { color: "#102e50" },
      handler: async (result) => {
        try {
          await request("verify", result);
          await refresh();
          await onPurchased();
        } catch (e) {
          report(e.message + " Check Purchases in your account.");
        } finally {
          wait(false);
        }
      },
      modal: { ondismiss: () => wait(false) },
    });
    checkout.on("payment.failed", () =>
      report("Payment failed. Check Purchases before trying again."),
    );
    checkout.open();
  } catch (e) {
    report(e.message);
    wait(false);
  }
}
const levels = ["UG", "PG", "UGC_NET", "TGT", "PGT", "DSSSB", "GATE", "ASSISTANT_PROFESSOR"];
const titles = {
  courses: "Courses",
  quizzes: "Quizzes",
  pyqs: "PYQs",
  lectures: "Lectures",
  avResources: "Study Resources",
  users: "Students & staff",
  payments: "Payments",
};
const date = (v) => new Date(v).toLocaleDateString("en-IN");
function Empty() {
  return <p>Nothing here yet.</p>;
}
function Notice() {
  return (
    <div className="notice">
      The online library is waiting for its database connection. Free lessons
      and practice quizzes are available. <a href={old}>Original portal ↗</a>
    </div>
  );
}
function ErrorBox({ msg }) {
  return msg ? <p role="alert">{msg}</p> : null;
}
function Enrollments({ user }) {
  const [list, set] = state(null),
    [error, warn] = state("");
  effect(() => {
    request("catalog")
      .then((d) =>
        set(d.courses.filter((o) => user.enrolledCourses?.includes(o._id))),
      )
      .catch((e) => warn(e.message));
  }, [user._id]);
  return (
    <section className="accountSection">
      <div className="accountSectionHeader">
        <div>
          <div className="eyebrow">YOUR LEARNING</div>
          <h3>My courses</h3>
          <p>Continue where you left off.</p>
        </div>
        <a className="secondary" href="/courses">
          Browse courses <ArrowRight />
        </a>
      </div>
      <ErrorBox msg={error} />
      {list === null && !error && (
        <p className="accountLoading">Loading your courses…</p>
      )}
      {list?.length === 0 && (
        <div className="accountEmpty">
          <span className="accountEmptyIcon">
            <BookOpen />
          </span>
          <div>
            <b>No enrolled courses yet</b>
            <p>Explore the course library to find your next class.</p>
            <a className="link" href="/courses">
              Browse courses <ArrowRight />
            </a>
          </div>
        </div>
      )}
      {!!list?.length && (
        <div className="accountEnrollmentList">
          {list.map((o) => (
            <a
              key={o._id}
              className="accountEnrollment"
              href={"/courses/" + o._id}
            >
              <span className="accountEmptyIcon">
                <BookOpen />
              </span>
              <span className="accountEnrollmentTitle">{o.title}</span>
              <ArrowRight />
            </a>
          ))}
        </div>
      )}
      <div className="accountQuickLinks">
        <a href="/pyq">
          <FileText />
          <span>
            <b>Previous year papers</b>
            <small>Browse exam papers</small>
          </span>
          <ArrowRight />
        </a>
        <a href="/quizzes">
          <ShieldCheck />
          <span>
            <b>Mock tests</b>
            <small>Practice with quizzes</small>
          </span>
          <ArrowRight />
        </a>
      </div>
    </section>
  );
}
export function Account({ session, goto, page, refresh }) {
  const u = session.user,
    [error, say] = state(""),
    [busy, wait] = state(false),
    [receipts, set] = state(null),
    google = useRef();
  const login = page === "Login" || page === "Admin" || page === "Account",
    signup = page === "Signup",
    forgot = page === "Forgot",
    reset = page === "Reset";
  async function submit(action, data) {
    wait(true);
    say("");
    try {
      await request(action, data);
      if (action === "forgot") {
        say("If this email is registered, a reset link has been sent.");
        return;
      }
      if (action === "reset") {
        goto("Login");
        say("Password updated. Sign in again.");
        return;
      }
      const s = await refresh();
      if (action === "logout") {
        location.replace("/");
        return;
      }
      const back = sessionStorage.getItem("avReturn");
      sessionStorage.removeItem("avReturn");
      if (
        back &&
        /^\/(courses|buy)\/[a-f0-9]{24}$/.test(back) &&
        !roles(s.user)
      ) {
        location.replace(back);
        return;
      }
      goto(roles(s.user) ? "Admin" : "Account");
    } catch (e) {
      say(e.message);
    } finally {
      wait(false);
    }
  }
  effect(() => {
    say("");
    if (u) {
      request("receipts")
        .then(set)
        .catch((e) => say(e.message));
      return;
    }
    if (!session.google || !google.current) return;
    let off = false;
    script("https://accounts.google.com/gsi/client")
      .then(() => {
        if (off || !google.current) return;
        window.google.accounts.id.initialize({
          client_id: session.google,
          callback: (r) => submit("google", { credential: r.credential }),
        });
        window.google.accounts.id.renderButton(google.current, {
          size: "large",
          theme: "outline",
        });
      })
      .catch((e) => say(e.message));
    return () => {
      off = true;
    };
  }, [page, session.google, u?._id]);
  if (u)
    return (
      <div className="accountDashboard">
        <section className="accountHero">
          <div className="accountIdentity">
            <span className="accountAvatar" aria-hidden="true">
              {Array.from(u.name || "S")[0].toUpperCase()}
            </span>
            <div>
              <div className="eyebrow">
                {roles(u) ? "ADMIN ACCOUNT" : "STUDENT ACCOUNT"}
              </div>
              <h2>{u.name}</h2>
              <p>{u.email}</p>
            </div>
          </div>
          <div className="accountActions">
          {roles(u) && (
            <button className="primary" onClick={() => goto("Admin")}>
              <ShieldCheck />
              Admin panel
            </button>
          )}
          <button className="secondary" onClick={() => goto("Courses")}>
            Browse courses
          </button>
          <button className="secondary" onClick={() => goto("Quizzes")}>
            Browse quizzes
          </button>
          <button
            className="accountLogout"
            disabled={busy}
            onClick={() => submit("logout")}
          >
            <LogOut />
            Log out
          </button>
          </div>
        </section>
        <Enrollments user={u} />
        <section className="accountSection">
          <div className="accountSectionHeader">
            <div>
              <div className="eyebrow">ORDERS & RECEIPTS</div>
              <h3>Purchases</h3>
              <p>Payment status and your completed orders.</p>
            </div>
            <a className="secondary" href="/quizzes">
              Browse quizzes <ArrowRight />
            </a>
          </div>
          <ErrorBox msg={error} />
          {!receipts && !error && (
            <p className="accountLoading">Loading your purchases…</p>
          )}
          {receipts &&
            !(receipts.payments.length + receipts.pending.length) && (
              <div className="accountEmpty">
                <span className="accountEmptyIcon">
                  <ShieldCheck />
                </span>
                <div>
                  <b>No purchases yet</b>
                  <p>Your paid courses and quizzes will appear here.</p>
                  <a className="link" href="/quizzes">
                    Explore quizzes <ArrowRight />
                  </a>
                </div>
              </div>
            )}
          {!!receipts?.pending.length && (
            <div className="purchaseList">
              {receipts.pending.map((o) => (
                <div key={o._id} className="purchaseEntry purchasePending">
                  <div className="purchaseEntryInfo">
                    <span className="purchaseStatus">Payment pending</span>
                    <b>{o.title}</b>
                    <p>₹{o.amount / 100} · Order awaiting confirmation</p>
                  </div>
                  <button
                    className="secondary"
                    disabled={busy}
                    onClick={async () => {
                      wait(true);
                      say("");
                      try {
                        await request("reconcile", {
                          razorpay_order_id: o._id,
                        });
                        set(await request("receipts"));
                      } catch (e) {
                        say(e.message);
                      } finally {
                        wait(false);
                      }
                    }}
                  >
                    Check payment
                  </button>
                </div>
              ))}
            </div>
          )}
          {!!receipts?.payments.length && (
            <div className="purchaseList">
              {receipts.payments.map((o) => (
                <div key={o._id} className="purchaseEntry">
                  <div className="purchaseEntryInfo">
                    <span className="purchaseStatus purchasePaid">Paid</span>
                    <b>Successful purchase</b>
                    <p>
                      {date(o.createdAt)} · ₹{o.amount / 100} · Payment ID{" "}
                      {o.paymentId}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    );
  return (
    <div className="authPage">
      <div className="authArt">
        <div className="eyebrow">AVDHEYAM SANSKRIT</div>
        <h2>विद्या ददाति विनयम्</h2>
      </div>
      <div className="authForm">
        <h2>
          {signup
            ? "Create account"
            : forgot
              ? "Find your account"
              : reset
                ? "Reset password"
                : "Welcome back"}
        </h2>
        {page === "Admin" && <p>Sign in with an admin or teacher account.</p>}
        {session.configured === false && <Notice />}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            submit(
              signup ? "signup" : forgot ? "forgot" : reset ? "reset" : "login",
              {
                ...Object.fromEntries(new FormData(e.currentTarget)),
                token:
                  location.hash.slice(7) || location.pathname.split("/")[2],
              },
            );
          }}
        >
          {signup && (
            <label>
              Full name
              <input name="name" autoComplete="name" required maxLength={60} />
            </label>
          )}
          {!reset && (
            <label>
              Email address
              <input type="email" name="email" autoComplete="email" required />
            </label>
          )}
          {!forgot && (
            <label>
              Password
              <input
                type="password"
                name="password"
                required
                minLength={login ? 1 : 8}
                autoComplete={login ? "current-password" : "new-password"}
                placeholder={login ? "Your password" : "At least 8 characters"}
              />
            </label>
          )}
          <ErrorBox msg={error} />
          <button className="primary" disabled={busy || !session.configured}>
            {busy
              ? "Please wait…"
              : signup
                ? "Sign up"
                : forgot
                  ? "Send reset link"
                  : reset
                    ? "Update password"
                    : "Log in"}
            <ArrowRight />
          </button>
        </form>
        {login && session.reset && (
          <button className="link" onClick={() => goto("Forgot")}>
            Forgot password?
          </button>
        )}
        {(login || signup) && <div ref={google} />}
        <button
          className="link"
          onClick={() => goto(login ? "Signup" : "Login")}
        >
          {login ? "New here? Sign up" : "Back to login"}
        </button>
      </div>
    </div>
  );
}
const resourceTitles = { video: "Videos", ebook: "E-books", syllabus: "Syllabus" };
function useCatalog(session) {
  const [data, set] = state(null), [error, warn] = state("");
  effect(() => {
    if (!session.configured) return;
    let active = true;
    request("catalog")
      .then((result) => { if (active) set(result); })
      .catch((e) => { if (active) warn(e.message); });
    return () => { active = false; };
  }, [session.configured]);
  return { data, error };
}
export function FeaturedCatalog({ session,...props }) {
  const { data } = useCatalog(session);
  const published=(data?.courses || []).map(c=>({...c,image:safe(c.thumbnail) && !/google\.com\/imgres/.test(c.thumbnail) ? safe(c.thumbnail) : courseFallback}));
  if (!data && session.configured !== false) return null;
  if (data?.featured?.order.length===0) return null;
  return <Highlights key={JSON.stringify(data?.featured?.order)} published={published} featured={data?.featured} {...props}/>;
}
export function ResourceLibrary({ session, refresh, goto }) {
  const type = new URLSearchParams(location.search).get("type") || "video";
  const currentType = Object.hasOwn(resourceTitles, type) ? type : "video";
  const { data, error } = useCatalog(session);
  const [query, setQuery] = state("");
  const [busy, wait] = state(false);
  const [message, say] = state("");
  const items = (data?.resources || []).filter((o) =>
    o.resourceType === currentType &&
    [o.title, o.description, o.category].join(" ").toLowerCase().includes(query.toLowerCase())
  );
  async function openResource(o) {
    say("");
    try {
      const kind = o.itemKind || "avResources";
      const result = await request("open", {
        kind,
        id: o.itemId || o._id,
      });
      const href = safe(result.fileUrl || result.videoUrl);
      if (!href) throw Error("This resource is unavailable.");
      location.assign(href);
    } catch (e) {
      say(e.message);
    }
  }
  function buyResource(o) {
    const kind = o.itemKind || "avResources";
    const item = o.itemId ? { ...o, _id: o.itemId } : o;
    purchaseContent(kind, item, {
      session,
      refresh,
      goto,
      report: say,
      wait,
      onPurchased: () => openResource(o),
    });
  }
  return (
    <section className="library" lang="en">
      <div className="between resourceTitle"><h2>{resourceTitles[currentType]}</h2>{roles(session.user) && <a className="secondary" href={adminToolUrl(adminContext("avResources", currentType), true)}>{adminContext("avResources", currentType).action} <ArrowRight /></a>}</div>
      <div className="tabs resourceTabs">
        {Object.entries(resourceTitles).map(([k, title]) => (
          <a key={k} className={k === currentType ? "active" : ""} href={"/resources?type=" + k}>{title}</a>
        ))}
      </div>
      {session.configured === false && <Notice />}
      <ErrorBox msg={error} />
      <ErrorBox msg={message} />
      {data ? (
        <>
          <input aria-label="Search study resources" placeholder="Search study resources" value={query} onChange={(e) => setQuery(e.target.value)} />
          {!items.length && <p>{query ? "No matching resources." : "No resources published here yet."}</p>}
          <div className="grid">
            {items.map((o) => (
              <article key={o._id} className="pad">
                <div className="eyebrow">{o.category || "Sanskrit"}</div>
                <h3>{o.title}</h3>
                {o.description && <p>{o.description}</p>}
                <div className="row actions">
                  <span className="eyebrow">
                    {itemPrice(o.itemKind || "avResources", o)
                      ? "₹" + itemPrice(o.itemKind || "avResources", o)
                      : "Free"}
                  </span>
                  {itemPrice(o.itemKind || "avResources", o) > 0 &&
                  !ownsItem(
                    session.user,
                    o.itemKind || "avResources",
                    o.itemId ? { ...o, _id: o.itemId } : o,
                  ) ? (
                    <button
                      className="secondary"
                      disabled={busy || !session.checkout}
                      onClick={() => buyResource(o)}
                    >
                      Buy ₹{itemPrice(o.itemKind || "avResources", o)}
                    </button>
                  ) : (
                    <button
                      className="link"
                      disabled={busy}
                      onClick={() => openResource(o)}
                    >
                      {currentType === "video" ? "Watch video" : "Open document"} <ArrowRight />
                    </button>
                  )}
                </div>
                {itemPrice(o.itemKind || "avResources", o) > 0 &&
                  !session.checkout && (
                  <span className="checkoutNote">Checkout setup pending</span>
                )}
              </article>
            ))}
          </div>
        </>
      ) : session.configured && !error ? <p>Loading resources…</p> : null}
    </section>
  );
}
export function Library({ page, session, refresh, goto, start }) {
  const kind =
    page === "Courses" ? "courses" : page === "Quizzes" ? "quizzes" : "pyqs";
  const [data, set] = state(null),
    [error, say] = state(""),
    [detail, show] = state(null),
    [busy, wait] = state(false),
    [search, find] = state(""),
    [level, pick] = state(
      new URLSearchParams(location.search).get("level") || "All",
    );
  const liveOnly = kind === "courses" && new URLSearchParams(location.search).get("mode") === "live";
  const u = session.user;
  const owned = (o) => ownsItem(u, kind, o);
  effect(() => {
    if (session.configured)
      request("catalog")
        .then(set)
        .catch((e) => say(e.message));
  }, [session.configured]);
  const targetId = location.pathname.split("/")[2];
  effect(() => {
    if (!data || !targetId) return;
    const target = data[kind].find((x) => x._id === targetId);
    if (!target)
      say("This item is unavailable. Browse the current library below.");
    else if (
      kind === "courses" ||
      (location.pathname.startsWith("/quiz/") &&
      (owned(target) || !price(target)))
    )
      open(target);
    else find(target.title);
  }, [data]);
  async function open(o, openKind = kind) {
    say("");
    wait(true);
    try {
      const result = await request("open", { kind: openKind, id: o._id });
      if (openKind === "quizzes") {
        if (!result.questions.length) throw Error("No questions available.");
        start(result);
      } else if (openKind === "courses") show({ ...o, ...result });
      else if (openKind === "pyqs") {
        const href = safe(result.fileUrl);
        if (!href) throw Error("This paper is unavailable.");
        location.assign(href);
      }
    } catch (e) {
      say(e.message);
    } finally {
      wait(false);
    }
  }
  function buy(o, buyKind = kind, onPurchased) {
    purchaseContent(buyKind, o, {
      session,
      refresh,
      goto,
      report: say,
      wait,
      onPurchased: async () => {
        await refresh();
        await (onPurchased || (() => open(o, buyKind)))();
      },
    });
  }
  const list = (data?.[kind] || [])
    .filter(
      (o) =>
        (!liveOnly || data.liveCourseIds?.includes(o._id)) &&
        (level === "All" ||
          (level === "TGT_PGT" && ["TGT", "PGT"].includes(o.level || o.category)) ||
          level === (o.level || o.category) ||
          (level === "Mine" && owned(o))) &&
        [o.title, o.subject, o.description, o.year]
          .join(" ")
          .toLowerCase()
          .includes(search.toLowerCase()),
    )
    .sort((a, b) => Number(!!owned(b)) - Number(!!owned(a)));
  const price = (o) => itemPrice(kind, o);
  function action(o) {
    if (kind === "pyqs") {
      const locked = price(o) > 0 && !owned(o);
      return (
        <div className="row actions">
          <button
            className={locked ? "secondary" : "link"}
            disabled={busy || (locked && !session.checkout)}
            onClick={() => (locked ? buy(o) : open(o))}
          >
            {locked ? "Buy ₹" + price(o) : <><Download /> Open paper</>}
          </button>
          {locked && !session.checkout && (
            <span className="checkoutNote">Checkout setup pending</span>
          )}
        </div>
      );
    }
    const locked = price(o) > 0 && !owned(o);
    const adminBuyable =
      kind === "quizzes" && u?.role === "admin" && o.isPublished && price(o) > 0;
    return (
      <div
        className={
          "row actions" + (kind === "quizzes" ? " quizCardActions" : "")
        }
      >
        {kind === "courses" && !detail && (
          <button className="link" onClick={() => open(o)}>
            View lessons
          </button>
        )}
        {kind === "quizzes" && !locked && (
          <button className="primary" disabled={busy} onClick={() => open(o)}>
            Take quiz <ArrowRight />
          </button>
        )}
        {(!owned(o) || adminBuyable) &&
          (locked || kind === "courses" || adminBuyable) && (
          <button
            className="secondary"
            disabled={busy || ((locked || adminBuyable) && !session.checkout)}
            onClick={() => buy(o)}
          >
            {locked || adminBuyable
              ? "Buy ₹" + price(o)
              : "Enroll free"}
          </button>
        )}
        {(locked || adminBuyable) && !session.checkout && (
          <span className="checkoutNote">Checkout setup pending</span>
        )}
      </div>
    );
  }
  if (page === "Courses" && !liveOnly && !targetId && !data?.courses.length && !error && !roles(session.user))
    return null;
  return (
    <section className="library">
      <div className="eyebrow">
        {page === "PYQs" ? "EXAM PREPARATION" : "STUDENT LIBRARY"}
      </div>
      <h2>
        {page === "Courses"
          ? liveOnly ? "Live Courses" : "Online Courses"
          : page === "PYQs"
            ? "Previous Year Papers"
            : "Published Quizzes"}
      </h2>
      {roles(session.user) && (kind !== "quizzes" || session.user.role === "admin") && (
        <div className="row adminLibraryActions">
          <a className="secondary" href={kind === "quizzes" ? "/admin/quizzes/create" :
            kind === "pyqs" ? "/admin?section=pyqs&new=1" :
            liveOnly ? "/admin?section=lectures&filter=live&new=1" :
            "/admin?section=courses" + (level !== "All" && level !== "Mine" ? "&filter=" + level : "") + "&new=1"}>
            {kind === "quizzes" ? "Create quiz" : kind === "pyqs" ? "Upload question paper" : liveOnly ? "Create live class" : "Add course"} <ArrowRight />
          </a>
        </div>
      )}
      {session.configured === false && <Notice />}
      <ErrorBox msg={error} />
      {detail ? (
        <div className="panel">
          <button className="link" onClick={() => show(null)}>
            <ArrowLeft />
            All courses
          </button>
          <h3>{detail.title}</h3>
          <p>{detail.description}</p>
          {action(detail)}
          {!detail.lectures.length && (
            <p>
              {price(detail) && !owned(detail)
                ? "Enroll to see the lectures."
                : "Lectures will appear here when added."}
            </p>
          )}
          {detail.lectures.map((l) => (
            <div key={l._id} className="item">
              <b>{l.title}</b>
              {l.type === "live" && l.scheduledAt && <p>Scheduled: {new Date(l.scheduledAt).toLocaleString("en-IN")}</p>}
              <p>{l.description}</p>
              <div className="row actions">
                {l.locked ? (
                  itemPrice("lectures", l) > 0 ? (
                    <>
                      <button
                        className="secondary"
                        disabled={busy || !session.checkout}
                        onClick={() =>
                          buy(l, "lectures", () => open(detail, "courses"))
                        }
                      >
                        Buy lesson ₹{itemPrice("lectures", l)}
                      </button>
                      {!session.checkout && (
                        <span className="checkoutNote">
                          Checkout setup pending
                        </span>
                      )}
                    </>
                  ) : (
                    <span className="checkoutNote">Included with the course</span>
                  )
                ) : (
                  [
                    ["Watch video", l.videoUrl],
                    ["Join live", l.meetUrl],
                    ["Notes", l.notesUrl],
                  ].map(([k, v]) =>
                    safe(v) ? (
                      <a
                        className="link"
                        key={k}
                        href={safe(v)}
                        target="_blank"
                        rel="noreferrer"
                      >
                        {k} ↗
                      </a>
                    ) : null,
                  )
                )}
              </div>
            </div>
          ))}
        </div>
      ) : (
        data && (
          <>
            <div className="filters row">
              <input
                aria-label="Search library"
                placeholder="Search by title, subject or year"
                value={search}
                onChange={(e) => find(e.target.value)}
              />
              <select
                aria-label="Category"
                value={level}
                onChange={(e) => pick(e.target.value)}
              >
                {[
                  "All",
                  ...levels,
                  "TGT_PGT",
                  ...(kind === "quizzes" ? ["General"] : []),
                  ...(u && kind !== "pyqs" ? ["Mine"] : []),
                ].map((v) => (
                  <option key={v}>{v}</option>
                ))}
              </select>
            </div>
            {!list.length && (liveOnly ? <p>No live courses published yet.</p> : <Empty />)}
            <div className={kind === "quizzes" ? "grid quizGrid" : "grid"}>
              {list.map((o) => (
                <article
                  key={o._id}
                  className={"pad" + (kind === "quizzes" ? " quizCard" : "")}
                >
                  {kind === "courses" && (
                    <img className="thumb" src={safe(o.thumbnail) || courseFallback} alt="" loading="lazy" onError={thumbnailFallback} />
                  )}
                  {kind === "quizzes" ? (
                    <div className="quizCardMeta">
                      <span className="quizCategory">
                        {o.level || o.category || "Sanskrit"}
                      </span>
                      <span
                        className={
                          "quizStatus" + (roles(u) ? " staffStatus" : "")
                        }
                      >
                        {roles(u)
                          ? o.isPublished
                            ? "Staff preview"
                            : "Draft preview"
                          : owned(o)
                            ? "Unlocked"
                            : "Published"}
                      </span>
                    </div>
                  ) : (
                    <div className="eyebrow">
                      {o.level || o.category} ·{" "}
                      {o.year ||
                        (roles(u)
                          ? price(o)
                            ? "₹" + price(o) + " · Staff preview"
                            : "Free · Staff preview"
                          : owned(o)
                            ? "Unlocked"
                            : price(o)
                              ? "₹" + price(o)
                              : "Free")}
                    </div>
                  )}
                  <h3>{o.title}</h3>
                  {(o.description || o.duration) && (
                    <p>
                      {o.description ||
                        (o.duration && o.duration + " min timed test")}
                    </p>
                  )}
                  {kind === "quizzes" && (
                    <div className="quizFacts">
                      <strong>{price(o) ? "₹" + price(o) : "Free"}</strong>
                      <span>
                        {o.duration
                          ? o.duration + " min timed test"
                          : "Practice quiz"}
                      </span>
                    </div>
                  )}
                  {action(o)}
                </article>
              ))}
            </div>
          </>
        )
      )}
      {page === "Quizzes" && (
        <div className="panel daily">
          <div className="eyebrow">Free practice</div>
          <h3>Five quick questions</h3>
          <p>
            Practice Sanskrit grammar, literature and vocabulary. No login
            required.
          </p>
          <button
            className="primary"
            onClick={() =>
              start({
                title: "Mixed practice",
                questions: bank(
                  studyCourses.flatMap((c) => c.lessons),
                  5,
                ),
              })
            }
          >
            Start practice <ArrowRight />
          </button>
        </div>
      )}
      {page === "Quizzes" && u?.role === "admin" && (
        <button className="link actions" onClick={() => goto("Quiz Studio")}>
          <Sparkles />
          Create a practice quiz
        </button>
      )}
    </section>
  );
}
function Fields({ kind, d, set, courses = [] }) {
  function input(label, k, type = "text", required = false) {
    const bind = {
      value: d[k] ?? "",
      required,
      onChange: (e) =>
        set({
          ...d,
          [k]:
            type === "number" && e.target.value !== ""
              ? Number(e.target.value)
              : e.target.value,
        }),
    };
    return (
      <label>
        {label}
        {Array.isArray(type) ? (
          <select {...bind}>
            {type.map((v) => (
              <option key={v}>{v}</option>
            ))}
          </select>
        ) : type === "textarea" ? (
          <textarea {...bind} />
        ) : (
          <input
            {...bind}
            type={type}
            min={type === "number" ? 0 : undefined}
            step={k === "price" ? "0.01" : undefined}
          />
        )}
      </label>
    );
  }
  const q = kind === "quizzes",
    c = kind === "courses",
    l = kind === "lectures",
    p = kind === "pyqs",
    resource = kind === "avResources";
  return (
    <>
      {!q && input("Title", "title", "text", true)}
      {!q && input("Description", "description", "textarea", c)}
      {(q || l) && (
        <label>
          Course
          <select
            required={l}
            value={d.courseId || ""}
            onChange={(e) => set({ ...d, courseId: e.target.value })}
          >
            <option value="">{l ? "Choose course" : "Standalone quiz"}</option>
            {courses.map((o) => (
              <option key={o._id} value={o._id}>
                {o.title}
              </option>
            ))}
          </select>
        </label>
      )}
      <div className="gridFields">
        {c && input("Level", "level", levels)}
        {(p || q || resource) &&
          input("Category", "category", q || resource ? [...levels, "General"] : levels)}
        {resource && input("Resource type", "resourceType", ["video", "ebook", "syllabus"], true)}
        {q && input("Duration (min)", "duration", "number", true)}
        {(c || q || l || p || resource) &&
          input("Optional price (₹; 0 or blank = free)", "price", "number")}
        {c && input("Subject", "subject", "text", true)}
        {p && input("Year", "year", "number", true)}
        {l && input("Type", "type", ["video", "live"])}
        {l && input("Order", "order", "number")}
      </div>
      {c && (
        <>
          {d.thumbnail?.startsWith("/api/") ? <p>Thumbnail on file. Upload to replace it.</p> : input("Thumbnail HTTPS link", "thumbnail", "url")}
          <label>Or upload thumbnail · JPG, PNG, WebP up to 1.5 MB
            <input type="file" name="thumbnailFile" accept="image/jpeg,image/png,image/webp" />
          </label>
        </>
      )}
      {resource && (
        <>
          {d.resourceType === "video" ? input("Public HTTPS video link", "fileUrl", "url", true) : (
            <>
              {d.fileUrl?.startsWith("/api/") ? <p>PDF on file. Upload to replace it.</p> : input("Public PDF link (optional if uploading)", "fileUrl", "url")}
              <label>Upload PDF · up to 3 MB
                <input type="file" name="paper" accept="application/pdf" />
              </label>
            </>
          )}
          <p>Only add material you have permission to share publicly.</p>
        </>
      )}
      {l && (
        <>
          {d.type === "live" && (
            <>
              {input("Class date and time (your local time)", "scheduledAt", "datetime-local")}
              <a className="link" href="https://meet.google.com/new" target="_blank" rel="noreferrer">Create a Google Meet meeting <ArrowRight /></a>
              <p>Copy the meeting link here. Use your meeting provider's host controls to teach live.</p>
            </>
          )}
          {input("Video / recording link", "videoUrl", "url")}
          {input("Meeting link", "meetUrl", "url", d.type === "live")}
          {input("Notes link", "notesUrl", "url")}
          <label>
            <input
              type="checkbox"
              checked={!!d.isFree}
              onChange={(e) => set({ ...d, isFree: e.target.checked })}
            />{" "}
            Free preview
          </label>
        </>
      )}
      {p && (
        <>
          {d.fileUrl?.startsWith("/api/") ? (
            <p>PDF on file. Upload to replace it.</p>
          ) : (
            input("PDF link", "fileUrl", "url")
          )}
          <label>
            Or upload PDF · up to 3 MB
            <input type="file" name="paper" accept="application/pdf" />
          </label>
        </>
      )}
    </>
  );
}
const localDateTime = (value) => {
  if (!value) return "";
  const d = new Date(value);
  if (Number.isNaN(d.valueOf())) return "";
  return new Date(d.valueOf() - d.getTimezoneOffset() * 60000).toISOString().slice(0,16);
};
const fileBase64 = (file) => new Promise((resolve, reject) => {
  const reader = new FileReader();
  reader.onload = () => resolve(reader.result.split(",")[1]);
  reader.onerror = () => reject(Error("Unable to read file"));
  reader.readAsDataURL(file);
});
const defaults = {
  price: 0,
  level: "UG",
  category: "UG",
  resourceType: "ebook",
  order: 1,
  type: "video",
  year: new Date().getFullYear(),
};
function preset(kind, scope) {
  return {
    ...defaults,
    ...(kind === "courses" && scope ? { level: scope === "TGT_PGT" ? "TGT" : scope } : {}),
    ...(kind === "lectures" && scope === "live" ? { type: "live" } : {}),
    ...(kind === "avResources" && ["video", "ebook", "syllabus"].includes(scope) ? { resourceType: scope } : {}),
  };
}
function PriceControl({ item, kind, run, busy }) {
  const [editing, toggle] = state(false),
    [value, change] = state(
      String(kind === "quizzes" && item.isPaid === false ? 0 : item.price || 0),
    );
  if (!editing)
    return (
      <button className="link" onClick={() => toggle(true)}>
        Set price
      </button>
    );
  return (
    <form
      className="priceForm"
      onSubmit={(e) => {
        e.preventDefault();
        run(async () => {
          await request("price", { kind, id: item._id, price: Number(value) });
          toggle(false);
        });
      }}
    >
      <label>
        Price in ₹ · 0 for free
        <input
          type="number"
          step="0.01"
          min="0"
          max="500000"
          required
          value={value}
          onChange={(e) => change(e.target.value)}
        />
      </label>
      <button className="primary" disabled={busy}>
        Save price
      </button>{" "}
      <button type="button" onClick={() => toggle(false)}>
        Cancel
      </button>
    </form>
  );
}
export function Admin({ session, studio, editor, goto }) {
  const params = new URLSearchParams(location.search);
  const sections = ["courses", "lectures", "pyqs", "avResources", ...(session.user.role === "admin" ? ["quizzes", "users", "payments"] : [])];
  const initialSection = params.get("section");
  const requestedScope = params.get("filter") || "";
  const allowedScopes = initialSection === "courses" ? [...levels, "TGT_PGT"] : initialSection === "lectures" ? ["live"] : initialSection === "avResources" ? ["video", "ebook", "syllabus"] : [];
  const [scope, setScope] = state(() => sections.includes(initialSection) && allowedScopes.includes(requestedScope) ? requestedScope : "");
  const [data, set] = state(null),
    [kind, tab] = state(() => {
      if (sections.includes(initialSection)) return initialSection;
      const segment = location.pathname.split("/")[2];
      return segment === "pyq"
        ? "pyqs"
        : segment === "courses"
          ? "courses"
          : session.user.role === "admin"
            ? segment === "users"
              ? "users"
              : "quizzes"
            : "courses";
    }),
    [d, form] = state(null),
    [msg, say] = state(""),
    [busy, wait] = state(false),
    [term, find] = state("");
  async function run(fn) {
    say("");
    wait(true);
    try {
      await fn();
      set(await request("admin"));
    } catch (e) {
      say(e.message);
    } finally {
      wait(false);
    }
  }
  effect(() => {
    if (initialSection==="featured" && session.user.role==="admin") return;
    run(async () => {});
    if (["/admin/pyq/create", "/admin/courses/new"].includes(location.pathname) || (params.get("new") === "1" && ["courses", "lectures", "avResources", "pyqs"].includes(kind)))
      form(preset(kind, scope));
  }, []);
  const admin = session.user?.role === "admin";
  async function save(e) {
    e.preventDefault();
    const publish = e.nativeEvent.submitter?.value !== "draft",
      file = e.currentTarget.elements.paper?.files?.[0],
      image = e.currentTarget.elements.thumbnailFile?.files?.[0];
    run(async () => {
      const fields = { ...d, isPublished: publish };
      if (file) {
        if (file.size > 3000000) throw Error("Use a PDF under 3 MB or a link.");
        fields.pdf = await fileBase64(file);
      }
      if (image) {
        if (image.size > 1500000) throw Error("Use a thumbnail under 1.5 MB.");
        fields.thumbnailData = await fileBase64(image);
      }
      if (kind === "lectures") fields.scheduledAt = d.type === "live" && d.scheduledAt ? new Date(d.scheduledAt).toISOString() : null;
      await request("save", { kind, id: d._id, data: fields });
      form(null);
    });
  }
  effect(() => {
    if (!data || !location.pathname.startsWith("/admin/courses/")) return;
    const id = location.pathname.split("/")[3];
    if (id === "new") return;
    const row = data.courses.find((r) => r._id === id);
    if (row) edit(row);
    else say("Course unavailable.");
  }, [!!data]);
  function edit(o) {
    if (kind === "quizzes")
      return run(async () => {
        const q = await request("open", { kind, id: o._id });
        editor({ ...q, record: o });
      });
    const row = { ...defaults, ...o };
    if (kind === "lectures") row.scheduledAt = localDateTime(o.scheduledAt);
    for (const k of ["thumbnail", "fileUrl", "videoUrl", "meetUrl", "notesUrl"])
      if (row[k]) row[k] = safe(row[k]);
    form(row);
  }
  const [roleFilter, filterRole] = state("All");
  const context = adminContext(kind, scope);
  const items = (data?.[kind] || [])
    .filter((o) => !scope || (kind === "courses" ? (scope === "TGT_PGT" ? ["TGT", "PGT"].includes(o.level) : o.level === scope) : kind === "lectures" ? o.type === scope : kind === "avResources" ? o.resourceType === scope : true))
    .filter(
      (o) => kind !== "users" || roleFilter === "All" || o.role === roleFilter,
    )
    .filter((o) =>
      [o.title, o.name, o.email, o.paymentId, o.category]
        .join(" ")
        .toLowerCase()
        .includes(term.toLowerCase()),
    );
  if (admin && initialSection==="featured") return <FeaturedAdmin request={request} readFile={fileBase64} safe={safe}/>;
  return (
    <section className="adminWorkspace">
      <div className="between adminTitle">
        <div>
          <div className="eyebrow">ADMIN WORKSPACE</div>
          <h2>{context ? context.label + " · Admin" : "Admin panel"}</h2>
          <p>
            {context
              ? "Review and manage " + context.label.toLowerCase() + "."
              : "Manage courses, quizzes, learning resources and payments from one place."}
          </p>
          {context && <a className="link" href="/admin">← All admin tools</a>}
        </div>
        {admin && (
          <button className="primary" onClick={studio}>
            <Sparkles />
            Create AI quiz
          </button>
        )}
      </div>
      {admin && data?.users && !params.get("section") && (
        <div className="grid metrics adminMetrics">
          {[
            ["Students", data.users.filter((x) => x.role === "student").length],
            ["Teachers", data.users.filter((x) => x.role === "teacher").length],
            [
              "Payments received",
              "₹" +
                (
                  data.payments.reduce((n, p) => n + Number(p.amount || 0), 0) /
                  100
                ).toLocaleString("en-IN"),
            ],
          ].map(([k, v]) => (
            <div className="panel adminMetric" key={k}>
              <span>{k}</span>
              <strong>{v}</strong>
              <small>Latest 500 records</small>
            </div>
          ))}
        </div>
      )}
      {!params.get("section") && !d && (
        <section className="adminBrowseTools" aria-label="Admin quick actions">
          <div className="adminSectionIntro">
            <div className="eyebrow">GET STARTED</div>
            <h3>Quick actions</h3>
            <p>Choose a section, then add something new or manage what is already there.</p>
          </div>
          <div className="browseGrid adminToolsGrid">
            {admin && (
              <div className="panel adminQuickCard featuredAdminQuickCard">
                <div>
                  <b>Featured Courses</b>
                  <p>Choose homepage courses and update their banners.</p>
                </div>
                <a
                  className="adminActionPrimary"
                  href="/admin?section=featured"
                >
                  Manage featured courses <ArrowRight />
                </a>
              </div>
            )}
            {adminTools
              .filter((t) => !t.adminOnly || admin)
              .map((t) => (
                <div className="panel adminQuickCard" key={t.label}>
                  <div>
                    <b>{t.label}</b>
                    <p>{t.action} or review existing records.</p>
                  </div>
                  <div className="adminQuickActions">
                    <a
                      className="adminActionPrimary"
                      href={adminToolUrl(t, true)}
                    >
                      {t.action} <ArrowRight />
                    </a>
                    <a
                      className="adminActionSecondary"
                      href={adminToolUrl(t)}
                    >
                      Manage records
                    </a>
                  </div>
                </div>
              ))}
          </div>
        </section>
      )}
      {!data && !msg && (
        <p className="adminLoading" role="status">
          Loading admin records…
        </p>
      )}
      <div
        className="tabs adminTabs"
        role="tablist"
        aria-label="Admin sections"
      >
        {Object.keys(data || {}).map((k) => (
          <button
            className={k === kind ? "active" : ""}
            role="tab"
            aria-selected={k === kind}
            aria-current={k === kind ? "true" : undefined}
            key={k}
            onClick={() => {
              tab(k);
              setScope("");
              form(null);
              find("");
              say("");
            }}
          >
            <span>{titles[k]}</span>
            <span className="adminTabCount">{data[k].length}</span>
          </button>
        ))}
      </div>
      <ErrorBox msg={msg} />
      {d ? (
        <form className="panel narrow" onSubmit={save}>
          <h3>
            {d._id ? "Edit" : "New"} · {titles[kind]}
          </h3>
          <Fields {...{ kind, d, set: form, courses: data?.courses }} />
          <div className="row actions">
            <button className="primary" disabled={busy} value="publish">
              {kind === "courses" ? "Publish course" : kind === "avResources" ? "Publish resource" : "Save"}
            </button>
            {["courses", "avResources"].includes(kind) && (
              <button disabled={busy} className="secondary" value="draft">
                Save draft
              </button>
            )}
            <button type="button" className="link" onClick={() => form(null)}>
              Cancel
            </button>
          </div>
        </form>
      ) : (
        data && (
          <>
            <div className="adminRecordsHeading">
              <div>
                <div className="eyebrow">RECORDS</div>
                <h3>{titles[kind]}</h3>
                <p>{items.length} {items.length === 1 ? "record" : "records"}</p>
              </div>
            </div>
            <div className="between filters adminFilters">
              {kind === "users" && (
                <select
                  aria-label="User role"
                  value={roleFilter}
                  onChange={(e) => filterRole(e.target.value)}
                >
                  {["All", "student", "teacher", "admin"].map((x) => (
                    <option key={x}>{x}</option>
                  ))}
                </select>
              )}
              <input
                placeholder="Search records"
                aria-label="Search records"
                value={term}
                onChange={(e) => find(e.target.value)}
              />
              {kind === "quizzes" && admin && <a className="primary" href="/admin/quizzes/create">Create quiz <Sparkles /></a>}
              {!["users", "payments", "quizzes"].includes(kind) && (
                <button
                  className="secondary"
                  onClick={() => form(preset(kind, scope))}
                >
                  {context?.action || "+ Add"}
                </button>
              )}
            </div>
            <div className="panel adminRecordsPanel">
              {!items.length && <Empty />}
              {items.map((o) => (
                <div key={o._id} className="between record adminRecord">
                  <div className="adminRecordInfo">
                    <b>{o.title || o.name || o.email}</b>
                    <p>
                      {kind === "users"
                        ? o.email + " · " + o.role
                        : kind === "payments"
                          ? "₹" +
                            o.amount / 100 +
                            " · " +
                            o.paymentId +
                            " · " +
                            date(o.createdAt)
                          : kind === "lectures"
                            ? [data.courses.find((c) => c._id === o.courseId)?.title, o.type, o.scheduledAt ? new Date(o.scheduledAt).toLocaleString("en-IN") : "", itemPrice(kind, o) ? "₹" + itemPrice(kind, o) : "Free"].filter(Boolean).join(" · ")
                            : kind === "pyqs"
                              ? o.category + " · " + o.year + " · " + (itemPrice(kind, o) ? "₹" + itemPrice(kind, o) : "Free")
                              : kind === "avResources"
                                ? resourceTitles[o.resourceType] + " · " + (o.isPublished ? "Published" : "Draft") + " · " + (itemPrice(kind, o) ? "₹" + itemPrice(kind, o) : "Free")
                                : (o.isPublished ? "Published" : "Draft") +
                                " · ₹" +
                                (kind === "quizzes" && o.isPaid === false
                                  ? 0
                                  : o.price || 0)}
                    </p>
                  </div>
                  {!["users", "payments"].includes(kind) && (
                    <div className="row" style={{ flexWrap: "wrap" }}>
                      {admin && Object.hasOwn(purchaseFields, kind) && (
                        <PriceControl {...{ kind, item: o, run, busy }} />
                      )}
                      {kind === "lectures" && o.type === "live" && safe(o.meetUrl) && <a className="primary" href={safe(o.meetUrl)} target="_blank" rel="noreferrer">Start / join class <ArrowRight /></a>}
                      {kind === "avResources" && safe(o.fileUrl) && <a className="link" href={safe(o.fileUrl)} target="_blank" rel="noreferrer">Preview</a>}
                      <button
                        className="link"
                        disabled={busy}
                        onClick={() => edit(o)}
                      >
                        Edit
                      </button>
                      {["courses", "quizzes", "avResources"].includes(kind) ? (
                        <button
                          className="secondary"
                          disabled={busy}
                          onClick={() =>
                            run(() =>
                              request("visibility", {
                                kind,
                                id: o._id,
                                publish: !o.isPublished,
                              }),
                            )
                          }
                        >
                          {o.isPublished ? "Unpublish" : "Publish"}
                        </button>
                      ) : (
                        admin && (
                          <button
                            className="link"
                            onClick={() =>
                              confirm("Remove " + o.title + "?") &&
                              run(() => request("remove", { kind, id: o._id }))
                            }
                          >
                            Remove
                          </button>
                        )
                      )}
                    </div>
                  )}
                </div>
              ))}
            </div>
          </>
        )
      )}
    </section>
  );
}
export function Publish({ draft, ok, goto }) {
  const [d, set] = state({
      category: "General",
      price: 0,
      duration: 15,
      ...draft.record,
    }),
    [busy, wait] = state(false),
    [msg, say] = state(""),
    [courses, list] = state([]);
  effect(() => {
    request("admin")
      .then((x) => list(x.courses))
      .catch((e) => say(e.message));
  }, []);
  async function save(publish) {
    wait(true);
    say("");
    try {
      const result = await request("save", {
        kind: "quizzes",
        id: d._id,
        data: {
          ...d,
          title: draft.title,
          questions: draft.questions,
          isPublished: publish,
        },
      });
      set({ ...d, _id: result.id, isPublished: publish });
      say(
        publish
          ? "Published. Students can now open this quiz."
          : "Draft saved in Admin.",
      );
    } catch (e) {
      say(e.message);
    } finally {
      wait(false);
    }
  }
  return (
    <div className="panel publishing">
      <div className="eyebrow">STAFF ONLY</div>
      <h3>Publish to student library</h3>
      <Fields {...{ kind: "quizzes", d, set, courses }} />
      <div className="row actions">
        <button
          className="primary"
          disabled={!ok || busy}
          onClick={() => save(true)}
        >
          {d.isPublished ? "Update live quiz" : "Publish quiz"}
          <ArrowRight />
        </button>
        <button
          disabled={!ok || busy}
          className="secondary"
          onClick={() => save(false)}
        >
          {d.isPublished ? "Move to draft" : "Save draft"}
        </button>
        <button className="link" onClick={() => goto("Admin")}>
          Admin panel
        </button>
      </div>
      <p role="status">{msg}</p>
      {d.isPublished && (
        <button className="link" onClick={() => goto("Quizzes")}>
          View published quizzes →
        </button>
      )}
    </div>
  );
}
