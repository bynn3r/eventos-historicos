/* Roteiro: pesquisar na web -> escrever só com o que foi achado -> verificar cada fato em nova pesquisa -> revisar.
   Só as cenas reprovadas são refeitas. Sem aprovação em TENTATIVAS rodadas, nenhum vídeo é feito. */
export const PALETAS = ['pergaminho', 'mar', 'floresta', 'noite', 'brasa'];
// Cada objeto só pode aparecer quando a narração fala dele com uma destas palavras.
export const OBJETOS = {
  vulcao: ['vulcao', 'vulcoes', 'erupcao', 'cratera', 'lava'], navio: ['navio', 'navios', 'caravela', 'caravelas', 'nau', 'naus', 'frota', 'embarcacao', 'barco', 'barcos', 'galeao'],
  arvore: ['arvore', 'arvores', 'floresta', 'mata', 'madeira', 'pau-brasil'], castelo: ['castelo', 'castelos', 'fortaleza', 'forte', 'palacio'],
  coroa: ['coroa', 'rei', 'rainha', 'imperador', 'imperatriz', 'principe', 'princesa', 'trono', 'monarca', 'monarquia', 'sultao'], espada: ['espada', 'espadas', 'batalha', 'guerra', 'soldados', 'exercito', 'combate'],
  livro: ['livro', 'livros', 'biblia', 'diario', 'manuscrito', 'tratado', 'constituicao', 'lei', 'biblioteca'], moeda: ['moeda', 'moedas', 'dinheiro', 'ouro', 'pagar', 'preco', 'divida', 'imposto', 'impostos', 'salario', 'fortuna'],
  foguete: ['foguete', 'foguetes', 'nave', 'lancamento', 'espaco'], ampulheta: ['tempo', 'horas', 'dias', 'minutos', 'anos', 'meses', 'prazo', 'seculos'],
  canhao: ['canhao', 'canhoes', 'bombarda', 'artilharia'], muro: ['muro', 'muros', 'muralha', 'muralhas', 'parede'], templo: ['templo', 'templos', 'senado', 'partenon', 'grecia', 'roma'],
  documento: ['documento', 'documentos', 'papel', 'papeis', 'carta', 'decreto', 'texto', 'nota', 'bilhete', 'relatorio', 'telegrama', 'mapa'], microfone: ['microfone', 'radio', 'coletiva', 'entrevista', 'discurso', 'jornalista', 'jornalistas', 'imprensa', 'televisao', 'tv'],
  aviao: ['aviao', 'avioes', 'voo', 'voou', 'aeronave', 'decolou', 'biplano'], trem: ['trem', 'trens', 'ferrovia', 'locomotiva', 'trilhos'],
};
const limpa = s => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, ''), palavras = s => limpa(s).match(/[a-z0-9-]+/g) || [];
const N = t => ({ type: [t, 'null'] }), ob = p => ({ type: 'object', additionalProperties: false, required: Object.keys(p), properties: p }), lista = i => ({ type: 'array', items: i });
const ESQUEMA = ob({
  plano: ob({ protagonista: { type: 'string' }, momento_central: { type: 'string' }, gancho: { type: 'string' }, ironia: { type: 'string' }, final: { type: 'string' } }),
  tema: { type: 'string' }, legenda_post: { type: 'string' }, hashtags: lista({ type: 'string' }),
  fatos: lista(ob({ numero: { type: 'integer' }, afirmacao: { type: 'string' }, fonte: { type: 'string' } })),
  cenas: lista(ob({
    tipo: { type: 'string', enum: ['mapa', 'objeto', 'numero', 'linha', 'carimbo'] }, narracao: { type: 'string' }, fatos_usados: lista({ type: 'integer' }), palavra_gatilho: N('string'), paleta: { type: 'string', enum: PALETAS },
    titulo: N('string'), destaque: N('string'), apoio: N('string'), pontos: { type: ['array', 'null'], items: ob({ nome: { type: 'string' }, lat: { type: 'number' }, lon: { type: 'number' }, nota: N('string') }) }, rota: N('boolean'), ondas: N('boolean'),
    veiculo: { type: ['string', 'null'], enum: ['navio', 'aviao', 'nenhum', null] }, objeto: { type: ['string', 'null'], enum: [...Object.keys(OBJETOS), null] }, visual: { type: ['string', 'null'], enum: ['globo', 'objeto', null] },
    valor: N('number'), prefixo: N('string'), sufixo: N('string'), voltas: N('number'), eventos: { type: ['array', 'null'], items: ob({ data_iso: { type: 'string' }, ano: { type: 'string' }, texto: { type: 'string' } }) }, antes: N('string'), depois: N('string'),
  })),
});
const PROBLEMA = lista(ob({ bloqueia: { type: 'boolean' }, problema: { type: 'string' }, como_corrigir: { type: 'string' } }));
const REVISAO = ob({ cenas: lista(ob({ cena: { type: 'integer' }, problemas: PROBLEMA })), gerais: PROBLEMA });

const PESQUISA = `Você é pesquisador de um perfil de história. Pesquise o tema na web e escreva um dossiê em português com 8 a 14 fatos numerados.
Para cada fato: a afirmação, a URL completa da fonte por extenso e o grau de certeza (consenso ou disputado). Use enciclopédias, museus, universidades e arquivos; evite blogs. Confirme datas e números em duas fontes.
Quando as fontes divergirem em números, registre a faixa e diga que é disputado. Procure uma ironia, coincidência ou consequência pouco conhecida: ela será o coração do vídeo. Inclua latitude e longitude dos lugares.`;
const ESCRITA = `Você é roteirista de um perfil brasileiro de história no Instagram. Escreva um Reels de 18 a 30 segundos usando SOMENTE os fatos do dossiê.

PLANO (preencha antes das cenas): escolha UM momento e UMA pessoa, não o panorama. Prefira o erro, a coincidência, a recusa ou a decisão de alguém. O contexto político fica de fora, salvo se a história não andar sem ele.
HISTÓRIA: 5 ou 6 cenas. Cena 1 é o gancho: entrega a promessa mais surpreendente do dossiê, com ano e lugar, para quem não sabe nada do tema. Depois, cada frase responde à curiosidade que a anterior deixou: o que houve, o que a pessoa fez, o que isso provocou. A última, sempre "carimbo", mostra o contraste entre o que devia acontecer e o que aconteceu.
LINGUAGEM: conte como para um amigo. Uma ideia por frase, com pessoas fazendo coisas concretas. Nada de linguagem de relatório: troque "anunciou vigência imediata" por "respondeu: imediatamente"; troque "sob pressão da multidão" por "ninguém conseguia segurar a multidão". Apresente cada pessoa em duas ou três palavras. Não repita a mesma ideia nem o mesmo objeto em duas cenas.
NARRAÇÃO: uma frase completa por cena, com sujeito e verbo, de 7 a 18 palavras, terminada em ponto. Português do Brasil falado, sem adjetivo vazio e sem pergunta. Anos em algarismos; outros números por extenso.
Fraco: "Em outubro, protestos pressionavam o governo." Forte: "Em 1989, um erro ao vivo ajudou a derrubar o Muro de Berlim."
Bom exemplo de sequência: "Em 1453, Constantinopla confiava em suas muralhas." / "Um engenheiro ofereceu canhões ao imperador." / "Faltou dinheiro para pagar, e ele procurou o sultão."
FATOS: use apenas os marcados como consenso. Não use número disputado. Copie em "fatos" os que usou, com o número e a URL do dossiê, e indique em cada cena "fatos_usados".

CENAS (campos que não se aplicam: null)
- mapa: 1 ponto (a câmera se aproxima) ou 2 pontos com rota=true e veiculo, ou ondas=true. titulo = ano.
- objeto: só quando a narração citar o objeto. Palavras aceitas: ${Object.entries(OBJETOS).map(([o, p]) => `${o} (${p.slice(0, 5).join(', ')})`).join('; ')}. Se nada servir, use outro tipo de cena. destaque = 1 ou 2 palavras fortes. apoio = complemento gramatical e com sentido sozinho, até 30 letras.
- numero: valor + sufixo (ex.: 53 e " dias"); o número tem de ser dito na narração. visual "objeto" com objeto coerente, ou "globo" se o assunto for mundial. voltas só se algo circundou a Terra.
- linha: 2 a 4 eventos em ordem cronológica, com data_iso (AAAA-MM-DD ou AAAA), ano = como aparece na tela, texto até 28 letras. No máximo uma por vídeo.
- carimbo: antes = crença ou nome antigo, até 20 letras; depois = consequência, até 24 letras.
Nunca force na frase a palavra de um objeto: primeiro escreva a frase clara, depois escolha a cena que a representa.
palavra_gatilho: uma palavra copiada da narração, no instante da virada visual. Paletas diferentes em cenas vizinhas.
legenda_post: 2 ou 3 frases que acrescentam algo ao vídeo.`;
const EDICAO = `Você é editor de Reels com milhões de visualizações. Reescreva o roteiro recebido para prender quem está passando o dedo na tela, sem acrescentar nenhum fato que não esteja no dossiê.
Pergunte: a primeira frase faz parar? Alguém sem contexto entende tudo de ouvido, uma vez só? Cada frase cria vontade de ouvir a próxima? O melhor detalhe do dossiê ficou de fora? O final dá o que contar para um amigo?
Se o ângulo for fraco ou panorâmico, troque o ângulo e as cenas. Respeite todas as regras de formato abaixo e devolva o roteiro completo.\n\n`;
const CRITICA = `Você é o revisor-chefe de um Reels de história. Compare o roteiro com o dossiê e avalie cada cena (numere a partir de 1). Lista de problemas vazia = cena aprovada.
bloqueia=true (o vídeo não pode sair) SOMENTE se: a narração ou um texto da tela afirmar algo falso, invertido, exagerado ou ausente do dossiê; houver data, número, nome ou coordenada errados; a frase tiver erro de português, estiver incompleta ou induzir o público a entender algo errado; um texto da tela não fizer sentido ou contradisser a narração; o desenho representar outra coisa.
bloqueia=false (sugestão) para: estilo, detalhe omitido por concisão, preferência de cena, nuance que não engana o público.
Um Reels simplifica: omitir não é errar. Um ponto no mapa localiza o assunto da frase; não afirma que tudo ocorreu naquele endereço.
Em gerais, bloqueie se a primeira frase não tiver nada de surpreendente ou concreto, ou se as frases não formarem uma história, ou se o final não trouxer consequência.
como_corrigir: dê o texto exato que substitui o errado, com até 18 palavras na narração. Só peça o que existe: mapa (1 ou 2 pontos, rota, ondas), objeto da lista (${Object.keys(OBJETOS).join(', ')}), numero, linha, carimbo. Não existem setas, fotos nem outros desenhos. Se a cena for "objeto", a correção deve manter uma palavra que cite o objeto ou mandar trocar o tipo da cena.`;
const VERIFICA = `Você é checador de fatos independente e desconfiado. Para CADA afirmação numerada, pesquise na web sem supor que ela é verdadeira. Confira datas, números, nomes e quem fez o quê.
Responda com exatamente uma linha por afirmação, neste formato e sem mais nada:
FATO <número>: <CONFIRMADO|ERRADO|INCERTO> | <motivo curto, com o dado correto se houver> | <URL que você leu>
CONFIRMADO só quando uma fonte confiável sustenta a afirmação inteira. Se historiadores divergem do número ou da data, use INCERTO.`;

async function openai(corpo) {
  if (!process.env.OPENAI_API_KEY) throw new Error('Falta definir OPENAI_API_KEY');
  for (let n = 1; ; n++) {
    const r = await fetch('https://api.openai.com/v1/responses', { method: 'POST', headers: { 'content-type': 'application/json', authorization: `Bearer ${process.env.OPENAI_API_KEY}` }, signal: AbortSignal.timeout(240000), body: JSON.stringify({ model: process.env.OPENAI_MODELO || 'gpt-6.1-terra', store: false, ...corpo }) });
    if (!r.ok) { const e = (await r.text()).slice(0, 300); if (n < 3 && (r.status === 429 || r.status >= 500) && !/insufficient_quota/.test(e)) { await new Promise(k => setTimeout(k, n * 4000)); continue; } throw new Error(`OpenAI ${r.status}: ${e}`); }
    const j = await r.json(); if (j.status === 'incomplete') throw new Error('OpenAI parou no meio: ' + j.incomplete_details?.reason);
    const partes = (j.output || []).filter(o => o.type === 'message').flatMap(o => o.content), rec = partes.find(p => p.type === 'refusal'); if (rec) throw new Error('OpenAI recusou: ' + rec.refusal);
    return { texto: partes.filter(p => p.type === 'output_text').map(p => p.text).join('\n'), urls: partes.flatMap(p => p.annotations || []).map(a => a.url).filter(Boolean) };
  }
}
const json = async (instructions, input, nome, schema) => JSON.parse((await openai({ instructions, input, text: { format: { type: 'json_schema', name: nome, strict: true, schema } } })).texto);

const mostrar = r => r.cenas.map((c, i) => `    ${i + 1}. [${c.tipo}${c.objeto ? ': ' + c.objeto : ''}] ${c.narracao}`).join('\n');
// Mantém intactas as cenas já aprovadas: corrigir uma frase não pode estragar as outras.
export function juntar(antes, novo, ruins) {
  if (!ruins || antes.cenas.length !== novo.cenas.length) return novo;
  const cenas = novo.cenas.map((c, i) => ruins.has(i) ? c : antes.cenas[i]), usados = new Set(cenas.flatMap((c, i) => ruins.has(i) ? [] : c.fatos_usados || []));
  const velho = new Map(antes.fatos.map(f => [f.numero, f])), fatos = new Map(novo.fatos.map(f => [f.numero, f]));
  for (const n of usados) { if (fatos.has(n) && velho.has(n) && fatos.get(n).afirmacao !== velho.get(n).afirmacao) return novo; if (velho.has(n)) fatos.set(n, velho.get(n)); }
  return { ...novo, cenas, fatos: [...fatos.values()] };
}
/* anterior = { dossie, roteiro } retoma um rascunho reprovado sem pagar outra pesquisa. */
export async function criarRoteiro(tema, log = () => {}, anterior) {
  const fim = Date.now() + Number(process.env.TEMPO_ROTEIRO || 480) * 1000, max = Number(process.env.TENTATIVAS || 5), jaVistos = new Map(); let dossie = anterior?.dossie, r = anterior?.roteiro, probs = [], ruins = null, n = 1;
  if (!dossie) { log('pesquisando...'); const p = await openai({ instructions: PESQUISA, input: `Tema: ${tema}`, tools: [{ type: 'web_search' }], tool_choice: 'required' }); dossie = p.texto + '\n\nPáginas consultadas:\n' + [...new Set(p.urls)].join('\n'); }
  for (; n <= max && (n === 1 || Date.now() < fim); n++) {
    if (!(n === 1 && r)) {
      log(`${n === 1 ? 'escrevendo' : 'corrigindo'} (${n}/${max})...`);
      const volta = r ? `\n\nROTEIRO ATUAL\n${JSON.stringify(r)}\n\nCorrija SOMENTE os problemas abaixo e devolva o roteiro completo. Mantenha palavra por palavra o que não foi citado, a mesma quantidade de cenas e a numeração dos fatos. Quando houver um texto sugerido, use-o. Se a correção não couber no tipo de cena, troque o tipo.\n- ${probs.join('\n- ')}` : '';
      const novo = await json(ESCRITA, `Tema: ${tema}\n\nDOSSIÊ\n${dossie}${volta}`, 'roteiro', ESQUEMA); r = r ? juntar(r, novo, ruins) : novo;
      if (n === 1) { log(mostrar(r)); log('editando para prender a atenção...'); r = await json(EDICAO + ESCRITA, `Tema: ${tema}\n\nDOSSIÊ\n${dossie}\n\nROTEIRO A MELHORAR\n${JSON.stringify(r)}`, 'roteiro', ESQUEMA); }
    }
    r.cenas.forEach((c, i) => { if (!i) c.chapeu = process.env.CHAPEU || 'Eventos históricos'; else delete c.chapeu; }); log(mostrar(r));
    ruins = null; const regras = conferir(r), fontes = semFonte(r, dossie); probs = [...regras, ...fontes];
    if (regras.length && !fontes.length && regras.every(p => /^cena \d+:/.test(p))) ruins = new Set(regras.map(p => parseInt(p.slice(5)) - 1));
    if (!probs.length) { log('verificando fatos em nova pesquisa...'); probs = await verificarFatos(tema, r.fatos, jaVistos); }
    if (!probs.length) {
      log('revisando...'); const v = await json(CRITICA, `DOSSIÊ\n${dossie}\n\nROTEIRO\n${JSON.stringify(r)}`, 'revisao', REVISAO), item = p => `${p.problema} Correção: ${p.como_corrigir}`;
      const cenas = v.cenas.map(c => [c.cena, c.problemas.filter(p => p.bloqueia)]).filter(([, p]) => p.length), gerais = v.gerais.filter(p => p.bloqueia);
      probs = [...cenas.map(([k, p]) => `cena ${k}: ${p.map(item).join(' ')}`), ...gerais.map(item)]; if (!gerais.length) ruins = new Set(cenas.map(([k]) => k - 1));
      const dicas = [...v.cenas.flatMap(c => c.problemas.filter(p => !p.bloqueia).map(p => `cena ${c.cena}: ${item(p)}`)), ...v.gerais.filter(p => !p.bloqueia).map(item)]; if (dicas.length) log('sugestões (não impedem o vídeo):\n  - ' + dicas.join('\n  - '));
    }
    if (!probs.length) { log('roteiro aprovado'); return { ...r, dossie: `${dossie}\n\nVerificação independente:\n${[...jaVistos.values()].map(v => v.linha).join('\n')}` }; }
    log('reprovado:\n  - ' + probs.join('\n  - '));
  }
  throw Object.assign(new Error(`Roteiro reprovado ${n - 1} vezes; nenhum vídeo foi feito. Últimos problemas: ${probs.join(' | ')}`), { rascunho: r, dossie });
}
// Pesquisa nova, sem mostrar o dossiê: uma fonte real colada em um fato inventado não passa.
async function verificarFatos(tema, fatos, vistos) {
  const novos = fatos.filter(f => !vistos.has(f.afirmacao));
  if (novos.length) {
    const { texto } = await openai({ instructions: VERIFICA, input: `Assunto: ${tema}\n\n${novos.map((f, i) => `${i + 1}. ${f.afirmacao}`).join('\n')}`, tools: [{ type: 'web_search' }], tool_choice: 'required' });
    novos.forEach((f, i) => { const m = texto.match(new RegExp(`FATO\\s*${i + 1}\\s*:[\\s*]*(CONFIRMADO|ERRADO|INCERTO)(.*)`, 'i')); vistos.set(f.afirmacao, { ok: m?.[1].toUpperCase() === 'CONFIRMADO', linha: `- ${f.afirmacao}: ${m ? m[1].toUpperCase() + m[2] : 'SEM RESPOSTA do verificador'}` }); });
  }
  return fatos.filter(f => !vistos.get(f.afirmacao).ok).map(f => `fato ${f.numero} não confirmado; corrija ou troque por outro. ${vistos.get(f.afirmacao).linha}`);
}
const semFonte = (r, dossie) => [...r.fatos.filter(f => !/^https?:\/\//.test(f.fonte) || !dossie.includes(f.fonte)).map(f => `o fato ${f.numero} cita uma fonte que não está no dossiê`), ...(r.fatos.length ? [] : ['nenhum fato listado'])];

// Formato: vale para qualquer roteiro, inclusive os escritos à mão.
export function checarFormato(r) {
  const e = [], n = r?.cenas?.length; if (!(n >= 1 && n <= 8)) return ['precisa de 1 a 8 cenas'];
  r.cenas.forEach((c, i) => {
    const x = m => e.push(`cena ${i + 1}: ${m}`);
    for (const k in c) if (c[k] === null) delete c[k]; c.paleta ??= 'pergaminho';
    if (!c.narracao?.trim()) x('sem narração'); else if (c.narracao.split(/\s+/).length > 28) x('narração longa demais');
    if (!PALETAS.includes(c.paleta)) x('paleta desconhecida ' + c.paleta);
    if (c.objeto && !Object.hasOwn(OBJETOS, c.objeto)) x('objeto desconhecido ' + c.objeto);
    if (c.svg && /<script|<foreignObject|\son\w+\s*=|(href|url)\s*[=(]\s*["']?\s*(https?:|\/\/|data:)/i.test(c.svg)) x('svg com conteúdo não permitido');
    (c.pontos || []).forEach(p => { if (!(Math.abs(p.lat) <= 80 && Math.abs(p.lon) <= 180)) x('coordenada inválida em ' + p.nome); });
    if (c.tipo === 'mapa') { if (!c.pontos?.length) x('mapa sem pontos'); }
    else if (c.tipo === 'objeto') { if (!c.objeto && !c.svg) x('falta objeto'); }
    else if (c.tipo === 'numero') { if (!Number.isFinite(c.valor)) x('falta valor'); if (c.voltas > 6) x('voltas demais'); if (c.visual === 'objeto' && !c.objeto && !c.svg) x('falta objeto'); }
    else if (c.tipo === 'linha') { if (!(c.eventos?.length >= 2 && c.eventos.length <= 4)) x('linha precisa de 2 a 4 eventos'); }
    else if (c.tipo === 'carimbo') { if (!c.depois) x('falta "depois"'); }
    else x('tipo desconhecido ' + c.tipo);
  });
  return e;
}
export function validar(r) { const e = checarFormato(r); if (e.length) throw new Error('Roteiro inválido: ' + e.join('; ')); return r; }

export function exigirConteudo(r) { const e = conferir(r); if (e.length) throw new Error('Roteiro reprovado na conferência:\n  - ' + e.join('\n  - ')); return r; }

// Conteúdo: regras que não dependem da opinião de uma IA.
export function conferir(r) {
  const e = checarFormato(r), VAZIO = /^(curto|curta|texto|resumo|placeholder|lorem ipsum|complemento|revelacao|consequencia|titulo|subtitulo|chapeu|apoio|destaque|null|nenhum|n\/a|exemplo|antes|depois)$/; if (!r?.cenas?.length) return e;
  if (r.cenas.length < 4) e.push('o vídeo precisa de pelo menos 4 cenas'); if (r.cenas.at(-1).tipo !== 'carimbo') e.push('a última cena deve ser carimbo'); if (r.cenas.filter(c => c.tipo === 'linha').length > 1) e.push('só uma linha do tempo por vídeo');
  const objs = r.cenas.filter(c => c.objeto && (c.tipo === 'objeto' || c.visual === 'objeto')).map(c => c.objeto), rep = objs.find((o, i) => objs.indexOf(o) !== i); if (rep) e.push(`o objeto "${rep}" aparece em mais de uma cena; varie`);
  const nums = new Set((r.fatos || []).map(f => f.numero));
  r.cenas.forEach((c, i) => {
    const x = m => e.push(`cena ${i + 1}: ${m}`), ps = palavras(c.narracao || '');
    if (ps.length < 6) x('narração curta demais; escreva uma frase completa'); if (!/[.!…]$/.test((c.narracao || '').trim())) x('a narração deve terminar em ponto'); if (/;/.test(c.narracao || '')) x('não use ponto e vírgula na narração');
    for (const k of ['titulo', 'destaque', 'apoio', 'antes', 'depois']) if (c[k] && VAZIO.test(limpa(c[k]).trim().replace(/[.:]$/, ''))) x(`"${k}" contém uma palavra de instrução, não um texto`);
    if (c.apoio?.length > 34) x('"apoio" passa de 34 letras'); if (c.depois?.length > 30) x('"depois" passa de 30 letras');
    if (c.palavra_gatilho && !ps.includes(palavras(c.palavra_gatilho)[0])) x('"palavra_gatilho" não está na narração');
    if (c.objeto && (c.tipo === 'objeto' || c.visual === 'objeto') && !ps.some(p => OBJETOS[c.objeto]?.includes(p))) x(`a tela mostra "${c.objeto}", mas a narração não fala disso; troque o objeto ou o tipo de cena`);
    if (!c.fatos_usados?.length || c.fatos_usados.some(n => !nums.has(n))) x('faltam "fatos_usados" válidos');
    const d = (c.eventos || []).map(v => v.data_iso); if (d.some(v => !/^\d{3,4}(-\d\d){0,2}$/.test(v || ''))) x('data_iso inválida'); else if (d.some((v, j) => j && v.padStart(10, '0') < d[j - 1].padStart(10, '0') && v.length === d[j - 1].length)) x('eventos fora de ordem cronológica');
  });
  return e;
}
