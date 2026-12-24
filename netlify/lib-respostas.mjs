import { getStore } from '@netlify/blobs';

// As respostas ficam em Frankfurt (UE). A região tem de ser indicada em todas as leituras e escritas.
export function loja(context) {
  const producao = context?.deploy?.context === 'production';
  return getStore({ name: producao ? 'respostas' : 'respostas-teste', region: 'eu-central-1' });
}

const CAM = ['Veloz', 'Justo', 'Livre', 'Ponderado', 'Regenerativo'];
export const DILEMAS = {
  A1: ['Veloz', 'Justo'], A2: ['Veloz', 'Livre'], A3: ['Veloz', 'Ponderado'], A4: ['Veloz', 'Regenerativo'],
  A5: ['Justo', 'Livre'], A6: ['Justo', 'Ponderado'], A7: ['Justo', 'Regenerativo'],
  A8: ['Livre', 'Ponderado'], A9: ['Livre', 'Regenerativo'], A10: ['Ponderado', 'Regenerativo'],
};
const int = (min, max) => v => (Number.isInteger(v) && v >= min && v <= max ? v : undefined);
const um = (...o) => v => (o.includes(v) ? v : undefined);
export const CAMPOS = {
  ...Object.fromEntries(Object.keys(DILEMAS).map(k => [k, int(-2, 2)])),
  ...Object.fromEntries([...Array(12)].map((_, i) => ['B' + (i + 1), int(1, 7)])), B_at: int(1, 7),
  ...Object.fromEntries(CAM.map(c => ['pontos_' + c, int(0, 100)])),
  C_menos_bem: um(...CAM), C_portugal: um(...CAM),
  E_lr: int(0, 10), E_int: int(1, 4), E_dem: int(0, 10), E_trust: int(0, 10), E_ia: int(1, 5),
  E_fonte: v => (Array.isArray(v) && v.length <= 3 && v.every(x => ['tv', 'jornais', 'redes', 'conversas', 'ia', 'outra'].includes(x)) ? v.join('+') : undefined),
  idade: um('18-24', '25-34', '35-44', '45-54', '55-64', '65-74', '75+'),
  F2: um('m', 'h', 'o', 'pnd'), F3: um('basico', 'sec', 'lic', 'mest'),
  F4: um('Norte', 'Centro', 'Oeste e Vale do Tejo', 'Grande Lisboa', 'Península de Setúbal', 'Alentejo', 'Algarve', 'Região Autónoma dos Açores', 'Região Autónoma da Madeira', 'Fora de Portugal'),
  F5: um('cidade', 'vila', 'rural'), F6: um('<5', '5-20', '>20', 'sempre'),
  F7: um('toc', 'tcp', 'est', 'desemp', 'ref', 'outra'), F8: um('sim', 'nao'),
  F9: um('governoai', 'livro', 'redes', 'escola', 'amigo', 'outro'),
};
// Versão do texto de autorização. Muda sempre que o aviso de dados mudar (por exemplo, após o parecer de ética).
export const AVISO = '2026-12-24';
export const COLUNAS = ['id', 'data', 'aviso', 'versao', 'lingua', 'repetido', 'minutos', ...Object.keys(CAMPOS)];

// Só passa o que está nesta lista. Tudo o resto é ignorado e nunca chega a ser guardado.
export function limpar(d) {
  if (!d || typeof d !== 'object' || d.consent?.adult !== true || d.consent?.data !== true) return null;
  const obj = x => (x && typeof x === 'object' && !Array.isArray(x) ? x : {});
  const A = obj(d.A), alloc = obj(obj(d.C).alloc), bruto = { ...obj(d.B), ...obj(d.E), ...obj(d.F) };
  // Dilemas num só sentido: negativo = primeiro Caminho do par, positivo = segundo.
  for (const [k, [x, y]] of Object.entries(DILEMAS)) {
    const a = obj(A[k]);
    if ([1, 2].includes(a.strength) && (a.toward === x || a.toward === y)) bruto[k] = a.toward === x ? -a.strength : a.strength;
  }
  const pontos = CAM.map(c => alloc[c] ?? 0);
  if (pontos.every(p => Number.isInteger(p) && p >= 0) && pontos.reduce((s, p) => s + p, 0) === 100) CAM.forEach((c, i) => { bruto['pontos_' + c] = pontos[i]; });
  bruto.C_menos_bem = obj(d.C).least; bruto.C_portugal = obj(d.C).portugal_today; bruto.idade = obj(d.F).age_band;
  const r = { versao: d.schema === 'cinco-caminhos-v0.1' ? 'v0.1' : null, lingua: String(d.lang).startsWith('en') ? 'en' : 'pt', repetido: d.repeat === true,
    minutos: Number.isFinite(d.duration_sec) ? Math.min(120, Math.max(0, Math.round(d.duration_sec / 60))) : null };
  if (!r.versao) return null;
  let n = 0;
  for (const [k, ok] of Object.entries(CAMPOS)) { const v = ok(bruto[k]); if (v !== undefined && v !== 0 || (v === 0 && !(k in DILEMAS))) { r[k] = v; n++; } }
  return n >= 5 ? r : null;
}
export const json = (o, status = 200) => new Response(JSON.stringify(o), { status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' } });
