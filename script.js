const WORD_LENGTH = 5;
const MAX_GUESSES = 6;
const STORAGE_KEY = "wordOfTheDayStateV1";
const START_DATE_UTC = Date.UTC(2026, 0, 1);

const state = {
  words: { easy: [], medium: [], hard: [] },
  mode: null,
  difficulty: null,
  answer: "",
  currentGuess: "",
  guesses: [],
  isGameOver: false,
  resultGrid: []
};

const homeScreen = document.getElementById("homeScreen");
const gameScreen = document.getElementById("gameScreen");
const dailyBtn = document.getElementById("dailyBtn");
const dailyStatus = document.getElementById("dailyStatus");
const board = document.getElementById("board");
const keyboard = document.getElementById("keyboard");
const message = document.getElementById("message");
const modeLabel = document.getElementById("modeLabel");
const resultActions = document.getElementById("resultActions");

const newGameBtn = document.getElementById("newGameBtn");
const backBtn = document.getElementById("backBtn");
const howToPlayDialog = document.getElementById("howToPlayDialog");

init();

async function init() {
  await loadWords();
  renderHome();
  renderBoard();
  renderKeyboard();
  attachEvents();
}

async function loadWords() {
  const [easy, medium, hard] = await Promise.all([
    fetch("data/easy.json").then(response => response.json()),
    fetch("data/medium.json").then(response => response.json()),
    fetch("data/hard.json").then(response => response.json())
  ]);

  state.words.easy = easy;
  state.words.medium = medium;
  state.words.hard = hard;
}

function attachEvents() {
  dailyBtn.addEventListener("click", startDailyChallenge);

  document.querySelectorAll(".difficulty-btn").forEach(button => {
    button.addEventListener("click", () => startFreePlay(button.dataset.difficulty));
  });

  document.addEventListener("keydown", event => {
    if (gameScreen.classList.contains("hidden")) return;
    handleKey(event.key);
  });

  backBtn.addEventListener("click", showHome);

  newGameBtn.addEventListener("click", () => startFreePlay(state.difficulty || "easy"));

  document.getElementById("howToPlayBtn").addEventListener("click", () => howToPlayDialog.showModal());
  document.getElementById("closeDialogBtn").addEventListener("click", () => howToPlayDialog.close());
}

function renderHome() {
  const storage = getStorage();
  const today = getTodayUtcString();
  const completedToday = storage.daily?.date === today && storage.daily?.completed;

  if (completedToday) {
    dailyStatus.textContent = `Completed today. Come back tomorrow for a new daily word.`;
    dailyBtn.disabled = true;
    dailyBtn.textContent = "Daily Challenge Completed";
    dailyBtn.style.opacity = "0.6";
    dailyBtn.style.cursor = "not-allowed";
  } else {
    dailyStatus.textContent = "One medium-difficulty word. Everyone gets the same word.";
    dailyBtn.disabled = false;
    dailyBtn.textContent = "Play Daily Challenge";
    dailyBtn.style.opacity = "1";
    dailyBtn.style.cursor = "pointer";
  }
}

function startDailyChallenge() {
  const storage = getStorage();
  const today = getTodayUtcString();

  if (storage.daily?.date === today && storage.daily?.completed) {
    renderHome();
    return;
  }

  const answer = getDailyWord();
  startGame({ mode: "daily", difficulty: "medium", answer });
}

function startFreePlay(difficulty) {
  const words = state.words[difficulty];
  const answer = words[Math.floor(Math.random() * words.length)];
  startGame({ mode: "free", difficulty, answer });
}

function startGame({ mode, difficulty, answer }) {
  state.mode = mode;
  state.difficulty = difficulty;
  state.answer = answer.toUpperCase();
  state.currentGuess = "";
  state.guesses = [];
  state.isGameOver = false;
  state.resultGrid = [];

  modeLabel.textContent = mode === "daily"
    ? "Daily Challenge · Medium"
    : `Free Play · ${capitalize(difficulty)}`;

  message.textContent = "";
  resultActions.classList.add("hidden");
  newGameBtn.classList.toggle("hidden", mode === "daily");

  homeScreen.classList.add("hidden");
  gameScreen.classList.remove("hidden");
  renderBoard();
  renderKeyboard();
}

function showHome() {
  gameScreen.classList.add("hidden");
  homeScreen.classList.remove("hidden");
  renderHome();
}

function renderBoard() {
  board.innerHTML = "";

  for (let rowIndex = 0; rowIndex < MAX_GUESSES; rowIndex++) {
    const row = document.createElement("div");
    row.className = "row";

    const guess = state.guesses[rowIndex] || (rowIndex === state.guesses.length ? state.currentGuess : "");
    const result = state.resultGrid[rowIndex];

    for (let colIndex = 0; colIndex < WORD_LENGTH; colIndex++) {
      const tile = document.createElement("div");
      tile.className = "tile";
      tile.textContent = guess[colIndex] || "";

      if (guess[colIndex]) tile.classList.add("filled");
      if (result?.[colIndex]) tile.classList.add(result[colIndex]);

      row.appendChild(tile);
    }

    board.appendChild(row);
  }
}

function renderKeyboard() {
  keyboard.innerHTML = "";
  const rows = ["QWERTYUIOP", "ASDFGHJKL", "ZXCVBNM"];
  const keyStatus = getKeyStatus();

  rows.forEach((letters, rowIndex) => {
    const keyRow = document.createElement("div");
    keyRow.className = "key-row";

    if (rowIndex === 2) keyRow.appendChild(createKey("Enter", "wide"));

    letters.split("").forEach(letter => {
      keyRow.appendChild(createKey(letter, keyStatus[letter]));
    });

    if (rowIndex === 2) keyRow.appendChild(createKey("⌫", "wide"));

    keyboard.appendChild(keyRow);
  });
}

function createKey(label, extraClass = "") {
  const button = document.createElement("button");
  button.className = `key ${extraClass}`.trim();
  button.textContent = label;
  button.addEventListener("click", () => handleKey(label));
  return button;
}

function handleKey(key) {
  if (state.isGameOver) return;

  if (key === "Enter") {
    submitGuess();
    return;
  }

if (key === "Backspace" || key === "⌫") {
  state.currentGuess = state.currentGuess.slice(0, -1);

  // Clear non-game-ending messages
  if (!state.isGameOver) {
    message.textContent = "";
  }

  renderBoard();
  return;
}

if (/^[a-zA-Z]$/.test(key) && state.currentGuess.length < WORD_LENGTH) {

  // Clear non-game-ending messages
  if (!state.isGameOver) {
    message.textContent = "";
  }

  state.currentGuess += key.toUpperCase();
  renderBoard();
}
}

function submitGuess() {
  if (state.currentGuess.length !== WORD_LENGTH) {
    showMessage("Not enough letters");
    return;
  }

  const guess = state.currentGuess.toUpperCase();

  if (!isValidGuess(guess)) {
    showMessage("Word does not exist");
    return;
  }

  const result = scoreGuess(guess, state.answer);
  state.guesses.push(guess);
  state.resultGrid.push(result);
  state.currentGuess = "";

  renderBoard();
  renderKeyboard();

  if (guess === state.answer) {
    endGame(true);
    return;
  }

  if (state.guesses.length === MAX_GUESSES) {
    endGame(false);
  }
}

function scoreGuess(guess, answer) {
  const result = Array(WORD_LENGTH).fill("absent");
  const answerLetters = answer.split("");

  for (let i = 0; i < WORD_LENGTH; i++) {
    if (guess[i] === answer[i]) {
      result[i] = "correct";
      answerLetters[i] = null;
    }
  }

  for (let i = 0; i < WORD_LENGTH; i++) {
    if (result[i] === "correct") continue;
    const matchIndex = answerLetters.indexOf(guess[i]);
    if (matchIndex !== -1) {
      result[i] = "present";
      answerLetters[matchIndex] = null;
    }
  }

  return result;
}

function endGame(won) {
  state.isGameOver = true;
  showMessage(won ? `Nice! Solved in ${state.guesses.length}/6.` : `The word was ${state.answer}.`);
  resultActions.classList.remove("hidden");

  if (state.mode === "daily") {
    const storage = getStorage();
    storage.daily = {
      date: getTodayUtcString(),
      completed: true,
      won,
      guesses: state.guesses,
      resultGrid: state.resultGrid
    };
    localStorage.setItem(STORAGE_KEY, JSON.stringify(storage));
  }
}

function isValidGuess(guess) {
  return [state.words.easy, state.words.medium, state.words.hard]
    .some(list => list.includes(guess));
}

function getKeyStatus() {
  const rank = { absent: 1, present: 2, correct: 3 };
  const status = {};

  state.guesses.forEach((guess, rowIndex) => {
    guess.split("").forEach((letter, colIndex) => {
      const result = state.resultGrid[rowIndex][colIndex];
      if (!status[letter] || rank[result] > rank[status[letter]]) {
        status[letter] = result;
      }
    });
  });

  return status;
}

function shareResult() {
  const title = state.mode === "daily"
    ? `Word of the Day ${getTodayUtcString()}`
    : `Word of the Day Free Play · ${capitalize(state.difficulty)}`;

  const score = state.guesses.includes(state.answer)
    ? `${state.guesses.length}/6`
    : "X/6";

  const emojiRows = state.resultGrid.map(row => row.map(cell => {
    if (cell === "correct") return "🟩";
    if (cell === "present") return "🟨";
    return "⬜";
  }).join(""));

  const shareText = `${title}\n${score}\n\n${emojiRows.join("\n")}`;

  navigator.clipboard.writeText(shareText)
    .then(() => showMessage("Copied result to clipboard."))
    .catch(() => showMessage("Could not copy result."));
}

function getDailyWord() {
  const todayUtc = Date.UTC(
    new Date().getUTCFullYear(),
    new Date().getUTCMonth(),
    new Date().getUTCDate()
  );

  const dayIndex = Math.floor((todayUtc - START_DATE_UTC) / 86400000);
  return state.words.medium[dayIndex % state.words.medium.length];
}

function getTodayUtcString() {
  return new Date().toISOString().slice(0, 10);
}

function getStorage() {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY)) || {};
  } catch {
    return {};
  }
}

function showMessage(text) {
  message.textContent = text;
}

function capitalize(value) {
  return value.charAt(0).toUpperCase() + value.slice(1);
}
