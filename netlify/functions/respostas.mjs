import { createHash, timingSafeEqual } from 'node:crypto';
import { loja, json, COLUNAS } from '../lib-respostas.mjs';

const h = s => createHash('sha256').update(String(s)).digest();
// O Excel lê "5-20" como data, por isso F6 sai por extenso.
const F6 = { '<5': 'menos de 5', '5-20': '5 a 20', '>20': 'mais de 20', sempre: 'sempre' };
const cel = v => { const s = v === undefined || v === null ? '' : v === true ? '1' : v === false ? '0' : String(v); return /[;"\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };

// Exporta as respostas de um mês em CSV. Só com a chave, definida no Netlify em RESPOSTAS_CHAVE.
export default async (req, context) => {
  const chave = process.env.RESPOSTAS_CHAVE || '';
  if (chave.length < 32) return json({ erro: 'Falta definir RESPOSTAS_CHAVE no Netlify e voltar a publicar o site.' }, 503);
  if (!timingSafeEqual(h((req.headers.get('authorization') || '').replace(/^Bearer /, '')), h(chave))) return json({ erro: 'Chave errada.' }, 401);
  const mes = new URL(req.url).searchParams.get('mes') || '';
  if (!/^\d{4}-\d{2}$/.test(mes)) return json({ erro: 'Mês inválido.' }, 400);
  const s = loja(context), { blobs } = await s.list({ prefix: mes + '/' }), linhas = [];
  for (let i = 0; i < blobs.length; i += 40) linhas.push(...await Promise.all(blobs.slice(i, i + 40).map(b => s.get(b.key, { type: 'json' }))));
  const csv = '\ufeff' + [COLUNAS.join(';'), ...linhas.filter(Boolean).sort((a, b) => (a.data + a.id < b.data + b.id ? -1 : 1)).map(r => COLUNAS.map(c => cel(c === 'F6' ? F6[r[c]] : r[c])).join(';'))].join('\r\n') + '\r\n';
  return new Response(csv, { headers: { 'content-type': 'text/csv; charset=utf-8', 'cache-control': 'no-store', 'x-total': String(linhas.length) } });
};
export const config = { path: '/api/respostas', method: 'GET', rateLimit: { windowLimit: 60, windowSize: 60, aggregateBy: ['ip', 'domain'] } };
