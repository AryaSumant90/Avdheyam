import React, { useState, useEffect } from "react";
import useEmblaCarousel from "embla-carousel-react";
import { ArrowLeft, ArrowRight, Pause, Play, Bookmark } from "lucide-react";
import { courses } from "./content";
import "./shelves.css";

const motion = "(prefers-reduced-motion: reduce)";
const options = { breakpoints: { [motion]: { duration: 0 } } };
function Arrows({ api, label, loop = false }) {
  const [, refresh] = useState(0);
  useEffect(() => {
    if (!api || loop) return;
    const sync = () => refresh((v) => v + 1);
    api.on("select", sync).on("reInit", sync);
    return () => {
      api.off("select", sync).off("reInit", sync);
    };
  }, [api, loop]);
  return (
    <div className="row shelfArrows">
      <button
        className="carouselArrow"
        aria-label={"Previous " + label}
        disabled={!api?.canScrollPrev()}
        onClick={() => api.scrollPrev()}
      >
        <ArrowLeft />
      </button>
      <button
        className="carouselArrow"
        aria-label={"Next " + label}
        disabled={!api?.canScrollNext()}
        onClick={() => api.scrollNext()}
      >
        <ArrowRight />
      </button>
    </div>
  );
}
export function Browse({ children }) {
  const [ref, api] = useEmblaCarousel({
    ...options,
    align: "start",
    slidesToScroll: "auto",
  });
  return (
    <section className="browseSection" aria-labelledby="browse-title">
      <div className="between">
        <h2 id="browse-title">
          Browse <span lang="hi">अध्ययन विकल्प</span>
        </h2>
        <Arrows api={api} label="folders" />
      </div>
      <div ref={ref} className="folderWindow">
        <div className="folders">{children}</div>
      </div>
    </section>
  );
}
export function Highlights({ published, featured, open, db, mark }) {
  const available = [...published, ...courses];
  const byKey = new Map(available.map((c) => [c._id ?? "lesson-" + c.i, c]));
  const slides = featured
    ? featured.order.map((key) => byKey.get(key)).filter(Boolean)
    : available;
  const multiple = slides.length > 1;
  const [ref, api] = useEmblaCarousel({
    ...options,
    loop: slides.length > 2,
    containScroll: false,
    align: "center",
    duration: 32,
  });
  const [paused, pause] = useState(() => matchMedia(motion).matches);
  const [hover, setHover] = useState(false);
  const [index, setIndex] = useState(0);

  useEffect(() => {
    if (!api) return;
    const select = () => setIndex(api.selectedScrollSnap());
    const stop = () => pause(true);
    const drag = () => setHover(true);
    const release = () => setHover(false);
    const reduced = matchMedia(motion);
    reduced.addEventListener("change", stop);
    api
      .on("select", select)
      .on("reInit", select)
      .on("pointerDown", drag)
      .on("pointerUp", release);
    return () => {
      api
        .off("select", select)
        .off("reInit", select)
        .off("pointerDown", drag)
        .off("pointerUp", release);
      reduced.removeEventListener("change", stop);
    };
  }, [api]);
  useEffect(() => {
    if (!api || paused || hover || !multiple) return;
    const timer = setInterval(() => {
      if (!document.hidden)
        api.canScrollNext() ? api.scrollNext() : api.scrollTo(0);
    }, 4200);
    return () => clearInterval(timer);
  }, [api, paused, hover, index, multiple]);
  return (
    <section
      className="spotlight"
      aria-label="Featured Courses"
      aria-roledescription="carousel"
      onFocus={(e) => {
        if (
          e.target.matches(":focus-visible") &&
          !e.target.closest(".togglePlay")
        )
          pause(true);
      }}
    >
      <div className="between heading wrap">
        <h2>Featured Courses</h2>
        <a href="/courses" className="link">
          View all <ArrowRight />
        </a>
      </div>
      <div
        className="showcase"
        onPointerMove={(e) => {
          if (e.pointerType === "mouse") setHover(true);
        }}
        onMouseLeave={() => setHover(false)}
      >
        <div ref={ref} className="slideWindow">
          <div className="banners">
            {slides.map((c, i) => {
              const free = !c._id;
              const banner = featured?.banners[c._id ?? "lesson-" + c.i];
              const saved = free && db.saved.includes(c.i);
              const Tag = free ? "button" : "a";
              const action = free
                ? {
                    onClick: () =>
                      open(
                        c,
                        Math.max(
                          0,
                          c.lessons.findIndex((l) => !db.done.includes(l.id)),
                        ),
                      ),
                  }
                : { href: "/courses/" + c._id };
              return (
                <div
                  key={c._id ?? c.i}
                  className="slideSlot"
                  inert={index !== i}
                >
                  <div className={"poster tone" + (i % 4)}>
                    {banner ? (
                      <Tag
                        {...action}
                        className="fullBanner"
                        aria-label={"Open " + c.title}
                        draggable="false"
                      >
                        <img src={banner} alt={c.title} draggable="false" />
                      </Tag>
                    ) : (
                      <>
                        <img
                          alt=""
                          draggable="false"
                          src={free ? "/" + c.img + ".webp" : c.image}
                          onError={(e) => {
                            if (!e.currentTarget.src.endsWith("/hero.webp"))
                              e.currentTarget.src = "/hero.webp";
                          }}
                        />
                        <Tag
                          {...action}
                          className="posterCopy"
                          draggable="false"
                        >
                          <span>
                            {c.level?.replaceAll("_", " ")} ·{" "}
                            {c.price > 0 ? "₹" + c.price : "Free"}
                          </span>
                          <strong>{c.title}</strong>
                          <small>
                            {free
                              ? c.sa + "  ·  3 lessons"
                              : c.subject || c.description}
                          </small>
                          <b>
                            {free
                              ? c.lessons.some((l) => db.done.includes(l.id))
                                ? "Resume course"
                                : "Start course"
                              : "View course"}{" "}
                            <ArrowRight />
                          </b>
                        </Tag>
                      </>
                    )}
                    {free && (
                      <button
                        className="posterSave"
                        aria-label={"Bookmark " + c.title}
                        aria-pressed={saved}
                        onClick={() => mark(c.i)}
                      >
                        <Bookmark fill={saved ? "currentColor" : "none"} />
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
        {multiple && <Arrows api={api} label="featured course" />}
      </div>
      {multiple && (
        <div className="indicator">
          <button
            className="togglePlay"
            aria-label={paused ? "Play slides" : "Pause slides"}
            onClick={() => pause(!paused)}
          >
            {paused ? <Play /> : <Pause />}
          </button>
          {slides.map((c, i) => (
            <button
              key={i}
              aria-label={"Show " + c.title}
              aria-current={i === index}
              onClick={() => api.scrollTo(i)}
            />
          ))}
        </div>
      )}
    </section>
  );
}
