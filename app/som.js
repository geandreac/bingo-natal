const ctx = new AudioContext();
const saida = ctx.createGain();
saida.connect(ctx.destination);
const voz = new Audio();

const ruido = ctx.createBuffer(1, ctx.sampleRate * 0.03, ctx.sampleRate);
ruido.getChannelData(0).forEach((_, i, d) => { d[i] = (Math.random() * 2 - 1) * (1 - i / d.length) ** 3; });

function sino(freq, quando, vol = 0.16, dura = 1.4) {
  // parciais inarmônicas dão o timbre de metal
  for (const [mult, v] of [[1, 1], [2.76, 0.35], [5.4, 0.14]]) {
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.frequency.value = freq * mult;
    g.gain.setValueAtTime(0, quando);
    g.gain.linearRampToValueAtTime(vol * v, quando + 0.004);
    g.gain.exponentialRampToValueAtTime(0.0001, quando + dura / mult ** 0.5);
    o.connect(g).connect(saida);
    o.start(quando); o.stop(quando + dura);
  }
}

export function globo(segundos) {
  ctx.resume();
  for (let t = 0; t < segundos; t += 0.012 + Math.random() * 0.045) {
    const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
    s.buffer = ruido;
    f.type = 'bandpass'; f.frequency.value = 1500 + Math.random() * 2600; f.Q.value = 5;
    g.gain.value = (0.25 + Math.random() * 0.5) * Math.min(1, t * 4, (segundos - t) * 2.5);
    s.connect(f).connect(g).connect(saida);
    s.start(ctx.currentTime + t);
  }
}
export function impacto(forca) {
  ctx.resume();
  const t = ctx.currentTime, o = ctx.createOscillator(), g = ctx.createGain();
  o.frequency.setValueAtTime(150, t);
  o.frequency.exponentialRampToValueAtTime(42, t + 0.35);
  g.gain.setValueAtTime(0.75 * forca, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + 0.7);
  o.connect(g).connect(saida);
  o.start(t); o.stop(t + 0.7);
  toque(t, 900, 0.9 * forca);
}
function toque(quando, freq, vol) {
  const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
  s.buffer = ruido;
  f.type = 'lowpass'; f.frequency.value = freq;
  g.gain.value = vol;
  s.connect(f).connect(g).connect(saida);
  s.start(quando);
}
export function tambor(segundos) {
  for (let t = 0; t < segundos; t += 0.042) toque(ctx.currentTime + t, 420 + (t / segundos) * 700, 0.12 + 0.5 * (t / segundos) ** 1.6);
}
export function revelar() {
  ctx.resume();
  [659, 784, 1047].forEach((f, i) => sino(f, ctx.currentTime + i * 0.08));
}
export function falar(nome) {
  voz.src = `voz/${nome}.mp3`;
  voz.play().catch(() => {}); // sem placa de som o jogo continua
}
export function festa() {
  ctx.resume();
  // refrão de Jingle Bells (domínio público, 1857)
  const mi = 659, sol = 784, dó = 523, ré = 587, t0 = ctx.currentTime;
  [[mi, 0], [mi, 1], [mi, 2], [mi, 4], [mi, 5], [mi, 6], [mi, 8], [sol, 9], [dó, 10], [ré, 11.5], [mi, 12]]
    .forEach(([f, t]) => { sino(f * 2, t0 + t * 0.19, 0.13); sino(f, t0 + t * 0.19, 0.08); });
}
export function mudo(sim) { saida.gain.value = sim ? 0 : 1; voz.muted = sim; }
