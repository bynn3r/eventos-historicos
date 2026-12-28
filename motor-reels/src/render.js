import { spawn } from 'node:child_process';
import { readFileSync, existsSync } from 'node:fs';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import puppeteer from 'puppeteer-core';
const req = createRequire(import.meta.url), aqui = path.dirname(fileURLToPath(import.meta.url));
export const FFMPEG = process.env.FFMPEG_PATH || req('ffmpeg-static');
const dist = (p, f) => { let d = path.dirname(req.resolve(p)); while (!existsSync(path.join(d, 'package.json'))) d = path.dirname(d); return path.join(d, f); };

// @sparticuz/chromium.executablePath() não trava chamadas concorrentes: duas
// chamadas simultâneas (um palco por navegador em paralelo) decidem "ainda não
// extraído" ao mesmo tempo e escrevem no mesmo /tmp/chromium juntas, o que faz
// o spawn do segundo navegador falhar com ETXTBSY. Resolvendo a extração uma
// única vez e reaproveitando a mesma promise, as chamadas em paralelo esperam
// a mesma extração em vez de disputar o arquivo.
// chromium.args liga uma GPU emulada (--use-gl=angle --use-angle=swiftshader
// --ignore-gpu-blocklist --in-process-gpu), que deixa o canvas 2D muitíssimo
// mais lento (vídeo inteiro ia de ~4min para >85min). Sem ela, mesmo
// Chromium, mesma 1 vCPU, sai rápido — por isso usamos uma lista fixa de
// flags em vez de chromium.args, tanto local quanto na Lambda.
const ARGS_CHROME = ['--no-sandbox', '--disable-gpu', '--disable-dev-shm-usage', '--no-zygote', '--disable-extensions', '--font-render-hinting=none', '--hide-scrollbars', '--mute-audio'];
let caminhoChromium;
async function navegador() {
  if (process.env.CHROME_PATH) return puppeteer.launch({ executablePath: process.env.CHROME_PATH, args: ARGS_CHROME, headless: true });
  const { default: chromium } = await import('@sparticuz/chromium');
  caminhoChromium ??= chromium.executablePath();
  return puppeteer.launch({ args: ARGS_CHROME, executablePath: await caminhoChromium, headless: 'shell' });
}
const FONTES = [['Abril Fatface', 'abril-fatface', 400, 'normal'], ['Playfair Display', 'playfair-display', 700, 'italic'], ['IM Fell English SC', 'im-fell-english-sc', 400, 'normal'], ...[600, 700, 800, 900].map(p => ['Inter', 'inter', p, 'normal']), ['Caveat', 'caveat', 700, 'normal'], ['JetBrains Mono', 'jetbrains-mono', 700, 'normal']];

export async function abrirPalco(filme) {
  const b = await navegador(), pg = await b.newPage();
  pg.on('pageerror', e => { throw e; });
  const css = FONTES.map(([n, p, w, s]) => `@font-face{font-family:"${n}";font-weight:${w};font-style:${s};src:url(data:font/woff2;base64,${readFileSync(dist(`@fontsource/${p}`, `files/${p}-latin-${w}-${s}.woff2`)).toString('base64')})}`).join('');
  await pg.setContent(`<style>${css}</style><canvas id="c" width="1080" height="1920"></canvas>`);
  for (const [p, f] of [['d3-array', 'dist/d3-array.min.js'], ['d3-geo', 'dist/d3-geo.min.js'], ['topojson-client', 'dist/topojson-client.min.js']]) await pg.addScriptTag({ path: dist(p, f) });
  await pg.addScriptTag({ path: path.join(aqui, 'palco/palco.js') });
  const wa = n => JSON.parse(readFileSync(req.resolve(`world-atlas/${n}.json`)));
  await pg.evaluate((f, a, c) => window.montar(f, a, c), filme, wa('land-50m'), wa('land-110m'));
  return { quadro: async t => Buffer.from((await pg.evaluate(t => window.quadro(t), t)).slice(23), 'base64'), fechar: () => b.close() };
}

export async function renderizar(filme, wav, saida, { fps = 30, paralelo = 2, log = () => {} } = {}) {
  const total = Math.round(filme.dur * fps), palcos = await Promise.all(Array.from({ length: paralelo }, () => abrirPalco(filme)));
  const ff = spawn(FFMPEG, ['-y', '-loglevel', 'error', '-f', 'image2pipe', '-framerate', fps, '-c:v', 'mjpeg', '-i', '-', '-i', wav,
    '-vf', 'scale=in_range=full:out_range=tv,format=yuv420p', '-c:v', 'libx264', '-preset', 'medium', '-crf', '19', '-maxrate', '12M', '-bufsize', '20M', '-profile:v', 'high', '-g', fps * 2,
    '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-c:a', 'aac', '-b:a', '128k', '-ar', '48000', '-movflags', '+faststart', '-t', String(total / fps), saida], { stdio: ['pipe', 'inherit', 'inherit'] });
  const fim = new Promise((ok, ruim) => ff.on('close', c => c ? ruim(new Error('ffmpeg saiu com ' + c)) : ok()));
  fim.catch(() => {}); ff.stdin.on('error', () => {});
  try {
    for (let i = 0; i < total; i += paralelo) {
      const qs = await Promise.all(palcos.slice(0, Math.min(paralelo, total - i)).map((p, j) => p.quadro((i + j) / fps)));
      for (const q of qs) if (!ff.stdin.write(q)) await Promise.race([new Promise(r => ff.stdin.once('drain', r)), fim]);
      if (i % (fps * 5) < paralelo) log(`render ${Math.round(100 * i / total)}%`);
    }
    ff.stdin.end(); await fim;
  } finally { await Promise.all(palcos.map(p => p.fechar())); }
}
