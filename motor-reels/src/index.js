/* Lambda. Eventos aceitos:
   {}                              produz o próximo tema de temas.json
   { "tema": "..." }               pesquisa, escreve, revisa e produz um tema
   { "roteiro": { ... } }          produz um roteiro pronto (sem OpenAI)
   { "aprovar": "motor/2026-..." } publica uma prévia já produzida
   Só publica direto quando PUBLICACAO=automatica. */
import { readFileSync, rmSync } from 'node:fs';
import { criarRoteiro, exigirConteudo } from './roteiro.js';
import { produzir } from './filme.js';
const creditos = r => { const c = [...new Set(r.cenas.filter(c => c.foto).map(c => c.foto.credito.replace(' · Wikimedia Commons', '')))]; return c.length && !/fotos?:/i.test(r.legenda_post) ? `\n\nFotos: ${c.join('; ')} (Wikimedia Commons)` : ''; };
import { guardar, guardarJson, lerJson, assinar, publicarReels, segredo } from './publicar.js';
const temas = JSON.parse(readFileSync(new URL('../temas.json', import.meta.url)));
const daVez = () => temas[Math.floor(Date.now() / (Number(process.env.INTERVALO_DIAS || 7) * 864e5)) % temas.length];

async function publicar(base, meta) {
  if (meta.publicado) return { jaPublicado: true, midia: meta.publicado };
  const midia = await publicarReels(await assinar(base + '.mp4'), `${meta.roteiro.legenda_post}${creditos(meta.roteiro)}\n\n${(meta.roteiro.hashtags || []).map(h => '#' + h.replace(/^#/, '')).join(' ')}`, meta.capaMs);
  await guardarJson(base + '.json', { ...meta, publicado: midia }); return { midia };
}
export async function handler(ev = {}) {
  if (ev.aprovar) { if (!/^motor\/[\w-]+$/.test(ev.aprovar)) throw new Error('Identificador inválido'); return publicar(ev.aprovar, await lerJson(ev.aprovar + '.json')); }
  if (!process.env.OPENAI_API_KEY && process.env.OPENAI_KEY_PARAM && !ev.roteiro) process.env.OPENAI_API_KEY = await segredo(process.env.OPENAI_KEY_PARAM);
  const estado = ev.roteiro ? {} : await lerJson('motor/estado.json').catch(() => ({}));
  const roteiro = ev.roteiro ? exigirConteudo(ev.roteiro) : await criarRoteiro(ev.tema || daVez(), console.log, { evitarFinal: estado.ultimoFinal, pasta: '/tmp', prefixo: 'fotos-motor' }), base = 'motor/' + new Date().toISOString().replace(/[:.]/g, '-'), arq = '/tmp/reels.mp4';
  try {
    const filme = await produzir(roteiro, arq, { log: console.log, pasta: '/tmp' }), c = filme.cenas[Math.min(1, filme.cenas.length - 1)];
    const fotos = roteiro.cenas.filter(c => c.foto).map(c => ({ credito: c.foto.credito, licenca: c.foto.licenca, pagina: c.foto.fonte })), meta = { roteiro, fotos, duracao: filme.dur, capaMs: Math.round((c.t0 + Math.min(c.gatilho + .9, c.dur - .3)) * 1000) }, previa = await guardar(arq, base + '.mp4'); await guardarJson(base + '.json', meta); await guardarJson('motor/estado.json', { ultimoFinal: roteiro.cenas.at(-1).tipo });
    if (process.env.PUBLICACAO === 'automatica') return { id: base, ...(await publicar(base, meta)) };
    console.log(JSON.stringify({ aguardandoAprovacao: base, fatos: roteiro.fatos, fotos })); return { id: base, previa, fatos: roteiro.fatos, fotos, proximoPasso: `Invoque com {"aprovar":"${base}"} para publicar` };
  } finally { rmSync(arq, { force: true }); }
}
