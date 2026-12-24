/* node src/cli.js exemplos/krakatoa.json video.mp4
   node src/cli.js --tema "A queda de Constantinopla em 1453" video.mp4
   node src/cli.js --tema "..." video.mp4 --so-roteiro     (não gera voz nem vídeo)
   Roteiro pronto ou editado também passa pela conferência; --sem-conferir pula, só para testes. */
import { readFileSync, writeFileSync } from 'node:fs';
import { criarRoteiro, exigirConteudo } from './roteiro.js';
import { produzir } from './filme.js';
const a = process.argv.slice(2).filter(x => !x.startsWith('--') || x === '--tema'), so = process.argv.includes('--so-roteiro');
try {
  let r, out;
  if (a[0] === '--tema') { out = a[2] || 'video.mp4'; r = await criarRoteiro(a[1], console.log); const { dossie, ...limpo } = r; writeFileSync(out + '.roteiro.json', JSON.stringify(limpo, null, 2)); writeFileSync(out + '.dossie.txt', dossie); r = limpo; r.cenas.forEach((c, i) => console.log(`${i + 1}. [${c.tipo}${c.objeto ? ': ' + c.objeto : ''}] ${c.narracao}`)); }
  else { r = JSON.parse(readFileSync(a[0])); out = a[1] || 'video.mp4'; if (!process.argv.includes('--sem-conferir')) exigirConteudo(r); }
  if (!so) { console.time('total'); const f = await produzir(r, out, { log: console.log }); console.timeEnd('total'); console.log(`${out}: ${f.dur.toFixed(1)} s, ${f.cenas.length} cenas`); }
} catch (e) { console.error('\nNão deu certo: ' + e.message); process.exitCode = 1; }
