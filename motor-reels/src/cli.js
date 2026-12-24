/* node src/cli.js exemplos/krakatoa.json video.mp4
   node src/cli.js --tema "A queda de Constantinopla em 1453" video.mp4
   node src/cli.js --tema "..." video.mp4 --so-roteiro     (não gera voz nem vídeo)
   node src/cli.js --tema "..." video.mp4 --continuar       (retoma um rascunho reprovado, sem nova pesquisa)
   node src/cli.js --tema "..." video.mp4 --mesmo-dossie    (novas fotos e novo roteiro, sem pagar outra pesquisa)
   node src/cli.js --testar-fotos "Apollo 11"              (diagnóstico do download de fotos, sem OpenAI)
   Acrescente --arquivo (exige fotos reais) ou --pergaminho (só desenhos); sem nada, o motor escolhe.
   Roteiro pronto ou editado também passa pela conferência; --sem-conferir pula, só para testes. */
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, basename } from 'node:path';
import { criarRoteiro, exigirConteudo } from './roteiro.js';
import { produzir } from './filme.js';
import { testarFotos } from './acervo.js';
const a = process.argv.slice(2).filter(x => !x.startsWith('--') || ['--tema', '--testar-fotos'].includes(x)), so = process.argv.includes('--so-roteiro');
const gravar = (out, r, dossie) => { writeFileSync(out + '.roteiro.json', JSON.stringify(r, null, 2)); writeFileSync(out + '.dossie.txt', dossie); };
try {
  let r, out;
  if (a[0] === '--testar-fotos') { process.exitCode = await testarFotos(a[1] || 'Apollo 11', console.log) ? 0 : 1; process.exit(); }
  if (a[0] === '--tema') { out = a[2] || 'video.mp4'; const antes = process.argv.includes('--mesmo-dossie') ? { dossie: readFileSync(out + '.dossie.txt', 'utf8').split('\n\nVerificação independente:')[0] } : process.argv.includes('--continuar') ? { roteiro: JSON.parse(readFileSync(out + '.roteiro.json')), dossie: readFileSync(out + '.dossie.txt', 'utf8') } : undefined;
    try { const { dossie, ...limpo } = await criarRoteiro(a[1], console.log, { anterior: antes, pararSemFotos: true, pasta: dirname(out), prefixo: basename(out) + '.fotos', ...(process.argv.includes('--arquivo') && { estilo: 'arquivo' }), ...(process.argv.includes('--pergaminho') && { estilo: 'pergaminho' }) }); gravar(out, limpo, dossie); r = limpo; console.log(`Gravado: ${out}.roteiro.json e ${out}.dossie.txt`); }
    catch (e) { if (e.bloqueio) { writeFileSync(out + '.dossie.txt', e.dossie); e.message = `As fotos não baixaram, então parei antes de gastar com o roteiro: ${e.message}\n\nA pesquisa ficou salva. Tente de novo em alguns minutos com --mesmo-dossie, ou acrescente --pergaminho para fazer com desenhos.`; } if (e.rascunho) { gravar(out, e.rascunho, e.dossie); e.message += `\n\nO rascunho ficou em ${out}.roteiro.json. Edite se quiser e repita o comando com --continuar.`; } throw e; }
  }
  else { r = JSON.parse(readFileSync(a[0])); out = a[1] || 'video.mp4'; if (!process.argv.includes('--sem-conferir')) exigirConteudo(r); }
  if (!so) { console.time('total'); const f = await produzir(r, out, { log: console.log, pasta: dirname(a[0] === '--tema' ? out : a[0]) }); console.timeEnd('total'); console.log(`${out}: ${f.dur.toFixed(1)} s, ${f.cenas.length} cenas`); }
} catch (e) { console.error('\nNão deu certo: ' + e.message); process.exitCode = 1; }
