# Four in a Row

## Project overview
A browser game of Four in a Row on a 6-row, 7-column board. Play with two people on one
screen, or against the computer at 5 levels. Settings, scores and the current game are
saved in the browser. Plain HTML, CSS and JavaScript. `manifest.webmanifest`, `sw.js` and
`icons/` make it installable and able to work offline.

## Run and test
Open `index.html` in a browser. There is no build step.
After a change, run `node --test` (Node 22 or newer, with Chrome or Edge installed). It opens
the real game in a hidden browser. Add a test in `tests/` for each new feature or fixed bug.
GitHub runs them on every push too, and updates the live site only if they pass. By hand:
- [ ] It looks right in light and dark mode, on a phone and held sideways.
- [ ] Sounds are pleasant, match the disc landing, and the speaker button stops them.
- [ ] On a real phone: install it, use the Back button, and open it in airplane mode.

## Code structure
- `index.html` is the page and `style.css` the looks. The code is in `js/`: `game.js` (rules,
  scores, saving), `computer.js`, `items.js` (looks), `sound.js`, `stats.js`, `screens.js`.
- State: `grid`, `player`, `winCells`, `lastMove`, `moves`, `starter`, `scores`.
- Move: click -> `play` -> `place` (rules, `findWin`) -> score -> `update` -> `save` + `draw`.
- Computer: `update` -> timer -> `think` -> `chooseMove` in `js/worker.js` -> `play`. Hints too.
- Start: `load` restores `settings` and scores and replays `moves` with `place`, then `show`.
- Screens: `show` switches `#home` and `#game`; `history.state` remembers which one is open.
- Replay: `replay` is set while looking back at a finished game. `draw` shows `shownBoard()`.
- Mistake: opening a replay calls `askMistake` -> `findMistake`, which goes back through the loser's
  moves with `think` and `skip`. `mistake` is not saved: it is worked out again when needed.
- `draw` shows the game state, `drawChoices` the home screen. `LEVELS` sets computer strength.
- Expert's `taste` is random in each game, so its games differ. More than 3 made it weaker.
- Items: `DISCS` and `THEMES` hold all looks, `applyItems` uses them. Classic, the main look, has
  its colours in `style.css`, its drawings in `ROOMS`, and a cat in `index.html` (`drawCat`).
  `placeCat` puts it in the room or, in a game on a tall phone, on the board.
- Light and dark: `shade` is the player's choice, or '' to follow the device. `applyItems` sets
  `data-dark`, which `style.css` uses instead of `prefers-color-scheme`. Only Classic has both.

## Rules when editing
- No libraries or build tools unless I ask. Put new code in the file it belongs to.
- Keep plain `<script>` tags, not modules: modules break when `index.html` is opened from a
  folder. The files share one scope, so names must be unique, and `screens.js` loads last.
- Old saves must still load. Keep `SAVE_KEY`, the saved field names, and the mode, level
  and first-turn values. Treat new fields as optional and check them in `load`.
- Keep columns as real buttons with their `aria-label`, and keep `role="status"`.
  `#spoken` inside it is hidden text for screen readers: where the computer played.
- New animations must turn off under `prefers-reduced-motion`. Everything must fit a phone.

## Gotchas
- The computer is always yellow, even when it goes first. Many functions rely on this.
- Read `settings` for the current game, not `choices`, which are not used until "Play".
- With a saved game, "Play" (`#start`) is shown as "New game", in a quieter look.
- 'red' and 'yellow' are only code names. Show people `playerName(color)`.
- In every disc set the two pictures must differ in shape, not only in colour.
- After a win, `player` stays as the winner. Scoring and `statusText` depend on it.
- `load` must use `place`, not `play`, or finished games are scored again on each refresh.
- A replay must not change `grid`, `moves` or `player`, or the finished game is saved wrong.
- Before replacing a game, `await leaveGame()`, and before `settings` change: giving up is a loss.
- Ask "Are you sure?" with `await ask(...)`, never `confirm`. The game goes on while the box is open,
  so check the game again after the answer.
- `newGame` must check `isOver` before `clearBoard`, or "Take turns" stops swapping.
- Touch does not use `click`: `touchend` drops the disc in the `aim` column and stops the click.
- On the computer's turn, columns use `aria-disabled`, not `disabled`, to keep focus.
- `game.js` and `computer.js` also run in the worker, so they must not use the page when loading.
- Opened from a folder, workers are blocked: `think` then freezes the page for up to 1 second.
  Keep its two short timers. Stop a move with `stopThinking`, not only `clearTimeout`.
- A new file the game needs must be added to `FILES` in `sw.js`, and to `tests.yml` if outside `js/`.
- The `og:` tags in `index.html` (preview of shared links) hold the live address. Change them if the
  site moves. `icons/preview.png` is a still picture of Classic, and is not needed in `FILES`.
- Board size is not only `ROWS` and `COLS`: `CENTER_FIRST` and the `#board` CSS assume 7x6.
- The `294px` in the `#board` width is the space for everything around the board.

## Working with me
- Explain your plan before big changes, keep changes small, and use simple language.
- Keep `README.md` up to date: change it whenever features, files or setup steps change.
- Do not commit or push unless I ask. Pushing to `main` updates the live site:
  https://suhailazmin.github.io/four-in-row/
