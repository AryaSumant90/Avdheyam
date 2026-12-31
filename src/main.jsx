import { readPaper } from "./paper";
import {Browse} from "./Shelves";
import Analysis, { report } from "./Analysis";
import { buildQuiz, sizes } from "./quizBatch";
import { Info, info, Paths, track, tracks } from "./Info";
import {
  Account,
  Library,
  FeaturedCatalog,
  ResourceLibrary,
  adminTools,
  adminToolUrl,
  Admin,
  Publish,
  request,
  roles,
  routes,
  initial,
} from "./Portal";
import React, {
  useState as state,
  useEffect as effect,

} from "react";
import { createRoot } from "react-dom/client";
import {
  BookOpen,
  FileText,
  GraduationCap,
  FolderOpen,
  Layers,
  Video,
  BookMarked,
  ClipboardList,
  Sparkles,
  ArrowRight,
  ChevronDown,
  Bookmark,
  Menu,
  X,
  Clock3,
  Check,
  ChevronRight,
  ChevronLeft,
  ArrowLeft,
  Search,
  Upload,
  Trash2,
  Download,
  Plus,
  Save,
  Play,
  Moon,
  Sun,
  Send,
  MessageCircle,
  RotateCcw,
} from "lucide-react";
import "@fontsource-variable/dm-sans";
import "@fontsource-variable/playfair-display/wght.css";
import "@fontsource-variable/playfair-display/wght-italic.css";
import "@fontsource/noto-serif-devanagari/devanagari-500.css";
import { courses, bank } from "./content";
import "./style.css";
const pages = ["Home", "Courses", "Quiz Studio", "My Progress"];
const day = () => new Date().toLocaleDateString("sv-SE");
const savedTheme = () => {
  try {
    const saved = localStorage.getItem("avdheyam-theme");
    if (saved === "light" || saved === "dark") return saved;
  } catch {}
  return matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
};
const levels = ["Beginner", "Intermediate", "Advanced"];
const all = courses.flatMap((c) => c.lessons);
const letters = "ABCD";
const fresh = {
  name: "Student",
  done: [],
  saved: [],
  tests: [],
  history: [],
  days: [],
};
const read = (key) => {
  try {
    return JSON.parse(localStorage.getItem(key)) || fresh;
  } catch {
    return fresh;
  }
};
let access = "";
async function agent(data, signal) {
  const r = await fetch("/api/agent", {
    signal,
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      count: 5,
      level: "Beginner",
      language: "English",
      code: access,
      ...data,
    }),
  });
  const d = await r.json().catch(() => ({error:"The AI service timed out. Retry to continue."}));
  if (!r.ok || d.error) throw Object.assign(Error(d.error || "Generation failed."),{status:r.status});
  return d;
}
const shloka =
  "शरीरं बुद्धिहीनं यत्, सदा मूढं पराजितम्।\nलोको ब्राह्मणहीनस्तु, तथैव रिपुरात्मनः।।";
const units =
  typeof Intl.Segmenter === "function"
    ? Array.from(
        new Intl.Segmenter("hi", { granularity: "grapheme" }).segment(shloka),
        (v) => v.segment,
      )
    : [shloka];
function Welcome({ enter, theme, toggleTheme }) {
  const [index, advance] = state(() =>
    matchMedia("(prefers-reduced-motion: reduce)").matches ? units.length : 0,
  );
  const typing = index < units.length;
  effect(() => {
    if (!typing) return;
    const timer = setTimeout(
      () => advance(index + 1),
      units[index - 1] === "\n" ? 240 : 55,
    );
    return () => clearTimeout(timer);
  }, [index, typing]);
  return (
    <section className="welcome" lang="hi">
      <button
        className="themeToggle welcomeThemeToggle"
        type="button"
        aria-label={`Switch to ${theme === "dark" ? "light" : "dark"} mode`}
        onClick={toggleTheme}
      >
        {theme === "dark" ? <Sun /> : <Moon />}
        <span>{theme === "dark" ? "Light mode" : "Dark mode"}</span>
      </button>
      <div className="invitation">
        <div className="seal">
          <img src="/logo.webp" alt="अवधेयं संस्कृतम् का प्रतीक चिह्न" />
        </div>
        <div className="welcomeBrand">अवधेयं संस्कृतम्</div>
        <div className="ornament" aria-hidden="true">
          <svg viewBox="0 0 60 36" fill="none" stroke="currentColor">
            <path d="M30 32Q13 19 30 2Q47 19 30 32ZM30 32Q8 32 10 10Q28 14 30 32ZM30 32Q52 32 50 10Q32 14 30 32ZM30 32Q10 37 2 20L11 21M30 32Q50 37 58 20L49 21" />
          </svg>
        </div>
        <h1 lang="sa" aria-label={shloka} onClick={() => advance(units.length)}>
          <span aria-hidden="true">{shloka}</span>
          <span aria-hidden="true" className={typing ? "typing" : ""}>
            {units.slice(0, index).join("")}
            {typing && (
              <>
                <i />
                <i style={{ visibility: "hidden", fontStyle: "normal" }}>
                  {units.slice(index).join("")}
                </i>
              </>
            )}
          </span>
        </h1>
        <p>
          <b>भावार्थ</b>जिस प्रकार बुद्धि से हीन शरीर (बल, धन एवं अन्य कलाएँ होते हुए भी)
          सदा मूढ़ एवं पराजित होता है, उसी प्रकार ब्राह्मण से हीन संसार भी आत्मशत्रु (स्वयं का
          ही शत्रु) की तरह होता है।
        </p>
        <div className="credit">
          <strong>हेमन्तः</strong>
          <span>छात्र, काशी हिन्दू विश्वविद्यालय</span>
        </div>
        <button className="primary" onClick={enter}>
          अध्ययन प्रारम्भ करें <ArrowRight />
        </button>
      </div>
    </section>
  );
}
function App() {
  const [welcome, showWelcome] = state(() => initial() === "Home");
  const [theme, setTheme] = state(savedTheme);

  const [session, sessionSet] = state({}),
    [profile, keySet] = state("");
  async function refresh() {
    const info = await request();
    sessionSet(info);
    const key = info.user ? "avdheyam2-" + info.user._id : "avdheyam2";
    if (key !== profile) {
      set({ ...read(key), ...(info.user ? { name: info.user.name } : {}) });
      keySet(key);
    }
    return info;
  }
  effect(() => {
    refresh().catch(() => warn("Could not load account. Refresh to retry."));
    const back = () => go(initial());
    window.addEventListener("popstate", back);
    return () => window.removeEventListener("popstate", back);
  }, []);
  const staff = roles(session.user),
    canQuiz = session.user?.role === "admin";
  const [db, set] = state(() => read("avdheyam2")),
    [page, go] = state(initial),
    [popup, pop] = state(""),
    [menu, toggle] = state(false),
    [course, select] = state(courses[0]),
    [idx, lesson] = state(0),
    [draft, edit] = state(null),
    [savedReview, setReviewRecord] = state(null),
    [api, status] = state({}),
    [filter, search] = state(""),
    [level, setLevel] = state("All"),
    [error, warn] = state("");
  effect(() => {
    document.documentElement.dataset.theme = theme;
    document
      .querySelector('meta[name="theme-color"]')
      ?.setAttribute("content", theme === "dark" ? "#101722" : "#fffaf0");
    try {
      localStorage.setItem("avdheyam-theme", theme);
    } catch {}
  }, [theme]);
  const toggleTheme = () =>
    setTheme((current) => (current === "dark" ? "light" : "dark"));
  effect(() => {
    fetch("/api/agent")
      .then((r) => r.json())
      .then(status)
      .catch(() => status({ enabled: false }));
  }, []);
  effect(() => {
    try {
      if (profile) localStorage.setItem(profile, JSON.stringify(db));
    } catch {
      warn(
        "Browser storage full or unavailable. Export your quizzes before leaving.",
      );
    }
  }, [db, profile]);
  effect(() => {
    window.scrollTo(0, 0);
    toggle(false);
    pop("");
  }, [page, idx]);
  effect(() => {
    const close = (e) => {
      if (e.key === "Escape") {
        pop("");
        toggle(false);
      }
    };
    window.addEventListener("keydown", close);
    return () => window.removeEventListener("keydown", close);
  }, []);
  effect(() => {
    if (!menu) return;
    const outside = (event) => {
      if (!event.target.closest?.(".siteHeader")) toggle(false);
    };
    const desktop = matchMedia("(min-width: 1151px)");
    const closeDesktop = (event) => { if (event.matches) toggle(false); };
    document.addEventListener("pointerdown", outside);
    desktop.addEventListener("change", closeDesktop);
    return () => {
      document.removeEventListener("pointerdown", outside);
      desktop.removeEventListener("change", closeDesktop);
    };
  }, [menu]);
  const update = (x) => set((old) => ({ ...old, ...x }));
  const active = () => [...new Set([...db.days, day()])];
  let streak = 0,
    dt = new Date();
  if (!db.days.includes(day())) dt.setDate(dt.getDate() - 1);
  while (db.days.includes(dt.toLocaleDateString("sv-SE"))) {
    streak++;
    dt.setDate(dt.getDate() - 1);
  }
  const goto = (p) => {
    if (p === "Home") showWelcome(false);
    const dest = routes[p] || "/";
    if (location.pathname + location.search + location.hash !== dest)
      history.pushState({}, "", dest);
    go(p);
    toggle(false);
    pop("");
    search("");
    setLevel("All");
    window.scrollTo(0, 0);
  };
  const studio = () => {
    if (!canQuiz) return goto("Quizzes");
    edit(null);
    goto(pages[2]);
  };
  const start = (q) => {
    edit(q);
    goto("Test");
  };
  const editor = (q) => {
    edit(q);
    goto("Editor");
  };
  const open = (c, j = 0) => {
    select(c);
    lesson(j);
    goto("Lesson");
  };
  const mark = (i) =>
    update({
      saved: db.saved.includes(i)
        ? db.saved.filter((v) => v !== i)
        : [...db.saved, i],
    });
  const l = course.lessons[idx],
    home = page === "Home";
  const nav = (p) => (p === pages[2] ? studio() : goto(p));
  const card = (c) => {
    const count = c.lessons.filter((v) => db.done.includes(v.id)).length;
    return (
      <article key={c.i}>
        <button
          className="cover"
          onClick={() =>
            open(
              c,
              Math.max(
                0,
                c.lessons.findIndex((v) => !db.done.includes(v.id)),
              ),
            )
          }
        >
          <img src={"/" + c.img + ".webp"} />
          <span className="tag">{c.level}</span>
        </button>
        <button
          aria-label={"Bookmark " + c.title}
          aria-pressed={db.saved.includes(c.i)}
          className="pin"
          onClick={() => mark(c.i)}
        >
          <Bookmark
            size={17}
            fill={db.saved.includes(c.i) ? "currentColor" : "none"}
          />
        </button>
        <div className="pad">
          <small>{c.sa}</small>
          <h3>
            <button onClick={() => open(c)}>{c.title}</button>
          </h3>
          <div className="row muted">
            <BookOpen />3 lessons <Clock3 />
            15 min
          </div>
          <hr />
          <button
            className="between accent"
            onClick={() =>
              open(
                c,
                Math.max(
                  0,
                  c.lessons.findIndex((v) => !db.done.includes(v.id)),
                ),
              )
            }
          >
            {count === 3
              ? "Review course"
              : count
                ? "Continue course"
                : "Start course"}
            <ArrowRight />
          </button>
        </div>
      </article>
    );
  };
  effect(() => {
    document.title =
      (info[page] || (page === "Home" && "Learn & Practice") || page) +
      " | Avdheyam Sanskrit";
  }, [page]);
  const list = courses.filter(
    (c) =>
      (level === "All" || level === c.level) &&
      (page !== "Courses" || !track() || track()[4].includes(c.i)) &&
      (page !== "Saved" || db.saved.includes(c.i)) &&
      [c.title, c.sa, ...c.lessons.map((x) => x.name)]
        .join(" ")
        .toLowerCase()
        .includes(filter.toLowerCase()),
  );
  if (home && welcome)
    return (
      <Welcome
        theme={theme}
        toggleTheme={toggleTheme}
        enter={() => {
          showWelcome(false);
          window.scrollTo(0, 0);
        }}
      />
    );
  const total = db.history.reduce((n, x) => n + x.size, 0);
  return (
    <>
      <header className="siteHeader">
        <div className="wrap headerInner">
          <button className="brand headerBrand" aria-label="Avdheyam Sanskrit home" onClick={() => goto("Home")}>
            <img src="/logo.webp" alt="" />
            <span className="headerWordmark">
              <span lang="sa">अवधेयं संस्कृतम्</span>
              <b>AVDHEYAM SANSKRIT</b>
            </span>
          </button>
          <nav id="site-navigation" aria-label="Main navigation" className={menu ? "headerNav show" : "headerNav"}>
            {[
              pages[0],
              pages[1],
              "PYQs",
              "Quizzes",
              ...(canQuiz ? [pages[2]] : []),
              pages[3],
              ...(staff ? ["Admin"] : ["About", "Contact"]),
              "Saved",
            ].map((p) => {
              const selected =
                p === page ||
                (page === "Lesson" && p === "Courses") ||
                (["Editor", "Test"].includes(page) && p === pages[2]);
              const label = ({ About: "About Us", Contact: "Contact Us", Saved: "Saved courses" })[p] || p;
              return (
                <button
                  key={p}
                  className={[(selected ? "on" : ""), (p === "Saved" ? "headerSavedMobile" : "")].filter(Boolean).join(" ")}
                  aria-current={selected ? "page" : undefined}
                  onClick={() => nav(p)}
                >
                  {label}
                </button>
              );
            })}
          </nav>
          <div className="headerActions">
            <button className="headerIcon headerSaved" title="Saved courses" aria-label="Saved courses" onClick={() => goto("Saved")}>
              <Bookmark />
            </button>
            {session.user ? (
              <button className="headerAccount" aria-label="My account" title="My account" onClick={() => goto("Account")}>
                <strong>{Array.from(db.name || "Student")[0].toUpperCase()}</strong>
                <ChevronDown size={16} />
              </button>
            ) : (
              <button className="headerLogin" onClick={() => goto("Login")}>
                Log in <ArrowRight aria-hidden="true" />
              </button>
            )}
            <button
              className="headerIcon themeToggle"
              type="button"
              title={`Switch to ${theme === "dark" ? "light" : "dark"} mode`}
              aria-label={`Switch to ${theme === "dark" ? "light" : "dark"} mode`}
              onClick={toggleTheme}
            >
              {theme === "dark" ? <Sun /> : <Moon />}
            </button>
            <button className="headerIcon headerMenu" aria-label={menu ? "Close menu" : "Open menu"} aria-expanded={menu} aria-controls="site-navigation" onClick={() => toggle(!menu)}>
              {menu ? <X /> : <Menu />}
            </button>
          </div>
        </div>
      </header>
      {error && <p role="alert">{error}</p>}
      {home && (
        <section className="hero">
          <div className="wrap">
            <div className="kicker">
              <span /> विद्या ददाति विनयम् <span />
            </div>
            <h1>
              Master Sanskrit
              <br />
              <em>with confidence.</em>
            </h1>
            <p>
              Explore guided courses, practice with AI-powered quizzes, and
              track your progress at every step.
            </p>
            <div className="row actions">
              <button className="primary" onClick={() => goto("Courses")}>
                <BookOpen />
                Explore Courses
              </button>
              <button className="secondary" onClick={studio}>
                <Sparkles />
                {canQuiz ? "Create AI Quiz" : "Take a Quiz"}
              </button>
            </div>
            <button className="teacherLink" onClick={() => goto("About")}>
              <img src="/logo.webp" alt="" />
              अवधेयं संस्कृतम् के बारे में <ArrowRight />
            </button>
          </div>
        </section>
      )}
      {home && <FeaturedCatalog {...{session,open,db,mark}} />}
      <main className="wrap">
        {home && (
          <Browse>
              {[
                [FolderOpen, "Live Courses", "/courses?mode=live"],
                [Layers, "UGC NET", "/courses?level=UGC_NET"],
                [GraduationCap, "Assistant Professor", "/courses?level=ASSISTANT_PROFESSOR"],
                [FolderOpen, "TGT PGT", "/courses?level=TGT_PGT"],
                [ClipboardList, "Test Series", "/quizzes"],
                [Video, "Free Videos", "/resources?type=video"],
                [BookOpen, "E-books", "/resources?type=ebook"],
                [BookMarked, "Syllabus", "/resources?type=syllabus"],
                [FileText, "Previous Year Papers", "/pyq"],
                [FolderOpen,"शास्त्री / बी.ए.","/courses?level=UG"],
                [FolderOpen,"आचार्य / एम.ए.","/courses?level=PG"],
              ].map(([Icon, title, href]) => {
                const tool = adminTools.find((t) => t.label === title);
                return (
                  <div className="browseCell" key={href}>
                    <a className="browseTile" href={href}>
                      <span className="browseIcon"><Icon aria-hidden="true" /></span>
                      <span>{title}</span>
                      <ChevronRight aria-hidden="true" className="browseChevron" />
                    </a>
                    {staff && tool && (!tool.adminOnly || canQuiz) && (
                      <div className="browseStaffActions">
                        <a href={adminToolUrl(tool, true)}>{tool.action}</a>
                        <a href={adminToolUrl(tool)}>Manage</a>
                      </div>
                    )}
                  </div>
                );
              })}
          </Browse>
        )}
        {page === "Resources" && (
          <ResourceLibrary {...{ session, refresh, goto }} />
        )}
        {info[page] && <Info {...{ page, goto }} />}
        {page === "Courses" && <Paths compact />}
        {page === "Admin" && session.user && !staff && (
          <Info page="Denied" goto={goto} />
        )}

        {(["Account", "Signup", "Login", "Forgot", "Reset"].includes(page) ||
          (page === "Admin" && !session.user)) && (
          <Account {...{ session, page, goto, refresh }} />
        )}
        {page === "Admin" &&
          canQuiz &&
          location.pathname === "/admin/quizzes/create" && (
            <Studio {...{ api, editor, start, db, update }} />
          )}
        {page === "Admin" &&
          staff &&
          !(canQuiz && location.pathname === "/admin/quizzes/create") && (
            <Admin {...{ session, goto, editor, studio }} />
          )}
        {["Courses", "PYQs", "Quizzes"].includes(page) && (
          <Library key={page} {...{ session, goto, page, refresh, start }} />
        )}

        {((page === "Courses" && new URLSearchParams(location.search).get("mode") !== "live") || page === "Saved") && (
          <>
            <div className="between heading">
              <div>
                <div className="eyebrow">
                  LEARNING LIBRARY
                </div>
                <h2>
                  {page === "Saved"
                      ? "Saved Courses"
                      : track()
                        ? "Related practice courses"
                        : "All Courses"}
                </h2>
              </div>
            </div>
              <div className="row filters">
                <Search />
                <input
                  aria-label="Search"
                  placeholder="Search courses or lessons"
                  value={filter}
                  onChange={(e) => search(e.target.value)}
                />
                <select
                  aria-label="Level"
                  value={level}
                  onChange={(e) => setLevel(e.target.value)}
                >
                  {["All", ...levels].map((x) => (
                    <option key={x}>{x}</option>
                  ))}
                </select>
              </div>
            <div className="grid">{list.map(card)}</div>
            {!list.length && (
              <p>
                {page === "Saved" && !db.saved.length
                  ? "Bookmark a course to find it here."
                  : "No matching courses."}
              </p>
            )}
          </>
        )}
        {home && (
              <div className="panel between daily">
                <div>
                  <div className="eyebrow">DAILY PRACTICE</div>
                  <h3>Five questions for today</h3>Test your recall across all
                  six courses.
                </div>
                <button
                  className="primary"
                  onClick={() =>
                    start({ title: "Daily practice", questions: bank(all, 5) })
                  }
                >
                  Start practice <ArrowRight />
                </button>
              </div>
        )}
        {page === "Lesson" && (
          <>
            <button className="link" onClick={() => goto("Courses")}>
              <ArrowLeft /> All courses
            </button>
            <h2>{course.title}</h2>
            <div className="split">
              <aside className="panel">
                {course.lessons.map((v, j) => (
                  <button
                    className={"between item " + (j === idx ? "selected" : "")}
                    key={v.id}
                    onClick={() => lesson(j)}
                  >
                    {j + 1}. {v.name}
                    {db.done.includes(v.id) ? <Check /> : <ChevronRight />}
                  </button>
                ))}
                <button
                  className="secondary"
                  onClick={() =>
                    start({
                      title: course.title,
                      questions: bank(course.lessons, 10),
                    })
                  }
                >
                  Course test
                </button>
              </aside>
              <div className="panel">
                <div className="eyebrow">LESSON {idx + 1} OF 3</div>
                <h3>{l.name}</h3>
                <p>{l.body}</p>
                {l.pairs.map(([a, b]) => (
                  <div className="pair between" key={a}>
                    <b>{a}</b>
                    {b}
                  </div>
                ))}
                <div className="row actions">
                  <button
                    className="primary"
                    onClick={() => {
                      update({
                        done: [...new Set([...db.done, l.id])],
                        days: active(),
                      });
                      if (idx < 2) lesson(idx + 1);
                      else goto("My Progress");
                    }}
                  >
                    <Check />
                    {idx === 2 ? "Finish lesson" : "Complete & next"}
                  </button>
                  <button
                    className="secondary"
                    onClick={() =>
                      start({ title: l.name, questions: bank([l], 5) })
                    }
                  >
                    Practice lesson
                  </button>
                </div>
              </div>
            </div>
          </>
        )}
        {canQuiz && page === "Quiz Studio" && (
          <Studio
            {...{
              api: staff ? { ...api, locked: false } : api,
              editor,
              start,
              db,
              update,
            }}
          />
        )}
        {canQuiz && page === "Editor" && (
          <Editor
            {...{ draft, edit, db, update, start, studio, staff, goto }}
          />
        )}
        {page === "Test" && (
          <Test
            key={draft.title}
            previous={db.history.find(
              (h) =>
                h.title === draft.title && h.size === draft.questions.length,
            )}
            quiz={draft}
            studio={studio}
            finish={(r) =>
              update({
                history: [r, ...db.history]
                  .slice(0, 100)
                  .map((entry, j) =>
                    j < 5 ? entry : { ...entry, report: undefined },
                  ),
                days: active(),
              })
            }
          />
        )}
        {page === "My Progress" && (
          <>
            <div className="eyebrow">YOUR STUDY RECORD</div>
            <h2>My Progress</h2>
            <p>Saved in this browser for {db.name}.</p>
            <div className="grid">
              {[
                [db.done.length + "/18", "Lessons completed"],
                [
                  total
                    ? Math.round(
                        (db.history.reduce((n, h) => n + h.score, 0) * 100) /
                          total,
                      ) + "%"
                    : "—",
                  "Quiz accuracy",
                ],
                [streak, "Day streak"],
              ].map(([v, k]) => (
                <div className="panel" key={k}>
                  <h2>{v}</h2>
                  {k}
                </div>
              ))}
            </div>
            <h3>My courses</h3>
            {courses.map((c) => (
              <button
                key={c.i}
                className="between item"
                onClick={() =>
                  open(
                    c,
                    Math.max(
                      0,
                      c.lessons.findIndex((v) => !db.done.includes(v.id)),
                    ),
                  )
                }
              >
                {c.title}
                <span>
                  {c.lessons.filter((v) => db.done.includes(v.id)).length}/3
                  lessons →
                </span>
              </button>
            ))}
            <h3>Quiz history</h3>
            {!total && (
              <button className="primary" onClick={studio}>
                Take your first quiz
              </button>
            )}
            {db.history.map((v, i) => (
              <div className="between item" key={i}>
                <span>
                  {v.title} · {v.date} · {v.score}/{v.size}
                </span>
                {v.report && (
                  <button
                    className="link"
                    onClick={() => {
                      setReviewRecord(v);
                      goto("Results");
                    }}
                  >
                    Analysis
                  </button>
                )}
                {v.missed.length > 0 && (
                  <button
                    className="link"
                    onClick={() =>
                      start({ title: v.title, questions: v.missed })
                    }
                  >
                    Retry mistakes
                  </button>
                )}
              </div>
            ))}
          </>
        )}
        {page === "Results" && savedReview && (
          <div className="narrow">
            <button className="link" onClick={() => goto("My Progress")}>
              ← My Progress
            </button>
            <h2>{savedReview.title}</h2>
            <Analysis
              record={savedReview.report}
              retry={(questions) =>
                start({ title: savedReview.title, questions })
              }
            />
          </div>
        )}
      </main>
      <footer className="wrap siteFoot">
        <div className="links">
          <b>Avdheyam Sanskrit</b>
          <span>वाराणसी, उत्तर प्रदेश</span>
          <a href="mailto:bhunations@gmail.com">bhunations@gmail.com</a>
          <a href="tel:+919389917082">+91 9389917082</a>
        </div>
        <div className="links">
          {Object.keys(info)
            .filter((k) => k !== "Denied")
            .map((k) => (
              <a key={k} href={routes[k]}>
                {info[k]}
              </a>
            ))}
        </div>
        <div className="links">
          {tracks.map(([key, title]) => (
            <a key={key} href={"/courses?level=" + key}>{title}</a>
          ))}
          <button onClick={() => goto(session.user ? "Account" : "Signup")}>
            {session.user ? "मेरा खाता" : "पंजीकरण करें"}
          </button>
          <button onClick={() => goto("Admin")}>एडमिन पैनल</button>
        </div>
        <div className="creditLine">© {new Date().getFullYear()} Avdheyam</div>
      </footer>
      {page !== "Test" && (
        <button
          aria-label="Ask Guru"
          className="guru"
          onClick={() => pop("Ask Guru")}
        >
          <Sparkles /> Ask Guru
        </button>
      )}
      {popup && (
        <div className="overlay" onClick={() => pop("")}>
          <div
            className={
              "panel modal " + (popup === "Ask Guru" ? "guruModal" : "")
            }
            role="dialog"
            aria-label={popup}
            onClick={(e) => e.stopPropagation()}
          >
            {popup === "Profile" ? (
              <>
                <div className="between">
                  <h3>{popup}</h3>
                  <button aria-label="Close" onClick={() => pop("")}>
                    <X />
                  </button>
                </div>
                <form
                onSubmit={(e) => {
                  e.preventDefault();
                  update({
                    name: e.target.elements.user.value.trim() || "Student",
                  });
                  pop("");
                }}
              >
                <label>
                  Display name
                  <input name="user" defaultValue={db.name} maxLength={32} />
                </label>
                <p>Your profile, quizzes and progress stay on this device.</p>
                <button className="primary">Save profile</button>
              </form>
              </>
            ) : (
              <Tutor api={api} open={open} close={() => pop("")} />
            )}
          </div>
        </div>
      )}
    </>
  );
}
function Code({ api }) {
  return api.locked ? (
    <label>
      Studio access code
      <input
        type="password"
        defaultValue={access}
        onChange={(e) => (access = e.target.value)}
      />
    </label>
  ) : null;
}
function Tutor({ api, open, close }) {
  const [q, ask] = state(""),
    [messages, setMessages] = state([
      {
        role: "assistant",
        text: api.enabled
          ? "नमस्ते! Ask me a Sanskrit grammar, literature or exam question."
          : "नमस्ते! Search for a lesson, or ask after the AI provider is configured.",
      },
    ]),
    [busy, wait] = state(false);
  const found = courses
    .flatMap((c) => c.lessons.map((l, i) => ({ c, l, i })))
    .filter(({ l, c }) =>
      (c.title + " " + JSON.stringify(l))
        .toLowerCase()
        .includes(q.trim().toLowerCase()),
    )
    .slice(0, 4);
  return (
    <div className="guruChat">
      <header className="guruChatHeader">
        <div className="guruChatIdentity">
          <span className="guruAvatar"><MessageCircle /></span>
          <div>
            <strong>Ask Guru</strong>
            <span>{api.enabled ? "Sanskrit AI assistant" : "Lesson search"}</span>
          </div>
        </div>
        <div className="guruChatTools">
          <button
            type="button"
            aria-label="Reset conversation"
            onClick={() => setMessages([messages[0]])}
          >
            <RotateCcw />
          </button>
          <button type="button" aria-label="Close chat" onClick={close}>
            <X />
          </button>
        </div>
      </header>
      <div className="guruChatMessages" aria-live="polite">
        {messages.map((message, i) => (
          <div
            key={i}
            className={"guruMessage " + (message.role === "user" ? "user" : "assistant")}
          >
            {message.text}
          </div>
        ))}
        {busy && (
          <div className="guruTyping" aria-label="Guru is typing">
            <i /><i /><i />
          </div>
        )}
        {!busy && found.length > 0 && (
          <div className="guruSuggestions">
            <span>Suggested lessons</span>
            {found.slice(0, 3).map(({ c, l, i }) => (
              <button key={l.id} onClick={() => open(c, i)}>
                <BookOpen />
                {l.name}
                <ChevronRight />
              </button>
            ))}
          </div>
        )}
      </div>
      <form
        className="guruComposer"
        onSubmit={async (e) => {
          e.preventDefault();
          const text = q.trim();
          if (!text || busy || !api.enabled) return;
          ask("");
          setMessages((old) => [...old, { role: "user", text }]);
          wait(true);
          try {
            const data = await agent({ topic: text, mode: "tutor" });
            setMessages((old) => [
              ...old,
              { role: "assistant", text: data.answer },
            ]);
          } catch (error) {
            setMessages((old) => [
              ...old,
              { role: "assistant", text: error.message || "I could not answer that. Please try again." },
            ]);
          } finally {
            wait(false);
          }
        }}
      >
        <Code api={api} />
        <div className="guruInputRow">
          <textarea
            rows="1"
            maxLength={500}
            placeholder="Ask about sandhi, grammar..."
            value={q}
            onChange={(e) => ask(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                e.currentTarget.form?.requestSubmit();
              }
            }}
          />
          <button
            type="submit"
            aria-label="Send message"
            disabled={busy || !q.trim() || !api.enabled}
          >
            <Send />
          </button>
        </div>
      </form>
    </div>
  );
}
const quizNotesLimit = 100000;
async function extract(file, progress, signal) {
  if (file.size > 8000000) throw Error("Choose a file under 8 MB.");
  if (file.name.toLowerCase().endsWith(".txt")) return file.text();
  const pdf = await import("pdfjs-dist");
  pdf.GlobalWorkerOptions.workerSrc = (
    await import("pdfjs-dist/build/pdf.worker.min.mjs?url")
  ).default;
  const task = pdf.getDocument({ data: await file.arrayBuffer() });
  let s = "",
    scanner;
  try {
    const doc = await task.promise;
    for (let i = 1; i <= doc.numPages && s.length <= quizNotesLimit; i++) {
      signal.throwIfAborted();
      const page = await doc.getPage(i);
      let text = (await page.getTextContent()).items
        .map((o) => o.str)
        .join(" ");
      if (text.replace(/\s/g, "").length < 35) {
        progress("Scanning " + i + " / " + doc.numPages + "…");
        scanner ??= await (await import("./scan")).scanner();
        signal.throwIfAborted();
        const recognized = await scanner.read(page);
        if (recognized.trim().length > text.trim().length) text = recognized;
      }
      page.cleanup();
      s += text + "\n";
    }
  } finally {
    await scanner?.close();
    await task.destroy();
  }
  if (!s.trim())
    throw Error("No readable text. Try a clearer scan or paste notes.");
  return s;
}
function Studio({ api, editor, start, db, update }) {
  const [topic, type] = state(""),
    [notes, write] = state(""),
    [amount, num] = state("Auto"),
    [level, set] = state("Beginner"),
    [language, lang] = state("English"),
    [busy, wait] = state(""),
    [msg, say] = state("");
  const [automatic, auto] = state(true);
  const count = amount === "Auto" ? 5 : Number(amount);
  const [filename, setFilename] = state("");
  const paper = React.useMemo(() => readPaper(notes), [notes]);
  function importPaper(n, source = paper, name = filename, truncated = false) {
    editor({
      title: (topic.trim() || name || "Sanskrit practice paper").slice(0, 200),
      questions: source.questions.slice(0, n),
      importInfo: [
        truncated ? "Only the first 100,000 characters were read." : "",
        source.skipped.length
          ? "Skipped unclear question numbers: " +
            source.skipped.slice(0, 20).join(", ")
          : "",
        source.questions.length > n
          ? "Imported the first " +
            n +
            " of " +
            source.questions.length +
            " recognized questions."
          : "",
      ]
        .filter(Boolean)
        .join(" "),
    });
  }
  const [partial, saveBatch] = state(null);
  const controller = React.useRef(null);
  effect(() => () => controller.current?.abort(), []);
  const settings = {
    topic: topic.trim() || "Sanskrit based on these notes",
    notes,
    count,
    level,
    language,
    mode: "quiz",
  };
  const signature = JSON.stringify(settings);
  const saved = partial?.signature === signature ? partial.quiz : undefined;
  async function generate(input = settings) {
    const jobSignature = JSON.stringify(input);
    const job = new AbortController();
    controller.current = job;
    wait("Generating…");
    say("");
    try {
      const quiz = await buildQuiz(
        input,
        agent,
        (quiz) => saveBatch({ signature: jobSignature, quiz }),
        jobSignature === signature ? saved : undefined,
        job.signal,
      );
      if (!job.signal.aborted) editor(quiz);
    } catch (e) {
      say(
        job.signal.aborted
          ? "Paused. Resume here to keep completed questions."
          : e.message,
      );
    } finally {
      wait("");
    }
  }
  return (
    <>
      <div className="eyebrow">PERSONALIZED PRACTICE</div>
      <h2>Quiz Studio</h2>
      <p>Generate a draft, check the answers and start practicing.</p>
      <div className="split studio">
        <div className="panel">
          <fieldset
            disabled={!!busy}
            style={{ border: 0, padding: 0, margin: 0, minWidth: 0 }}
          >
            <h3>
              <Sparkles /> AI quiz maker
            </h3>
            <label>
              Topic or instructions
              <input
                value={topic}
                onChange={(e) => type(e.target.value)}
                placeholder="e.g. सन्धि for UGC NET"
                maxLength={500}
              />
            </label>
            <div className="row options">
              {[
                ["Questions", amount, ["Auto", ...sizes], num],
                ["Level", level, levels, set],
                ["Language", language, ["English", "Hindi", "Sanskrit"], lang],
              ].map(([label, value, items, fn]) => (
                <label key={label}>
                  {label}
                  <select value={value} onChange={(e) => fn(e.target.value)}>
                    {items.map((v) => (
                      <option key={v}>{v}</option>
                    ))}
                  </select>
                </label>
              ))}
            </div>
            <label style={{ display: "flex", alignItems: "center", gap: 8 }}>
              <input
                type="checkbox"
                style={{ width: 18, height: 18, margin: 0 }}
                checked={automatic}
                onChange={(e) => auto(e.target.checked)}
              />
              Create draft on upload
            </label>
            <p>
              Auto imports up to 125 marked questions. For other PDFs, Auto
              sends excerpts to AI for 5 new questions. Pick a number above to
              change the count. Scanned pages may take longer. Review before
              publishing.
            </p>
            <label>
              Source notes · optional
              <textarea
                maxLength={quizNotesLimit}
                rows="4"
                placeholder="Paste your Sanskrit text or import notes…"
                value={notes}
                onChange={(e) => write(e.target.value)}
              />
            </label>
            <div className="between">
              <label className="link">
                <Upload />
                Import PDF or TXT
                <input
                  hidden
                  type="file"
                  accept=".txt,.pdf"
                  disabled={!!busy}
                  onChange={async (e) => {
                    const file = e.target.files[0];
                    if (!file) return;
                    e.target.value = "";
                    wait("Reading…");
                    say("");
                    try {
                      const job = new AbortController();
                      controller.current = job;
                      const s = await extract(file, wait, job.signal);
                      job.signal.throwIfAborted();
                      const text = s.slice(0, quizNotesLimit);
                      const name = file.name
                        .replace(/\.(pdf|txt)$/i, "")
                        .replace(/[-_]+/g, " ");
                      write(text);
                      setFilename(name);
                      const truncated = s.length > quizNotesLimit;
                      if (!text.trim())
                        throw Error("No readable text in this file.");
                      const detected = readPaper(text);
                      if (automatic && detected.questions.length) {
                        importPaper(
                          amount === "Auto" ? 125 : count,
                          detected,
                          name,
                          truncated,
                        );
                      } else if (
                        automatic && /\.pdf$/i.test(file.name) &&
                        api.enabled !== false &&
                        !truncated
                      ) {
                        await generate({ ...settings, notes: text });
                      } else if (truncated)
                        say(
                          "Only the first 100,000 characters were imported. Review the notes before generating.",
                        );
                    } catch (err) {
                      say(
                        err.name === "AbortError"
                          ? "Import stopped."
                          : err.message,
                      );
                    } finally {
                      wait("");
                    }
                  }}
                />
              </label>
              {notes.length}/{quizNotesLimit}
            </div>
            <Code api={api} />
          </fieldset>
          {paper.questions.length > 0 && (
            <div className="panel" style={{ padding: 16, marginTop: 16 }}>
              <b>{paper.questions.length} questions with answers detected</b>
              <p>
                Import in paper order with the original options and answers. No
                AI needed. Check PDF spelling and answer keys before publishing.
              </p>
              {!!paper.skipped.length && (
                <p>
                  Skipped unclear items: {paper.skipped.slice(0, 20).join(", ")}
                  {paper.skipped.length > 20 ? "…" : ""}
                </p>
              )}
              <button
                className="primary"
                disabled={!!busy}
                onClick={() => importPaper(count)}
              >
                Import {Math.min(count, paper.questions.length)} questions
              </button>
              {paper.questions.length > count &&
                paper.questions.length <= 125 && (
                  <button
                    className="link"
                    style={{ marginTop: 12 }}
                    disabled={!!busy}
                    onClick={() => importPaper(paper.questions.length)}
                  >
                    Import all {paper.questions.length} questions <ArrowRight />
                  </button>
                )}
            </div>
          )}
          <p>
            {api.enabled
              ? "Generating sends your topic and notes to the configured AI provider. Review each answer."
              : "AI setup pending. You can still create a quiz manually."}
          </p>
          {msg && <p role="alert">{msg}</p>}
          <div className="row actions studioActions">
            <button
              className="primary"
              disabled={!!busy || !api.enabled || !(topic + notes).trim()}
              onClick={() => generate()}
            >
              <Sparkles />
              {busy ||
                (saved?.questions.length
                  ? "Resume generation"
                  : paper.questions.length
                    ? "Generate new questions with AI"
                    : "Generate & autofill")}
            </button>
            <button
              className="secondary"
              disabled={!!busy}
              onClick={() => editor({ title: "My quiz", questions: [blank()] })}
            >
              <Plus /> Build manually
            </button>
          </div>
          {!busy && saved?.questions.length > 0 && (
            <button className="link" onClick={() => editor(saved)}>
              Review {saved.questions.length} completed questions
            </button>
          )}
          {busy && (
            <button
              className="link"
              onClick={() => controller.current?.abort()}
            >
              {busy === "Generating…" ? "Pause" : "Stop import"}
            </button>
          )}
          {(busy === "Generating…" || saved) && (
            <div role="status">
              <progress value={saved?.questions.length || 0} max={count} />
              {saved?.questions.length || 0} / {count} questions ready · Keep
              this page open.
            </div>
          )}
        </div>
        <div>
          <div className="panel">
            <h3>Saved quizzes</h3>
            {!db.tests.length && <p>Quizzes you save will appear here.</p>}
            {db.tests.map((q) => (
              <div className="between item" key={q.id}>
                <button onClick={() => editor(q)}>{q.title}</button>
                <button aria-label="Play" onClick={() => start(q)}>
                  <Play />
                </button>
                <button
                  aria-label="Delete"
                  onClick={() => {
                    if (confirm("Remove saved quiz?"))
                      update({ tests: db.tests.filter((t) => t.id !== q.id) });
                  }}
                >
                  <Trash2 />
                </button>
              </div>
            ))}
          </div>
        </div>
      </div>
    </>
  );
}
const blank = () => ({
  question: "",
  options: ["", "", "", ""],
  correct: 0,
  why: "",
});
function Editor({ draft, edit, db, update, start, studio, staff, goto }) {
  const [saved, notice] = state(false);
  const qs = draft.questions;
  function change(x) {
    edit({ ...draft, ...x });
    notice(false);
  }
  const patch = (i, x) =>
    change({ questions: qs.map((q, j) => (j === i ? { ...q, ...x } : q)) });
  const ok =
    draft.title.trim() &&
    qs.every(
      (q) =>
        q.question.trim() &&
        q.options.every((a) => a.trim()) &&
        new Set(q.options.map((a) => a.trim())).size === 4,
    );
  return (
    <div className="narrow">
      <button className="link" onClick={studio}>
        <ArrowLeft /> Quizzes
      </button>
      <h2>Review quiz · {qs.length} questions</h2>
      {draft.importInfo && <p role="status">{draft.importInfo}</p>}
      <label>
        Quiz title
        <input
          value={draft.title}
          onChange={(e) => change({ title: e.target.value })}
        />
      </label>
      <p>
        Check the selected answer for each question. Edit any field before
        saving.
      </p>
      {qs.map((q, i) => (
        <div key={i} className="panel">
          <div className="between">
            <b>Question {i + 1}{q.sourceNumber && " · PDF #"+q.sourceNumber}</b>
            <button
              aria-label="Remove question"
              disabled={qs.length === 1}
              onClick={() =>
                change({ questions: qs.filter((_, j) => i !== j) })
              }
            >
              <Trash2 />
            </button>
          </div>
          <textarea
            aria-label="Question"
            value={q.question}
            onChange={(e) => patch(i, { question: e.target.value })}
          />
          {q.options.map((v, k) => (
            <div className="row" key={k}>
              <input
                type="radio"
                aria-label={"Correct " + letters[k]}
                checked={q.correct === k}
                onChange={() => patch(i, { correct: k })}
              />
              <input
                aria-label={"Option " + letters[k]}
                value={v}
                onChange={(e) =>
                  patch(i, {
                    options: q.options.map((o, j) =>
                      k === j ? e.target.value : o,
                    ),
                  })
                }
              />
            </div>
          ))}
          <label>
            Explanation
            <textarea
              value={q.why}
              onChange={(e) => patch(i, { why: e.target.value })}
            />
          </label>
        </div>
      ))}
      <button
        className="link"
        onClick={() => change({ questions: [...qs, blank()] })}
      >
        <Plus />
        Add question
      </button>
      {staff && <Publish {...{ draft, ok, goto }} />}
      <div className="dock">
        {!ok && (
          <p>Fill in the title, questions and four distinct options each.</p>
        )}
        <div className="row">
          <button
            disabled={!ok}
            className="primary"
            onClick={() => start(draft)}
          >
            Start quiz <Play />
          </button>
          <button
            disabled={!ok}
            className="secondary"
            onClick={() => {
              const q = { ...draft, id: draft.id || Date.now() };
              edit(q);
              update({ tests: [q, ...db.tests.filter((t) => t.id !== q.id)] });
              notice(true);
            }}
          >
            <Save />
            {saved ? "Saved" : "Save"}
          </button>
          <button
            disabled={!ok}
            className="link"
            onClick={() => {
              const a = document.createElement("a");
              a.href = URL.createObjectURL(
                new Blob(
                  [
                    JSON.stringify(
                      {
                        title: draft.title,
                        questions: qs.map((q) => ({
                          questionText: q.question,
                          options: q.options,
                          correctOption: q.correct,
                          explanation: q.why,
                        })),
                      },
                      null,
                      2,
                    ),
                  ],
                  { type: "application/json" },
                ),
              );
              a.download = "avdheyam-quiz.json";
              a.click();
              setTimeout(() => URL.revokeObjectURL(a.href), 1000);
            }}
          >
            <Download />
            JSON
          </button>
        </div>
      </div>
    </div>
  );
}
function Exam({ quiz, finish, studio, previous }) {
  const [answers, record] = state({}),
    [idx, jump] = state(0),
    [deadline, begin] = state(0),
    [left, tick] = state(0),
    [done, complete] = state(false),
    [review, setReview] = state(null);
  const qs = quiz.questions,
    q = qs[idx],
    attempted = Object.keys(answers).length;
  const submit = () => {
    if (done) return;
    const missed = qs.filter((x, j) => answers[j] !== x.correct);
    complete(
      report(qs, answers, Math.max(0, quiz.duration * 60 - left), quiz.title),
    );
    finish({
      title: quiz.title,
      report: report(
        qs,
        answers,
        Math.max(0, quiz.duration * 60 - left),
        quiz.title,
      ),
      score: qs.length - missed.length,
      size: qs.length,
      missed,
      date: day(),
    });
  };
  effect(() => {
    if (!deadline || done) return;
    const timer = setInterval(() => {
      const remaining = Math.max(0, Math.ceil((deadline - Date.now()) / 1000));
      tick(remaining);
      if (!remaining) {
        clearInterval(timer);
        submit();
      }
    }, 500);
    return () => clearInterval(timer);
  }, [deadline, done, answers]);
  if (review) return <Test quiz={review} finish={finish} studio={studio} />;
  const missed = qs.filter((x, j) => answers[j] !== x.correct);
  return (
    <section className="narrow">
      <button className="link" onClick={studio}>
        <ArrowLeft /> Quizzes
      </button>
      <h2>{quiz.title}</h2>
      {!deadline ? (
        <div className="panel">
          <h3>
            {qs.length} questions · {quiz.duration} minutes
          </h3>
          <p>
            You can revisit questions before submitting. The test submits
            automatically when time runs out. Unanswered questions earn no
            marks. Stay on this page until you finish.
          </p>
          <button
            className="primary"
            onClick={() => {
              tick(quiz.duration * 60);
              begin(Date.now() + quiz.duration * 60000);
            }}
          >
            Start test <Play />
          </button>
        </div>
      ) : done ? (
        <Analysis
          record={done}
          previous={previous}
          retry={(questions) => setReview({ title: quiz.title, questions })}
          again={() => {
            record({});
            jump(0);
            complete(false);
            begin(0);
            window.scrollTo(0, 0);
          }}
        />
      ) : (
        <div className="panel">
          <div className="between">
            <b>
              Question {idx + 1} / {qs.length}
            </b>
            <strong role="timer">
              {Math.floor(left / 60)}:{String(left % 60).padStart(2, "0")}
            </strong>
          </div>
          <progress value={attempted} max={qs.length} />
          <h3>{q.question}</h3>
          {q.options.map((o, i) => (
            <button
              key={i}
              className={"answer " + (answers[idx] === i ? "chosen" : "")}
              aria-pressed={answers[idx] === i}
              onClick={() => record({ ...answers, [idx]: i })}
            >
              {letters[i]}. {o}
            </button>
          ))}
          <div className="row actions">
            <button disabled={!idx} onClick={() => jump(idx - 1)}>
              Previous
            </button>
            <button
              disabled={idx === qs.length - 1}
              onClick={() => jump(idx + 1)}
            >
              Next
            </button>
            <button
              className="primary"
              onClick={() => {
                if (
                  confirm(
                    "Submit " + attempted + " of " + qs.length + " answers?",
                  )
                )
                  submit();
              }}
            >
              Submit test
            </button>
          </div>
          <div className="tabs">
            {qs.map((_, j) => (
              <button
                key={j}
                aria-current={j === idx}
                className={answers[j] !== undefined ? "active" : ""}
                onClick={() => jump(j)}
              >
                {j + 1}
              </button>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}
function Test({ quiz, finish, studio, previous }) {
  const [prior] = state(previous);
  return quiz.duration > 0 ? (
    <Exam previous={prior} {...{ quiz, finish, studio }} />
  ) : (
    <Practice previous={prior} {...{ quiz, finish, studio }} />
  );
}
function Practice({ quiz, finish, studio, previous }) {
  const [started, resetTime] = state(Date.now),
    [result, saveResult] = state(null);
  const [qs, load] = state(quiz.questions),
    [answers, record] = state([]),
    [i, next] = state(0);
  const q = qs[i],
    a = answers[i],
    missed = qs.filter((v, j) => v.correct !== answers[j]),
    score = qs.length - missed.length;
  function retry(items) {
    resetTime(Date.now());
    saveResult(null);
    window.scrollTo(0, 0);
    load(items);
    next(0);
    record([]);
  }
  return (
    <div className="narrow">
      <button className="link" onClick={studio}>
        <ArrowLeft /> Quizzes
      </button>
      <h2>{quiz.title}</h2>
      <div className={q ? "panel" : ""}>
        {q ? (
          <>
            <div className="eyebrow">
              QUESTION {i + 1} / {qs.length}
            </div>
            <progress max={qs.length} value={answers.length} />
            <h3>{q.question}</h3>
            {q.options.map((o, k) => (
              <button
                key={k}
                className={
                  "answer " +
                  (a === undefined
                    ? ""
                    : q.correct === k
                      ? "right"
                      : a === k
                        ? "wrong"
                        : "")
                }
                disabled={a !== undefined}
                onClick={() => record([...answers, k])}
              >
                {letters[k]}. {o}
              </button>
            ))}
            {a !== undefined && (
              <>
                <p>
                  <b>
                    {a === q.correct
                      ? "Correct!"
                      : "Correct answer · " + letters[q.correct]}
                  </b>{" "}
                  {q.why}
                </p>
                <button
                  className="primary"
                  onClick={() => {
                    if (i + 1 === qs.length) {
                      const analysis = report(
                        qs,
                        answers,
                        Math.round((Date.now() - started) / 1000),
                        quiz.title,
                      );
                      saveResult(analysis);
                      finish({
                        report: analysis,
                        title: quiz.title,
                        score,
                        size: qs.length,
                        missed,
                        date: day(),
                      });
                    }
                    next(i + 1);
                  }}
                >
                  {i + 1 === qs.length ? "See results" : "Next question"}
                  <ArrowRight />
                </button>
              </>
            )}
          </>
        ) : (
          <Analysis
            record={result}
            previous={qs === quiz.questions ? previous : null}
            retry={retry}
            again={() => retry(quiz.questions)}
          />
        )}
      </div>
    </div>
  );
}
createRoot(document.getElementById("root")).render(<App />);
