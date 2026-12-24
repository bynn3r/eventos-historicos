/* Fotos reais do Wikimedia Commons. Quem decide se a foto pode ser usada é este código, pela ficha do arquivo;
   a IA só escolhe, entre as liberadas, quais combinam com a história. Autor, licença e data nunca vêm da IA. */
import { mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
const API = 'https://commons.wikimedia.org/w/api.php', UA = `EventosHistoricosMotor/1.0 (${process.env.CONTATO || 'https://eventoshistoricos.com.br'})`, LARGURAS = [1920, 1280, 960];
const limpo = h => String(h ?? '').replace(/<(style|script)[\s\S]*?<\/\1>/gi, '').replace(/<[^>]+>/g, ' ').replace(/&nbsp;|&#160;/g, ' ').replace(/&amp;/g, '&').replace(/&quot;|&#34;/g, '"').replace(/&#0?39;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/\s+/g, ' ').trim();
const corta = (s, n) => s.length > n ? s.slice(0, n - 1).trim() + '…' : s;

// Domínio público, CC0 e CC BY. Ficam de fora: SA, NC, ND, GFDL, uso justo e "sem restrições conhecidas".
export function licencaAceita(nome) {
  const l = limpo(nome); if (/^(public domain|pd([ -].*)?|cc0( 1\.0)?|cc-zero)$/i.test(l)) return /cc/i.test(l) ? 'CC0' : 'Domínio público';
  const m = l.match(/^cc[ -]by[ -](\d(?:\.\d)?)(?: ([a-z]{2}))?$/i); return m ? `CC BY ${m[1]}${m[2] && !/^(sa|nc|nd)$/i.test(m[2]) ? ' ' + m[2].toUpperCase() : ''}` : null;
}
async function pedir(url) {
  for (let n = 1; ; n++) { const r = await fetch(url, { headers: { 'user-agent': UA }, signal: AbortSignal.timeout(30000) }); if (r.ok) return r; if (n < 3 && (r.status === 429 || r.status >= 500)) { await new Promise(k => setTimeout(k, Math.min(Number(r.headers?.get?.('retry-after')) || n * 3, 20) * 1000)); continue; } throw new Error(`Wikimedia respondeu ${r.status}`); }
}
export function ficha(p) {
  const i = p.imageinfo?.[0], m = i?.extmetadata || {}, v = k => limpo(m[k]?.value), licenca = licencaAceita(v('LicenseShortName')); if (!i || !licenca) return null;
  if (!/^image\/(jpeg|png|tiff)$/.test(i.mime) || i.width < 700 || i.height < 420 || !i.thumburl || /personality/i.test(v('Restrictions'))) return null;
  const titulo = p.title.replace(/^File:/, '').replace(/\.\w+$/, '').replace(/_/g, ' '), descricao = corta(v('ImageDescription'), 500), autor = v('Artist'); if (/\bAI[- ]generated|midjourney|stable diffusion|dall-?e\b/i.test(titulo + descricao + autor)) return null;
  if (/^CC BY/.test(licenca) && !autor) return null; // CC BY exige dizer o autor
  const ano = v('DateTimeOriginal').match(/\b(1[89]\d\d|20\d\d)\b/)?.[1] || '', nomeAutor = !autor || /unknown|desconhecid|inconnu/i.test(autor) ? 'autor desconhecido' : corta(autor, 38);
  return { titulo, descricao, autor, data: v('DateTimeOriginal'), licenca, fonte: i.descriptionurl, mini: i.thumburl, original: i.url, mime: i.mime, largura: i.width, credito: `${ano ? ano + ' · ' : ''}${nomeAutor} · Wikimedia Commons · ${licenca.replace('Domínio público', 'domínio público')}` };
}
const pausa = ms => new Promise(k => setTimeout(k, ms)); const espera = () => Number(process.env.ESPERA_BUSCA || 5000);
// A busca do Commons às vezes responde "too busy" com status 200: espera e insiste.
async function consultar(url) {
  for (let n = 1; ; n++) { const j = await (await pedir(url)).json(); if (!j.error) return j.query?.pages || []; if (n < 4 && /busy|maxlag|ratelimit|timeout|try again/i.test(j.error.code + ' ' + j.error.info)) { await pausa(espera() * n); continue; } throw new Error(j.error.info); }
}
const INFO = { action: 'query', format: 'json', formatversion: '2', prop: 'imageinfo', iiprop: 'url|size|mime|extmetadata', iiurlwidth: '500' };
// Imagens que ilustram um artigo da Wikipédia: já escolhidas por editores e não dependem da busca.
const doArtigo = async t => (await consultar(`https://en.wikipedia.org/w/api.php?${new URLSearchParams({ ...INFO, titles: t, redirects: '1', generator: 'images', gimlimit: '50' })}`)).map(ficha).filter(f => f && /commons\.wikimedia\.org/.test(f.fonte));
async function buscar(termo) {
  const q = new URLSearchParams({ ...INFO, generator: 'search', gsrnamespace: '6', gsrlimit: '15', gsrsearch: `${termo} filetype:bitmap` });
  return (await consultar(`${API}?${q}`)).sort((a, b) => a.index - b.index).map(ficha).filter(Boolean);
}
async function baixar(url, max = 15e6) {
  if (new URL(url).hostname !== 'upload.wikimedia.org') throw new Error('Endereço de imagem inesperado'); const b = Buffer.from(await (await pedir(url)).arrayBuffer());
  const tipo = b[0] === 0xff && b[1] === 0xd8 ? 'jpg' : b[0] === 0x89 && b[1] === 0x50 ? 'png' : null; if (!tipo || b.length > max) throw new Error('Imagem inválida ou grande demais'); return { b, tipo };
}
const grande = f => { const w = LARGURAS.find(l => l < f.largura); return w ? f.mini.replace(/\/([^/]*?)500px-/, `/$1${w}px-`) : /jpeg|png/.test(f.mime) ? f.original : f.mini; };

const ob = p => ({ type: 'object', additionalProperties: false, required: Object.keys(p), properties: p }), n = { type: 'number' }, s = { type: 'string' }, bo = { type: 'boolean' };
const TERMOS = ob({ artigos: { type: 'array', items: s }, termos: { type: 'array', items: s } });
const ESCOLHA = ob({ avaliacoes: { type: 'array', items: ob({ candidata: { type: 'integer' }, serve: bo, nota: { type: 'integer' }, o_que_mostra: s, motivo: s, foco_x: n, foco_y: n, uma_pessoa: bo, corte_x: n, corte_y: n, corte_largura: n, corte_altura: n }) } });
const CURADOR = `Você é curador de fotografia histórica. Avalie cada foto candidata para um Reels sobre o tema. Confie na ficha do acervo, não na sua impressão: não identifique ninguém pelo rosto.
serve=true só se for FOTOGRAFIA de época, nítida, e a ficha confirmar que ela é do tema (a pessoa, o objeto, o lugar na época ou o acontecimento). Recuse: pintura, desenho, mapa, selo, documento, estátua, réplica, placa, museu, foto atual do lugar, montagem, imagem com marca d'água. Recuse também corpos, ferimentos e sofrimento explícito, mesmo históricos.
nota: 0 a 10 pelo impacto. o_que_mostra: uma frase factual baseada na ficha e na cena; se a ficha tiver dúvida (por exemplo "provavelmente"), repita a dúvida.
foco_x e foco_y: ponto principal da imagem, de 0 a 1 a partir do canto superior esquerdo. uma_pessoa: true se houver uma única pessoa em destaque e a ficha disser quem é.
corte: retângulo de 0 a 1 que elimina bordas do negativo, molduras, margens e legendas impressas; use 0, 0, 1, 1 se não houver.`;

/* ia = { json } de roteiro.js. Devolve de 0 a 4 fotos já baixadas em pasta/prefixo. */
export async function procurarFotos(tema, dossie, ia, { pasta = '.', prefixo = 'fotos', log = () => {} } = {}) {
  const { termos, artigos = [] } = await ia('Você procura fotos na Wikipédia e no Wikimedia Commons. Em artigos, dê de 2 a 4 títulos exatos de artigos da Wikipédia em INGLÊS sobre o acontecimento, as pessoas e o objeto. Em termos, dê 4 buscas curtas (2 a 4 palavras), do específico ao geral, para achar FOTOGRAFIAS DE ÉPOCA do tema: nomes próprios, objeto, lugar com ano. Use inglês e a língua do país da história. Se o fato aconteceu antes de 1840 não há fotografia: devolva as duas listas vazias.', `Tema: ${tema}\n\n${dossie.slice(0, 6000)}`, 'termos', TERMOS);
  if (!termos.length && !artigos.length) { log('época sem fotografia'); return []; }
  const vistas = new Map(), grupos = []; let falhas = 0;
  for (const [tipo, t, f] of [...artigos.slice(0, 4).map(t => ['artigo', t, doArtigo]), ...termos.slice(0, 4).map(t => ['busca', t, buscar])]) { if (grupos.length) await pausa(espera() / 5); try { grupos.push(await f(t)); } catch (e) { falhas++; log(`  ${tipo} "${t}" falhou: ${e.message}`); } }
  for (let i = 0; grupos.some(g => i < g.length); i++) for (const g of grupos) if (g[i] && !vistas.has(g[i].fonte)) vistas.set(g[i].fonte, g[i]); // intercala as origens
  log(`  ${vistas.size} imagens com licença aceita (artigos: ${artigos.slice(0, 4).join(', ') || '-'}; buscas: ${termos.slice(0, 4).join(', ')})`); if (falhas) log(`  atenção: ${falhas} consulta(s) falharam. Se faltar foto, rode de novo mais tarde com --mesmo-dossie`);
  const cand = []; for (const f of [...vistas.values()].slice(0, 18)) { try { const { b, tipo } = await baixar(f.mini); cand.push({ ...f, dado: `data:image/${tipo === 'jpg' ? 'jpeg' : 'png'};base64,${b.toString('base64')}` }); } catch { /* pula a que não baixar */ } }
  if (!cand.length) return [];
  const { avaliacoes } = await ia(CURADOR, [{ role: 'user', content: [{ type: 'input_text', text: `Tema: ${tema}` }, ...cand.flatMap((f, i) => [{ type: 'input_text', text: `CANDIDATA ${i + 1}\nTítulo: ${f.titulo}\nDescrição: ${f.descricao || '(vazia)'}\nData: ${f.data || '(sem data)'}\nAutor: ${f.autor || '(sem autor)'}` }, { type: 'input_image', image_url: f.dado }])] }], 'curadoria', ESCOLHA);
  const un = (v, a = 0, b = 1) => Number.isFinite(v) ? Math.max(a, Math.min(b, v)) : .5, boas = avaliacoes.filter(a => a.serve && a.nota >= 6 && cand[a.candidata - 1]).sort((a, b) => b.nota - a.nota), usadas = new Set(), saida = [];
  const recusadas = avaliacoes.filter(a => cand[a.candidata - 1] && !boas.includes(a)); if (recusadas.length) log('  recusadas:\n' + recusadas.map(a => `    - ${corta(cand[a.candidata - 1].titulo, 60)}: ${corta(a.motivo || 'nota baixa', 110)}`).join('\n'));
  mkdirSync(path.join(pasta, prefixo), { recursive: true });
  for (const a of boas) {
    if (saida.length === 4) break; if (usadas.has(a.candidata)) continue; usadas.add(a.candidata); const f = cand[a.candidata - 1];
    try {
      const { b, tipo } = await baixar(grande(f)), id = saida.length + 1, arquivo = `${prefixo}/${id}.${tipo}`; writeFileSync(path.join(pasta, arquivo), b);
      let c = { x: un(a.corte_x), y: un(a.corte_y), w: un(a.corte_largura), h: un(a.corte_altura) }; if (c.w < .55 || c.h < .55 || c.x + c.w > 1.001 || c.y + c.h > 1.001) c = { x: 0, y: 0, w: 1, h: 1 };
      const foco = { x: un((un(a.foco_x) - c.x) / c.w, .08, .92), y: un((un(a.foco_y) - c.y) / c.h, .08, .92) };
      saida.push({ id, arquivo, credito: f.credito, licenca: f.licenca, fonte: f.fonte, titulo: f.titulo, descricao: f.descricao, data: f.data, o_que_mostra: a.o_que_mostra, uma_pessoa: a.uma_pessoa, corte: c, foco });
    } catch (e) { log('  foto pulada: ' + e.message); }
  }
  saida.forEach(f => log(`  foto ${f.id}: ${f.o_que_mostra}\n    ${f.licenca} · ${f.fonte}`)); return saida;
}
// Monta a cena a partir da ficha: a IA só informa qual foto usar e a anotação.
export function montarFoto(c, acervo) {
  const f = acervo.find(f => f.id === c.foto_id); if (!f) return undefined; const { x, y } = f.foco, baixo = y < .34;
  return { arquivo: f.arquivo, credito: f.credito, licenca: f.licenca, fonte: f.fonte, corte: f.corte, de: { x: x < .5 ? Math.min(.8, x + .28) : Math.max(.2, x - .28), y: .5 }, para: f.foco, zoom: 1.28, ...(c.nota && f.uma_pessoa && { nota: c.nota, seta: { x, y: baixo ? y + .15 : y - .11 }, nota_em: { x: x < .5 ? .7 : .3, y: baixo ? .88 : .16 } }) };
}
