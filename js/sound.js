// Sound and vibration.

// ----- Sound and vibration -----

let audio;

// Sound for the disc just played, and a tune if it ended the game.
function playSound() {
  // Browsers block sound until the player has tapped or pressed something.
  if (!sound || !navigator.userActivation?.hasBeenActive) return;
  const goodNews = winCells && !(vsComputer() && player === 'yellow');
  navigator.vibrate?.(goodNews ? [20, 350, 60, 60, 60] : 20);

  audio ??= new AudioContext();
  if (audio.state !== 'running') audio.resume();
  // Wait for the disc to land, unless the drop animation is off.
  const landing = matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 0.3;
  note(190, landing, 0.12, 90);
  const tune = !isOver() ? [] : goodNews ? [523, 659, 784, 1047] : winCells ? [392, 330, 262] : [440, 440];
  tune.forEach((pitch, i) => note(pitch, landing + 0.15 + i * 0.13, 0.22));
}

function note(pitch, delay, length, endPitch = pitch) {
  const tone = audio.createOscillator(), volume = audio.createGain();
  const start = audio.currentTime + delay, end = start + length;
  tone.type = 'triangle';
  tone.frequency.setValueAtTime(pitch, start);
  tone.frequency.exponentialRampToValueAtTime(endPitch, end);
  volume.gain.setValueAtTime(0.25, start);
  volume.gain.exponentialRampToValueAtTime(0.001, end);
  tone.connect(volume).connect(audio.destination);
  tone.start(start);
  tone.stop(end);
}
