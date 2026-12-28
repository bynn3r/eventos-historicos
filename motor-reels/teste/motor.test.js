process.env.ESPERA_BUSCA = '1';
import test from 'node:test'; import assert from 'node:assert/strict'; import { readFileSync } from 'node:fs';
import { validar, conferir, criarRoteiro, juntar } from '../src/roteiro.js'; import { licencaAceita, ficha } from '../src/acervo.js'; import { alinhar } from '../src/voz.js';
const ex = () => JSON.parse(readFileSync(new URL('../exemplos/krakatoa.json', import.meta.url)));
test('exemplo é válido', () => validar(ex()));
test('recusa roteiro quebrado', () => { const r = ex(); r.cenas[0].pontos[0].lat = 400; delete r.cenas[4].depois; assert.throws(() => validar(r), /cena 1.*cena 5/s); });
test('recusa svg com script ou link externo', () => { for (const svg of ['<svg><script/></svg>', '<svg onload="x"/>', '<svg><image href="https://a.b/c.png"/></svg>']) assert.throws(() => validar({ cenas: [{ tipo: 'objeto', narracao: 'Oi.', svg }] }), /svg/); });
test('marcas da Polly em bytes viram tempo por palavra', () => { const t = 'É São João, sim.', b = s => Buffer.byteLength(t.slice(0, t.indexOf(s))); const m = ['É', 'São', 'João', 'sim'].map((w, i) => ({ start: b(w), end: b(w) + Buffer.byteLength(w), time: i * 300 })); assert.deepEqual(alinhar(t, m, 9).map(p => p.t), [0, .3, .6, .9]); });
test('publicação: cria, espera, publica e trata recusa', async () => {
  process.env.AWS_REGION = 'us-east-1'; process.env.IG_USER_ID = '1'; process.env.IG_TOKEN_PARAM = 'x';
  const { SSMClient } = await import('@aws-sdk/client-ssm'); SSMClient.prototype.send = async () => ({ Parameter: { Value: 'tok' } });
  const { publicarReels } = await import('../src/publicar.js'); const st = globalThis.setTimeout, f0 = globalThis.fetch; globalThis.setTimeout = (f, ms, ...a) => st(f, ms === 6000 ? 0 : ms, ...a);
  const roda = async fila => { const ch = []; globalThis.fetch = async (u, o) => { ch.push([o.method, u.split('/').slice(4).join('/'), o.body && JSON.parse(o.body)]); return { ok: true, status: 200, json: async () => fila.shift() }; }; return [await publicarReels('https://v', 'leg', 1000), ch]; };
  try { const [id, ch] = await roda([{ id: 'C' }, { status_code: 'IN_PROGRESS' }, { status_code: 'FINISHED' }, { id: 'M' }]); assert.equal(id, 'M'); assert.equal(ch[0][2].media_type, 'REELS'); assert.deepEqual(ch[3], ['POST', '1/media_publish', { creation_id: 'C' }]);
    await assert.rejects(roda([{ id: 'C' }, { status_code: 'ERROR', status: 'formato' }]), /formato/); } finally { globalThis.setTimeout = st; globalThis.fetch = f0; }
});

const cp = () => JSON.parse(readFileSync(new URL('../exemplos/constantinopla.json', import.meta.url)));
test('conteúdo: roteiro revisado passa e os erros do primeiro teste são barrados', () => {
  assert.deepEqual(conferir(cp()), []); assert.deepEqual(conferir(ex()), []); assert.deepEqual(conferir(JSON.parse(readFileSync(new URL('../exemplos/berlim.json', import.meta.url)))), []); const r = cp();
  Object.assign(r.cenas[0], { titulo: 'CURTO' }); Object.assign(r.cenas[1], { objeto: 'navio' }); Object.assign(r.cenas[3], { tipo: 'linha', eventos: [{ data_iso: '1453-07-15', ano: '15 jul', texto: 'a' }, { data_iso: '1453-05-13', ano: '13 mai', texto: 'b' }, { data_iso: '1453-05-29', ano: '29 mai', texto: 'c' }], titulo: 'x' }); Object.assign(r.cenas[5], { narracao: 'Império Bizantino perdura mais;' });
  const e = conferir(r).join('\n'); for (const q of [/cena 1: "titulo"/, /cena 2: a tela mostra "navio"/, /cena 4: eventos fora de ordem/, /cena 6: narração curta/, /cena 6: a narração deve terminar/]) assert.match(e, q);
});
test('fluxo: pesquisa, reprova, corrige e aprova; e guarda o rascunho ao desistir', async () => {
  const f0 = globalThis.fetch; process.env.OPENAI_API_KEY = 'x'; process.env.ESTILO = 'pergaminho'; process.env.ESPERA_BUSCA = '1'; const dos = cp().fatos.map(f => `${f.numero}. ${f.afirmacao} ${f.fonte}`).join('\n'), ver = (n, ruim) => Array.from({ length: n }, (_, i) => `FATO ${i + 1}: ${i + 1 === ruim ? 'ERRADO | foi em maio' : 'CONFIRMADO | ok'} | https://x.org`).join('\n'), rev = ok => ({ cenas: [{ cena: 2, problemas: [{ bloqueia: !ok, problema: 'data errada', como_corrigir: 'use 1452' }] }], gerais: [], interesse: { nota: 8, por_que: '', como_melhorar: '' } });
  const roda = async fila => { const ch = []; globalThis.fetch = async (u, o) => { const b = JSON.parse(o.body), pauta = b.text?.format.name === 'pauta'; if (!pauta) ch.push(b); const v = pauta ? { angulos: [{ historia: 'h', protagonista: 'p', gancho: '', virada: '', final: '', nota: 9 }] } : fila.shift(); return { ok: true, status: 200, json: async () => ({ status: 'completed', output: [{ type: 'web_search_call' }, { type: 'message', content: [{ type: 'output_text', text: typeof v === 'string' ? v : JSON.stringify(v), annotations: [] }] }] }) }; }; return [await criarRoteiro('t'), ch]; };
  try { const [r, ch] = await roda([dos, cp(), cp(), ver(4), rev(false), cp(), rev(true)]); assert.equal(r.cenas.length, 6); assert.ok(ch.length === 7); assert.equal(ch[0].tools[0].type, 'web_search'); assert.match(ch[5].input, /data errada/); assert.ok(!ch[3].input.includes('https://')); assert.match(r.dossie, /Verificação independente/);
    const [, c2] = await roda([dos, cp(), cp(), ver(4, 3), (() => { const x = cp(); x.fatos[2].afirmacao += '.'; return x; })(), ver(1), rev(true)]); assert.match(c2[4].input, /fato 3 não confirmado.*foi em maio/);
    const inv = cp(); inv.fatos[0].fonte = 'https://inventada.com'; process.env.TENTATIVAS = '3'; await assert.rejects(roda([dos, inv, inv, inv, inv]), e => /reprovado 3 vezes.*fato 1/.test(e.message) && e.rascunho.cenas.length === 6 && e.dossie.includes('Orban')); delete process.env.TENTATIVAS;
    const mexido = cp(); mexido.cenas[0].narracao = 'Frase que ninguém pediu para mudar aqui.'; mexido.cenas[1].narracao = 'Em 1452, Orban ofereceu canhões gigantes ao imperador.'; const [fim] = await roda([dos, cp(), cp(), ver(4), rev(false), mexido, rev(true)]); assert.equal(fim.cenas[0].narracao, cp().cenas[0].narracao); assert.match(fim.cenas[1].narracao, /1452/);
    globalThis.fetch = f0; } finally { globalThis.fetch = f0; }
});

test('roteiro pronto com conteúdo errado é barrado na Lambda antes de gerar voz', async () => {
  const { handler } = await import('../src/index.js'); const r = cp(); r.cenas[1].objeto = 'navio'; await assert.rejects(handler({ roteiro: r }), /cena 2: a tela mostra "navio"/);
});

const bis = () => JSON.parse(readFileSync(new URL('../exemplos/14bis.json', import.meta.url)));
test('estilo arquivo: exemplo passa; foto sem licença aceita, sem crédito ou fora da pasta é barrada', async () => {
  assert.deepEqual(conferir(bis()), []); let r = bis(); r.cenas[0].foto.licenca = 'Todos os direitos reservados'; delete r.cenas[1].foto.credito; assert.match(conferir(r).join(), /cena 1: licença não aceita.*cena 2: foto sem "credito"/);
  const { planejar } = await import('../src/filme.js'); process.env.VOZ = 'comando'; process.env.VOZ_CMD = process.execPath + ' -e process.exit(0)'; r = bis(); r.cenas = [r.cenas[0]]; r.cenas[0].foto.arquivo = '../package.json'; await assert.rejects(planejar(r, 'exemplos'));
});

test('final segue o tom: tragédia sem festa nem carimbo, confete só em conquista', () => {
  let r = cp(); r.tom = 'tragedia'; assert.match(conferir(r).join(), /final "carimbo" não combina com o tom "tragedia"; use memoria/); r = bis(); r.tom = 'virada'; assert.match(conferir(r).join(), /confete só/); r = cp(); delete r.tom; assert.match(conferir(r).join(), /falta "tom"/);
});

test('licenças: só domínio público, CC0 e CC BY', () => {
  for (const l of ['Public domain', 'CC0', 'CC BY 4.0', 'CC BY 3.0 br', 'PD-old']) assert.ok(licencaAceita(l), l);
  for (const l of ['CC BY-SA 4.0', 'CC BY-NC 2.0', 'CC BY-ND 4.0', 'GFDL', 'Fair use', 'No restrictions', 'Copyrighted free use', '', undefined]) assert.equal(licencaAceita(l), null, String(l));
});
const pagina = (i, lic = 'Public domain', x = {}) => ({ index: i, title: `File:Foto ${i}.jpg`, imageinfo: [{ mime: 'image/jpeg', width: 2400, height: 1600, url: `https://upload.wikimedia.org/o/${i}.jpg`, thumburl: `https://thumb.wikimedia.org/t/${i}.jpg/500px-${i}.jpg`, descriptionurl: `https://commons.wikimedia.org/wiki/File:Foto_${i}.jpg`, extmetadata: { LicenseShortName: { value: lic }, Artist: { value: '<a href="x">Jules Beau</a>' }, DateTimeOriginal: { value: '12 November 1906' }, ImageDescription: { value: '14-bis' }, ...x } }] });
test('estilo automático: com fotos vira arquivo, com crédito da ficha; sem fotos vira pergaminho', async () => {
  const f0 = globalThis.fetch, fs = await import('node:fs'), pasta = fs.mkdtempSync('/tmp/motor-'); delete process.env.ESTILO; const jpg = fs.readFileSync(new URL('../exemplos/fotos/14bis-jules-beau.jpg', import.meta.url)), urls = [];
  const novo = bis(); novo.cenas = novo.cenas.map((c, i) => { const { foto, ...x } = c; return foto ? { ...x, foto_id: { 0: 1, 1: 2, 3: 3 }[i], nota: i ? null : 'Santos-Dumont', credito: 'inventado' } : x; }); delete novo.estilo; const dos = novo.fatos.map(f => f.afirmacao + ' ' + f.fonte).join('\n');
  let cheio = 0; const liga = achadas => { cheio = 0; globalThis.fetch = async (u, o) => { u = String(u); urls.push(u); if (u.includes('commons.wikimedia.org/w/api.php') && !cheio++) return { ok: true, json: async () => ({ error: { code: 'cirrussearch-too-busy-error', info: 'Search is currently too busy. Please try again later.' } }) }; if (u.includes('api.php')) return { ok: true, json: async () => ({ query: { pages: achadas } }) }; if (/\/\/(upload|thumb)\./.test(u)) return { ok: true, arrayBuffer: async () => jpg };
    const b = JSON.parse(o.body), nome = b.text?.format.name, est = b.text?.format.schema?.properties.cenas?.items.properties.foto_id; const v = nome === 'pauta' ? { angulos: [{ historia: 'h', protagonista: 'p', gancho: '', virada: '', final: '', nota: 9 }] } : nome === 'termos' ? { termos: ['a', 'b'], artigos: ['X'] } : nome === 'curadoria' ? { avaliacoes: [1, 2, 3].map(k => ({ candidata: k, serve: true, nota: 9 - k, o_que_mostra: 'x', motivo: '', foco_x: .5, foco_y: .4, essencial_x: .3, essencial_y: .2, essencial_largura: .3, essencial_altura: .4, tipo_foto: 'objeto', uma_pessoa: true, corte_x: 0, corte_y: 0, corte_largura: 1, corte_altura: 1 })) } : nome === 'roteiro' ? (est ? novo : cp()) : nome === 'revisao' ? { cenas: [], gerais: [], interesse: { nota: 8, por_que: '', como_melhorar: '' } } : /checador/.test(b.instructions) ? [1, 2, 3, 4, 5].map(i => `FATO ${i}: CONFIRMADO | ok | https://x`).join('\n') : dos + cp().fatos.map(f => f.fonte).join(' ');
    return { ok: true, status: 200, json: async () => ({ status: 'completed', output: [{ type: 'message', content: [{ type: 'output_text', text: typeof v === 'string' ? v : JSON.stringify(v) }] }] }) }; }; };
  try { liga([pagina(1), pagina(2), pagina(3), pagina(4, 'CC BY-SA 4.0')]); let r = await criarRoteiro('t', () => {}, { pasta, prefixo: 'f' }); assert.equal(r.estilo, 'arquivo'); assert.equal(r.cenas[0].foto.credito, '1906 · Jules Beau · Wikimedia Commons · domínio público'); assert.ok(r.cenas[0].foto.nota); assert.ok(fs.existsSync(pasta + '/' + r.cenas[0].foto.arquivo)); assert.ok(urls.some(u => u.includes('1920px-'))); assert.ok(urls.some(u => u.includes('en.wikipedia.org'))); assert.ok(!urls.some(u => /\/4\.jpg/.test(u))); assert.deepEqual(conferir(r), []);
    liga([pagina(4, 'CC BY-SA 4.0')]); r = await criarRoteiro('t', () => {}, { pasta }); assert.equal(r.estilo, 'pergaminho'); assert.equal(ficha(pagina(1, 'Public domain', { Restrictions: { value: 'personality' } })), null); } finally { globalThis.fetch = f0; fs.rmSync(pasta, { recursive: true }); }
});

test('mapa da Terra não serve para a Lua', () => { const r = cp(); r.cenas[0].narracao = 'Em 1969, o comandante Neil Armstrong pousou na Lua.'; assert.match(conferir(r).join(), /cena 1: o mapa só mostra a Terra/); });

test('download recusado: insiste, informa o motivo e para antes do roteiro', async () => {
  const f0 = globalThis.fetch; delete process.env.ESTILO; let n = 0, roteiros = 0; globalThis.fetch = async (u, o) => { u = String(u); if (u.includes('api.php')) return { ok: true, json: async () => ({ query: { pages: [pagina(1), pagina(2)] } }) }; if (/\/\/(upload|thumb)\./.test(u)) { n++; assert.match(o.headers['user-agent'], /Bot.*https:/); return { ok: false, status: 429, headers: { get: () => null }, text: async () => 'Too many requests' }; } const b = JSON.parse(o.body); if (b.text?.format.name === 'roteiro') roteiros++; return { ok: true, status: 200, json: async () => ({ status: 'completed', output: [{ type: 'message', content: [{ type: 'output_text', text: b.text?.format.name === 'pauta' ? '{"angulos":[{"historia":"h","protagonista":"p","nota":9}]}' : b.text ? '{"termos":["a"],"artigos":[]}' : 'dossie' }] }] }) }; };
  try { await assert.rejects(criarRoteiro('t', () => {}, { pararSemFotos: true }), e => e.bloqueio && /429: Too many requests/.test(e.message) && e.dossie.startsWith('dossie')); assert.equal(n, 8); assert.equal(roteiros, 0); } finally { globalThis.fetch = f0; }
});
test('mapas repetidos e nota vazia são barrados; roteiro de estreia passa', () => { const t = () => JSON.parse(readFileSync(new URL('../exemplos/toniquinho.json', import.meta.url))); assert.deepEqual(conferir(t()), []); const r = t(); r.cenas[3] = { ...r.cenas[0], pontos: [{ ...r.cenas[0].pontos[0], nota: 'Referência para a cidade' }] }; const e = conferir(r).join(); assert.match(e, /mesmo mapa/); assert.match(e, /não informa nada/); });
test('carimbo só no final', () => { const r = cp(); r.cenas[2] = { ...r.cenas[5] }; assert.match(conferir(r).join(), /cena 3: "carimbo" só pode ser a última/); });

test('roteiro morno volta para melhorar, e painel sem número é barrado', async () => {
  const r = bis(); r.cenas[4].linhas = [{ rotulo: 'Funcionamento', valor: 'Parcial' }]; assert.match(conferir(r).join(), /cena 5: painel sem número/);
  const f0 = globalThis.fetch; process.env.ESTILO = 'pergaminho'; const dos = cp().fatos.map(f => f.afirmacao + ' ' + f.fonte).join('\n'); let revs = 0, volta = ''; globalThis.fetch = async (u, o) => { const b = JSON.parse(o.body), k = b.text?.format.name; if (k === 'roteiro' && /ROTEIRO ATUAL/.test(b.input)) volta = b.input; const v = k === 'pauta' ? { angulos: [{ historia: 'h', protagonista: 'p', nota: 9 }] } : k === 'roteiro' ? cp() : k === 'revisao' ? { cenas: [], gerais: [], interesse: { nota: revs++ ? 8 : 5, por_que: 'x', como_melhorar: 'use a aposta' } } : /checador/.test(b.instructions) ? [1, 2, 3, 4].map(i => `FATO ${i}: CONFIRMADO | ok | https://x`).join('\n') : dos; return { ok: true, json: async () => ({ status: 'completed', output: [{ type: 'message', content: [{ type: 'output_text', text: typeof v === 'string' ? v : JSON.stringify(v) }] }] }) }; };
  try { await criarRoteiro('t'); assert.equal(revs, 2); assert.match(volta, /morno \(5\/10\). use a aposta/); } finally { globalThis.fetch = f0; }
});

test('CC BY sem autor é recusada; painel que só repete o ano também', () => {
  assert.equal(ficha(pagina(1, 'CC BY 3.0', { Artist: { value: 'Unknown author' } })), null); assert.ok(ficha(pagina(1, 'Public domain', { Artist: { value: 'Unknown author' } })));
  const r = bis(); r.cenas[4].linhas = [{ valor: '1906' }]; assert.match(conferir(r).join(), /cena 5: o painel só repete o ano/);
});
