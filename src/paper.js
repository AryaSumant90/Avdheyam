const labels = ["abcd", "1234", "कखगघ"];
const digit = (n) =>
  Number(n.replace(/[०-९]/g, (d) => String("०१२३४५६७८९".indexOf(d))));
const index = (s) =>
  Math.max(...labels.map((seq) => seq.indexOf(s.toLowerCase())));
const keyHeading =
  /(?:^|\s)(?:answer\s*key|उत्तर\s*(?:कुंजी|कुञ्जी|माला|तालिका|सूची))(?=\s|[:：]|$)/giu;
function separateKey(text) {
  const answers = new Map();
  for (const heading of [...text.matchAll(keyHeading)].reverse()) {
    const suffix = text.slice(heading.index + heading[0].length);
    const entries = [
      ...suffix.matchAll(
        /(?:^|[\s,;])([0-9०-९]{1,3})\s*(?:[.):-]\s*)?\(?([a-dकखगघ1-4])\)?(?=$|[\s,;])/giu,
      ),
    ];
    if (
      !entries.length ||
      /\(a\).*?\(b\).*?\(c\).*?\(d\)/i.test(
        suffix.replace(/\d+\s*\([a-d]\)/gi, ""),
      )
    )
      continue;
    for (const [, n, letter] of entries) {
      const id = digit(n),
        val = index(letter);
      answers.set(id, answers.has(id) && answers.get(id) !== val ? -1 : val);
    }
    return { answers, body: text.slice(0, heading.index) };
  }
  return { answers, body: text };
}
// Parse each numbered block independently so a missing key cannot shift answers.
export function readPaper(text) {
  const { body, answers } = separateKey(
    text.replace(
      /ExamBharo\s+exambharo\.com[^\n]{0,500}?Page\s+\d+\s+of\s+\d+/gi,
      " ",
    ),
  );
  const starts = [
    ...body.matchAll(
      /(?:^|\s)(?:(?:q(?:uestion)?|प्रश्न)\s*[.:]?\s*)?([0-9०-९]{1,3})\s*[.)।:]\s+/giu,
    ),
  ];
  const questions = [],
    skipped = [];
  for (const [i, start] of starts.entries()) {
    const number = digit(start[1]);
    const block = body
      .slice(start.index + start[0].length, starts[i + 1]?.index)
      .replace(/\s+/g, " ")
      .trim();
    const answer =
      /(?:answer|ans\.?|उत्तर|सही उत्तर)\s*[:：-]\s*\(?([a-dकखगघ1-4])\)?(?=\s|$|[.,।])/iu.exec(
        block,
      );
    const prompt = block.slice(0, answer?.index);
    const markers = [
      ...prompt.matchAll(/(?:^|\s)(?:\(([a-d1-4कखगघ])\)|([a-dकखगघ])[.)])\s*/gi),
    ];
    const correct = answer ? index(answer[1]) : answers.get(number);
    if (
      !(correct >= 0) ||
      (answers.has(number) && answers.get(number) !== correct) ||
      !labels.includes(
        markers
          .map((m) => m[1] || m[2])
          .join("")
          .toLowerCase(),
      )
    ) {
      skipped.push(number);
      continue;
    }
    const question = prompt.slice(0, markers[0].index).trim();
    const options = markers.map((m, j) =>
      prompt.slice(m.index + m[0].length, markers[j + 1]?.index).trim(),
    );
    if (
      !question ||
      question.length > 3000 ||
      options.some((s) => !s || s.length > 1000) ||
      new Set(options).size !== 4
    ) {
      skipped.push(number);
      continue;
    }
    questions.push({
      question,
      options,
      correct,
      why: "",
      sourceNumber: number,
    });
  }
  return { questions, skipped };
}
