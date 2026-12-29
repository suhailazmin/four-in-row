// The statistics window. The numbers are counted in game.js.

const statsEl = document.getElementById('stats');

function drawStats() {
  const table = document.getElementById('stats-rows');
  table.replaceChildren();
  for (const level in stats) {
    const { wins, losses, draws, streak, best } = stats[level];
    const played = wins + losses + draws;
    const row = table.insertRow();
    const name = document.createElement('th');
    name.scope = 'row';
    name.textContent = levelName(level);
    row.append(name);
    for (const value of [played, played ? `${Math.round(wins / played * 100)}%` : '–', streak, best]) {
      row.insertCell().textContent = value;
    }
  }
  // The score of the current or last game, which "Reset score" sets back to 0.
  const { red, yellow, draw: draws } = currentScore();
  document.getElementById('stats-score-name').textContent = `Score: ${gameName()}`;
  document.getElementById('stats-score-text').textContent = `${sideName('red')} ${red}, ${sideName('yellow')} ${yellow}, draws ${draws}`;
  document.getElementById('reset-score').setAttribute('aria-disabled', red + yellow + draws === 0);
}

document.getElementById('open-stats').addEventListener('click', () => {
  drawStats();
  statsEl.showModal();
});
document.getElementById('close-stats').addEventListener('click', () => statsEl.close());
document.getElementById('clear-stats').addEventListener('click', async () => {
  if (!Object.values(stats).some(level => level.wins + level.losses + level.draws > 0)) return;
  if (!await ask('Clear statistics?', 'This clears the statistics of every level. Your scores stay.', 'Clear')) return;
  for (const level in stats) stats[level] = emptyStats();
  save();
  drawStats();
});
document.getElementById('reset-score').addEventListener('click', async () => {
  const { red, yellow, draw: draws } = currentScore();
  if (red + yellow + draws === 0) return;
  if (!await ask('Reset score?', `This sets the "${gameName()}" score back to 0.`, 'Reset')) return;
  Object.assign(currentScore(), { red: 0, yellow: 0, draw: 0 });
  save();
  drawStats();
});
