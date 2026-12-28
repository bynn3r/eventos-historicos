/* Roteiro: pesquisar na web -> escrever só com o que foi achado -> verificar cada fato em nova pesquisa -> revisar.
   Só as cenas reprovadas são refeitas. Sem aprovação em TENTATIVAS rodadas, nenhum vídeo é feito. */
import { procurarFotos, montarFoto } from './acervo.js';
export const PALETAS = ['pergaminho', 'mar', 'floresta', 'noite', 'brasa'], PALETAS_ARQUIVO = ['aurora', 'vinho', 'madrugada'];
// Cada objeto só pode aparecer quando a narração fala dele com uma destas palavras.
export const OBJETOS = {
  vulcao: ['vulcao', 'vulcoes', 'erupcao', 'cratera', 'lava'], navio: ['navio', 'navios', 'caravela', 'caravelas', 'nau', 'naus', 'frota', 'embarcacao', 'barco', 'barcos', 'galeao'],
  arvore: ['arvore', 'arvores', 'floresta', 'mata', 'madeira', 'pau-brasil'], castelo: ['castelo', 'castelos', 'fortaleza', 'forte', 'palacio'],
  coroa: ['coroa', 'rei', 'rainha', 'imperador', 'imperatriz', 'principe', 'princesa', 'trono', 'monarca', 'monarquia', 'sultao'], espada: ['espada', 'espadas', 'batalha', 'guerra', 'soldados', 'exercito', 'combate'],
  livro: ['livro', 'livros', 'biblia', 'diario', 'manuscrito', 'tratado', 'constituicao', 'lei', 'biblioteca'], moeda: ['moeda', 'moedas', 'dinheiro', 'ouro', 'pagar', 'preco', 'divida', 'imposto', 'impostos', 'salario', 'fortuna'],
  foguete: ['foguete', 'foguetes', 'nave', 'lancamento', 'espaco'], ampulheta: ['tempo', 'horas', 'dias', 'minutos', 'anos', 'meses', 'prazo', 'seculos'],
  canhao: ['canhao', 'canhoes', 'bombarda', 'artilharia'], muro: ['muro', 'muros', 'muralha', 'muralhas', 'parede'], templo: ['templo', 'templos', 'senado', 'partenon', 'grecia', 'roma'],
  documento: ['documento', 'documentos', 'papel', 'papeis', 'carta', 'decreto', 'texto', 'nota', 'bilhete', 'relatorio', 'telegrama', 'mapa'], microfone: ['microfone', 'radio', 'coletiva', 'entrevista', 'discurso', 'jornalista', 'jornalistas', 'imprensa', 'televisao', 'tv'],
  lua: ['lua', 'lunar', 'astronauta', 'astronautas', 'alunissagem'],
  aviao: ['aviao', 'avioes', 'voo', 'voou', 'aeronave', 'decolou', 'biplano'], trem: ['trem', 'trens', 'ferrovia', 'locomotiva', 'trilhos'],
};
const limpa = s => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, ''), palavras = s => limpa(s).match(/[a-z0-9-]+/g) || [];
const N = t => ({ type: [t, 'null'] }), ob = p => ({ type: 'object', additionalProperties: false, required: Object.keys(p), properties: p }), lista = i => ({ type: 'array', items: i });
// O final depende do tom. Festa só em conquista; tragédia só termina em memória.
export const FINAIS = { conquista: ['painel', 'manchete', 'retrato', 'carimbo'], virada: ['manchete', 'carimbo', 'retrato', 'painel'], curiosidade: ['carimbo', 'manchete', 'retrato', 'painel'], tragedia: ['memoria'] };
const ESQUEMA = ob({
  tom: { type: 'string', enum: Object.keys(FINAIS) },
  plano: ob({ protagonista: { type: 'string' }, momento_central: { type: 'string' }, gancho: { type: 'string' }, ironia: { type: 'string' }, final: { type: 'string' } }),
  tema: { type: 'string' }, legenda_post: { type: 'string' }, hashtags: lista({ type: 'string' }),
  fatos: lista(ob({ numero: { type: 'integer' }, afirmacao: { type: 'string' }, fonte: { type: 'string' } })),
  cenas: lista(ob({
    tipo: { type: 'string', enum: ['mapa', 'objeto', 'numero', 'linha', 'carimbo', 'manchete', 'memoria'] }, narracao: { type: 'string' }, fatos_usados: lista({ type: 'integer' }), palavra_gatilho: N('string'), paleta: { type: 'string', enum: PALETAS },
    titulo: N('string'), destaque: N('string'), apoio: N('string'), pontos: { type: ['array', 'null'], items: ob({ nome: { type: 'string' }, lat: { type: 'number' }, lon: { type: 'number' }, nota: N('string') }) }, rota: N('boolean'), ondas: N('boolean'),
    veiculo: { type: ['string', 'null'], enum: ['navio', 'aviao', 'nenhum', null] }, objeto: { type: ['string', 'null'], enum: [...Object.keys(OBJETOS), null] }, visual: { type: ['string', 'null'], enum: ['globo', 'objeto', null] },
    valor: N('number'), prefixo: N('string'), sufixo: N('string'), voltas: N('number'), eventos: { type: ['array', 'null'], items: ob({ data_iso: { type: 'string' }, ano: { type: 'string' }, texto: { type: 'string' } }) }, antes: N('string'), depois: N('string'), data: N('string'),
  })),
});
const ESQUEMA_ARQUIVO = ob({
  tom: ESQUEMA.properties.tom, plano: ESQUEMA.properties.plano, tema: { type: 'string' }, legenda_post: { type: 'string' }, hashtags: lista({ type: 'string' }), fatos: ESQUEMA.properties.fatos,
  cenas: lista(ob({
    tipo: { type: 'string', enum: ['foto', 'globo', 'painel', 'manchete', 'memoria', 'retrato'] }, ano: { type: 'string' }, narracao: { type: 'string' }, fatos_usados: lista({ type: 'integer' }), palavra_gatilho: N('string'), paleta: { type: 'string', enum: PALETAS_ARQUIVO }, fundo: { type: 'string', enum: ['campo', 'mar', 'cidade', 'estrelas'] },
    foto_id: N('integer'), nota: N('string'), local: N('string'), pontos: { type: ['array', 'null'], items: ob({ nome: { type: 'string' }, lat: { type: 'number' }, lon: { type: 'number' } }) }, veiculo: { type: ['string', 'null'], enum: ['navio', 'aviao', 'nenhum', null] },
    linhas: { type: ['array', 'null'], items: ob({ rotulo: N('string'), valor: { type: 'string' } }) }, festa: N('boolean'), destaque: N('string'), apoio: N('string'), data: N('string'),
  })),
});
const PROBLEMA = lista(ob({ bloqueia: { type: 'boolean' }, problema: { type: 'string' }, como_corrigir: { type: 'string' } }));
const REVISAO = ob({ interesse: ob({ nota: { type: 'integer' }, por_que: { type: 'string' }, como_melhorar: { type: 'string' } }), cenas: lista(ob({ cena: { type: 'integer' }, problemas: PROBLEMA })), gerais: PROBLEMA });

const PESQUISA = `Você é pesquisador de um perfil de história. Pesquise o tema na web e escreva um dossiê em português com 8 a 14 fatos numerados.
Para cada fato: a afirmação, a URL completa da fonte por extenso e o grau de certeza (consenso ou disputado). Use enciclopédias, museus, universidades e arquivos; evite blogs. Confirme datas e números em duas fontes.
Quando as fontes divergirem em números, registre a faixa e diga que é disputado. Procure uma ironia, coincidência ou consequência pouco conhecida: ela será o coração do vídeo. Inclua latitude e longitude dos lugares.`;
const FIM_CENAS = '\nCENAS (campos que não se aplicam: null)', ESCRITA = `Você é roteirista de um perfil brasileiro de história no Instagram. Escreva um Reels de 18 a 30 segundos usando SOMENTE os fatos do dossiê.

TOM (decida primeiro): "tragedia" se houver mortes ou sofrimento no centro da história, mesmo que exista um lado curioso; "conquista" para recordes, descobertas e vitórias; "virada" para quedas, revoluções e mudanças de rumo; "curiosidade" para o resto. Em tragédia: frases sóbrias, sem suspense barato, sem ironia e sem comemorar.
PLANO (preencha antes das cenas): escolha UM momento e UMA pessoa, não o panorama. Prefira o erro, a coincidência, a recusa ou a decisão de alguém. O contexto político fica de fora, salvo se a história não andar sem ele.
HISTÓRIA: 5 ou 6 cenas. Cena 1 é o gancho: entrega a promessa mais surpreendente do dossiê, com ano e lugar, para quem não sabe nada do tema. Depois, cada frase responde à curiosidade que a anterior deixou: o que houve, o que a pessoa fez, o que isso provocou. A última traz a consequência ou o contraste entre o que devia acontecer e o que aconteceu, no tipo de final que combina com o tom: tragedia = sempre "memoria"; virada = "manchete" ou "carimbo"; conquista = "manchete" ou "carimbo"; curiosidade = "carimbo" ou "manchete".
LINGUAGEM: conte como para um amigo. Uma ideia por frase, com pessoas fazendo coisas concretas. Nada de linguagem de relatório: troque "anunciou vigência imediata" por "respondeu: imediatamente"; troque "sob pressão da multidão" por "ninguém conseguia segurar a multidão". Apresente cada pessoa em duas ou três palavras, e só cite o nome de quem importa para a história: nomes de assessores e intermediários ficam de fora. Todas as cenas servem à MESMA história; se uma puder sair sem fazer falta, troque-a. Não repita a mesma ideia nem o mesmo objeto em duas cenas.
NARRAÇÃO: uma frase completa por cena, com sujeito e verbo, de 7 a 18 palavras, terminada em ponto. Português do Brasil falado, sem adjetivo vazio e sem pergunta. Anos em algarismos; outros números por extenso.
Fraco: "Em outubro, protestos pressionavam o governo." Forte: "Em 1989, um erro ao vivo ajudou a derrubar o Muro de Berlim."
Bom exemplo de sequência: "Em 1453, Constantinopla confiava em suas muralhas." / "Um engenheiro ofereceu canhões ao imperador." / "Faltou dinheiro para pagar, e ele procurou o sultão."
FATOS: use apenas os marcados como consenso. Não use número disputado. Copie em "fatos" os que usou, com o número e a URL do dossiê, e indique em cada cena "fatos_usados". Em "afirmacao", escreva só o que o vídeo diz, sem detalhes extras (segundos, cargos, nomes) que não aparecem na narração nem na tela.

CENAS (campos que não se aplicam: null)
- cena 1, de qualquer tipo: titulo = ano da história.
- mapa (só lugares da Terra): 1 ponto (a câmera se aproxima) ou 2 pontos com rota=true e veiculo, ou ondas=true. titulo = ano. nota do ponto: só distância ou quantidade, com algarismo; senão null. No máximo 2 mapas por vídeo, nunca do mesmo lugar.
- objeto: só quando a narração citar o objeto. Palavras aceitas: ${Object.entries(OBJETOS).map(([o, p]) => `${o} (${p.slice(0, 5).join(', ')})`).join('; ')}. Se nada servir, use outro tipo de cena. destaque = 1 ou 2 palavras fortes. apoio = complemento gramatical e com sentido sozinho, até 30 letras.
- numero: valor + sufixo (ex.: 53 e " dias"); o número tem de ser dito na narração. visual "objeto" com objeto coerente, ou "globo" se o assunto for mundial. voltas só se algo circundou a Terra.
- linha: titulo e 3 ou 4 eventos em ordem cronológica, que a narração resuma, com data_iso (AAAA-MM-DD ou AAAA), ano = como aparece na tela, texto até 28 letras. No máximo uma por vídeo.
- carimbo: antes = crença ou nome antigo, até 20 letras; depois = consequência, até 24 letras.
Cada cena precisa empurrar a história: se a frase é só contexto ("uma comissão já estudava"), corte. Nunca force na frase a palavra de um objeto: primeiro escreva a frase clara, depois escolha a cena que a representa.
- manchete (só no final): destaque = título de jornal, até 32 letras; apoio = linha fina, até 70 letras; data = data por extenso.
- memoria (só no final de tragédia): destaque = número de vítimas consensual, nome ou data, até 24 letras; apoio = até 50 letras.
palavra_gatilho: uma palavra copiada da narração, no instante da virada visual. Paletas diferentes em cenas vizinhas.
legenda_post: 2 ou 3 frases sobre a MESMA história do vídeo, com um detalhe a mais, e uma pergunta no final.`;
const ESCRITA_ARQUIVO = ESCRITA.slice(0, ESCRITA.indexOf(FIM_CENAS)).replace(/no tipo de final que combina com o tom:[^\n]*/, 'no tipo de final que combina com o tom: tragedia = sempre "memoria"; conquista = "painel", "manchete" ou "retrato"; virada = "manchete" ou "retrato"; curiosidade = "retrato", "manchete" ou "painel".') + `
CENAS DO ESTILO ARQUIVO (campos que não se aplicam: null). Este vídeo usa fotos reais, listadas em FOTOS. A PRIMEIRA cena é sempre uma foto. Use de 2 a 4 cenas de foto, sem repetir a mesma (só "retrato" pode repetir uma já usada).
A narração tem de combinar com o que a foto mostra segundo a ficha. Nunca diga que a foto é do momento narrado se a ficha não disser. Se a ficha tiver dúvida, não afirme.
- foto: foto_id; local = lugar mostrado, se a ficha disser; nota = até 22 letras escritas à mão na margem, dizendo quem ou o que é, conforme a ficha. Prefira fotos do acontecimento, do lugar ou do objeto; no máximo 2 retratos.
- globo (só lugares da Terra): 2 pontos com coordenadas reais, para uma viagem ou ligação entre lugares que a narração cite. veiculo só se a viagem foi mesmo assim.
- painel: letreiro com 1 a 3 linhas de até 12 letras por valor (rotulo curto opcional), só para números e datas marcantes ditos na narração; toda cena de painel antes do final precisa ter algarismo. Nunca use painel para palavras soltas, e nunca dois painéis seguidos. festa=true só no final de uma conquista.
- manchete (só no final): destaque = título de jornal, até 32 letras; apoio até 70 letras; data por extenso.
- retrato (só no final): foto_id e destaque = frase de efeito verdadeira, até 34 letras.
- memoria (só no final de tragédia): destaque = número consensual de vítimas, nome ou data, até 24 letras; apoio até 50 letras.
ano: ano da cena em algarismos, em todas as cenas. paleta: "madrugada" combina com fundo "estrelas"; "aurora" e "vinho" com campo, mar ou cidade.
` + ESCRITA.slice(ESCRITA.indexOf('palavra_gatilho: uma palavra copiada')).replace('Paletas diferentes em cenas vizinhas.', '');
const EDICAO = `Você é editor de Reels com milhões de visualizações. Reescreva o roteiro recebido para prender quem está passando o dedo na tela, sem acrescentar nenhum fato que não esteja no dossiê.
Pergunte: a primeira frase faz parar? Alguém sem contexto entende tudo de ouvido, uma vez só? Cada frase cria vontade de ouvir a próxima? O melhor detalhe do dossiê ficou de fora? O final dá o que contar para um amigo?
Se o ângulo for fraco ou panorâmico, troque o ângulo e as cenas. Se o ângulo já for bom, preserve-o: melhore as frases e não acrescente episódios paralelos. Cena que já está boa fica como está. Respeite todas as regras de formato abaixo e devolva o roteiro completo.\n\n`;
const CRITICA = `Você é o revisor-chefe de um Reels de história. Compare o roteiro com o dossiê e avalie cada cena (numere a partir de 1). Lista de problemas vazia = cena aprovada.
bloqueia=true (o vídeo não pode sair) SOMENTE se: a narração ou um texto da tela afirmar algo falso, invertido, exagerado ou ausente do dossiê; houver data, número, nome ou coordenada errados; a frase tiver erro de português, estiver incompleta ou induzir o público a entender algo errado; um texto da tela não fizer sentido ou contradisser a narração; o desenho representar outra coisa.
bloqueia=false (sugestão) para: estilo, detalhe omitido por concisão, preferência de cena, nuance que não engana o público.
Um Reels simplifica: omitir não é errar. Um ponto no mapa localiza o assunto da frase; não afirma que tudo ocorreu naquele endereço.
Bloqueie também se o tom estiver errado: história com mortes no centro tem de ser "tragedia", sem brincadeira nem celebração.
interesse.nota (0 a 10): alguém passando o dedo na tela pararia e veria até o fim? 5 = correto e sem graça; 7 = tem gancho, virada e final; 9 = daria vontade de mandar para alguém. Seja honesto e, em como_melhorar, diga qual fato do dossiê usar e onde.
Em gerais, bloqueie se a legenda_post falar de outro assunto que não a história do vídeo, se a primeira frase não tiver nada de surpreendente ou concreto, ou se as frases não formarem uma história, ou se o final não trouxer consequência.
como_corrigir: dê o texto exato que substitui o errado, com até 18 palavras na narração. Só peça o que existe: mapa (1 ou 2 pontos, rota, ondas), objeto da lista (${Object.keys(OBJETOS).join(', ')}), numero, linha, carimbo, manchete, memoria. Não existem setas, fotos nem outros desenhos. Se a cena for "objeto", a correção deve manter uma palavra que cite o objeto ou mandar trocar o tipo da cena.`;
const CRITICA_ARQUIVO = CRITICA.replace(/Só peça o que existe:[^\n]*/, 'Só peça o que existe: foto (das listadas em FOTOS), globo, painel, manchete, retrato, memoria.') + `
Bloqueie também se a narração ou a nota disser que a foto mostra algo que a ficha não confirma, ou se a foto contradisser o que é dito.`;
const VERIFICA = `Você é checador de fatos independente e desconfiado. Para CADA afirmação numerada, pesquise na web sem supor que ela é verdadeira. Confira datas, números, nomes e quem fez o quê.
Responda com exatamente uma linha por afirmação, neste formato e sem mais nada:
FATO <número>: <CONFIRMADO|ERRADO|INCERTO> | <motivo curto, com o dado correto se houver> | <URL que você leu>
CONFIRMADO só quando uma fonte confiável sustenta a afirmação inteira. Se historiadores divergem do número ou da data, use INCERTO.`;

const ANGULOS = ob({ angulos: lista(ob({ historia: { type: 'string' }, protagonista: { type: 'string' }, gancho: { type: 'string' }, virada: { type: 'string' }, final: { type: 'string' }, nota: { type: 'integer' } })) });
const PAUTA = `Você é editor de pauta de um perfil de história com milhões de visualizações. A partir do dossiê, proponha 5 ângulos DIFERENTES para um vídeo de 25 segundos. Cada um conta uma única história pequena, com uma pessoa, um problema, uma virada e um final.
Ângulo bom: um erro, uma aposta, uma recusa, uma coincidência, um segredo, um prazo impossível, um detalhe absurdo e verdadeiro. Ângulo ruim: "a importância de", "a construção de", "nem tudo estava pronto", "continuou depois".
nota (0 a 10): uma pessoa sem interesse por história contaria isto a um amigo hoje? Mudança administrativa, lei, decreto, criação de estado ou transferência de órgãos vale no máximo 5, salvo se houver uma pessoa comum em apuros no centro. Prefira gente anônima que mudou algo grande. Seja duro: 5 é informação de livro didático, 8 é "não acredito". Use só fatos de consenso do dossiê.`;
async function escolherPauta(tema, dossie, log) {
  const pedir = d => json(PAUTA, `Tema: ${tema}\n\nDOSSIÊ\n${d}`, 'pauta', ANGULOS), melhor = l => [...l].sort((a, b) => b.nota - a.nota)[0]; let m = melhor((await pedir(dossie)).angulos);
  if (!m || m.nota < 8) { log(`  melhor ângulo ainda fraco (${m?.nota ?? 0}/10); pesquisando histórias menos conhecidas...`);
    const p = await openai({ instructions: PESQUISA + '\nEsta é a SEGUNDA pesquisa. Ignore o panorama: procure só histórias pequenas e verdadeiras do tema, como erros, apostas, improvisos, bastidores, personagens esquecidos e números absurdos, cada uma com começo, meio e fim e com fonte. Continue a numeração a partir de 50.', input: `Tema: ${tema}`, tools: [{ type: 'web_search' }], tool_choice: 'required' });
    dossie += `\n\nHISTÓRIAS POUCO CONHECIDAS\n${p.texto}\n${[...new Set(p.urls)].join('\n')}`; const m2 = melhor((await pedir(dossie)).angulos); if (m2 && (!m || m2.nota >= m.nota)) m = m2; }
  if (m) log(`  história escolhida (${m.nota}/10): ${m.historia}`); return { dossie, pauta: m };
}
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

const mostrar = r => r.cenas.map((c, i) => `    ${i + 1}. [${c.tipo}${c.objeto || c.foto_id ? ': ' + (c.objeto || c.foto_id) : ''}] ${c.narracao}`).join('\n');
// Mantém intactas as cenas já aprovadas: corrigir uma frase não pode estragar as outras.
export function juntar(antes, novo, ruins) {
  if (!ruins || antes.cenas.length !== novo.cenas.length) return novo;
  const cenas = novo.cenas.map((c, i) => ruins.has(i) ? c : antes.cenas[i]), usados = new Set(cenas.flatMap((c, i) => ruins.has(i) ? [] : c.fatos_usados || []));
  const velho = new Map(antes.fatos.map(f => [f.numero, f])), fatos = new Map(novo.fatos.map(f => [f.numero, f]));
  for (const n of usados) { if (fatos.has(n) && velho.has(n) && fatos.get(n).afirmacao !== velho.get(n).afirmacao) return novo; if (velho.has(n)) fatos.set(n, velho.get(n)); }
  return { ...novo, cenas, fatos: [...fatos.values()] };
}
/* anterior = { dossie, roteiro } retoma um rascunho reprovado sem pagar outra pesquisa. */
/* opcoes: anterior, evitarFinal, pasta e prefixo (onde gravar as fotos), estilo ('auto', 'arquivo' ou 'pergaminho'). */
export async function criarRoteiro(tema, log = () => {}, { anterior, evitarFinal, pasta, prefixo, pararSemFotos, estilo = process.env.ESTILO || 'auto' } = {}) {
  const fim = Date.now() + Number(process.env.TEMPO_ROTEIRO || 480) * 1000, max = Number(process.env.TENTATIVAS || 5), jaVistos = new Map(); let dossie = anterior?.dossie, r = anterior?.roteiro, probs = [], ruins = null, n = 1;
  if (!dossie) { log('pesquisando...'); const p = await openai({ instructions: PESQUISA, input: `Tema: ${tema}`, tools: [{ type: 'web_search' }], tool_choice: 'required' }); dossie = p.texto + '\n\nPáginas consultadas:\n' + [...new Set(p.urls)].join('\n'); }
  let pauta = r?.pauta; if (!r) { log('escolhendo a história...'); ({ dossie, pauta } = await escolherPauta(tema, dossie, log)); }
  let acervo = r?.acervo || [];
  if (!r && estilo !== 'pergaminho') { log('procurando fotos com licença livre...'); try { acervo = await procurarFotos(tema, (pauta ? `HISTÓRIA DO VÍDEO: ${pauta.historia} Protagonista: ${pauta.protagonista}.\n\n` : '') + dossie, json, { pasta, prefixo, log }); } catch (e) { log('  busca de fotos falhou: ' + e.message); if (e.bloqueio && pararSemFotos) throw Object.assign(e, { dossie }); } }
  const minimo = Number(process.env.MIN_FOTOS || 3); if (!r && estilo === 'arquivo' && acervo.length < minimo) throw new Error(`Só achei ${acervo.length} foto(s) liberada(s) e boa(s); o estilo arquivo precisa de ${minimo}`);
  const arq = r ? r.estilo === 'arquivo' : estilo !== 'pergaminho' && acervo.length >= minimo, regrasTexto = arq ? ESCRITA_ARQUIVO : ESCRITA, esquema = arq ? ESQUEMA_ARQUIVO : ESQUEMA, enxuto = r => JSON.stringify(r, (k, v) => ['foto', 'acervo', 'chapeu', 'pauta'].includes(k) ? undefined : v);
  if (!r) log(`estilo escolhido: ${arq ? 'arquivo (fotos reais)' : 'pergaminho (desenhos)'}`);
  const pautaTxt = pauta ? `\n\nHISTÓRIA ESCOLHIDA (conte esta, e só esta)\n${JSON.stringify(pauta)}` : '';
  const fotos = arq ? `\n\nFOTOS\n${acervo.map(f => `foto_id ${f.id}: ${f.o_que_mostra} | ficha: ${f.titulo}. ${f.descricao} | data: ${f.data || 'sem data'} | uma pessoa em destaque: ${f.uma_pessoa ? 'sim' : 'não'}`).join('\n')}` : '';
  for (; n <= max && (n === 1 || Date.now() < fim); n++) {
    if (!(n === 1 && r)) {
      log(`${n === 1 ? 'escrevendo' : 'corrigindo'} (${n}/${max})...`);
      const volta = r ? `\n\nROTEIRO ATUAL\n${enxuto(r)}\n\nCorrija SOMENTE os problemas abaixo e devolva o roteiro completo. Mantenha palavra por palavra o que não foi citado, a mesma quantidade de cenas e a numeração dos fatos. Quando houver um texto sugerido, use-o. Se a correção não couber no tipo de cena, troque o tipo.\n- ${probs.join('\n- ')}` : '';
      const novo = await json(regrasTexto, `Tema: ${tema}${evitarFinal && evitarFinal !== 'memoria' ? `\nO vídeo anterior terminou em "${evitarFinal}"; use outro final, se o tom permitir.` : ''}\n\nDOSSIÊ\n${dossie}${fotos}${pautaTxt}${volta}`, 'roteiro', esquema); r = r ? juntar(r, novo, ruins) : novo;
      if (n === 1) { log(mostrar(r)); log('editando para prender a atenção...'); r = await json(EDICAO + regrasTexto, `Tema: ${tema}\n\nDOSSIÊ\n${dossie}${fotos}${pautaTxt}\n\nROTEIRO A MELHORAR\n${enxuto(r)}`, 'roteiro', esquema); }
    }
    r = { estilo: arq ? 'arquivo' : 'pergaminho', ...r, ...(pauta && { pauta }), ...(arq && { acervo }) }; if (arq) r.cenas.forEach(c => { const f = c.foto_id && montarFoto(c, acervo); if (f) c.foto = f; else delete c.foto; });
    r.cenas.forEach((c, i) => { if (!i) c.chapeu = process.env.CHAPEU || 'Eventos históricos'; else delete c.chapeu; }); log(mostrar(r));
    ruins = null; const regras = conferir(r), fontes = semFonte(r, dossie); probs = [...regras, ...fontes];
    if (regras.length && !fontes.length && regras.every(p => /^cena \d+:/.test(p))) ruins = new Set(regras.map(p => parseInt(p.slice(5)) - 1));
    if (!probs.length) { log('verificando fatos em nova pesquisa...'); probs = await verificarFatos(tema, r.fatos, jaVistos); }
    if (!probs.length) {
      log('revisando...'); const v = await json(arq ? CRITICA_ARQUIVO : CRITICA, `DOSSIÊ\n${dossie}${fotos}\n\nROTEIRO\n${enxuto(r)}`, 'revisao', REVISAO), item = p => `${p.problema} Correção: ${p.como_corrigir}`;
      const cenas = v.cenas.map(c => [c.cena, c.problemas.filter(p => p.bloqueia)]).filter(([, p]) => p.length), gerais = v.gerais.filter(p => p.bloqueia);
      probs = [...cenas.map(([k, p]) => `cena ${k}: ${p.map(item).join(' ')}`), ...gerais.map(item)]; const chato = v.interesse && v.interesse.nota < (n >= 4 ? 6 : 7); if (v.interesse) log(`interesse: ${v.interesse.nota}/10. ${v.interesse.por_que}`); if (chato) probs.push(`o vídeo está morno (${v.interesse.nota}/10). ${v.interesse.como_melhorar} Pode mudar qualquer cena.`);
      if (!gerais.length && !chato) ruins = new Set(cenas.map(([k]) => k - 1));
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
  const e = [], n = r?.cenas?.length; if (!(n >= 1 && n <= 8)) return ['precisa de 1 a 8 cenas']; const arq = r.estilo === 'arquivo', cores = arq ? PALETAS_ARQUIVO : PALETAS;
  if (arq && !r.cenas[0].chapeu) e.push('cena 1: falta chapeu');
  r.cenas.forEach((c, i) => {
    const x = m => e.push(`cena ${i + 1}: ${m}`);
    for (const k in c) if (c[k] === null) delete c[k]; c.paleta ??= cores[0]; if (arq && !/^\d{3,4}$/.test(c.ano || '')) x('falta "ano"'); if (!arq && ['foto', 'globo', 'painel', 'retrato'].includes(c.tipo)) x(`cena "${c.tipo}" só existe no estilo arquivo`);
    if (!c.narracao?.trim()) x('sem narração'); else if (c.narracao.split(/\s+/).length > 28) x('narração longa demais');
    if (!cores.includes(c.paleta)) x('paleta desconhecida ' + c.paleta);
    if (c.objeto && !Object.hasOwn(OBJETOS, c.objeto)) x('objeto desconhecido ' + c.objeto);
    if (c.svg && /<script|<foreignObject|\son\w+\s*=|(href|url)\s*[=(]\s*["']?\s*(https?:|\/\/|data:)/i.test(c.svg)) x('svg com conteúdo não permitido');
    (c.pontos || []).forEach(p => { if (!(Math.abs(p.lat) <= 80 && Math.abs(p.lon) <= 180)) x('coordenada inválida em ' + p.nome); });
    if (c.foto) { const f = c.foto; for (const k of ['arquivo', 'credito', 'licenca', 'fonte']) if (!f[k]) x(`foto sem "${k}"`); if (f.licenca && !/^(dom[ií]nio p[uú]blico|public domain|cc0|pdm|cc by \d(\.\d)?( br)?)$/i.test(f.licenca)) x('licença não aceita: ' + f.licenca); if (f.seta && !(f.nota && f.nota_em)) x('a seta da foto precisa de "nota" e "nota_em"'); }
    if (c.tipo === 'mapa') { if (!c.pontos?.length) x('mapa sem pontos'); }
    else if (c.tipo === 'objeto') { if (!c.objeto && !c.svg) x('falta objeto'); }
    else if (c.tipo === 'numero') { if (!Number.isFinite(c.valor)) x('falta valor'); if (c.voltas > 6) x('voltas demais'); if (c.visual === 'objeto' && !c.objeto && !c.svg) x('falta objeto'); }
    else if (c.tipo === 'linha') { if (!(c.eventos?.length >= 2 && c.eventos.length <= 4)) x('linha precisa de 2 a 4 eventos'); }
    else if (c.tipo === 'carimbo') { if (!c.depois) x('falta "depois"'); }
    else if (c.tipo === 'foto') { if (!c.foto) x('falta foto'); }
    else if (c.tipo === 'globo') { if (!(c.pontos?.length >= 2)) x('globo precisa de 2 pontos'); }
    else if (c.tipo === 'painel') { if (!(c.linhas?.length >= 1 && c.linhas.length <= 3) || c.linhas.some(l => !l.valor || l.valor.length > 12)) x('painel precisa de 1 a 3 linhas com até 12 letras'); }
    else if (c.tipo === 'manchete') { if (!c.destaque || c.destaque.length > 40) x('manchete precisa de "destaque" com até 40 letras'); if (c.apoio?.length > 80) x('"apoio" da manchete passa de 80 letras'); }
    else if (c.tipo === 'memoria') { if (!c.destaque || c.destaque.length > 28) x('memoria precisa de "destaque" com até 28 letras'); }
    else if (c.tipo === 'retrato') { if (!c.foto) x('falta foto'); if (!c.destaque) x('retrato precisa de "destaque"'); }
    else x('tipo desconhecido ' + c.tipo);
  });
  return e;
}
export function validar(r) { const e = checarFormato(r); if (e.length) throw new Error('Roteiro inválido: ' + e.join('; ')); return r; }

export function exigirConteudo(r) { const e = conferir(r); if (e.length) throw new Error('Roteiro reprovado na conferência:\n  - ' + e.join('\n  - ')); return r; }

// Conteúdo: regras que não dependem da opinião de uma IA.
export function conferir(r) {
  const e = checarFormato(r), VAZIO = /^(curto|curta|texto|resumo|placeholder|lorem ipsum|complemento|revelacao|consequencia|titulo|subtitulo|chapeu|apoio|destaque|null|nenhum|n\/a|exemplo|antes|depois)$/; if (!r?.cenas?.length) return e;
  if (r.cenas.length < 4) e.push('o vídeo precisa de pelo menos 4 cenas'); if (r.estilo === 'arquivo') { if (!r.cenas.some(c => c.tipo === 'foto')) e.push('o estilo arquivo precisa de pelo menos uma foto'); if (r.cenas[0].tipo !== 'foto') e.push('cena 1: deve ser uma foto'); const fs = r.cenas.filter(c => c.tipo === 'foto' && c.foto).map(c => c.foto.arquivo); if (new Set(fs).size < fs.length) e.push('a mesma foto aparece em duas cenas'); }
  r.cenas.slice(0, -1).forEach((c, i) => { if (['carimbo', 'manchete', 'memoria', 'retrato'].includes(c.tipo)) e.push(`cena ${i + 1}: "${c.tipo}" só pode ser a última cena`); });
  const fim = r.cenas.at(-1).tipo; if (!Object.hasOwn(FINAIS, r.tom || '')) e.push('falta "tom": ' + Object.keys(FINAIS).join(', ')); else { if (!FINAIS[r.tom].includes(fim)) e.push(`cena ${r.cenas.length}: final "${fim}" não combina com o tom "${r.tom}"; use ${FINAIS[r.tom].join(' ou ')}`); if (r.tom !== 'conquista' && r.cenas.some(c => c.festa)) e.push('confete só é permitido em conquista'); } if (r.cenas.filter(c => c.tipo === 'linha').length > 1) e.push('só uma linha do tempo por vídeo');
  const objs = r.cenas.filter(c => c.objeto && (c.tipo === 'objeto' || c.visual === 'objeto')).map(c => c.objeto), rep = objs.find((o, i) => objs.indexOf(o) !== i); if (rep) e.push(`o objeto "${rep}" aparece em mais de uma cena; varie`);
  r.cenas.forEach((c, i) => { if (['mapa', 'globo'].includes(c.tipo) && /\b(lua|lunar|marte|venus|jupiter|saturno|orbita|espaco sideral)\b/.test(limpa(c.narracao || ''))) e.push(`cena ${i + 1}: o mapa só mostra a Terra, mas a frase fala de fora dela; use outro tipo de cena`); });
  if (r.estilo !== 'arquivo' && !r.cenas[0].titulo) e.push('cena 1: falta "titulo" com o ano; quem abre o vídeo precisa saber a época');
  r.cenas.forEach((c, i) => { if (c.tipo === 'linha' && (!c.titulo || c.eventos?.length < 3)) e.push(`cena ${i + 1}: linha precisa de "titulo" e de pelo menos 3 eventos; com menos, use outro tipo de cena`); });
  r.cenas.forEach((c, i) => { if (c.tipo !== 'painel') return; if (i < r.cenas.length - 1 && !(c.linhas || []).some(l => /\d/.test(l.valor))) e.push(`cena ${i + 1}: painel sem número; use foto ou globo`); if (i < r.cenas.length - 1 && c.linhas?.length === 1 && c.linhas[0].valor.trim() === c.ano) e.push(`cena ${i + 1}: o painel só repete o ano que já está no topo; use foto ou outro número`); if (r.cenas[i - 1]?.tipo === 'painel' && i < r.cenas.length - 1) e.push(`cena ${i + 1}: dois painéis seguidos`); });
  if (r.estilo !== 'arquivo') { const ms = r.cenas.filter(c => c.tipo === 'mapa'), pt = ms.map(c => (c.pontos || []).map(p => `${Math.round(p.lat)},${Math.round(p.lon)}`).join('|')); if (ms.length > 2) e.push('no máximo 2 mapas por vídeo; use objeto, numero ou linha'); if (new Set(pt).size < pt.length) e.push('o mesmo mapa aparece em duas cenas'); }
  r.cenas.forEach((c, i) => (c.pontos || []).forEach(p => { if (p.nota && !/\d/.test(p.nota)) e.push(`cena ${i + 1}: a nota "${p.nota}" no mapa não informa nada; use null`); }));
  const nums = new Set((r.fatos || []).map(f => f.numero));
  r.cenas.forEach((c, i) => {
    const x = m => e.push(`cena ${i + 1}: ${m}`), ps = palavras(c.narracao || '');
    if (ps.length < 6) x('narração curta demais; escreva uma frase completa'); if (!/[.!…]$/.test((c.narracao || '').trim())) x('a narração deve terminar em ponto'); if (/;/.test(c.narracao || '')) x('não use ponto e vírgula na narração');
    for (const k of ['titulo', 'destaque', 'apoio', 'antes', 'depois']) if (c[k] && VAZIO.test(limpa(c[k]).trim().replace(/[.:]$/, ''))) x(`"${k}" contém uma palavra de instrução, não um texto`);
    if (c.tipo !== 'manchete' && c.apoio?.length > (c.tipo === 'memoria' ? 55 : 34)) x('"apoio" está longo demais'); if (c.depois?.length > 30) x('"depois" passa de 30 letras');
    if (c.palavra_gatilho && !ps.includes(palavras(c.palavra_gatilho)[0])) x('"palavra_gatilho" não está na narração');
    if (c.objeto && (c.tipo === 'objeto' || c.visual === 'objeto') && !ps.some(p => OBJETOS[c.objeto]?.includes(p))) x(`a tela mostra "${c.objeto}", mas a narração não fala disso; troque o objeto ou o tipo de cena`);
    if (!c.fatos_usados?.length || c.fatos_usados.some(n => !nums.has(n))) x('faltam "fatos_usados" válidos');
    const d = (c.eventos || []).map(v => v.data_iso); if (d.some(v => !/^\d{3,4}(-\d\d){0,2}$/.test(v || ''))) x('data_iso inválida'); else if (d.some((v, j) => j && v.padStart(10, '0') < d[j - 1].padStart(10, '0') && v.length === d[j - 1].length)) x('eventos fora de ordem cronológica');
  });
  return e;
}
