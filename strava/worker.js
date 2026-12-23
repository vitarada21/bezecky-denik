/* Můj OS – Strava server (Cloudflare Worker).
   Drží tajný klíč Stravy, vyřizuje přihlášení (OAuth) a předává aplikaci jen čtení: seznam aktivit, detail s úseky a splity, průběh tempa a tepu, zóny a boty.
   Povinné proměnné: STRAVA_CLIENT_ID, STRAVA_CLIENT_SECRET (jako Secret).
   Nepovinné: ALLOWED_ORIGIN (adresa aplikace), STRAVA_API (základ adresy API, Strava ho mění, starý skončí 1. 6. 2027). */
const b64e = s => { const u = new TextEncoder().encode(s); let b = ''; for (const c of u) b += String.fromCharCode(c); return btoa(b).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,''); };
const b64d = s => { s = s.replace(/-/g,'+').replace(/_/g,'/'); while (s.length % 4) s += '='; return new TextDecoder().decode(Uint8Array.from(atob(s), c => c.charCodeAt(0))); };
const VERZE = 3;
const ALLOWED_API = [/^athlete$/, /^athlete\/activities$/, /^athlete\/zones$/, /^activities\/\d+$/, /^activities\/\d+\/zones$/, /^activities\/\d+\/laps$/, /^activities\/\d+\/streams$/, /^gear\/[A-Za-z0-9]+$/];

export default {
  async fetch(req, rawEnv) {
    const val = (k, d = '') => String(rawEnv[k] || d).trim();
    const env = { STRAVA_CLIENT_ID: val('STRAVA_CLIENT_ID'), STRAVA_CLIENT_SECRET: val('STRAVA_CLIENT_SECRET') };
    const API = val('STRAVA_API', 'https://www.strava.com/api/v3').replace(/\/+$/, '');
    const url = new URL(req.url), origin = val('ALLOWED_ORIGIN', 'https://vitarada21.github.io').replace(/\/+$/, '');
    const cors = { 'Access-Control-Allow-Origin': origin, 'Access-Control-Allow-Headers': 'Authorization, Content-Type', 'Access-Control-Allow-Methods': 'GET, POST, OPTIONS', 'Vary': 'Origin' };
    const json = (o, status = 200) => new Response(JSON.stringify(o), { status, headers: { ...cors, 'Content-Type': 'application/json' } });
    if (req.method === 'OPTIONS') return new Response(null, { headers: cors });
    const okReturn = r => typeof r === 'string' && r.startsWith(origin + '/');

    if (url.pathname === '/auth') {
      const ret = url.searchParams.get('return') || '';
      if (!okReturn(ret)) return new Response('Neplatná návratová adresa.', { status: 400 });
      if (!env.STRAVA_CLIENT_ID || !env.STRAVA_CLIENT_SECRET) return new Response('Na serveru chybí STRAVA_CLIENT_ID nebo STRAVA_CLIENT_SECRET.', { status: 500, headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
      const q = new URLSearchParams({ client_id: env.STRAVA_CLIENT_ID, redirect_uri: url.origin + '/callback', response_type: 'code', approval_prompt: 'auto', scope: 'read,activity:read_all,profile:read_all', state: b64e(ret) });
      return Response.redirect('https://www.strava.com/oauth/authorize?' + q, 302);
    }

    if (url.pathname === '/callback') {
      let ret = ''; try { ret = b64d(url.searchParams.get('state') || ''); } catch (e) {}
      if (!okReturn(ret)) return new Response('Neplatná návratová adresa.', { status: 400 });
      const base = ret.split('#')[0], code = url.searchParams.get('code');
      if (!code || url.searchParams.get('error')) return Response.redirect(base + '#strava-chyba', 302);
      if (!/activity:read/.test(url.searchParams.get('scope') || '')) return Response.redirect(base + '#strava-prava', 302);
      const r = await fetch('https://www.strava.com/oauth/token', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ client_id: env.STRAVA_CLIENT_ID, client_secret: env.STRAVA_CLIENT_SECRET, code, grant_type: 'authorization_code' }) });
      if (!r.ok) return Response.redirect(base + '#strava-chyba', 302);
      const t = await r.json();
      const payload = { a: t.access_token, r: t.refresh_token, e: t.expires_at, n: (t.athlete && t.athlete.firstname) || '' };
      return Response.redirect(base + '#strava=' + b64e(JSON.stringify(payload)), 302);
    }

    if (url.pathname === '/refresh' && req.method === 'POST') {
      let body = {}; try { body = await req.json(); } catch (e) {}
      if (!body.refresh_token) return json({ error: 'missing refresh_token' }, 400);
      const r = await fetch('https://www.strava.com/oauth/token', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ client_id: env.STRAVA_CLIENT_ID, client_secret: env.STRAVA_CLIENT_SECRET, refresh_token: body.refresh_token, grant_type: 'refresh_token' }) });
      if (!r.ok) return json({ error: 'refresh failed' }, 401);
      const t = await r.json();
      return json({ a: t.access_token, r: t.refresh_token, e: t.expires_at });
    }

    if (url.pathname.startsWith('/api/') && req.method === 'GET') {
      const path = url.pathname.slice(5);
      if (!ALLOWED_API.some(re => re.test(path))) return json({ error: 'not allowed' }, 403);
      const r = await fetch(API + '/' + path + url.search, { headers: { Authorization: req.headers.get('Authorization') || '' } });
      return new Response(r.body, { status: r.status, headers: { ...cors, 'Content-Type': 'application/json' } });
    }

    const ok = v => v ? 'nastaveno' : 'CHYBÍ';
    return new Response('Můj OS – Strava server běží. Verze ' + VERZE + '.\n\nSTRAVA_CLIENT_ID: ' + ok(env.STRAVA_CLIENT_ID) + '\nSTRAVA_CLIENT_SECRET: ' + ok(env.STRAVA_CLIENT_SECRET) + '\nAplikace: ' + origin + '\n\nDo pole Authorization Callback Domain na Stravě patří:\n' + url.host, { headers: { ...cors, 'Content-Type': 'text/plain; charset=utf-8' } });
  }
};
