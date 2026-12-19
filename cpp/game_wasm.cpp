/*
 * WebAssembly adapter for cpp/Task4_GuessingGame.cpp
 * -------------------------------------------------
 * This file preserves the exact game logic, random number generation,
 * input validation, attempt counting, and messages from the original
 * console application, exposing small C functions so the browser UI
 * can interact with the compiled C++ engine via Emscripten.
 *
 * The original console file (cpp/Task4_GuessingGame.cpp) remains untouched.
 */

#include <iostream>
#include <sstream>
#include <string>
#include <cstdlib>
#include <ctime>
#include <cctype>

#ifdef __EMSCRIPTEN__
#include <emscripten/emscripten.h>
#define WASM_EXPORT EMSCRIPTEN_KEEPALIVE
#else
#define WASM_EXPORT
#endif

using namespace std;

namespace {
    // Range constants matching the original program (1 to 100)
    constexpr int MIN_RANGE = 1;
    constexpr int MAX_RANGE = 100;

    // Status codes returned to the frontend
    enum GameStatus {
        STATUS_READY = -1,
        STATUS_INVALID_INPUT = 0,
        STATUS_OUT_OF_RANGE = 1,
        STATUS_TOO_LOW = 2,
        STATUS_TOO_HIGH = 3,
        STATUS_WIN = 4,
        STATUS_ALREADY_WON = 5
    };

    // Core game state (mirrors variables in main() of Task4_GuessingGame.cpp)
    int secretNumber = 0;
    int attempts = 0;
    int lastGuess = 0;
    int lastStatus = STATUS_READY;
    bool gameWon = false;
    bool rngSeeded = false;
    string lastMessage = "";

    // Trim leading and trailing whitespace before parsing
    string trimInput(const string& input) {
        size_t start = 0;
        while (start < input.size() && isspace(static_cast<unsigned char>(input[start]))) {
            start++;
        }

        size_t end = input.size();
        while (end > start && isspace(static_cast<unsigned char>(input[end - 1]))) {
            end--;
        }

        return input.substr(start, end - start);
    }

    // Initialize a new round (same logic as the start of main())
    void initRound(bool seedNow) {
        if (seedNow && !rngSeeded) {
            // Seed once using the exact pattern from Task4_GuessingGame.cpp
            srand(static_cast<unsigned int>(time(0)));
            rngSeeded = true;
        }

        // Generate a random number between 1 and 100
        secretNumber = rand() % 100 + 1;
        attempts = 0;
        lastGuess = 0;
        lastStatus = STATUS_READY;
        gameWon = false;
        lastMessage = "I have selected a number between 1 and 100. Try to guess the number!";

        cout << "===== Number Guessing Game =====\n";
        cout << "I have selected a number between 1 and 100.\n";
        cout << "Try to guess the number!\n";
    }
}

extern "C" {

    // Starts the game when the WebAssembly module first loads
    WASM_EXPORT void startGame() {
        initRound(true);
    }

    // Restarts the game with a fresh secret number and zero attempts
    WASM_EXPORT void restartGame() {
        if (!rngSeeded) {
            initRound(true);
            return;
        }
        initRound(false);
    }

    // Processes one player guess using the exact C++ validation and comparison logic
    WASM_EXPORT int submitGuess(const char* rawInput) {
        if (gameWon) {
            lastStatus = STATUS_ALREADY_WON;
            lastMessage = "You already guessed it! Click Restart to play again.";
            return lastStatus;
        }

        if (!rngSeeded) {
            initRound(true);
        }

        cout << "\nEnter your guess: " << (rawInput ? rawInput : "") << "\n";

        string cleaned = rawInput ? trimInput(string(rawInput)) : "";

        // Reject empty input or non-integer text (including decimals like "12.5" or "12abc")
        int guess = 0;
        istringstream iss(cleaned);
        char extra = '\0';
        bool validInteger = !cleaned.empty() && (iss >> guess) && !(iss >> extra);

        if (!validInteger) {
            lastStatus = STATUS_INVALID_INPUT;
            lastMessage = "Invalid input! Please enter a number.";
            cout << lastMessage << "\n";
            return lastStatus;
        }

        lastGuess = guess;
        attempts++;

        if (guess < MIN_RANGE || guess > MAX_RANGE) {
            lastStatus = STATUS_OUT_OF_RANGE;
            lastMessage = "Please enter a number between 1 and 100.";
            cout << lastMessage << "\n";
        }
        else if (guess < secretNumber) {
            lastStatus = STATUS_TOO_LOW;
            lastMessage = "Too low! Try a higher number.";
            cout << lastMessage << "\n";
        }
        else if (guess > secretNumber) {
            lastStatus = STATUS_TOO_HIGH;
            lastMessage = "Too high! Try a lower number.";
            cout << lastMessage << "\n";
        }
        else {
            gameWon = true;
            lastStatus = STATUS_WIN;
            lastMessage = "Congratulations! You guessed it!";
            cout << "\nCongratulations! You guessed it!\n";
            cout << "Secret Number: " << secretNumber << "\n";
            cout << "Number of attempts: " << attempts << "\n";
            cout << "Thanks for playing!\n";
        }

        return lastStatus;
    }

    WASM_EXPORT int getAttempts() {
        return attempts;
    }

    // Only expose the secret number after the player wins
    WASM_EXPORT int getSecretNumber() {
        return gameWon ? secretNumber : 0;
    }

    WASM_EXPORT int isGameWon() {
        return gameWon ? 1 : 0;
    }

    WASM_EXPORT int getLastStatus() {
        return lastStatus;
    }

    WASM_EXPORT int getLastGuess() {
        return lastGuess;
    }

    WASM_EXPORT int getMinRange() {
        return MIN_RANGE;
    }

    WASM_EXPORT int getMaxRange() {
        return MAX_RANGE;
    }

    WASM_EXPORT const char* getLastMessage() {
        return lastMessage.c_str();
    }

}
