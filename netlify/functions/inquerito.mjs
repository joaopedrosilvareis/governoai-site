import { randomUUID } from 'node:crypto';
import { limpar, loja, json, AVISO } from '../lib-respostas.mjs';

// Recebe uma resposta ao inquérito. Não lê nem guarda IP, navegador, cookies ou hora: só o dia.
export default async (req, context) => {
  const texto = await req.text();
  if (texto.length > 20000) return json({ ok: false }, 413);
  let d; try { d = JSON.parse(texto); } catch { return json({ ok: false }, 400); }
  const r = limpar(d);
  if (!r) return json({ ok: false }, 422);
  const id = randomUUID(), data = new Date().toLocaleDateString('sv-SE', { timeZone: 'Europe/Lisbon' });
  try { await loja(context).setJSON(`${data.slice(0, 7)}/${id}`, { id, data, aviso: AVISO, ...r }); }
  catch { console.error('Falhou a gravação de uma resposta'); return json({ ok: false }, 500); }
  return json({ ok: true }, 201);
};
export const config = { path: '/api/inquerito', method: 'POST', rateLimit: { windowLimit: 60, windowSize: 60, aggregateBy: ['ip', 'domain'] } };
