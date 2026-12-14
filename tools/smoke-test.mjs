// Headless smoke test for the static app.
// Loads index.html in jsdom, evaluates the three real scripts in order, and
// drives the quiz the way a learner would (type + Enter).
//
//   node tools/smoke-test.mjs
//
// Exits non-zero on the first failed assertion.

import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { JSDOM } from "jsdom";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const read = (file) => readFileSync(join(root, file), "utf8");

let checks = 0;
function ok(condition, label, detail = "") {
  checks += 1;
  if (condition) {
    console.log(`  ok  ${label}`);
    return;
  }
  console.error(`  FAIL ${label}${detail ? `\n       ${detail}` : ""}`);
  process.exit(1);
}

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

const dom = new JSDOM(read("index.html"), {
  url: "https://example.test/",
  runScripts: "outside-only",
  pretendToBeVisual: true,
});

const { window } = dom;
window.eval(read("vendor/wanakana.min.js"));
window.eval(read("data/vocab.js"));
window.eval(read("app.js"));

const doc = window.document;
const $ = (selector) => doc.querySelector(selector);
const VOCAB = window.MINNA_VOCAB;
const toHiragana = (text) => window.wanakana.toHiragana(text, { convertLongVowelMark: false });

function activeLesson() {
  const chip = $(".chip.is-active");
  return chip ? Number(chip.dataset.lesson) : null;
}

function currentEntry() {
  const lesson = activeLesson();
  const prompt = $("#prompt").textContent;
  const entries = lesson && VOCAB.lessons[lesson] ? VOCAB.lessons[lesson].entries : [];
  return {
    lesson,
    prompt,
    entry: entries.find((candidate) => candidate.english === prompt),
  };
}

function type(value) {
  const input = $("#answer");
  input.value = value;
  input.dispatchEvent(new window.Event("input", { bubbles: true }));
  input.dispatchEvent(
    new window.KeyboardEvent("keydown", { key: "Enter", keyCode: 13, bubbles: true, cancelable: true }),
  );
}

function clickChip(lesson) {
  const chip = doc.querySelector(`.chip[data-lesson="${lesson}"]`);
  ok(Boolean(chip), `lesson ${lesson} chip exists`);
  chip.dispatchEvent(new window.MouseEvent("click", { bubbles: true, cancelable: true }));
}

async function answerCorrectly() {
  const { lesson, prompt, entry } = currentEntry();
  ok(Boolean(entry), `prompt maps to an entry in lesson ${lesson}`, `prompt was ${JSON.stringify(prompt)}`);
  ok(entry.kana.length > 0, `entry "${prompt}" has a kana answer`);
  // Feed the hiragana reading, so katakana words are exercised too.
  type(toHiragana(entry.kana[0]));
  ok($("#feedback").textContent.includes("Correct"), `"${prompt}" accepted ${toHiragana(entry.kana[0])}`,
    `feedback was ${JSON.stringify($("#feedback").textContent)}`);
  return entry;
}

console.log("\nrendering");
ok($$count("#lesson-rail .chip") === 25, "rail renders 25 lesson chips",
  `found ${$$count("#lesson-rail .chip")}`);
function $$count(selector) {
  return doc.querySelectorAll(selector).length;
}
ok($("#prompt").textContent.trim().length > 0, "first prompt is populated");
ok(Boolean(currentEntry().entry), "first prompt is a vocab entry");

console.log("\ncorrect answer advances");
const first = currentEntry().prompt;
await answerCorrectly();
await sleep(700);
ok(currentEntry().prompt !== first, "a new word appears after a correct answer",
  `still showing ${JSON.stringify(currentEntry().prompt)}`);
ok($("#feedback").textContent.trim() === "", "feedback is cleared for the next word",
  `feedback was ${JSON.stringify($("#feedback").textContent)}`);

console.log("\nwrong answer reveals the reading");
const wrongTarget = currentEntry();
type("zzzz");
const feedback = $("#feedback").textContent;
ok(feedback.includes(wrongTarget.entry.kana[0]), "reveal shows the expected reading",
  `feedback was ${JSON.stringify(feedback)}`);
ok(feedback.includes("Enter to continue"), "reveal waits for Enter");
$("#answer").value = "";
$("#answer").dispatchEvent(
  new window.KeyboardEvent("keydown", { key: "Enter", keyCode: 13, bubbles: true, cancelable: true }),
);
ok($("#feedback").textContent.trim() === "", "Enter clears the review state");

console.log("\nkatakana words accept their hiragana reading (lesson 25)");
clickChip(25);
ok(activeLesson() === 25, "lesson 25 is active");
let katakanaSeen = 0;
for (let index = 0; index < VOCAB.lessons[25].entries.length; index += 1) {
  if ($("#results").hidden === false) break;
  const entry = await answerCorrectly();
  if (/[\u30a1-\u30fa]/.test(entry.kana[0])) katakanaSeen += 1;
  await sleep(700);
}
ok(katakanaSeen > 0, `answered ${katakanaSeen} katakana word(s) using hiragana input`);
ok($("#results").hidden === false, "finishing the lesson shows the results card");
ok($("#results").textContent.includes("100%"), "results report perfect accuracy",
  `results were ${JSON.stringify($("#results").textContent.slice(0, 160))}`);

console.log(`\n${checks} checks passed\n`);
