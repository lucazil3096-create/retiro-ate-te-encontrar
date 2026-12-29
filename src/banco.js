// Banco Turso (SQLite). A integração da Vercel cria as duas variáveis; aceita também com prefixo.
const acha = fim => process.env[fim] || process.env[Object.keys(process.env).find(k => k.endsWith(fim)) || ''];
let cliente;
async function conecta() {
  const url = acha('TURSO_DATABASE_URL');
  if (!url) throw new Error('Falta conectar o banco Turso ao projeto.');
  const { createClient } = url.startsWith('file:') ? await import('@libsql/client') : await import('@libsql/client/web');
  return createClient({ url, authToken: acha('TURSO_AUTH_TOKEN') });
}
const db = () => (cliente ??= conecta().catch(e => { cliente = undefined; throw e; }));
const linhas = r => r.rows.map(l => Object.fromEntries(r.columns.map(c => [c, l[c]])));
const cmd = (sql, args = []) => ({
  sql, args,
  bind: (...a) => cmd(sql, a),
  all: async () => ({ results: linhas(await (await db()).execute({ sql, args })) }),
  first: async () => linhas(await (await db()).execute({ sql, args }))[0] ?? null,
  run: async () => { await (await db()).execute({ sql, args }); },
});
export const DB = { prepare: cmd, batch: async l => { await (await db()).batch(l.map(({ sql, args }) => ({ sql, args })), 'write'); } };
