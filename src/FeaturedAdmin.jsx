import React, { useEffect, useState } from "react";
import { ArrowUp, ArrowDown, Upload } from "lucide-react";
import { courses } from "./content";
import "./featuredAdmin.css";

export default function FeaturedAdmin({ request, readFile, safe }) {
  const [data, set] = useState(null),
    [order, select] = useState([]),
    [busy, wait] = useState(false),
    [message, notify] = useState("");
  useEffect(() => {
    let active = true;
    request("featuredAdmin")
      .then((d) => {
        if (active) {
          set(d);
          select(d.order);
        }
      })
      .catch((e) => notify(e.message));
    return () => {
      active = false;
    };
  }, []);
  const choices = [...(data?.courses || []), ...courses].map((c) => ({
    ...c,
    key: c._id || "lesson-" + c.i,
  }));
  const ordered = [...choices].sort(
    (a, b) =>
      (order.includes(a.key) ? order.indexOf(a.key) : Infinity) -
      (order.includes(b.key) ? order.indexOf(b.key) : Infinity),
  );
  function move(i, j) {
    const next = [...order];
    [next[i], next[j]] = [next[j], next[i]];
    select(next);
    notify("");
  }
  async function run(task) {
    wait(true);
    notify("");
    try {
      await task();
    } catch (e) {
      notify(e.message);
    } finally {
      wait(false);
    }
  }
  function banner(key, file) {
    run(async () => {
      if (file) {
        if (file.size > 1500000)
          throw Error("Please choose an image under 1.5 MB.");
        if (!["image/png", "image/webp", "image/jpeg"].includes(file.type))
          throw Error("Choose a JPG, PNG or WebP file.");
        const url = URL.createObjectURL(file);
        try {
          const img = new Image();
          img.src = url;
          await img.decode();
        } finally {
          URL.revokeObjectURL(url);
        }
      }
      const { path } = await request("featuredBanner", {
        key,
        remove: !file,
        image: file ? await readFile(file) : undefined,
      });
      set({ ...data, banners: { ...data.banners, [key]: path } });
      notify(file ? "Banner uploaded." : "Default card restored.");
    });
  }
  return (
    <section className="featureManager">
      <a href="/admin" className="link">
        ← Admin panel
      </a>
      <h2>Featured Courses</h2>
      <p>
        Tick courses and use the arrows to set their homepage order. Save your
        selection to publish it. Only published courses and free lessons are
        listed.
      </p>
      <p>
        Banner changes apply immediately. Use a wide image (1500 × 500
        recommended), JPG, PNG or WebP up to 1.5 MB. Without a banner, the
        standard course card appears.
      </p>
      {data && (
        <div className="featureBar">
          <b>{order.length} selected</b>
          <button
            className="link"
            disabled={busy}
            onClick={() => {
              select(
                order.length === choices.length
                  ? []
                  : choices.map((c) => c.key),
              );
              notify("");
            }}
          >
            {order.length === choices.length ? "Clear all" : "Select all"}
          </button>
          <button
            className="primary"
            disabled={busy}
            onClick={() =>
              run(async () => {
                await request("featuredOrder", { order });
                set({ ...data, order });
                notify(order.length ? "Selection saved." : "Slider hidden.");
              })
            }
          >
            Save selection
          </button>
          {JSON.stringify(order) !== JSON.stringify(data.order) && (
            <small>Unsaved selection</small>
          )}
          {!order.length && (
            <small>Saving an empty selection hides the slider.</small>
          )}
        </div>
      )}
      <div role="status">{busy ? "Saving…" : message}</div>
      {!data && !message && <p>Loading courses…</p>}
      {data &&
        ordered.map((c) => {
          const i = order.indexOf(c.key),
            custom = safe(data.banners[c.key]);
          return (
            <div className="featureRow" key={c.key}>
              <img
                alt={custom ? "Uploaded banner" : "Default artwork"}
                src={
                  custom ||
                  (c._id ? safe(c.thumbnail) : "/" + c.img + ".webp") ||
                  "/hero.webp"
                }
                onError={(e) => {
                  if (!e.target.src.endsWith("/hero.webp"))
                    e.target.src = "/hero.webp";
                }}
              />
              <div>
                <label>
                  <input
                    type="checkbox"
                    disabled={busy}
                    checked={i >= 0}
                    onChange={() => {
                      select(
                        i >= 0
                          ? order.filter((k) => k !== c.key)
                          : [...order, c.key],
                      );
                      notify("");
                    }}
                  />
                  {c.title}
                </label>
                <small>
                  {c._id ? "Published course" : "Free lesson"} · {c.level}
                </small>
                {i >= 0 && (
                  <div className="row">
                    #{i + 1}
                    <button
                      className="carouselArrow"
                      aria-label={"Move up " + c.title}
                      disabled={busy || i === 0}
                      onClick={() => move(i, i - 1)}
                    >
                      <ArrowUp />
                    </button>
                    <button
                      className="carouselArrow"
                      aria-label={"Move down " + c.title}
                      disabled={busy || i === order.length - 1}
                      onClick={() => move(i, i + 1)}
                    >
                      <ArrowDown />
                    </button>
                  </div>
                )}
              </div>
              <div>
                <button
                  className="secondary"
                  disabled={busy}
                  onClick={(e) => e.currentTarget.nextElementSibling.click()}
                >
                  <Upload />
                  {custom ? "Replace banner" : "Upload banner"}
                </button>
                <input
                  hidden
                  type="file"
                  aria-label={"Banner for " + c.title}
                  accept="image/jpeg,image/png,image/webp"
                  onChange={(e) => {
                    const file = e.target.files[0];
                    e.target.value = "";
                    if (file) banner(c.key, file);
                  }}
                />
                {custom && (
                  <button
                    className="link"
                    disabled={busy}
                    onClick={() => {
                      if (
                        confirm("Restore the default card for " + c.title + "?")
                      )
                        banner(c.key);
                    }}
                  >
                    Remove banner
                  </button>
                )}
              </div>
            </div>
          );
        })}
    </section>
  );
}
