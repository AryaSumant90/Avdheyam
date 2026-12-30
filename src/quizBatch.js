export const sizes = [5, 10, 15, 20, 25, 30, 50, 75, 100];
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
    const batch = await request(
      {
        ...settings,
        count: Math.min(10, count - questions.length),
        total: count,
        previous: questions.map((q) => q.question.slice(0, 120)),
      },
      signal,
    );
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
