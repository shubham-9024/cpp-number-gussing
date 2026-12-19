

#include <iostream>
#include <cstdlib>
#include <ctime>
#include <limits>
using namespace std;

int main() {
    int secretNumber, guess;
    int attempts = 0;

    // Generate a random number between 1 and 100
    srand(static_cast<unsigned int>(time(0)));
    secretNumber = rand() % 100 + 1;

    cout << "===== Number Guessing Game =====\n";
    cout << "I have selected a number between 1 and 100.\n";
    cout << "Try to guess the number!\n";

    while (true) {
        cout << "\nEnter your guess: ";

        // Check whether the input is a valid integer
        if (!(cin >> guess)) {
            cout << "Invalid input! Please enter a number.\n";

            cin.clear();
            cin.ignore(numeric_limits<streamsize>::max(), '\n');
            continue;
        }

        attempts++;

        if (guess < 1 || guess > 100) {
            cout << "Please enter a number between 1 and 100.\n";
        }
        else if (guess < secretNumber) {
            cout << "Too low! Try a higher number.\n";
        }
        else if (guess > secretNumber) {
            cout << "Too high! Try a lower number.\n";
        }
        else {
            cout << "\nCongratulations! You guessed it!\n";
            cout << "Secret Number: " << secretNumber << endl;
            cout << "Number of attempts: " << attempts << endl;
            break;
        }
    }

    cout << "Thanks for playing!\n";

    return 0;
}
