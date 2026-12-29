# Four in a Row

## Project overview
A browser game of Four in a Row on a 6-row, 7-column board. Play with two people on one
screen, or against the computer at 5 levels. Settings, scores and the current game are
saved in the browser. The game is all in `index.html`: plain HTML, CSS and JavaScript.
`manifest.webmanifest`, `sw.js` and `icons/` make it installable and able to work offline.

## Run and test
Open `index.html` in a browser. There is no build step and there are no automated tests.
After a change, check by hand:
- [ ] Two players: turns switch; a win shows a white ring on the discs and adds one point.
- [ ] A full board with no winner says "It's a draw!" and adds one draw.
- [ ] Computer: try levels 1 and 5. Clicks while it is thinking must not play a move.
- [ ] "New game" or "Home" during the computer's turn cancels its move.
- [ ] Home: "Continue game" shows only for an unfinished game. The phone's Back button goes home.
- [ ] First turn: try all three choices. "Take turns" swaps only after a finished game.
- [ ] Refresh mid-game, on the computer's turn, and after a win: same screen, no splash,
      the computer still moves, and the win is not counted twice.
- [ ] Keyboard only: Tab to a column, press Enter or Space. Focus stays on that column
      after the computer replies, unless the column is full or the game is over.
- [ ] Phone size (360x640, then held sideways): no scrolling. Check light and dark mode.
- [ ] Offline: run `python -m http.server`, open http://localhost:8000, stop the server,
      then refresh. The game must still open. (Opening the file directly skips `sw.js`.)

## Code structure
- State: `grid`, `player`, `winCells`, `lastMove`, `moves`, `starter`, `scores`.
- Move: click -> `play` -> `place` (rules, `findWin`) -> score -> `update` -> `save` + `draw`.
- Computer: `update` -> timer -> `chooseMove` -> second short timer -> `play`.
- Start: `load` restores `settings` and scores and replays `moves` with `place`, then `show`.
- Screens: `show` switches `#home` and `#game`; `history.state` remembers which one is open.
- `draw` shows the game state, `drawChoices` the home screen. `LEVELS` sets computer strength.

## Rules when editing
- Keep the game itself in `index.html`, with no libraries or build tools unless I ask.
- Old saves must still load. Keep `SAVE_KEY`, the saved field names, and the mode, level
  and first-turn values. Treat new fields as optional and check them in `load`.
- Keep columns as real buttons with their `aria-label`, and keep `role="status"`.
- New animations must turn off under `prefers-reduced-motion`.
- It must still fit and work on a phone screen.

## Gotchas
- The computer is always yellow, even when it goes first. Many functions rely on this.
- Read `settings` for the current game, not `choices`, which are not used until "Play".
- After a win, `player` stays as the winner. Scoring and `statusText` depend on it.
- `load` must use `place`, not `play`, or finished games are scored again on each refresh.
- `newGame` must check `isOver` before `clearBoard`, or "Take turns" stops swapping.
- On the computer's turn, columns use `aria-disabled`, not `disabled`, to keep focus.
- `chooseMove` freezes the page for up to about 1 second. The second timer in `update`
  lets clicks made during the freeze be ignored. Do not remove it.
- A new file the game needs must be added to `FILES` in `sw.js`, or it fails offline.
- Board size is not only `ROWS` and `COLS`: `CENTER_FIRST` and the `#board` CSS assume 7x6.
- The `271px` in the `#board` width is the space for everything around the board.

## Working with me
- Explain your plan before big changes, keep changes small, and use simple language.
- Keep `README.md` up to date: change it whenever features, files or setup steps change.
- Do not commit or push unless I ask. Pushing to `main` updates the live site:
  https://suhailazmin.github.io/four-in-row/
