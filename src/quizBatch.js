export const sizes = [5, 10, 15, 20, 25, 30, 50, 75, 100, 125];
// Advance through long notes instead of resending the entire paper on every call.
export function excerpt(notes, offset, total, size) {
  if (!notes || notes.length <= size) return notes;
  const start = Math.round(
    (notes.length - size) * Math.min(1, offset / Math.max(total - 1, 1)),
  );
  return notes.slice(start, start + size);
}
export async function buildQuiz(
  settings,
  request,
  progress,
  partial = { questions: [] },
  signal,
) {
  const { count } = settings;
  const questions = [...partial.questions];
  let title = partial.title,
    stalled = 0;
  const key = (q) =>
    q.question
      .normalize("NFC")
      .toLowerCase()
      .replace(/^\s*(?:q(?:uestion)?|प्रश्न)?\s*[0-9०-९]+[.)।:\s-]+/iu, "")
      .replace(/[\s\p{P}]/gu, "");
  const seen = new Set(questions.map(key));
  while (questions.length < count) {
    signal?.throwIfAborted();
    const long =
      settings.notes?.length > 1800 || settings.language === "Sanskrit";
    const previous = questions.map((q) => q.question.slice(0, 120));
    const amount = Math.min(long ? 5 : 10, count - questions.length);
    let batch;
    for (const retry of [false, true]) {
      const offset = (questions.length + stalled * amount) % count;
      try {
        batch = await request(
          {
            ...settings,
            count: retry ? Math.min(3, amount) : amount,
            total: count,
            notes: excerpt(
              settings.notes,
              offset,
              Math.max(1, count - amount + 1),
              retry ? 1200 : 3000,
            ),
            previous: long ? previous.slice(-8) : previous,
          },
          signal,
        );
        break;
      } catch (e) {
        if (signal?.aborted || retry || ![502, 504].includes(e.status)) throw e;
      }
    }
    signal?.throwIfAborted();
    title ||= batch.title;
    const before = questions.length;
    for (const q of batch.questions) {
      const k = key(q);
      if (!k || seen.has(k)) continue;
      seen.add(k);
      questions.push(q);
      if (questions.length === count) break;
    }
    progress({ title, questions: [...questions] });
    stalled = questions.length === before ? stalled + 1 : 0;
    if (stalled >= 2)
      throw Error("Too many repeated questions. Resume or broaden the topic.");
  }
  return { title, questions };
}
