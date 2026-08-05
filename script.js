// Minna no Nihongo Lesson 11 Vocabulary (Kana + English)
const lesson11Vocab = [
  { kana: "います", english: "have (a child)" },
  { kana: "います", english: "stay, be (in Japan)" },
  { kana: "かかります", english: "take (time or money)" },
  { kana: "やすみます", english: "take a day off" },
  { kana: "ひとつ", english: "one (thing)" },
  { kana: "ふたつ", english: "two (things)" },
  { kana: "みっつ", english: "three (things)" },
  { kana: "よっつ", english: "four (things)" },
  { kana: "いつつ", english: "five (things)" },
  { kana: "むっつ", english: "six (things)" },
  { kana: "ななつ", english: "seven (things)" },
  { kana: "やっつ", english: "eight (things)" },
  { kana: "ここのつ", english: "nine (things)" },
  { kana: "とお", english: "ten (things)" },
  { kana: "いくつ", english: "how many" },
  { kana: "ひとり", english: "one person" },
  { kana: "ふたり", english: "two people" },
  { kana: "りんご", english: "apple" },
  { kana: "みかん", english: "mandarin orange" },
  { kana: "サンドイッチ", english: "sandwich" },
  { kana: "カレー", english: "curry" },
  { kana: "アイスクリーム", english: "ice cream" },
  { kana: "きって", english: "postage stamp" },
  { kana: "はがき", english: "postcard" },
  { kana: "ふうとう", english: "envelope" },
  { kana: "そくたつ", english: "special delivery" },
  { kana: "かきとめ", english: "registered mail" },
  { kana: "エアメール", english: "airmail" },
  { kana: "ふなびん", english: "sea mail" },
  { kana: "りょうしん", english: "parents" },
  { kana: "きょうだい", english: "brothers and sisters" },
  { kana: "あに", english: "my elder brother" },
  { kana: "おにいさん", english: "someone else's elder brother" },
  { kana: "あね", english: "my elder sister" },
  { kana: "おねえさん", english: "someone else's elder sister" },
  { kana: "おとうと", english: "my younger brother" },
  { kana: "おとうとさん", english: "someone else's younger brother" },
  { kana: "いもうと", english: "my younger sister" },
  { kana: "いもうとさん", english: "someone else's younger sister" },
  { kana: "がいこく", english: "foreign country" },
  { kana: "ぜんぶで", english: "in total" },
  { kana: "みんな", english: "all, everything" }
];

// Helper to shuffle array
function shuffle(array) {
  for (let i = array.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [array[i], array[j]] = [array[j], array[i]];
  }
  return array;
}

let queue = shuffle([...lesson11Vocab]);
let currentWord = null;

const englishDisplay = document.getElementById("english-word");
const inputField = document.getElementById("kana-input");
const feedbackDisplay = document.getElementById("feedback");
const remainingDisplay = document.getElementById("remaining");

// Bind Wanakana to convert typing live into Kana
wanakana.bind(inputField);

function loadNextQuestion() {
  if (queue.length === 0) {
    englishDisplay.textContent = "🎉 Lesson 11 Complete!";
    inputField.style.display = "none";
    feedbackDisplay.textContent = "";
    remainingDisplay.textContent = "";
    return;
  }
  currentWord = queue[0];
  englishDisplay.textContent = currentWord.english;
  inputField.value = "";
  remainingDisplay.textContent = `Words remaining: ${queue.length}`;
}

inputField.addEventListener("keydown", function (event) {
  if (event.key === "Enter") {
    const userInputValue = inputField.value.trim();

    if (!userInputValue) return;

    if (userInputValue === currentWord.kana) {
      feedbackDisplay.textContent = "Correct!";
      feedbackDisplay.className = "feedback correct";
      queue.shift(); // Remove correctly answered word
    } else {
      feedbackDisplay.textContent = `Incorrect! Correct answer: ${currentWord.kana}`;
      feedbackDisplay.className = "feedback incorrect";
      // Move current word to the end of the queue to repeat later
      const failedWord = queue.shift();
      queue.push(failedWord);
    }

    loadNextQuestion();
  }
});

loadNextQuestion();
