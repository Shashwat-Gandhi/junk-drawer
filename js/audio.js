let ctx;
let muted = false;

export function setMuted(next) {
  muted = next;
}

export function isMuted() {
  return muted;
}

function context() {
  if (!ctx) ctx = new AudioContext();
  if (ctx.state === "suspended") ctx.resume();
  return ctx;
}

function tone(freq, duration, type, gainValue, slide) {
  if (muted) return;
  const audio = context();
  const osc = audio.createOscillator();
  const gain = audio.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, audio.currentTime);
  if (slide) osc.frequency.exponentialRampToValueAtTime(slide, audio.currentTime + duration);
  gain.gain.setValueAtTime(gainValue, audio.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.001, audio.currentTime + duration);
  osc.connect(gain).connect(audio.destination);
  osc.start();
  osc.stop(audio.currentTime + duration + 0.02);
}

export function playTap() {
  tone(540, 0.07, "triangle", 0.06);
}

export function playMatch() {
  tone(520, 0.12, "triangle", 0.07, 780);
  setTimeout(() => tone(780, 0.14, "triangle", 0.06, 1040), 70);
}

export function playWin() {
  [523, 659, 784, 1046].forEach((freq, i) => {
    setTimeout(() => tone(freq, 0.16, "triangle", 0.07), i * 90);
  });
}

export function playLose() {
  tone(220, 0.22, "sawtooth", 0.04, 110);
}

export function playCoin() {
  tone(880, 0.08, "square", 0.04, 1320);
}
