# Number Guessing Game (C++ + WebAssembly)

A standalone, responsive web version of the classic **Number Guessing Game**, powered directly by the original C++ console game logic compiled to **WebAssembly** with **Emscripten**.

## Features

- **Real C++ Game Engine in the Browser**: Preserves the original C++ source (`cpp/Task4_GuessingGame.cpp`) and runs the exact random number generation, validation, attempt counting, and feedback logic via WebAssembly (`wasm/guessing_game.wasm`).
- **Modern Dark Gaming UI**: Deep dark theme with purple/blue gradients, glassmorphism card, smooth micro-animations, visual active range meter, and celebratory winning screen with confetti.
- **Complete Input Validation (in C++)**: Handles non-numeric text, decimals, trailing characters, empty input, and numbers outside the `1–100` range.
- **Live Guess History & Restart**: Track every guess with directional hints and restart anytime for a fresh secret number.
- **Live C++ Console Output**: Expandable drawer displaying the real `std::cout` output streamed directly from WebAssembly.
- **Responsive Design**: Works cleanly on mobile, tablet, and desktop screens.
- **GitHub Pages Ready**: `index.html` lives at the deployment root with relative paths (`./`) and `.nojekyll`.

## Project Structure

```text
cpp-project-show/
├── index.html                  # Standalone entry point (GitHub Pages root)
├── css/
│   └── styles.css              # Modern dark purple/blue gaming UI
├── js/
│   └── app.js                  # Thin JS bridge calling C++ WebAssembly exports
├── wasm/
│   ├── guessing_game.js        # Emscripten JS glue module
│   └── guessing_game.wasm      # Compiled C++ WebAssembly binary
├── cpp/
│   ├── Task4_GuessingGame.cpp  # Original C++ console program (untouched)
│   ├── game_wasm.cpp           # Thin Emscripten C++ adapter preserving exact logic
│   ├── build_wasm.ps1          # Reproducible Windows PowerShell build script
│   └── build_wasm.sh           # Reproducible Linux/macOS/WSL build script
├── .nojekyll                   # Ensures GitHub Pages serves static files directly
└── README.md                   # Documentation and deployment instructions
```

## Technical Architecture

1. **`cpp/game_wasm.cpp`** wraps the exact game logic from `cpp/Task4_GuessingGame.cpp` using `extern "C"` and `EMSCRIPTEN_KEEPALIVE`:
   - `startGame()` — seeds PRNG with `srand(static_cast<unsigned int>(time(0)))` and picks `rand() % 100 + 1`.
   - `restartGame()` — resets attempts and picks a fresh secret number between `1` and `100`.
   - `submitGuess(const char* input)` — validates integer input in C++, increments attempts for numeric guesses, and returns a status code (`0` invalid, `1` out of range, `2` too low, `3` too high, `4` win, `5` already won).
   - Getter functions: `getAttempts()`, `getSecretNumber()` (only revealed after winning), `isGameWon()`, `getLastStatus()`, `getLastGuess()`, `getMinRange()`, `getMaxRange()`, and `getLastMessage()`.
2. **`js/app.js`** loads `./wasm/guessing_game.js` with `locateFile: (path) => "./wasm/" + path`, pipes C++ `std::cout` into the expandable console drawer, and updates the UI based strictly on the return values from C++.

## Run Locally

WebAssembly modules must be served over HTTP/HTTPS (opening `index.html` via `file://` will be blocked by browser CORS rules).

Using Python:

```bash
python -m http.server 8000
```

Then open `http://localhost:8000` in your browser.

## Rebuild WebAssembly (Optional)

The compiled `wasm/guessing_game.js` and `wasm/guessing_game.wasm` files are already included. If you modify `cpp/game_wasm.cpp` and have [Emscripten (`emsdk`)](https://emscripten.org/docs/getting_started/downloads.html) installed:

**Windows (PowerShell):**
```powershell
.\cpp\build_wasm.ps1
```

**macOS / Linux / WSL:**
```bash
chmod +x ./cpp/build_wasm.sh
./cpp/build_wasm.sh
```

## Deploy to GitHub Pages

1. **Create a GitHub repository** (for example, `number-guessing-game-wasm`).
2. **Push the project files** to the `main` branch (including `index.html`, `css/`, `js/`, `wasm/`, `cpp/`, `.nojekyll`, and `README.md`):
   ```bash
   git init
   git add .
   git commit -m "Deploy Number Guessing Game (C++ WebAssembly)"
   git branch -M main
   git remote add origin https://github.com/<your-username>/<your-repo>.git
   git push -u origin main
   ```
3. **Enable GitHub Pages**:
   - Open your repository on GitHub.
   - Go to **Settings → Pages**.
   - Under **Build and deployment → Source**, choose **Deploy from a branch**.
   - Select Branch: **`main`** and Folder: **`/ (root)`**.
   - Click **Save**.
4. **Open your live site**:
   - After 1–2 minutes, GitHub Pages will publish your game at:
     `https://<your-username>.github.io/<your-repo>/`
   - All asset and WebAssembly paths use relative URLs (`./css/`, `./js/`, `./wasm/`), so it works seamlessly on both project subpaths and custom domains.
