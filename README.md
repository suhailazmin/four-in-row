# Four in a Row

[![Tests](https://github.com/suhailazmin/four-in-row/actions/workflows/tests.yml/badge.svg)](https://github.com/suhailazmin/four-in-row/actions/workflows/tests.yml)

A Four in a Row game for phones and computers. Drop discs into the board and be the first
to line up four: across, down or diagonally.

**[Play it here](https://suhailazmin.github.io/four-in-row/)**

## Features

- Two players on one screen, or one player against the computer
- Type your own names for two-player games
- Five computer levels: Beginner, Novice, Intermediate, Advanced and Expert. The computer varies its
  games, so one win cannot simply be copied
- A "How to play" window on the home screen, with the rules and tips
- A hint button that shows a good move, three times per player in each game
- Replay a finished game move by move, to see where it was won or lost. The "Mistake"
  button jumps to the move that lost the game and shows a better column
- Statistics for each computer level: win rate, winning streak and best streak
- On a touchscreen, hold a finger on the board to see where the disc will land, slide to another
  column, and lift to drop it. Slide off the board to cancel
- The newest disc has a white ring, so you can see where the other player went
- Starting a new game asks first if a two-player game is unfinished
- Giving up a computer game after the first few moves counts as a loss (the game asks first),
  so a streak is always fair
- Choose who goes first, or take turns
- Separate scores for two-player games and for each computer level. To reset the score of your
  last game, open Stats
- Your game, settings and scores are saved in your browser, so you can continue later
- Can be installed like an app, and works offline
- A flat, mid-century style room behind the game, drawn for phones and wide screens, by day and by night.
  Its cat watches the discs, jumps when you win and sleeps when you lose. On tall phones it sits on the board
- 15 disc sets and 15 themes to choose from, all free
- A different picture on each player's disc, so you do not have to rely on colour
- Sound and vibration, with a button to turn them off
- Light and dark modes. They follow your device, or tap the sun or moon on the home screen (Classic theme)
- Works with a keyboard: press 1 to 7 to drop a disc, or use the left and right arrows and Enter
- Works with screen readers, which also say where the computer played
- Respects the reduced-motion setting

## Install it on your phone

Open the [game](https://suhailazmin.github.io/four-in-row/), then:

- **Android (Chrome):** open the menu and choose "Install app" or "Add to Home screen".
- **iPhone (Safari):** tap Share, then "Add to Home Screen".

## Run it on your computer

Download the project and open `index.html` in a browser. There is nothing to install or build.

Offline mode needs a web server. If you have Python, run this in the project folder and open
http://localhost:8000:

```
python -m http.server
```

## Run the tests

You need [Node](https://nodejs.org) 22 or newer, and Chrome or Edge. In the project folder:

```
node --test
```

GitHub also runs them after every push, and only updates the live site if they all pass
(see `.github/workflows/tests.yml`). If your browser is not found, set `BROWSER_PATH` to its full path.

## Files

| File | What it does |
|---|---|
| `index.html` | The page: open this to play |
| `style.css` | How everything looks |
| `js/game.js` | Rules, scores and saving |
| `js/computer.js` | The computer player and its levels |
| `js/worker.js` | Runs the computer player in the background |
| `js/items.js` | Disc sets and themes |
| `js/sound.js` | Sound and vibration |
| `js/stats.js` | The statistics window |
| `js/screens.js` | Home and game screens, buttons and startup |
| `manifest.webmanifest` | App name, colours and icons, used when installing |
| `sw.js` | Keeps a copy of the game so it works offline |
| `icons/` | App icons, and `preview.png`, the picture shown when the link is shared |
| `tests/` | Automatic tests, run in a hidden browser |
| `CLAUDE.md` | Notes and rules for editing the project with Claude Code |

It is made with plain HTML, CSS and JavaScript, with no libraries.
