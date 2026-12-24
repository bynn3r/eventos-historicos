// Roteiro -> voz -> linha do tempo -> trilha -> vídeo
import { writeFile, rm } from 'node:fs/promises';
import { spawnSync } from 'node:child_process';
import { falar, SR } from './voz.js';
import { sonorizar, wav } from './trilha.js';
import { renderizar, FFMPEG } from './render.js';
import { validar } from './roteiro.js';
const limpa = s => s.toLowerCase().normalize('NFD').replace(/[^a-z0-9]/g, '');

export async function planejar(roteiro) {
  validar(roteiro); const vozes = []; let t = 0;
  const cenas = []; for (const [i, c] of roteiro.cenas.entries()) {
    const v = await falar(c.narracao), ini = i ? .45 : .7, fala = v.pcm.length / SR, ultima = i === roteiro.cenas.length - 1, dur = Math.max(ini + fala + (ultima ? 1.5 : .45), 2.6);
    const palavras = v.palavras.map(p => ({ w: p.w, t: p.t + ini })), alvo = c.palavra_gatilho && palavras.find(p => limpa(p.w) === limpa(c.palavra_gatilho.split(' ')[0]));
    cenas.push({ ...c, t0: t, dur, inicioVoz: ini, palavras, gatilho: Math.min(alvo ? alvo.t : ini + fala * .45, dur - 1.1) }); vozes.push(v.pcm); t += dur;
  }
  if (t > 90) throw new Error(`Vídeo com ${t.toFixed(0)} s; o limite do motor é 90 s`);
  return { filme: { tema: roteiro.tema, cenas, dur: Math.round(t * 30) / 30 }, vozes };
}
export async function produzir(roteiro, saida, opts = {}) {
  const { filme, vozes } = await planejar(roteiro), bruto = saida + '.bruto.wav', final = saida + '.wav';
  try {
    await writeFile(bruto, wav(sonorizar(filme, vozes)));
    const r = spawnSync(FFMPEG, ['-y', '-loglevel', 'error', '-i', bruto, '-af', 'loudnorm=I=-14:TP=-1.5:LRA=9', '-ar', '48000', '-ac', '2', final]); if (r.status) throw new Error('Falha no áudio: ' + r.stderr);
    await renderizar(filme, final, saida, opts);
  } finally { await rm(bruto, { force: true }); await rm(final, { force: true }); }
  return filme;
}
