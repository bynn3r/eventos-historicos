/* Página de aprovação (Lambda separada, com Function URL). Só abre com link assinado, válido por 7 dias.
   Abrir o link nunca publica: programas de e-mail visitam links sozinhos. Publicar exige o botão (POST). */
import { lerJson, guardarJson, assinar } from './publicar.js';
import { conferirLink, invocarMotor } from './avisos.js';
const h = s => String(s ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt()};`), url = u => /^https?:\/\//.test(u || '') ? h(u) : '#';
const pagina = (titulo, corpo, codigo = 200) => ({ statusCode: codigo, headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store', 'referrer-policy': 'no-referrer', 'x-frame-options': 'DENY', 'x-content-type-options': 'nosniff', 'content-security-policy': "default-src 'none'; style-src 'unsafe-inline'; media-src https:; form-action 'self'; frame-ancestors 'none'; base-uri 'none'" }, body: `<!doctype html><html lang="pt-BR"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>${h(titulo)}</title><style>
:root{color-scheme:dark}*{box-sizing:border-box}body{margin:0;background:#14121a;color:#f4ecdc;font:17px/1.5 system-ui,sans-serif}main{max-width:560px;margin:auto;padding:20px 16px 60px}h1{font:700 26px/1.2 Georgia,serif;margin:4px 0 16px}h2{font-size:17px;margin:28px 0 8px;color:#ffc247}video{width:100%;max-height:78vh;border-radius:12px;background:#000}textarea{width:100%;min-height:210px;border-radius:10px;border:1px solid #4a4458;background:#1f1c28;color:inherit;font:inherit;padding:12px}button{width:100%;min-height:54px;border:0;border-radius:12px;font:700 18px system-ui;margin-top:12px;cursor:pointer}.sim{background:#ffc247;color:#1a1408}.nao{background:#2c2838;color:#f4ecdc}a{color:#9cc8ff}li{margin:8px 0}.nota{color:#b9b0c4;font-size:15px}label.ok{display:flex;gap:10px;margin-top:16px}input[type=checkbox]{width:22px;height:22px;flex:none}</style><main>${corpo}</main></html>` });
const aviso = (t, x, c) => pagina(t, `<h1>${h(t)}</h1><p>${x}</p>`, c);

export async function handler(ev) {
  const metodo = ev.requestContext?.http?.method, q = ev.queryStringParameters || {}, base = await conferirLink(q);
  if (!base) return aviso('Link inválido ou vencido', 'Abra o link do e-mail mais recente.', 403);
  let meta; try { meta = await lerJson(base + '.json'); } catch { return aviso('Prévia não encontrada', 'Este vídeo não existe mais.', 404); }
  if (meta.publicado) return aviso('Este vídeo já está no ar', meta.link ? `<a href="${url(meta.link)}">Ver no Instagram</a>` : 'Veja no perfil.');
  if (meta.decisao === 'descartado') return aviso('Este vídeo foi descartado', 'O próximo chega por e-mail.');
  if (meta.decisao === 'publicar') return aviso('Publicação em andamento', 'O Instagram leva alguns minutos. Você recebe um e-mail quando entrar no ar.');
  if (metodo === 'POST') {
    const f = new URLSearchParams(ev.isBase64Encoded ? Buffer.from(ev.body || '', 'base64').toString() : ev.body || ''), acao = f.get('acao');
    if (acao === 'publicar') {
      const legenda = (f.get('legenda') || '').replace(/\r\n/g, '\n').trim(); if (f.get('conferi') !== 'sim') return aviso('Falta confirmar', 'Volte e marque que você conferiu os fatos.', 400); if (!legenda || legenda.length > 2200) return aviso('Legenda inválida', 'Ela precisa ter entre 1 e 2.200 caracteres. Volte e ajuste.', 400);
      await guardarJson(base + '.json', { ...meta, decisao: 'publicar' });
      try { await invocarMotor({ aprovar: base, legenda }); } catch (e) { await guardarJson(base + '.json', meta); throw e; }
      return aviso('Publicando', 'O Instagram leva alguns minutos para processar. Você recebe um e-mail com o link quando entrar no ar. Pode fechar esta página.');
    }
    if (acao === 'descartar') { await guardarJson(base + '.json', { ...meta, decisao: 'descartado' }); await invocarMotor({}); return aviso('Descartado', 'Já comecei outro vídeo, com o próximo tema da lista. Ele chega por e-mail em cerca de 10 minutos.'); }
    return aviso('Pedido inválido', 'Volte e tente de novo.', 400);
  }
  const r = meta.roteiro, fatos = (r.fatos || []).map(f => `<li>${h(f.afirmacao)} <a href="${url(f.fonte)}" rel="noreferrer noopener" target="_blank">fonte</a></li>`).join(''), fotos = (meta.fotos || []).map(f => `<li>${h(f.credito)} <a href="${url(f.pagina)}" rel="noreferrer noopener" target="_blank">ver ficha</a></li>`).join('');
  return pagina(r.tema, `<p class="nota">Eventos Históricos · ${h(Math.round(meta.duracao))} segundos</p><h1>${h(r.tema)}</h1><video controls playsinline preload="metadata" src="${h(await assinar(base + '.mp4'))}"></video>
<h2>O que o vídeo diz</h2><ol>${r.cenas.map(c => `<li>${h(c.narracao)}</li>`).join('')}</ol><h2>Fatos para conferir</h2><ul>${fatos}</ul>${fotos ? `<h2>Fotos</h2><ul>${fotos}</ul>` : ''}
<form method="post"><h2>Texto do post</h2><textarea name="legenda" maxlength="2200" aria-label="Texto do post">${h(meta.legenda || r.legenda_post)}</textarea><label class="ok"><input type="checkbox" name="conferi" value="sim" required><span>Assisti com som e conferi os fatos e as fotos</span></label><button class="sim" name="acao" value="publicar">Publicar no Instagram</button></form>
<form method="post"><button class="nao" name="acao" value="descartar">Descartar e fazer outro tema</button></form><p class="nota">Descartar não apaga o arquivo; só passa para o próximo tema.</p>`);
}
