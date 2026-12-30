import React, { useState, useEffect } from "react";
import {
  CheckCircle2,
  XCircle,
  MinusCircle,
  RotateCcw,
  Clock3,
} from "lucide-react";
import "./analysis.css";
const labels = ["All", "Correct", "Wrong", "Skipped"];
const icons = [null, CheckCircle2, XCircle, MinusCircle];
const percent = (a, b) => (b ? Math.round((100 * a) / b) : 0);
const duration = (s) =>
  [Math.floor(s / 60), s % 60].map((x) => String(x).padStart(2, "0")).join(":");
export function report(qs, answers, time, title) {
  const rows = qs.map((q, i) => ({
    ...q,
    index: i + 1,
    selected: answers[i],
    status: answers[i] == null ? 3 : answers[i] === q.correct ? 1 : 2,
  }));
  const tally = labels.map((_, i) =>
    i ? rows.filter((r) => r.status === i).length : rows.length,
  );
  const groups = new Map();
  for (const r of rows) {
    const name = r.topic || title;
    if (!groups.has(name))
      groups.set(name, { name, correct: 0, total: 0, misses: [] });
    const g = groups.get(name);
    g.total++;
    if (r.status === 1) g.correct++;
    else g.misses.push(r.index);
  }
  return {
    rows,
    tally,
    time,
    topics: [...groups.values()].sort(
      (a, b) =>
        a.correct / a.total - b.correct / b.total ||
        b.misses.length - a.misses.length,
    ),
  };
}
export default function Analysis({ record, retry, again, previous }) {
  const [filter, select] = useState(0);
  useEffect(() => {
    window.scrollTo(0, 0);
  }, []);
  const { rows, tally, time, topics } = record;
  const [total, correct, wrong, skipped] = tally,
    attempted = correct + wrong,
    score = percent(correct, total);
  const missed = rows
    .filter((x) => x.status !== 1)
    .map(({ status, selected, index, ...q }) => q);
  const weak = topics.filter((t) => t.misses.length).slice(0, 3);
  return (
    <div className="results">
      <section className="scoreBoard">
        <div className="scoreRing" style={{ "--score": score + "%" }}>
          <strong>{score}%</strong>
        </div>
        <div>
          <div className="eyebrow">QUIZ ANALYSIS</div>
          <h2>
            {correct} / {total} correct
          </h2>
          <div>
            {attempted} attempted ·{" "}
            {attempted
              ? percent(correct, attempted) + "% accuracy"
              : "No answers selected"}
          </div>
          <p>
            <Clock3 /> {duration(time)} elapsed · {Math.round(time / total)} sec
            per question
          </p>
          {previous && (
            <div>
              Previous score · {previous.score}/{previous.size}
            </div>
          )}
        </div>
      </section>
      <div className="tallies">
        {labels.slice(1).map((k, i) => (
          <div className={"s" + (i + 1)} key={k}>
            <b>{tally[i + 1]}</b>
            {k}
          </div>
        ))}
      </div>
      <div className="panel advice">
        <h3>What to improve</h3>
        {!missed.length ? (
          <p>
            You answered every question correctly. Try a harder set or repeat
            this quiz tomorrow without looking at your notes.
          </p>
        ) : (
          <>
            {skipped > 0 && (
              <p>
                You left {skipped} unanswered. Try those first without the
                timer, then keep the last 10% of your next test for skipped
                questions.
              </p>
            )}
            {wrong > 0 && (
              <p>
                For each wrong answer, compare your choice with the correct
                option below. Write the rule or meaning that distinguishes them,
                then try again without notes.
              </p>
            )}
            {weak.map((t) => (
              <div className="focusRow" key={t.name}>
                <strong>{t.name}</strong>
                <span>
                  {t.correct}/{t.total} correct
                </span>
                <progress max={t.total} value={t.correct} />
                <div>
                  Review{" "}
                  {t.misses
                    .slice(0, 6)
                    .map((i) => "Q" + i)
                    .join(", ")}
                  {t.misses.length > 6
                    ? " and " + (t.misses.length - 6) + " more"
                    : ""}
                </div>
              </div>
            ))}
          </>
        )}
        <div className="row actions">
          {!!missed.length && (
            <button className="primary" onClick={() => retry(missed)}>
              <RotateCcw />
              Retry mistakes
            </button>
          )}
          {again && (
            <button className="secondary" onClick={again}>
              Try again
            </button>
          )}
        </div>
      </div>
      <h3>Answer review</h3>
      <div className="tabs">
        {labels.map((l, i) => (
          <button
            key={l}
            aria-pressed={filter === i}
            className={filter === i ? "active" : ""}
            onClick={() => select(i)}
          >
            {l} · {tally[i]}
          </button>
        ))}
      </div>
      {!tally[filter] && <p>No questions in this group.</p>}
      {rows
        .filter((x) => !filter || filter === x.status)
        .map((x) => {
          const Icon = icons[x.status];
          return (
            <article className="panel answerReview" key={x.index}>
              <div className="between">
                <b>
                  Q{x.index}
                  {x.topic ? " · " + x.topic : ""}
                </b>
                <span className={"s" + x.status}>
                  <Icon /> {labels[x.status]}
                </span>
              </div>
              <h4>{x.question}</h4>
              <div className="answerLine">
                <span>Your answer</span>
                <b>
                  {x.selected == null
                    ? "Not attempted"
                    : "ABCD"[x.selected] + ". " + x.options[x.selected]}
                </b>
              </div>
              <div className="answerLine correctLine">
                <span>Correct answer</span>
                <b>
                  {"ABCD"[x.correct]}. {x.options[x.correct]}
                </b>
              </div>
              {x.why && (
                <p>
                  <b>Explanation</b> · {x.why}
                </p>
              )}
            </article>
          );
        })}
    </div>
  );
}
