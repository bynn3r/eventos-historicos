/* Lambda do motor. Eventos aceitos:
   {}                                             produz o próximo tema ainda não usado de temas.json
   { "tema": "..." }                              pesquisa, escreve, revisa e produz um tema
   { "roteiro": { ... } }                         produz um roteiro pronto (sem OpenAI)
   { "aprovar": "motor/2026-...", "legenda": "" } publica uma prévia (legenda é opcional)
   Só publica direto quando PUBLICACAO=automatica. */
import { readFileSync, rmSync } from 'node:fs';
import { criarRoteiro, exigirConteudo } from './roteiro.js';
import { produzir } from './filme.js';
import { guardar, guardarJson, lerJson, assinar, publicarReels, segredo, travar } from './publicar.js';
import { avisar, linkPainel, invocarMotor } from './avisos.js';
const temas = JSON.parse(readFileSync(new URL('../temas.json', import.meta.url))), ESTADO = 'motor/estado.json';
const creditos = r => { const c = [...new Set(r.cenas.filter(c => c.foto).map(c => c.foto.credito.replace(' · Wikimedia Commons', '')))]; return c.length && !/fotos?:/i.test(r.legenda_post) ? `\n\nFotos: ${c.join('; ')} (Wikimedia Commons)` : ''; };
export const legendaPadrao = r => `${r.legenda_post}${creditos(r)}\n\n${(r.hashtags || []).map(h => '#' + h.replace(/^#/, '')).join(' ')}`;

async function publicar(base, legenda) {
  const meta = await lerJson(base + '.json'); if (meta.publicado) return { jaPublicado: true, midia: meta.publicado, link: meta.link };
  // Trava única por vídeo: dois toques no botão ou uma repetição não publicam duas vezes.
  if (!await travar(base + '.trava')) return { emAndamento: true, aviso: 'Este vídeo já teve uma tentativa de publicação. Confira o perfil antes de insistir.' };
  const { id, link } = await publicarReels(await assinar(base + '.mp4'), legenda || legendaPadrao(meta.roteiro), meta.capaMs);
  await guardarJson(base + '.json', { ...meta, publicado: id, link, publicadoEm: new Date().toISOString() }); await avisar('Reels publicado', `${meta.roteiro.tema}\n\nJá está no ar: ${link || 'veja no perfil'}\n\nBoa hora para responder aos primeiros comentários.`); return { midia: id, link };
}
async function produzirPrevia(ev, tema, estado) {
  const roteiro = ev.roteiro ? exigirConteudo(ev.roteiro) : await criarRoteiro(tema, console.log, { evitarFinal: estado.ultimoFinal, pasta: '/tmp', prefixo: 'fotos-motor' }), base = 'motor/' + new Date().toISOString().replace(/[:.]/g, '-'), arq = '/tmp/reels.mp4';
  try {
    const filme = await produzir(roteiro, arq, { log: console.log, pasta: '/tmp' }), c = filme.cenas[Math.min(1, filme.cenas.length - 1)];
    const fotos = roteiro.cenas.filter(c => c.foto).map(c => ({ credito: c.foto.credito, licenca: c.foto.licenca, pagina: c.foto.fonte })), meta = { roteiro, fotos, legenda: legendaPadrao(roteiro), duracao: filme.dur, capaMs: Math.round((c.t0 + Math.min(c.gatilho + .9, c.dur - .3)) * 1000) };
    const previa = await guardar(arq, base + '.mp4'); await guardarJson(base + '.json', meta); await guardarJson(ESTADO, { ...await lerJson(ESTADO).catch(() => ({})), ultimoFinal: roteiro.cenas.at(-1).tipo });
    if (process.env.PUBLICACAO === 'automatica') return { id: base, ...await publicar(base) };
    const painel = await linkPainel(base); await avisar('Novo Reels para aprovar', `${roteiro.tema}\n\nAssista, confira os fatos e toque em Publicar:\n${painel || previa}\n\n${roteiro.cenas.map((c, i) => `${i + 1}. ${c.narracao}`).join('\n')}\n\nNada vai ao ar sem a sua aprovação. O link vale por 7 dias.`);
    console.log(JSON.stringify({ aguardandoAprovacao: base })); return { id: base, previa, painel, fatos: roteiro.fatos, fotos };
  } finally { rmSync(arq, { force: true }); }
}
export async function handler(ev = {}) {
  if (ev.aprovar) {
    if (!/^motor\/[\w-]+$/.test(ev.aprovar)) throw new Error('Identificador inválido');
    try { return await publicar(ev.aprovar, typeof ev.legenda === 'string' && ev.legenda.trim() ? ev.legenda.trim() : undefined); } catch (e) { await avisar('Problema ao publicar o Reels', `${ev.aprovar}\n\n${e.message}\n\nAbra o perfil e veja se o vídeo entrou no ar antes de tentar de novo.`); throw e; }
  }
  if (!process.env.OPENAI_API_KEY && process.env.OPENAI_KEY_PARAM && !ev.roteiro) process.env.OPENAI_API_KEY = await segredo(process.env.OPENAI_KEY_PARAM);
  const estado = await lerJson(ESTADO).catch(() => ({})), feitos = estado.feitos || [], tema = ev.tema || (!ev.roteiro && temas.find(t => !feitos.includes(t)));
  if (!ev.roteiro && !tema) { await avisar('Acabaram os temas dos Reels', 'Todos os temas de temas.json já foram usados. Acrescente novos para o motor continuar.'); return { semTemas: true }; }
  // Marca antes de começar: um tema que falha não trava a fila.
  if (tema && !feitos.includes(tema)) await guardarJson(ESTADO, { ...estado, feitos: [...feitos, tema] });
  try { return await produzirPrevia(ev, tema, estado); } catch (e) {
    const n = Number(ev.tentativa || 1), segue = !ev.roteiro && !ev.tema && n < 3; if (segue) await invocarMotor({ tentativa: n + 1 });
    await avisar('Um Reels não ficou pronto', `${tema || ev.roteiro?.tema}\n\n${e.message.slice(0, 1500)}\n\n${segue ? 'Já comecei o próximo tema da lista.' : 'Nenhum vídeo foi publicado.'}`); throw e;
  }
}
