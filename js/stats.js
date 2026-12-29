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
}

document.getElementById('open-stats').addEventListener('click', () => {
  drawStats();
  statsEl.showModal();
});
document.getElementById('close-stats').addEventListener('click', () => statsEl.close());
document.getElementById('clear-stats').addEventListener('click', () => {
  if (!Object.values(stats).some(level => level.wins + level.losses + level.draws > 0)) return;
  if (!confirm('Are you sure? This clears the statistics of every level.')) return;
  for (const level in stats) stats[level] = emptyStats();
  save();
  drawStats();
});
