let audioCtx = null;
function ctx() {
  if (!audioCtx) try { audioCtx = new (window.AudioContext || window.webkitAudioContext)(); } catch {}
  return audioCtx;
}

function tone(freq, dur, type = 'square', vol = 0.15, delay = 0) {
  const c = ctx();
  if (!c) return;
  const o = c.createOscillator();
  const g = c.createGain();
  o.type = type;
  o.frequency.value = freq;
  g.gain.setValueAtTime(0, c.currentTime + delay);
  g.gain.linearRampToValueAtTime(vol, c.currentTime + delay + 0.01);
  g.gain.exponentialRampToValueAtTime(0.001, c.currentTime + delay + dur);
  o.connect(g).connect(c.destination);
  o.start(c.currentTime + delay);
  o.stop(c.currentTime + delay + dur + 0.05);
}

function noise(dur, vol = 0.05, delay = 0) {
  const c = ctx();
  if (!c) return;
  const bufSize = c.sampleRate * dur;
  const buf = c.createBuffer(1, bufSize, c.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < bufSize; i++) data[i] = (Math.random() * 2 - 1);
  const src = c.createBufferSource();
  src.buffer = buf;
  const g = c.createGain();
  g.gain.setValueAtTime(vol, c.currentTime + delay);
  g.gain.exponentialRampToValueAtTime(0.001, c.currentTime + delay + dur);
  const filter = c.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.value = 2000;
  filter.Q.value = 1;
  src.connect(filter).connect(g).connect(c.destination);
  src.start(c.currentTime + delay);
  src.stop(c.currentTime + delay + dur + 0.05);
}

export const MdtSounds = {
  boot() { tone(440, 0.08); tone(660, 0.08, 'square', 0.12, 0.08); tone(880, 0.12, 'square', 0.1, 0.16); },
  alert() { tone(880, 0.15, 'square', 0.2); tone(660, 0.15, 'square', 0.2, 0.15); },
  warrant() { tone(1000, 0.1, 'square', 0.25); tone(800, 0.1, 'square', 0.25, 0.1); tone(1000, 0.1, 'square', 0.25, 0.2); },
  arrest() { tone(523, 0.12, 'square', 0.18); tone(659, 0.12, 'square', 0.18, 0.12); tone(784, 0.18, 'square', 0.18, 0.24); },
  call() { tone(600, 0.2, 'sine', 0.2); tone(800, 0.2, 'sine', 0.2, 0.2); },
  error() { tone(300, 0.2, 'sawtooth', 0.15); tone(200, 0.3, 'sawtooth', 0.15, 0.2); },
  success() { tone(523, 0.1, 'square', 0.15); tone(659, 0.1, 'square', 0.15, 0.1); tone(784, 0.15, 'square', 0.15, 0.2); },
  click() { tone(1200, 0.03, 'square', 0.08); },
  radioStatic() { noise(0.3, 0.06); },
  dispatchTone() { tone(800, 0.15, 'sine', 0.2); tone(1000, 0.15, 'sine', 0.2, 0.15); tone(1200, 0.2, 'sine', 0.15, 0.3); },
  radioBeep() { tone(1000, 0.05, 'square', 0.15); },
  panic() { tone(1200, 0.2, 'sawtooth', 0.3); tone(800, 0.2, 'sawtooth', 0.3, 0.2); tone(1200, 0.2, 'sawtooth', 0.3, 0.4); },
};
