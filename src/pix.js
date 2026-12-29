// Pix copia e cola com valor e identificação de quem paga (padrão BR Code do Banco Central).
const c = (id, v) => id + String(v.length).padStart(2, '0') + v;
export function crc(s) { let r = 0xffff; for (const b of new TextEncoder().encode(s)) { r ^= b << 8; for (let i = 0; i < 8; i++) r = (r & 0x8000 ? (r << 1) ^ 0x1021 : r << 1) & 0xffff; } return r.toString(16).toUpperCase().padStart(4, '0'); }
const limpa = (s, n) => s.normalize('NFD').replace(/[^A-Za-z0-9 ]/g, '').replace(/\s+/g, ' ').trim().toUpperCase().slice(0, n).trim();
function digitoCnpj(t) { const f = n => { let s = 0, p = 2; for (let i = n - 1; i >= 0; i--) { s += (t.charCodeAt(i) - 48) * p; p = p === 9 ? 2 : p + 1; } const r = s % 11; return r < 2 ? 0 : 11 - r; }; return t.slice(12) === `${f(12)}${f(13)}`; }
function digitoCpf(t) { const f = n => { let s = 0; for (let i = 0; i < n; i++) s += +t[i] * (n + 1 - i); return (s * 10 % 11) % 10; }; return !/^(\d)\1+$/.test(t) && t.slice(9) === `${f(9)}${f(10)}`; }
// Devolve a chave no formato que os bancos esperam, ou null se não parecer uma chave.
export function chavePix(v) {
  v = v.trim();
  if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v)) return v.length <= 77 ? v.toLowerCase() : null;
  if (/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(v)) return v.toLowerCase();
  if (v[0] === '+') { const t = '+' + v.replace(/\D/g, ''); return /^\+55\d{10,11}$/.test(t) ? t : null; }
  const t = v.replace(/[.\-\/\s]/g, '').toUpperCase();
  if (/^[0-9A-Z]{12}\d{2}$/.test(t)) return digitoCnpj(t) ? t : null;
  return /^\d{11}$/.test(t) && digitoCpf(t) ? t : null;
}
export function codigoPix({ chave, nome, cidade, valor, id }) {
  const p = c('00', '01') + c('26', c('00', 'br.gov.bcb.pix') + c('01', chave)) + c('52', '0000') + c('53', '986') + c('54', valor.toFixed(2)) + c('58', 'BR') + c('59', limpa(nome, 25)) + c('60', limpa(cidade, 15)) + c('62', c('05', id)) + '6304';
  return p + crc(p);
}
// Identificação que aparece em muitos extratos: começo do nome e um pedaço do número da inscrição.
export const idPix = r => limpa(r.nome, 60).replace(/ /g, '').slice(0, 16) + r.id.replace(/-/g, '').slice(0, 6).toUpperCase();
