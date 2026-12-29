import { DB } from '../src/banco.js';
import sistema from '../src/inscricoes.js';

const trata = req => {
  const u = new URL(req.url, 'http://x'), rota = u.searchParams.get('rota');
  const host = req.headers.get('x-forwarded-host') || req.headers.get('host'), proto = req.headers.get('x-forwarded-proto') || 'https';
  const url = new URL(rota === null ? u.pathname : '/api/' + rota, proto + '://' + host);
  u.searchParams.delete('rota'); url.search = u.searchParams;
  return sistema(req, { ...process.env, DB }, url);
};
export { trata as GET, trata as POST, trata as PATCH, trata as DELETE };
