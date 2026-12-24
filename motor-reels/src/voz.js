// Cada provedor devolve { pcm: Float32Array mono 44,1 kHz, palavras: [{ w, t }] }
import { spawnSync, execFileSync } from 'node:child_process';
import { readFileSync, unlinkSync } from 'node:fs';
import { FFMPEG } from './render.js';
export const SR = 44100;
function decodificar(buf) {
  const r = spawnSync(FFMPEG, ['-loglevel', 'error', '-i', 'pipe:0', '-ac', '1', '-ar', String(SR), '-f', 'f32le', 'pipe:1'], { input: buf, maxBuffer: 1 << 28 });
  if (r.status) throw new Error('Falha ao decodificar voz: ' + r.stderr); return new Float32Array(r.stdout.buffer.slice(r.stdout.byteOffset, r.stdout.byteOffset + r.stdout.length));
}
const tokens = s => s.trim().split(/\s+/);

async function polly(texto) {
  const { PollyClient, SynthesizeSpeechCommand } = await import('@aws-sdk/client-polly');
  const cli = polly.cli ??= new PollyClient({}), base = { Text: texto, VoiceId: process.env.POLLY_VOZ || 'Thiago', Engine: process.env.POLLY_ENGINE || 'neural', LanguageCode: 'pt-BR' };
  const [a, m] = await Promise.all([cli.send(new SynthesizeSpeechCommand({ ...base, OutputFormat: 'mp3', SampleRate: '24000' })), cli.send(new SynthesizeSpeechCommand({ ...base, OutputFormat: 'json', SpeechMarkTypes: ['word'] }))]);
  const pcm = decodificar(Buffer.from(await a.AudioStream.transformToByteArray()));
  const marcas = (await m.AudioStream.transformToString()).trim().split('\n').filter(Boolean).map(JSON.parse);
  return { pcm, palavras: alinhar(texto, marcas, pcm.length / SR) };
}
// As marcas da Polly vêm em bytes UTF-8 e sem pontuação; aqui viram tempos por palavra escrita.
export function alinhar(texto, marcas, dur) {
  let pos = 0, ult = 0; return tokens(texto).map(w => { const i = texto.indexOf(w, pos); pos = i + w.length; const a = Buffer.byteLength(texto.slice(0, i)), b = a + Buffer.byteLength(w), m = marcas.find(m => m.end > a && m.start < b); if (m) ult = m.time / 1000; return { w, t: Math.min(ult, dur) }; });
}
function estimar(texto, dur) { // sem marcas de tempo: distribui pelo tamanho das palavras e pausas
  const ts = tokens(texto), peso = ts.map(w => (/^\d/.test(w) ? w.length * 4.5 : w.length + 1) + (/[.!?…]$/.test(w) ? 7 : /[,:;]$/.test(w) ? 4 : 0)); peso[peso.length - 1] -= 6; const s = peso.reduce((a, b) => a + b); let t = 0; return ts.map((w, i) => { const r = { w, t: t / s * dur }; t += peso[i]; return r; });
}
function comando(texto) { // voz local: VOZ_CMD recebe o texto e o caminho do .wav
  const arq = `/tmp/voz-${process.pid}-${Date.now()}.wav`, [c, ...a] = process.env.VOZ_CMD.split(' '); execFileSync(c, [...a, texto, arq], { stdio: ['ignore', 'ignore', 'inherit'] });
  const pcm = decodificar(readFileSync(arq)); unlinkSync(arq); return { pcm, palavras: estimar(texto, pcm.length / SR) };
}
export const falar = async texto => (process.env.VOZ || 'polly') === 'comando' ? comando(texto) : polly(texto);
