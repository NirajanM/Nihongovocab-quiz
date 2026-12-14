/* Minna no Nihongo I — vocabulary drill.
   English prompt, typed romaji, checked against the kana reading. */
(() => {
  "use strict";

  const vocab = window.MINNA_VOCAB;
  if (!vocab || !vocab.lessons) {
    document.getElementById("prompt").textContent = "Vocabulary data failed to load.";
    return;
  }

  const hasWanakana = typeof window.wanakana !== "undefined";
  const lessonNumbers = Object.keys(vocab.lessons).map(Number).sort((a, b) => a - b);
  const STORE_KEY = "minna-vocab:v2";
  const ADVANCE_DELAY = 520;

  const $ = (id) => document.getElementById(id);
  const els = {
    rail: $("lesson-rail"),
    prompt: $("prompt"),
    promptNote: $("prompt-note"),
    answer: $("answer"),
    mirror: $("mirror-romaji"),
    feedback: $("feedback"),
    progress: $("progress-fill"),
    remaining: $("remaining"),
    score: $("score"),
    badge: $("lesson-badge"),
    card: $("quiz-card"),
    results: $("results"),
    romajiToggle: $("romaji-toggle"),
    live: $("live-status"),
  };

  // ---------------------------------------------------------------- storage
  const defaults = { lessons: {}, settings: { romaji: false }, lastLesson: lessonNumbers[0] };
  let store = readStore();

  function readStore() {
    try {
      const parsed = JSON.parse(localStorage.getItem(STORE_KEY) || "{}");
      return {
        ...defaults,
        ...parsed,
        lessons: { ...parsed.lessons },
        settings: { ...defaults.settings, ...parsed.settings },
      };
    } catch {
      return { lessons: {}, settings: { ...defaults.settings }, lastLesson: defaults.lastLesson };
    }
  }

  function saveStore() {
    try {
      localStorage.setItem(STORE_KEY, JSON.stringify(store));
    } catch {
      /* private mode — progress just won't persist */
    }
  }

  // ------------------------------------------------------------------ helpers
  function shuffle(list) {
    const out = [...list];
    for (let i = out.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [out[i], out[j]] = [out[j], out[i]];
    }
    return out;
  }

  // Wanakana only ever emits hiragana, so katakana answers such as ノート could
  // never be typed. Fold both sides to hiragana before comparing, but keep the
  // long vowel mark: converting it turns のーと into のうと.
  function normalise(value) {
    const text = String(value ?? "").normalize("NFKC").trim();
    const kana = hasWanakana ? wanakana.toHiragana(text, { convertLongVowelMark: false }) : text;
    return kana.replace(/[\s\u3000]/g, "");
  }

  function matches(input, entry) {
    const attempt = normalise(input);
    return attempt.length > 0 && entry.kana.some((option) => normalise(option) === attempt);
  }

  function romajiOf(kana) {
    return hasWanakana ? wanakana.toRomaji(kana, { convertLongVowelMark: false }) : "";
  }

  function primaryKana(entry) {
    return entry.kana.join(" / ");
  }

  function setFeedback(kind, html) {
    els.feedback.className = "feedback" + (kind ? " " + kind : "");
    els.feedback.innerHTML = html || "";
  }

  function announce(text) {
    els.live.textContent = text;
  }

  // -------------------------------------------------------------- lesson rail
  function renderRail() {
    els.rail.replaceChildren();
    for (const n of lessonNumbers) {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "chip";
      button.textContent = String(n);
      button.dataset.lesson = String(n);
      button.setAttribute("aria-label", `Lesson ${n}`);
      if (state && state.lesson === n) button.classList.add("is-active");
      const saved = store.lessons[n];
      if (saved && saved.best > 0) {
        button.classList.add("is-seen");
        button.title = `best ${Math.round(saved.best * 100)}%`;
      }
      button.addEventListener("click", () => startLesson(n));
      els.rail.append(button);
    }
    const active = els.rail.querySelector(".is-active");
    if (active) active.setAttribute("aria-current", "true");
  }

  // ------------------------------------------------------------------- state
  let state = null;
  let advanceTimer = 0;

  function startLesson(lessonNumber, options = {}) {
    const lesson = vocab.lessons[lessonNumber];
    if (!lesson) return;

    clearTimeout(advanceTimer);
    const entries = options.only ?? lesson.entries;
    state = {
      lesson: lessonNumber,
      entries,
      queue: shuffle(entries),
      total: entries.length,
      completed: 0,
      misses: 0,
      streak: 0,
      phase: "ask",
      current: null,
      missed: new Map(),
      retry: Boolean(options.only),
    };

    store.lastLesson = lessonNumber;
    saveStore();

    els.card.hidden = false;
    els.results.hidden = true;
    els.answer.disabled = false;
    els.answer.value = "";
    els.badge.textContent = `Lesson ${lessonNumber}`;
    if (location.hash !== `#lesson-${lessonNumber}`) {
      history.replaceState(null, "", `#lesson-${lessonNumber}`);
    }
    renderRail();
    nextQuestion();
  }

  function nextQuestion() {
    clearTimeout(advanceTimer);
    setFeedback("", "");
    els.mirror.textContent = "";
    els.answer.value = "";

    if (!state.queue.length) return finish();

    state.current = state.queue[0];
    state.phase = "ask";
    els.prompt.textContent = state.current.english;
    els.promptNote.hidden = !state.current.note;
    els.promptNote.textContent = state.current.note ? `（${state.current.note}）` : "";
    els.remaining.textContent = `${state.queue.length} left`;
    els.score.textContent = state.streak > 1 ? `${state.streak} in a row` : "";
    els.progress.style.width = `${(state.completed / state.total) * 100}%`;
    els.answer.disabled = false;
    els.answer.focus();
  }

  function reveal(entry, kind) {
    const parts = [
      `<span class="answer-kana jp">${primaryKana(entry)}</span>`,
      entry.display ? `<span class="answer-kanji jp">${entry.display}</span>` : "",
      store.settings.romaji ? `<span class="answer-romaji">${romajiOf(entry.kana[0])}</span>` : "",
      entry.note ? `<span class="answer-note jp">（${entry.note}）</span>` : "",
    ].filter(Boolean);

    const speak = `<button type="button" class="speak" aria-label="Hear the answer">🔊</button>`;
    const wrapper = document.createElement("span");
    wrapper.className = "reveal " + kind;
    wrapper.innerHTML = parts.join("") + " " + speak;
    wrapper.querySelector(".speak").addEventListener("click", () => speakEntry(entry));
    return wrapper;
  }

  function speakEntry(entry) {
    if (!("speechSynthesis" in window)) return;
    const utterance = new SpeechSynthesisUtterance(entry.kana[0]);
    utterance.lang = "ja-JP";
    utterance.rate = 0.85;
    speechSynthesis.cancel();
    speechSynthesis.speak(utterance);
  }

  function submit() {
    if (!state || state.phase !== "ask") return;
    const raw = els.answer.value.trim();
    if (!raw) return;

    const entry = state.current;

    if (matches(raw, entry)) {
      state.queue.shift();
      state.completed++;
      state.streak++;
      state.phase = "wait";
      els.answer.value = "";
      els.feedback.replaceChildren();
      const line = document.createElement("span");
      line.className = "verdict ok";
      line.textContent = state.streak > 2 ? `Correct · ${state.streak} in a row` : "Correct";
      els.feedback.className = "feedback correct";
      els.feedback.append(line);
      announce("Correct");
      els.progress.style.width = `${(state.completed / state.total) * 100}%`;
      advanceTimer = window.setTimeout(nextQuestion, ADVANCE_DELAY);
      return;
    }

    state.misses++;
    state.streak = 0;
    state.missed.set(entry.english, entry);
    state.phase = "review";
    els.feedback.className = "feedback incorrect";
    els.feedback.replaceChildren(reveal(entry, "bad"));
    const hint = document.createElement("span");
    hint.className = "advance-hint";
    hint.textContent = "Enter to continue";
    els.feedback.append(hint);
    announce(`Incorrect. The answer is ${entry.kana[0]}`);

    // Retry this word later in the run instead of dropping it.
    const failed = state.queue.shift();
    state.queue.push(failed);
    els.answer.select();
  }

  function skip() {
    if (!state || state.phase !== "ask") return;
    state.misses++;
    state.streak = 0;
    state.phase = "review";
    state.missed.set(state.current.english, state.current);
    els.feedback.className = "feedback incorrect";
    els.feedback.replaceChildren(reveal(state.current, "bad"));
    const hint = document.createElement("span");
    hint.className = "advance-hint";
    hint.textContent = "Enter to continue";
    els.feedback.append(hint);
    state.queue.push(state.queue.shift());
  }

  // ----------------------------------------------------------------- results
  function finish() {
    state.phase = "done";
    els.answer.disabled = true;
    els.card.hidden = true;
    els.results.hidden = false;
    els.progress.style.width = "100%";

    const accuracy = state.total / (state.total + state.misses);
    const saved = store.lessons[state.lesson] ?? { best: 0, runs: 0 };
    store.lessons[state.lesson] = {
      best: Math.max(saved.best, accuracy),
      runs: saved.runs + 1,
    };
    saveStore();
    renderRail();

    const missedList = [...state.missed.values()];
    const next = lessonNumbers.find((n) => n > state.lesson);

    els.results.replaceChildren();

    const heading = document.createElement("div");
    heading.className = "results-head";
    heading.innerHTML = `
      <p class="eyebrow">${state.retry ? "Retry" : "Lesson " + state.lesson}</p>
      <h2 class="jp">おつかれさま</h2>
      <p class="results-sub">${state.total} words · ${state.misses} miss${state.misses === 1 ? "" : "es"}</p>`;
    els.results.append(heading);

    const stats = document.createElement("dl");
    stats.className = "stats";
    stats.innerHTML = `
      <div><dt>Accuracy</dt><dd>${Math.round(accuracy * 100)}%</dd></div>
      <div><dt>Best</dt><dd>${Math.round(store.lessons[state.lesson].best * 100)}%</dd></div>
      <div><dt>Words</dt><dd>${state.total}</dd></div>`;
    els.results.append(stats);

    if (missedList.length) {
      const wrap = document.createElement("div");
      wrap.className = "missed";
      const title = document.createElement("p");
      title.className = "missed-title";
      title.textContent = "Worth another pass";
      wrap.append(title);
      const ul = document.createElement("ul");
      for (const entry of missedList) {
        const li = document.createElement("li");
        li.innerHTML = `<span class="jp kana">${primaryKana(entry)}</span>
          ${entry.display ? `<span class="jp kanji">${entry.display}</span>` : ""}
          <span class="meaning">${entry.english}</span>`;
        ul.append(li);
      }
      wrap.append(ul);
      els.results.append(wrap);
    }

    const actions = document.createElement("div");
    actions.className = "actions";

    if (missedList.length) {
      const retry = document.createElement("button");
      retry.type = "button";
      retry.className = "primary";
      retry.textContent = `Retry ${missedList.length} missed`;
      retry.addEventListener("click", () => startLesson(state.lesson, { only: missedList }));
      actions.append(retry);
    }

    const again = document.createElement("button");
    again.type = "button";
    again.className = missedList.length ? "secondary" : "primary";
    again.textContent = "Play again";
    again.addEventListener("click", () => startLesson(state.lesson));
    actions.append(again);

    if (next) {
      const nextButton = document.createElement("button");
      nextButton.type = "button";
      nextButton.className = "secondary";
      nextButton.textContent = `Lesson ${next} →`;
      nextButton.addEventListener("click", () => startLesson(next));
      actions.append(nextButton);
    }

    els.results.append(actions);
    announce(`Lesson complete. Accuracy ${Math.round(accuracy * 100)} percent.`);
  }

  // ------------------------------------------------------------------ events
  els.answer.addEventListener("input", () => {
    const value = els.answer.value;
    els.mirror.textContent = value && hasWanakana ? wanakana.toRomaji(value, { convertLongVowelMark: false }) : "";
  });

  els.answer.addEventListener("keydown", (event) => {
    if (event.key === "Escape") {
      event.preventDefault();
      skip();
      return;
    }
    if (event.key !== "Enter") return;
    // Enter that confirms an IME candidate is not a submission.
    if (event.isComposing || event.keyCode === 229) return;
    event.preventDefault();

    if (!state) return;
    if (state.phase === "review") {
      nextQuestion();
      return;
    }
    if (state.phase === "wait") {
      clearTimeout(advanceTimer);
      nextQuestion();
      return;
    }
    submit();
  });

  els.romajiToggle.addEventListener("click", () => {
    store.settings.romaji = !store.settings.romaji;
    els.romajiToggle.setAttribute("aria-pressed", String(store.settings.romaji));
    els.romajiToggle.classList.toggle("is-on", store.settings.romaji);
    saveStore();
  });

  document.addEventListener("keydown", (event) => {
    if (event.key === "Enter" || event.key === "Escape") return;
    if (document.activeElement === els.answer) return;
    if (state && state.phase === "ask" && /^[a-zA-Z]$/.test(event.key)) els.answer.focus();
  });

  // --------------------------------------------------------------------- boot
  if (hasWanakana) {
    wanakana.bind(els.answer);
  } else {
    els.answer.placeholder = "type in kana";
    setFeedback("incorrect", "Kana conversion failed to load — you can still type kana directly.");
  }

  els.romajiToggle.setAttribute("aria-pressed", String(store.settings.romaji));
  els.romajiToggle.classList.toggle("is-on", store.settings.romaji);

  const fromHash = Number((location.hash.match(/lesson-(\d+)/) || [])[1]);
  const initial = vocab.lessons[fromHash] ? fromHash : store.lastLesson;
  startLesson(lessonNumbers.includes(initial) ? initial : lessonNumbers[0]);
})();
