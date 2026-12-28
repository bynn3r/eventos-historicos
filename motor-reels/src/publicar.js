import { createReadStream } from 'node:fs';
import { stat } from 'node:fs/promises';
import { S3Client, PutObjectCommand, GetObjectCommand } from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { SSMClient, GetParameterCommand } from '@aws-sdk/client-ssm';
const s3 = new S3Client({}), ssm = new SSMClient({}), espera = ms => new Promise(r => setTimeout(r, ms));
const API = `https://graph.facebook.com/${process.env.GRAPH_VERSAO || 'v27.0'}`;
export const segredo = async n => (await ssm.send(new GetParameterCommand({ Name: n, WithDecryption: true }))).Parameter.Value;

export async function guardar(arq, chave) { const Bucket = process.env.BUCKET; await s3.send(new PutObjectCommand({ Bucket, Key: chave, Body: createReadStream(arq), ContentLength: (await stat(arq)).size, ContentType: 'video/mp4' })); return assinar(chave); }
export async function guardarJson(chave, obj) { await s3.send(new PutObjectCommand({ Bucket: process.env.BUCKET, Key: chave, Body: JSON.stringify(obj, null, 2), ContentType: 'application/json' })); }
// Cria o arquivo só se ele ainda não existir (operação atômica do S3).
export async function travar(chave) { try { await s3.send(new PutObjectCommand({ Bucket: process.env.BUCKET, Key: chave, Body: new Date().toISOString(), IfNoneMatch: '*' })); return true; } catch (e) { if (e.name === 'PreconditionFailed' || [409, 412].includes(e.$metadata?.httpStatusCode)) return false; throw e; } }
export async function lerJson(chave) { return JSON.parse(await (await s3.send(new GetObjectCommand({ Bucket: process.env.BUCKET, Key: chave }))).Body.transformToString()); }
export const assinar = chave => getSignedUrl(s3, new GetObjectCommand({ Bucket: process.env.BUCKET, Key: chave }), { expiresIn: 3600 });

async function graph(caminho, corpo, token) {
  const r = await fetch(`${API}/${caminho}`, { method: corpo ? 'POST' : 'GET', headers: { authorization: `Bearer ${token}`, ...(corpo && { 'content-type': 'application/json' }) }, body: corpo && JSON.stringify(corpo), signal: AbortSignal.timeout(60000) });
  const j = await r.json().catch(() => ({})); if (!r.ok || j.error) throw new Error(`Instagram ${r.status}: ${j.error?.error_user_msg || j.error?.message || 'erro'}`); return j;
}
export async function publicarReels(url, legenda, capaMs) {
  const token = await segredo(process.env.IG_TOKEN_PARAM), ig = process.env.IG_USER_ID;
  const { id } = await graph(`${ig}/media`, { media_type: 'REELS', video_url: url, caption: legenda.slice(0, 2200), share_to_feed: true, thumb_offset: capaMs }, token);
  for (let i = 0; i < 40; i++) { await espera(6000); const s = await graph(`${id}?fields=status_code,status`, null, token); if (s.status_code === 'FINISHED') { const m = (await graph(`${ig}/media_publish`, { creation_id: id }, token)).id; const l = await graph(`${m}?fields=permalink`, null, token).catch(() => ({})); return { id: m, link: l.permalink }; } if (['ERROR', 'EXPIRED'].includes(s.status_code)) throw new Error('Instagram recusou o vídeo: ' + s.status); }
  throw new Error('Instagram não terminou de processar o vídeo em 4 minutos');
}
