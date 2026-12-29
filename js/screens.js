// The home and game screens, buttons and startup. This file must load last.

const boardEl = document.getElementById('board');
const statusEl = document.getElementById('status');
const homeEl = document.getElementById('home');
const gameEl = document.getElementById('game');
const askEl = document.getElementById('ask');
const helpEl = document.getElementById('help');
const setupEl = document.getElementById('setup');
const choices = setupEl.elements;  // choices.mode, choices.level and choices.first

// ----- Home and game screens -----

const levelName = level => ['Beginner', 'Novice', 'Intermediate', 'Advanced', 'Expert'][level - 1];
const sideName = color => !vsComputer() ? playerName(color) : color === 'red' ? 'You' : 'Computer';
const gameName = () => vsComputer() ? `Computer · ${levelName(settings.level)}` : 'Two players';

// Show 'home' or 'game'. The computer only plays while the game is on screen.
function show(screen) {
  stopThinking();
  if (hint === 'thinking') hint = null;
  if (mistake === 'thinking') mistake = null;
  replay = null;
  stopAiming();
  askEl.close();
  itemsEl.close();
  statsEl.close();
  helpEl.close();
  homeEl.hidden = screen !== 'home';
  gameEl.hidden = screen !== 'game';
  placeCat();
  if (screen === 'game') {
    lastMove = null;  // do not drop the last disc again
    update();
  } else {
    choices.mode.value = settings.mode;
    choices.level.value = settings.level;
    choices.first.value = settings.first;
    // With a game to continue, "Play" becomes a quieter "New game". Its look is in style.css.
    const canContinue = moves.length > 0 && !isOver();
    document.getElementById('continue').hidden = !canContinue;
    document.getElementById('start-label').textContent = canContinue ? 'New game' : 'Play';
    document.querySelector('#start use').setAttribute('href', canContinue ? '#i-again' : '#i-play');
    document.getElementById('continue-info').textContent = gameName();
    for (const color in names) document.getElementById(`name-${color}`).value = names[color];
    drawChoices();
    drawCat('');
  }
}

function drawChoices() {
  const computer = choices.mode.value === 'computer';
  document.getElementById('level-choice').hidden = !computer;
  document.getElementById('first-red').textContent = computer ? 'You' : playerName('red');
  document.getElementById('first-yellow').textContent = computer ? 'Computer' : playerName('yellow');
  document.getElementById('name-choice').hidden = computer;
  for (const color in names) document.getElementById(`name-${color}`).placeholder = discName(color);
}

// Move keyboard and screen reader users to the top of the new screen.
const focusTitle = () => (gameEl.hidden ? homeEl : gameEl).querySelector('h1').focus();

// The game is a step in the browser history, so the phone's Back button returns home.
function openGame() {
  history.pushState({ screen: 'game' }, '');
  show('game');
  focusTitle();
}

// "Are you sure?" Use it with await. Gives true only for the "yes" button: Escape and Back mean no.
// Unlike confirm(), it does not stop the game, so the computer can still play while it is open.
function ask(title, text, yes) {
  document.getElementById('ask-title').textContent = title;
  document.getElementById('ask-text').textContent = text;
  document.getElementById('ask-yes').textContent = yes;
  askEl.returnValue = '';
  askEl.showModal();
  return new Promise(done => askEl.addEventListener('close', () => done(askEl.returnValue === 'yes'), { once: true }));
}

// Before a new game replaces this one. Gives false if the player wants to keep playing.
async function leaveGame() {
  if (!isUnderWay()) return true;
  const sure = await (vsComputer()
    ? ask('Give up this game?', `Your game against ${gameName()} counts as a loss.`, 'Give up')
    : ask('Start a new game?', 'Your unfinished two-player game will be lost.', 'New game'));
  // Check again: if the computer ended the game meanwhile, the result is already counted.
  if (sure && vsComputer() && isUnderWay()) countResult('yellow');
  return sure;
}

const replayText = () => replay.shown ? `Move ${replay.shown} of ${moves.length}: ${sideName(shownBoard().active)}` : 'Start of the game';

function statusText() {
  if (isMistakeShown()) return `Column ${mistake.better + 1} was better`;
  if (replay) return replayText();
  if (winCells && vsComputer()) return player === 'red' ? 'You win!' : 'Computer wins!';
  if (isOver() && !winCells) return "It's a draw!";
  if (hint === 'thinking') return 'Looking for a hint…';
  if (hint !== null) return `Hint: column ${hint + 1}`;
  if (vsComputer()) return player === 'red' ? 'Your turn' : 'Computer is thinking…';
  return winCells ? `${playerName(player)} wins!` : `${playerName(player)}'s turn`;
}

// Only for screen readers, before the status: where the computer just played, or that this is the mistake.
function spokenText() {
  if (isMistakeShown()) return 'Mistake! ';
  const lastPlayer = winCells ? player : other(player);
  if (!vsComputer() || !moves.length || lastPlayer === 'red' || replay || hint !== null) return '';
  return `Computer played column ${moves.at(-1) + 1}. `;
}

function draw() {
  // Unchanged text is left alone, or screen readers would read it again.
  const setText = (id, text) => {
    const el = document.getElementById(id);
    if (el.textContent !== String(text)) el.textContent = text;
  };
  const score = currentScore();
  const view = shownBoard();
  // The disc to mark. Not from lastMove, which is empty after a refresh or "Continue".
  const newestCol = moves[(replay ? replay.shown : moves.length) - 1];
  setText('spoken', spokenText());
  setText('status-text', statusText());
  setText('red-name', sideName('red'));
  setText('yellow-name', sideName('yellow'));
  setText('red-score', score.red);
  setText('yellow-score', score.yellow);
  setText('draw-score', score.draw);
  setText('restart-label', isOver() ? 'Play again' : 'New game');
  setText('game-name', gameName());
  // On the computer's turn, show how many hints you have left, not the computer.
  const hintsLeft = MAX_HINTS - Math.min(MAX_HINTS, hintsUsed[vsComputer() ? 'red' : player]);
  document.getElementById('restart').classList.toggle('main', isOver());
  setText('hints-left', hintsLeft);
  document.getElementById('hint').setAttribute('aria-label', `Hint, ${hintsLeft} left`);
  document.getElementById('hint').setAttribute('aria-disabled', !canAskHint());
  document.getElementById('sound').setAttribute('aria-pressed', sound);
  statusEl.classList.toggle('over', isOver() && !replay);
  drawReplayButtons();
  // Highlight whose turn it is, or the winner. Nobody after a draw.
  for (const color of ['red', 'yellow']) {
    document.querySelector(`.player.${color}`).classList.toggle('active', view.active === color);
  }
  boardEl.classList.toggle('won', Boolean(view.winCells));
  // In a replay, the column that was better than the mistake is shown like a hint for the loser.
  const marked = isMistakeShown() ? mistake.better : hint;
  boardEl.style.setProperty('--turn', `var(--${isMistakeShown() ? other(player) : player}-disc)`);

  [...boardEl.children].forEach((column, c) => {
    column.classList.toggle('hint', marked === c);
    column.disabled = Boolean(winCells || grid[0][c]);
    // Not "disabled" here, so keyboard players keep their place on the board.
    column.setAttribute('aria-disabled', isComputerTurn());
    const nextRow = isOver() && marked !== c ? -1 : view.grid.findLastIndex(row => !row[c]);
    const newestRow = c === newestCol ? view.grid.findIndex(row => row[c]) : -1;
    const discs = view.grid.map(row => row[c]).filter(Boolean).reverse();
    column.setAttribute('aria-label',
      `Column ${c + 1}, ${discs.length ? 'from bottom: ' + discs.map(discName).join(', ') : 'empty'}`);
    [...column.children].forEach((cell, r) => {
      const isLast = view.lastMove && view.lastMove[0] === r && view.lastMove[1] === c;
      const isNew = isLast && (!replay || replay.forward);  // it drops in
      const isWin = view.winCells && view.winCells.some(([wr, wc]) => wr === r && wc === c);
      cell.className = ['cell', view.grid[r][c], isNew && 'new', r === newestRow && 'newest', isWin && 'win', r === nextRow && 'next'].filter(Boolean).join(' ');
      cell.style.setProperty('--fall', r + 1);
    });
  });
  drawCat(!view.winCells ? '' : vsComputer() && player === 'yellow' ? 'asleep' : 'happy');
}

// After a game, "Replay" takes the place of "Hint". During a replay, its controls fill the bar.
function drawReplayButtons() {
  const controls = document.getElementById('replay-controls');
  for (const item of document.getElementById('buttons').children) item.hidden = (item === controls) !== Boolean(replay);
  if (!replay) {
    document.getElementById('hint').hidden = isOver();
    document.getElementById('open-replay').hidden = !isOver();
    return;
  }
  const slider = document.getElementById('replay-move');
  slider.max = moves.length;
  slider.value = replay.shown;
  slider.setAttribute('aria-valuetext', replayText() + (replay.shown ? `, column ${moves[replay.shown - 1] + 1}` : '') + (isMistakeShown() ? `. Mistake! ${statusText()}` : ''));
  const mistakeButton = document.getElementById('show-mistake');
  mistakeButton.hidden = !winCells || mistake === false;
  mistakeButton.classList.toggle('main', isMistakeShown());
  // Not "disabled", so keyboard players keep their place.
  mistakeButton.setAttribute('aria-disabled', !(mistake?.move >= 0));
  document.getElementById('replay-back').setAttribute('aria-disabled', replay.shown === 0);
  document.getElementById('replay-next').setAttribute('aria-disabled', replay.shown === moves.length);
}

// Show the finished game as it was after this many moves.
function showReplay(shown) {
  if (shown < 0 || shown > moves.length) return;
  replay = { shown, forward: shown === replay?.shown + 1 };
  draw();
}

// The cat looks at the newest disc. It jumps when a player wins, and sleeps when the computer wins.
function drawCat(mood) {
  const cat = document.getElementById('cat');
  if (cat.getAttribute('class') !== mood) cat.setAttribute('class', mood);
  const center = el => { const box = el.getBoundingClientRect(); return [box.x + box.width / 2, box.y + box.height / 2]; };
  const { lastMove } = shownBoard();
  let look = [0, 0];
  if (lastMove && !gameEl.hidden && !cat.hasAttribute('hidden')) {
    const [catX, catY] = center(cat.querySelector('.head'));
    const [x, y] = center(boardEl.children[lastMove[1]].children[lastMove[0]]);
    const far = Math.hypot(x - catX, y - catY) || 1;
    look = [(x - catX) / far * 2.6, (y - catY) / far * 2.6];
  }
  cat.style.setProperty('--look', `${look[0].toFixed(2)}px, ${look[1].toFixed(2)}px`);
}

// A burst of small shapes from the board after a win.
function celebrate() {
  document.getElementById('confetti')?.remove();
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const confetti = document.createElement('div');
  confetti.id = 'confetti';
  confetti.setAttribute('aria-hidden', 'true');
  const board = boardEl.getBoundingClientRect();
  for (let i = 0; i < 36; i++) {
    const piece = document.createElement('i');
    const angle = i / 36 * 2 * Math.PI, far = board.width * (.25 + Math.random() * .4);
    piece.style.cssText = `left: ${board.x + board.width / 2}px; top: ${board.y + board.height / 2}px;
      --x: ${Math.cos(angle) * far}px; --y: ${Math.sin(angle) * far - 60}px; --spin: ${Math.random() * 720 - 360}deg`;
    confetti.append(piece);
  }
  document.body.append(confetti);
  setTimeout(() => confetti.remove(), 2600);
}

for (let c = 0; c < COLS; c++) {
  const column = document.createElement('button');
  column.className = 'column';
  for (let r = 0; r < ROWS; r++) column.append(document.createElement('span'));
  column.setAttribute('aria-keyshortcuts', c + 1);
  column.addEventListener('click', () => { if (!isComputerTurn()) play(c); });
  boardEl.append(column);
}

// ----- How to play -----

// Three small boards of 4x4 that show a win, in the chosen discs. Cells are numbered from the top left.
for (const line of [[12, 13, 14, 15], [1, 5, 9, 13], [3, 6, 9, 12]]) {
  const example = document.createElement('div');
  for (let i = 0; i < 16; i++) {
    const cell = document.createElement('i');
    cell.classList.toggle('red', line.includes(i));
    example.append(cell);
  }
  document.getElementById('examples').append(example);
}
document.getElementById('open-help').addEventListener('click', () => {
  helpEl.showModal();
  helpEl.querySelector('.scroll').scrollTop = 0;
});
document.getElementById('close-help').addEventListener('click', () => helpEl.close());

// ----- Aiming with a finger -----

// Touch the board to see where the disc lands, slide to another column, and lift to drop it.
// Sliding off the board cancels. A mouse and screen readers use the click above instead.
let aim = null;  // the column under the finger, or null
let isAiming = false;  // false after a second finger, so zooming never drops a disc

function showAim(col) {
  aim = col === null || isOver() || isComputerTurn() || grid[0][col] ? null : col;
  [...boardEl.children].forEach((column, c) => column.classList.toggle('aim', c === aim));
}

function stopAiming() {
  isAiming = false;
  showAim(null);
}

function followFinger(event) {
  const { clientX: x, clientY: y } = event.touches[0];
  const col = [...boardEl.children].findIndex(column => {
    const box = column.getBoundingClientRect();
    return x >= box.left && x < box.right && y >= box.top && y < box.bottom;
  });
  showAim(isAiming && col >= 0 ? col : null);
}

boardEl.addEventListener('touchstart', event => {
  isAiming = event.touches.length === 1;
  followFinger(event);
});
boardEl.addEventListener('touchmove', followFinger);
boardEl.addEventListener('touchcancel', stopAiming);
boardEl.addEventListener('touchend', event => {
  if (event.cancelable) event.preventDefault();  // no click after this, or two discs would drop
  const col = aim;
  stopAiming();
  if (col !== null && !isComputerTurn()) play(col);
});

// Keyboard: 1 to 7 drops a disc, and the left and right arrows move between the columns.
addEventListener('keydown', event => {
  if (gameEl.hidden || document.querySelector('dialog[open]') || event.ctrlKey || event.altKey || event.metaKey) return;
  if (/^[1-7]$/.test(event.key)) {
    // Holding the key down must not drop more discs.
    if (!event.repeat && !isComputerTurn()) play(event.key - 1);
    return;
  }
  const step = { ArrowLeft: -1, ArrowRight: 1 }[event.key];
  if (!step || event.target.id === 'replay-move') return;  // the slider uses the arrows itself
  const columns = [...boardEl.children];
  const from = columns.indexOf(document.activeElement);
  // Full columns are skipped. From outside the board, start at the middle.
  const next = from < 0 ? CENTER_FIRST.find(c => !columns[c].disabled)
    : step > 0 ? columns.findIndex((column, c) => c > from && !column.disabled)
    : columns.findLastIndex((column, c) => c < from && !column.disabled);
  if (!columns[next]) return;
  event.preventDefault();
  columns[next].focus();
});
document.getElementById('restart').addEventListener('click', async () => { if (await leaveGame()) newGame(); });
document.getElementById('hint').addEventListener('click', askHint);
document.getElementById('open-replay').addEventListener('click', () => {
  document.getElementById('confetti')?.remove();
  showReplay(0);
  askMistake();
  document.getElementById('replay-move').focus();  // then the arrow keys work at once
});
document.getElementById('replay-back').addEventListener('click', () => showReplay(replay.shown - 1));
document.getElementById('replay-next').addEventListener('click', () => showReplay(replay.shown + 1));
document.getElementById('show-mistake').addEventListener('click', () => { if (mistake?.move >= 0) showReplay(mistake.move + 1); });
document.getElementById('replay-move').addEventListener('input', event => showReplay(Number(event.target.value)));
document.getElementById('close-replay').addEventListener('click', () => {
  replay = null;
  lastMove = null;  // do not drop the last disc again
  draw();
  document.getElementById('open-replay').focus();
});
document.getElementById('home-button').addEventListener('click', () => history.back());
document.getElementById('continue').addEventListener('click', openGame);
document.getElementById('sound').addEventListener('click', () => {
  sound = !sound;
  save();
  draw();
});
document.getElementById('shade').addEventListener('click', switchShade);
buildItems();
for (const button of document.querySelectorAll('.items-button')) button.addEventListener('click', openItems);
for (const tab of itemsEl.querySelectorAll('[role="tab"]')) {
  tab.addEventListener('click', () => showTab(tab.dataset.kind));
}
document.getElementById('cancel-items').addEventListener('click', () => itemsEl.close());
// "Confirm" also closes the window, because the form uses method="dialog".
itemsForm.addEventListener('submit', () => {
  items = { discs: itemsForm.elements.discs.value, theme: itemsForm.elements.theme.value };
  save();
  applyItems();
  draw();
  drawChoices();
});
setupEl.addEventListener('change', drawChoices);
for (const color in names) {
  const input = document.getElementById(`name-${color}`);
  input.addEventListener('input', () => {
    names[color] = input.value.trim();
    save();
    drawChoices();
  });
  // Enter only closes the keyboard. It must not start a new game by accident.
  input.addEventListener('keydown', event => {
    if (event.key !== 'Enter' || event.isComposing) return;
    event.preventDefault();
    input.blur();
  });
}
setupEl.addEventListener('submit', async event => {
  event.preventDefault();
  if (!await leaveGame()) return;  // before the settings change: the loss belongs to the old level
  settings = { mode: choices.mode.value, level: choices.level.value, first: choices.first.value };
  newGame();
  openGame();
});
addEventListener('popstate', event => {
  show(event.state?.screen || 'home');
  focusTitle();
});
load();
applyItems();

// A refresh returns to the same screen. The splash shows only when the app is opened.
const splashEl = document.getElementById('splash');
if (history.state) splashEl.remove();
else {
  history.replaceState({ screen: 'home' }, '');
  splashEl.addEventListener('click', () => splashEl.remove());
  setTimeout(() => splashEl.remove(), 1400);
}
show(history.state.screen);

// Makes the game work offline. Skipped when the file is opened directly from a folder.
if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
  navigator.serviceWorker.register('sw.js').catch(() => { /* The game still works online. */ });
}
