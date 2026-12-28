import { createHmac, timingSafeEqual } from 'node:crypto';
import { SNSClient, PublishCommand } from '@aws-sdk/client-sns';
import { LambdaClient, InvokeCommand } from '@aws-sdk/client-lambda';
import { segredo } from './publicar.js';
const sns = new SNSClient({}), lambda = new LambdaClient({}), DIAS = 7;
// Um e-mail que falha não pode derrubar um vídeo pronto.
export async function avisar(assunto, texto) { if (!process.env.AVISOS_TOPICO) return; try { await sns.send(new PublishCommand({ TopicArn: process.env.AVISOS_TOPICO, Subject: assunto.normalize('NFD').replace(/[^ -~]/g, '').slice(0, 99), Message: texto })); } catch (e) { console.error('aviso não enviado: ' + e.message); } }
export const invocarMotor = ev => lambda.send(new InvokeCommand({ FunctionName: process.env.MOTOR_FUNCAO || process.env.AWS_LAMBDA_FUNCTION_NAME, InvocationType: 'Event', Payload: JSON.stringify(ev) }));
let chave; const assinatura = async (id, ate) => { chave ??= await segredo(process.env.PAINEL_SEGREDO_PARAM); return createHmac('sha256', chave).update(`${id}|${ate}`).digest('base64url'); };
export async function linkPainel(id) { if (!process.env.PAINEL_URL) return null; const ate = Math.floor(Date.now() / 1000) + DIAS * 86400; return `${process.env.PAINEL_URL.replace(/\/$/, '')}/?${new URLSearchParams({ id: id.replace('motor/', ''), ate, t: await assinatura(id, ate) })}`; }
export async function conferirLink({ id, ate, t } = {}) {
  if (!/^[\w-]{10,60}$/.test(id || '') || !/^\d{10}$/.test(ate || '') || !t || Number(ate) * 1000 < Date.now()) return null;
  const a = Buffer.from(await assinatura('motor/' + id, ate)), b = Buffer.from(t); return a.length === b.length && timingSafeEqual(a, b) ? 'motor/' + id : null;
}
