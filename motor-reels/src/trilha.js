// Trilha e efeitos sintetizados em código: nada licenciado, nada para o Instagram silenciar.
import { SR } from './voz.js';
const TAU = Math.PI * 2, hz = m => 440 * 2 ** ((m - 69) / 12);
const ACORDES = [[45, 52, 57, 60, 64], [41, 48, 57, 60, 65], [48, 55, 60, 64, 67], [43, 50, 59, 62, 67]];
let sem = 7; const rui = () => ((sem = (sem * 16807) % 2147483647) / 1073741823.5) - 1;

function soma(b, t0, dur, f) { const i0 = Math.max(0, Math.round(t0 * SR)), n = Math.round(dur * SR); for (let i = 0; i < n && i0 + i < b.length; i++) b[i0 + i] += f(i / SR, i / n); }
const fx = {
  grave: (b, t, g = .8) => { let f = 0; soma(b, t, 1.6, s => { f += TAU * (38 + 90 * Math.exp(-s * 22)) / SR; return Math.tanh(Math.sin(f) * 1.6) * Math.exp(-s * 3.4) * g; }); },
  sopro: (b, t, d = .7, g = .16) => { let l = 0; soma(b, t, d, (s, p) => { const k = .02 + .22 * Math.sin(p * Math.PI) ** 2; l += (rui() - l) * k; return l * Math.sin(p * Math.PI) ** 2 * g * 2.4; }); },
  trovao: (b, t, d = 3) => { let l = 0, m = 0; soma(b, t, d, (s, p) => { l += (rui() - l) * .035; m += (l - m) * .25; return Math.tanh(m * 7) * Math.min(1, s * 12) * Math.exp(-s * 1.15) * .5; }); },
  sino: (b, t, m = 81, g = .09) => soma(b, t, 1.5, s => (Math.sin(TAU * hz(m) * s) + .4 * Math.sin(TAU * hz(m) * 2.76 * s)) * Math.exp(-s * 4.5) * g),
  batida: (b, t) => { fx.grave(b, t, 1); soma(b, t, .09, s => rui() * Math.exp(-s * 60) * .5); },
};
export function sonorizar(filme, vozes) {
  const N = Math.ceil(filme.dur * SR), mus = new Float32Array(N), ef = new Float32Array(N), voz = new Float32Array(N), bpm = 92, seg = 60 / bpm, comp = seg * 4;
  for (let c = 0; c * comp < filme.dur; c++) {
    const A = ACORDES[c % 4];
    A.forEach((m, j) => { const f = hz(m), d = 1 + (j - 2) * .0013; soma(mus, c * comp - .25, comp + .7, (s, p) => { const e = Math.min(1, s / .8, (comp + .7 - s) / .8); let v = 0; for (let h = 1; h < 6; h++) v += Math.sin(TAU * f * d * h * s + j) / (h * h); return v * e * (j ? .030 : .075); }); });
    for (let i = 0; i < 8; i++) { const m = A[[1, 2, 3, 4, 3, 2, 4, 3][i]] + 12, f = hz(m); soma(mus, c * comp + i * seg / 2, .7, s => (Math.sin(TAU * f * s) + .35 * Math.sin(TAU * f * 2 * s)) * Math.exp(-s * 6) * Math.min(1, s * 300) * .06); }
    [0, 1.5, 2].forEach(q => soma(mus, c * comp + q * seg, .5, s => Math.sin(TAU * (48 * s + 1.6 * (1 - Math.exp(-s * 30)))) * Math.exp(-s * 9) * .22));
  }
  filme.cenas.forEach((c, i) => {
    voz.set(vozes[i].subarray(0, Math.max(0, N - Math.round((c.t0 + c.inicioVoz) * SR))), Math.round((c.t0 + c.inicioVoz) * SR));
    const g = c.t0 + c.gatilho; if (i) fx.sopro(ef, c.t0 - .25); else fx.grave(ef, .1, .5);
    if (c.tipo === 'carimbo') { fx.sopro(ef, g - .55, .35, .1); fx.batida(ef, g + .14); }
    else if (c.objeto === 'vulcao' && c.tipo === 'objeto') { fx.grave(ef, g, .9); fx.trovao(ef, g, 3.4); }
    else if (['canhao', 'muro'].includes(c.objeto) && c.tipo === 'objeto') { fx.batida(ef, g); fx.trovao(ef, g, 1.6); }
    else if (c.tipo === 'mapa' && c.ondas) { for (let k = 0; k < 4; k++) fx.grave(ef, c.t0 + .3 + k * .45, .4 - k * .08); fx.sino(ef, g); }
    else if (c.tipo === 'linha') c.eventos.forEach((_, k) => fx.sino(ef, c.t0 + .4 + k * (c.dur - 1.2) / Math.max(1, c.eventos.length - 1), 76 + k * 2));
    else { fx.sino(ef, g); if (c.tipo === 'objeto') fx.grave(ef, g, .5); }
  });
  // a música abaixa quando há fala
  const out = new Float32Array(N); let e = 0; for (let i = 0; i < N; i++) { const a = Math.abs(voz[i]); e += (a - e) * (a > e ? .004 : .00006); const duck = 1 / (1 + e * 9), fim = Math.min(1, (N - i) / (SR * .8)), ini = Math.min(1, i / (SR * .15)); out[i] = Math.tanh((voz[i] * 1.25 + mus[i] * .62 * duck + ef[i] * .5 * (.45 + .55 * duck)) * fim * ini); }
  return out;
}
export function wav(x) { const b = Buffer.alloc(44 + x.length * 2); b.write('RIFF'); b.writeUInt32LE(36 + x.length * 2, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22); b.writeUInt32LE(SR, 24); b.writeUInt32LE(SR * 2, 28); b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(x.length * 2, 40); for (let i = 0; i < x.length; i++) b.writeInt16LE(Math.max(-1, Math.min(1, x[i])) * 32767, 44 + i * 2); return b; }
