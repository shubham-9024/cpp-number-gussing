/* ============================================================================
   Number Guessing Game — Frontend Bridge to C++ WebAssembly
   ----------------------------------------------------------------------------
   IMPORTANT: All game logic (random secret number generation, input parsing,
   range validation, comparison, attempt counting, and win state) lives inside
   the compiled C++ WebAssembly module (./wasm/guessing_game.wasm).

   This JavaScript file only:
   1. Loads the Emscripten module
   2. Passes user input to the exported C++ functions
   3. Renders the state and messages returned by C++
   ============================================================================ */

"use strict";

// Status codes mirrored from cpp/game_wasm.cpp
const STATUS = Object.freeze({
  READY: -1,
  INVALID_INPUT: 0,
  OUT_OF_RANGE: 1,
  TOO_LOW: 2,
  TOO_HIGH: 3,
  WIN: 4,
  ALREADY_WON: 5,
});

// Cache DOM elements once on load
const ui = {
  engineBadge: document.getElementById("engineBadge"),
  engineStatusText: document.getElementById("engineStatusText"),
  rangeMinLabel: document.getElementById("rangeMinLabel"),
  rangeMaxLabel: document.getElementById("rangeMaxLabel"),
  attemptsValue: document.getElementById("attemptsValue"),
  activeRangeValue: document.getElementById("activeRangeValue"),
  gameStatusLabel: document.getElementById("gameStatusLabel"),
  rangeFill: document.getElementById("rangeFill"),

  gameplayView: document.getElementById("gameplayView"),
  guessForm: document.getElementById("guessForm"),
  guessInput: document.getElementById("guessInput"),
  guessButton: document.getElementById("guessButton"),
  restartButton: document.getElementById("restartButton"),

  feedbackBanner: document.getElementById("feedbackBanner"),
  feedbackIcon: document.getElementById("feedbackIcon"),
  feedbackMessage: document.getElementById("feedbackMessage"),

  historySection: document.getElementById("historySection"),
  guessHistory: document.getElementById("guessHistory"),

  winScreen: document.getElementById("winScreen"),
  winSecretNumber: document.getElementById("winSecretNumber"),
  winAttemptsCount: document.getElementById("winAttemptsCount"),
  playAgainButton: document.getElementById("playAgainButton"),

  consoleOutput: document.getElementById("consoleOutput"),
  confettiCanvas: document.getElementById("confettiCanvas"),
};

// References to wrapped C++ WebAssembly functions
let cpp = null;

// UI-only visual bounds derived from C++ feedback (never holds the secret)
let minRange = 1;
let maxRange = 100;
let visualLow = 1;
let visualHigh = 100;

// Confetti animation state
let confettiRafId = null;

/* ============================================================================
   UI Helper Functions
   ============================================================================ */

function appendConsoleLine(text) {
  ui.consoleOutput.textContent += text + "\n";
  ui.consoleOutput.scrollTop = ui.consoleOutput.scrollHeight;
}

function setEngineStatus(state, text) {
  ui.engineBadge.classList.remove("ready", "error");
  if (state === "ready" || state === "error") {
    ui.engineBadge.classList.add(state);
  }
  ui.engineStatusText.textContent = text;
}

function updateFeedback(message, variant, icon, animateType) {
  ui.feedbackBanner.className = "feedback-banner state-" + variant;
  ui.feedbackIcon.textContent = icon;
  ui.feedbackMessage.textContent = message;

  // Trigger replayable CSS animation
  ui.feedbackBanner.classList.remove("animate-pop", "animate-shake");
  void ui.feedbackBanner.offsetWidth;
  if (animateType === "shake") {
    ui.feedbackBanner.classList.add("animate-shake");
  } else if (animateType === "pop") {
    ui.feedbackBanner.classList.add("animate-pop");
  }
}

function animateAttemptsCounter(value) {
  const previous = ui.attemptsValue.textContent;
  ui.attemptsValue.textContent = String(value);

  if (previous !== String(value)) {
    ui.attemptsValue.classList.remove("stat-bump");
    void ui.attemptsValue.offsetWidth;
    ui.attemptsValue.classList.add("stat-bump");
  }
}

function updateRangeBar(isWon) {
  const span = maxRange - minRange;
  const leftPercent = ((visualLow - minRange) / span) * 100;
  const rightPercent = ((maxRange - visualHigh) / span) * 100;

  ui.rangeFill.style.left = Math.max(0, Math.min(100, leftPercent)) + "%";
  ui.rangeFill.style.right = Math.max(0, Math.min(100, rightPercent)) + "%";
  ui.rangeFill.classList.toggle("won", Boolean(isWon));

  if (isWon) {
    ui.activeRangeValue.textContent = "Found!";
  } else {
    ui.activeRangeValue.textContent = visualLow + " \u2013 " + visualHigh;
  }
}

function addHistoryChip(guess, statusCode) {
  ui.historySection.classList.remove("hidden");

  const chip = document.createElement("span");
  chip.className = "chip";

  if (statusCode === STATUS.TOO_LOW) {
    chip.classList.add("chip-low");
    chip.textContent = guess + " \u2191";
    chip.title = "Too low";
  } else if (statusCode === STATUS.TOO_HIGH) {
    chip.classList.add("chip-high");
    chip.textContent = guess + " \u2193";
    chip.title = "Too high";
  } else if (statusCode === STATUS.OUT_OF_RANGE) {
    chip.classList.add("chip-range");
    chip.textContent = guess + " !";
    chip.title = "Outside 1–100 range";
  } else if (statusCode === STATUS.WIN) {
    chip.classList.add("chip-win");
    chip.textContent = guess + " \u2713";
    chip.title = "Correct!";
  }

  ui.guessHistory.appendChild(chip);
}

function setControlsEnabled(enabled) {
  ui.guessInput.disabled = !enabled;
  ui.guessButton.disabled = !enabled;
  ui.restartButton.disabled = !enabled;
}

function showGameplayView() {
  ui.winScreen.classList.add("hidden");
  ui.gameplayView.classList.remove("hidden");
  ui.gameStatusLabel.textContent = "Playing";
}

function showWinView(secretNumber, attempts) {
  ui.winSecretNumber.textContent = String(secretNumber);
  ui.winAttemptsCount.textContent = String(attempts);
  ui.gameplayView.classList.add("hidden");
  ui.winScreen.classList.remove("hidden");
  ui.gameStatusLabel.textContent = "Winner!";
  launchConfetti();
}

/* ============================================================================
   Lightweight Celebration Confetti (Canvas)
   ============================================================================ */

function stopConfetti() {
  if (confettiRafId !== null) {
    cancelAnimationFrame(confettiRafId);
    confettiRafId = null;
  }
  const ctx = ui.confettiCanvas.getContext("2d");
  if (ctx) {
    ctx.clearRect(0, 0, ui.confettiCanvas.width, ui.confettiCanvas.height);
  }
}

function launchConfetti() {
  stopConfetti();
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
    return;
  }

  const canvas = ui.confettiCanvas;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;

  canvas.width = window.innerWidth;
  canvas.height = window.innerHeight;

  const colors = ["#8b5cf6", "#6366f1", "#38bdf8", "#34d399", "#f472b6", "#fbbf24"];
  const particles = Array.from({ length: 110 }, () => ({
    x: canvas.width * 0.5 + (Math.random() - 0.5) * 180,
    y: canvas.height * 0.35 + (Math.random() - 0.5) * 60,
    vx: (Math.random() - 0.5) * 11,
    vy: Math.random() * -10 - 3,
    size: Math.random() * 7 + 4,
    color: colors[Math.floor(Math.random() * colors.length)],
    rotation: Math.random() * Math.PI * 2,
    vRot: (Math.random() - 0.5) * 0.2,
    life: 1,
    decay: Math.random() * 0.008 + 0.006,
  }));

  function frame() {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    let alive = 0;

    for (const p of particles) {
      if (p.life <= 0) continue;
      alive++;

      p.x += p.vx;
      p.y += p.vy;
      p.vy += 0.26;
      p.rotation += p.vRot;
      p.life -= p.decay;

      ctx.save();
      ctx.globalAlpha = Math.max(0, p.life);
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rotation);
      ctx.fillStyle = p.color;
      ctx.fillRect(-p.size / 2, -p.size / 3, p.size, p.size * 0.65);
      ctx.restore();
    }

    if (alive > 0) {
      confettiRafId = requestAnimationFrame(frame);
    } else {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      confettiRafId = null;
    }
  }

  confettiRafId = requestAnimationFrame(frame);
}

/* ============================================================================
   Game Actions (Delegated Directly to C++ WebAssembly)
   ============================================================================ */

function handleGuessSubmit(event) {
  event.preventDefault();
  if (!cpp || cpp.isGameWon() === 1) return;

  const rawValue = ui.guessInput.value;

  // Send the raw string straight to C++ for validation and comparison
  const statusCode = cpp.submitGuess(rawValue);
  const message = cpp.getLastMessage();
  const attempts = cpp.getAttempts();
  const lastGuess = cpp.getLastGuess();

  animateAttemptsCounter(attempts);

  switch (statusCode) {
    case STATUS.INVALID_INPUT:
      updateFeedback(message, "error", "!", "shake");
      break;

    case STATUS.OUT_OF_RANGE:
      updateFeedback(message, "warn", "!", "shake");
      addHistoryChip(lastGuess, statusCode);
      break;

    case STATUS.TOO_LOW:
      if (lastGuess >= visualLow && lastGuess < maxRange) {
        visualLow = lastGuess + 1;
      }
      updateRangeBar(false);
      updateFeedback(message, "low", "\u2191", "pop");
      addHistoryChip(lastGuess, statusCode);
      break;

    case STATUS.TOO_HIGH:
      if (lastGuess <= visualHigh && lastGuess > minRange) {
        visualHigh = lastGuess - 1;
      }
      updateRangeBar(false);
      updateFeedback(message, "high", "\u2193", "pop");
      addHistoryChip(lastGuess, statusCode);
      break;

    case STATUS.WIN: {
      const secretNumber = cpp.getSecretNumber();
      visualLow = secretNumber;
      visualHigh = secretNumber;
      updateRangeBar(true);
      addHistoryChip(lastGuess, statusCode);
      showWinView(secretNumber, attempts);
      break;
    }

    default:
      updateFeedback(message, "neutral", "\u2726", "pop");
      break;
  }

  ui.guessInput.value = "";
  if (cpp.isGameWon() === 0) {
    ui.guessInput.focus();
  }
}

function handleRestart() {
  if (!cpp) return;

  stopConfetti();
  ui.consoleOutput.textContent = "";

  // Call the C++ restart function to generate a new secret number
  cpp.restartGame();

  visualLow = minRange;
  visualHigh = maxRange;
  ui.guessHistory.innerHTML = "";
  ui.historySection.classList.add("hidden");
  ui.guessInput.value = "";

  animateAttemptsCounter(cpp.getAttempts());
  updateRangeBar(false);
  showGameplayView();
  updateFeedback(cpp.getLastMessage(), "neutral", "\u2726", "pop");
  ui.guessInput.focus();
}

/* ============================================================================
   Bootstrap Emscripten WebAssembly Module
   ============================================================================ */

async function initGame() {
  if (typeof createGuessingGameModule !== "function") {
    setEngineStatus("error", "WASM Loader Missing");
    updateFeedback(
      "Could not load ./wasm/guessing_game.js. Please ensure the WebAssembly build exists.",
      "error",
      "!",
      "shake"
    );
    return;
  }

  try {
    const wasmModule = await createGuessingGameModule({
      // Ensures the .wasm file resolves cleanly on root and GitHub Pages subpaths
      locateFile: (path) => "./wasm/" + path,
      // Pipe authentic C++ std::cout lines directly into the UI console drawer
      print: (line) => appendConsoleLine(line),
      printErr: (line) => appendConsoleLine("[stderr] " + line),
    });

    // Wrap exported C++ functions with clean JS signatures
    cpp = {
      startGame: wasmModule.cwrap("startGame", null, []),
      restartGame: wasmModule.cwrap("restartGame", null, []),
      submitGuess: wasmModule.cwrap("submitGuess", "number", ["string"]),
      getAttempts: wasmModule.cwrap("getAttempts", "number", []),
      getSecretNumber: wasmModule.cwrap("getSecretNumber", "number", []),
      isGameWon: wasmModule.cwrap("isGameWon", "number", []),
      getLastStatus: wasmModule.cwrap("getLastStatus", "number", []),
      getLastGuess: wasmModule.cwrap("getLastGuess", "number", []),
      getMinRange: wasmModule.cwrap("getMinRange", "number", []),
      getMaxRange: wasmModule.cwrap("getMaxRange", "number", []),
      getLastMessage: wasmModule.cwrap("getLastMessage", "string", []),
    };

    minRange = cpp.getMinRange();
    maxRange = cpp.getMaxRange();
    visualLow = minRange;
    visualHigh = maxRange;

    ui.rangeMinLabel.textContent = String(minRange);
    ui.rangeMaxLabel.textContent = String(maxRange);

    // Start the initial round inside C++
    cpp.startGame();

    setEngineStatus("ready", "C++ Engine Ready");
    setControlsEnabled(true);
    animateAttemptsCounter(cpp.getAttempts());
    updateRangeBar(false);
    showGameplayView();
    updateFeedback(cpp.getLastMessage(), "neutral", "\u2726", "pop");

    ui.guessInput.focus();
  } catch (err) {
    console.error("Failed to initialize WebAssembly module:", err);
    setEngineStatus("error", "Engine Load Failed");
    ui.gameStatusLabel.textContent = "Error";
    updateFeedback(
      "Failed to load WebAssembly. Serve this site over HTTP/HTTPS (e.g. GitHub Pages or a local server).",
      "error",
      "!",
      "shake"
    );
  }
}

// Event listeners
ui.guessForm.addEventListener("submit", handleGuessSubmit);
ui.restartButton.addEventListener("click", handleRestart);
ui.playAgainButton.addEventListener("click", handleRestart);

// Keep confetti canvas sized cleanly on resize
window.addEventListener("resize", () => {
  if (confettiRafId !== null) {
    ui.confettiCanvas.width = window.innerWidth;
    ui.confettiCanvas.height = window.innerHeight;
  }
});

// Boot the game
initGame();
