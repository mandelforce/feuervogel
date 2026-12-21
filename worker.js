// StarFall leaderboard: a Cloudflare Worker with a D1 database bound as DB.
// Edit ALLOWED_ORIGINS if the game moves to another address.
const ALLOWED_ORIGINS = ['https://mandelforce.github.io'];
const MODES = ['camp', 'endless'], PLATS = ['mobile', 'pc'];
const BAD = ['fuck', 'shit', 'cunt', 'nigg', 'fag', 'hitler', 'nazi', 'kkk', 'rape', 'whore', 'slut', 'bitch', 'dick', 'cock', 'pussy'];

function isoWeek(ms) {
  const d = new Date(ms); d.setUTCHours(0, 0, 0, 0);
  d.setUTCDate(d.getUTCDate() + 4 - (d.getUTCDay() || 7));
  const y = d.getUTCFullYear(), start = Date.UTC(y, 0, 1);
  return y + '-W' + String(Math.ceil(((d - start) / 86400000 + 1) / 7)).padStart(2, '0');
}
function cors(origin) {
  const ok = ALLOWED_ORIGINS.includes(origin) || origin === '*'; /* ('*': /feedback answers any page, a local or LAN build too; its key is the gate) */
  return { 'Access-Control-Allow-Origin': ok ? origin : ALLOWED_ORIGINS[0], 'Access-Control-Allow-Methods': 'GET, POST, OPTIONS', 'Access-Control-Allow-Headers': 'Content-Type', 'Vary': 'Origin' };
}
function json(data, status, origin) { return new Response(JSON.stringify(data), { status, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store', ...cors(origin) } }); }

/* ---------- in-game feedback (the owner's own reports, not the players') ----------
   POST /feedback from the game's pause menu: a comment, a screenshot and the resume record of that moment. The Worker commits the
   screenshot and the record to the `feedback` branch and opens a GitHub issue labelled `feedback` that shows them. Off unless the
   Worker has both secrets: FEEDBACK_KEY (the key the game sends; the owner opens the game once with ?fb=<key>) and GITHUB_TOKEN
   (a fine-grained token for this one repository: Contents and Issues, read and write). FEEDBACK_REPO and FEEDBACK_BRANCH may override
   the defaults below. The token never leaves the Worker. */
const FB = { repo: 'mandelforce/feuervogel', branch: 'feedback', tags: ['bug', 'balance', 'looks', 'idea', 'other'], maxBody: 8e6, maxText: 4000, maxShot: 4e6, maxRec: 3e6 };
function sameKey(a, b) { a = String(a || ''); b = String(b || ''); let d = a.length ^ b.length; for (let i = 0; i < Math.max(a.length, b.length); i++) d |= (a.charCodeAt(i) | 0) ^ (b.charCodeAt(i) | 0); return d === 0; }
async function gh(env, method, path, body) {
  const res = await (env.FETCH || fetch)('https://api.github.com/repos/' + (env.FEEDBACK_REPO || FB.repo) + path, { method, body: body ? JSON.stringify(body) : undefined,
    headers: { Authorization: 'Bearer ' + env.GITHUB_TOKEN, Accept: 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28', 'User-Agent': 'feuervogel-feedback', ...(body ? { 'Content-Type': 'application/json' } : {}) } });
  const data = res.status === 204 ? null : await res.json().catch(() => null);
  return { status: res.status, data };
}
async function ghOk(env, method, path, body) { const r = await gh(env, method, path, body); if (r.status >= 300) throw new Error(`GitHub ${method} ${path.split('?')[0]}: ${r.status}`); return r.data; }
async function fbHead(env, branch) { // the branch's newest commit; the branch is made on first use, with no history of its own (it holds only feedback)
  const r = await gh(env, 'GET', '/git/ref/heads/' + branch);
  if (r.status === 200) return r.data.object.sha;
  if (r.status !== 404) throw new Error('GitHub ref: ' + r.status);
  const tree = await ghOk(env, 'POST', '/git/trees', { tree: [{ path: 'README.md', mode: '100644', type: 'blob', content: '# Feedback\n\nReports sent from the game\'s pause menu (Send feedback): one folder per report with the screenshot (`shot.png`) and the report (`report.json`: the comment, the context and the resume record of that moment). Each has a GitHub issue labelled `feedback`. Open one in the game with `node tools/feedback.mjs <issue number>`.\n' }] });
  const c = await ghOk(env, 'POST', '/git/commits', { message: 'Feedback branch', tree: tree.sha, parents: [] });
  await ghOk(env, 'POST', '/git/refs', { ref: 'refs/heads/' + branch, sha: c.sha });
  return c.sha;
}
async function fbCommit(env, branch, files, message) { // one commit with every file; tried again if the branch moved meanwhile
  for (let tries = 0; ; tries++) {
    const head = await fbHead(env, branch), base = await ghOk(env, 'GET', '/git/commits/' + head), tree = [];
    for (const f of files) { const b = await ghOk(env, 'POST', '/git/blobs', { content: f.content, encoding: f.base64 ? 'base64' : 'utf-8' }); tree.push({ path: f.path, mode: '100644', type: 'blob', sha: b.sha }); }
    const t = await ghOk(env, 'POST', '/git/trees', { base_tree: base.tree.sha, tree });
    const c = await ghOk(env, 'POST', '/git/commits', { message, tree: t.sha, parents: [head] });
    const u = await gh(env, 'PATCH', '/git/refs/heads/' + branch, { sha: c.sha, force: false });
    if (u.status === 200) return c.sha;
    if (tries >= 2 || u.status !== 422) throw new Error('GitHub update ref: ' + u.status);
  }
}
const cell = v => String(v).replace(/[\r\n]+/g, ' ').replace(/\|/g, '\\|').slice(0, 200);
function fbIssueBody(p, links) {
  const rows = []; for (const k of Object.keys(p.ctx).slice(0, 40)) { const v = p.ctx[k]; if (v !== null && v !== undefined && v !== '' && typeof v !== 'object') rows.push(`| ${cell(k)} | ${cell(v)} |`); }
  return [p.text || '_(no comment)_', '', `![screenshot](${links.shot})`, '', '| | |', '|---|---|', ...rows, '',
    `Files: [shot.png](${links.shot}) · [report.json](${links.report})${p.rec ? (p.rec.snap ? ' (with the exact snapshot of this moment)' : ' (no exact snapshot at this moment: resuming restarts the stage)') : ' (no resume record: not in a run)'}`,
    '', 'Open this moment in the game: `node tools/feedback.mjs <this issue\'s number>`', '', `<sub>report ${p.id} · sent ${new Date(p.at).toISOString()}</sub>`].join('\n');
}
async function handleFeedback(req, env, origin) {
  if (!env.FEEDBACK_KEY || !env.GITHUB_TOKEN) return json({ error: 'feedback is off' }, 503, origin);
  const raw = await req.text(); if (raw.length > FB.maxBody) return json({ error: 'too large' }, 413, origin);
  let p; try { p = JSON.parse(raw); } catch (e) { return json({ error: 'bad json' }, 400, origin); }
  if (!p || !sameKey(p.key, env.FEEDBACK_KEY)) return json({ error: 'wrong key' }, 403, origin);
  if (!/^[a-z0-9-]{8,40}$/.test(String(p.id || ''))) return json({ error: 'bad id' }, 400, origin);
  const text = String(p.text || '').slice(0, FB.maxText), tag = FB.tags.includes(p.tag) ? p.tag : null;
  const shot = String(p.shot || ''); if (!shot || shot.length > FB.maxShot || !/^[A-Za-z0-9+/=]+$/.test(shot) || !shot.startsWith('iVBORw0KGgo')) return json({ error: 'bad screenshot' }, 400, origin);
  const ctx = p.ctx && typeof p.ctx === 'object' && !Array.isArray(p.ctx) ? p.ctx : {}, rec = p.rec && typeof p.rec === 'object' ? p.rec : null;
  const at = +p.at > 0 ? +p.at : Date.now(), branch = env.FEEDBACK_BRANCH || FB.branch, repo = env.FEEDBACK_REPO || FB.repo;
  const dir = `${new Date(at).toISOString().slice(0, 10)}/${p.id}`;
  const report = JSON.stringify({ id: p.id, at, text, tag, ctx, rec }, null, 1); if (report.length > FB.maxRec) return json({ error: 'too large' }, 413, origin);
  const seen = await gh(env, 'GET', `/contents/${dir}/report.json?ref=${branch}`); // sent before (the answer was lost): don't open a second issue
  if (seen.status === 200) return json({ ok: true, dup: true }, 200, origin);
  await fbCommit(env, branch, [{ path: `${dir}/shot.png`, content: shot, base64: true }, { path: `${dir}/report.json`, content: report }], `Feedback ${p.id}`);
  const blob = f => `https://github.com/${repo}/blob/${branch}/${dir}/${f}`;
  const first = text.split('\n')[0].trim(), title = 'Feedback: ' + (first ? (first.length > 70 ? first.slice(0, 67) + '...' : first) : `${ctx.mode || 'game'} ${ctx.where || ''}`.trim());
  const issue = await ghOk(env, 'POST', '/issues', { title, body: fbIssueBody({ id: p.id, at, text, ctx, rec }, { shot: blob('shot.png') + '?raw=true', report: blob('report.json') }), labels: tag ? ['feedback', tag] : ['feedback'] });
  return json({ ok: true, issue: issue.number, url: issue.html_url }, 200, origin);
}

export default {
  async fetch(req, env) {
    const url = new URL(req.url), origin = req.headers.get('Origin') || '';
    if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors(origin) });
    try {
      if (req.method === 'GET' && url.pathname === '/top') {
        const mode = url.searchParams.get('mode'), plat = url.searchParams.get('plat') || 'mobile', diff = parseInt(url.searchParams.get('diff'), 10), period = ['week', 'last'].includes(url.searchParams.get('period')) ? url.searchParams.get('period') : 'all', player = url.searchParams.get('player') || '';
        if (!MODES.includes(mode) || !PLATS.includes(plat) || !(diff >= 0 && diff <= 2)) return json({ error: 'bad request' }, 400, origin);
        const wk = isoWeek(Date.now()), lastWk = isoWeek(Date.now() - 7 * 86400000), useWk = period === 'week' ? wk : period === 'last' ? lastWk : null;
        const wh = ' AND plat = ?3' + (useWk ? ' AND week = ?4' : '');
        const args = useWk ? [mode, diff, plat, useWk] : [mode, diff, plat];
        const best = `SELECT player, name, MAX(score) AS score, stage, conts, created FROM scores WHERE mode = ?1 AND diff = ?2${wh} GROUP BY player`;
        const top = await env.DB.prepare(`${best} ORDER BY score DESC, created ASC LIMIT 10`).bind(...args).all();
        let me = null;
        if (/^[A-Za-z0-9-]{16,40}$/.test(player)) {
          const mine = await env.DB.prepare(`SELECT name, MAX(score) AS score, stage, conts FROM scores WHERE mode = ?1 AND diff = ?2${wh} AND player = ?${args.length + 1}`).bind(...args, player).first();
          if (mine && mine.score !== null) {
            const r = await env.DB.prepare(`SELECT COUNT(*) AS n FROM (${best}) WHERE score > ?${args.length + 1}`).bind(...args, mine.score).first();
            me = { rank: (r ? r.n : 0) + 1, name: mine.name, score: mine.score, stage: mine.stage, star: mine.conts === 0 };
          }
        }
        const tag = p => p.slice(-4).toUpperCase();
        return json({ period, plat, week: useWk || wk, top: top.results.map(r => ({ name: r.name, tag: tag(r.player), score: r.score, stage: r.stage, star: r.conts === 0, me: r.player === player })), me }, 200, origin);
      }
      // The red dot on the title screen's SCORES button. For every board the player has a score on (mode, platform, difficulty) it returns
      // the player's all-time rank, worked out exactly like /top's "me.rank": the game compares the two and shows the dot when the rank got worse.
      if (req.method === 'GET' && url.pathname === '/status') {
        const player = url.searchParams.get('player') || '';
        if (!/^[A-Za-z0-9-]{16,40}$/.test(player)) return json({ boards: [] }, 200, origin);
        const mine = await env.DB.prepare('SELECT mode, plat, diff, MAX(score) AS score FROM scores WHERE player = ?1 GROUP BY mode, plat, diff').bind(player).all();
        const rows = mine.results || [];
        const ranks = rows.length ? await env.DB.batch(rows.map(r => env.DB.prepare('SELECT COUNT(*) AS n FROM (SELECT player, MAX(score) AS s FROM scores WHERE mode = ?1 AND diff = ?2 AND plat = ?3 GROUP BY player) WHERE s > ?4').bind(r.mode, r.diff, r.plat, r.score))) : [];
        return json({ boards: rows.map((r, i) => ({ mode: r.mode, plat: r.plat, diff: r.diff, rank: (((ranks[i] && ranks[i].results && ranks[i].results[0]) || {}).n || 0) + 1 })) }, 200, origin);
      }
      if (req.method === 'POST' && url.pathname === '/submit') {
        if (!ALLOWED_ORIGINS.includes(origin)) return json({ error: 'origin not allowed' }, 403, origin);
        const b = await req.json();
        const player = String(b.player || ''), name = String(b.name || '').trim().replace(/\s+/g, ' '), mode = String(b.mode || ''), plat = String(b.plat || '');
        const diff = b.diff | 0, score = Math.floor(Number(b.score)), stage = b.stage | 0, dur = Number(b.dur) || 0, version = String(b.version || '').slice(0, 12), conts = b.conts | 0, start = b.start === undefined ? 1 : b.start | 0;
        if (!/^[A-Za-z0-9-]{16,40}$/.test(player)) return json({ error: 'bad player' }, 400, origin);
        if (!/^[A-Za-z0-9 _.\-]{1,12}$/.test(name)) return json({ error: 'Names can use letters, numbers, spaces, dots, dashes and underscores, up to 12 characters.' }, 400, origin);
        const low = name.toLowerCase().replace(/[^a-z]/g, '');
        if (BAD.some(w => low.includes(w))) return json({ error: 'Please choose another name.' }, 400, origin);
        if (!MODES.includes(mode) || !PLATS.includes(plat) || !(diff >= 0 && diff <= 2)) return json({ error: 'bad mode' }, 400, origin);
        if (!(stage >= 1 && stage <= 300) || !(score >= 0 && score <= 99999999)) return json({ error: 'bad score' }, 400, origin);
        if (!(conts >= 0 && conts <= 2)) return json({ error: 'bad continues' }, 400, origin);
        if (mode === 'camp' && start !== 1) return json({ error: 'Practice runs from a later stage are not ranked.' }, 400, origin);
        if (score > stage * 3000000) return json({ error: 'score not plausible' }, 400, origin); // (a perfect stage with the uncapped medal chain is about 1.75 million at most)
        if (score > 0 && dur < stage * 45) return json({ error: 'run too short' }, 400, origin);
        const now = Date.now();
        const recent = await env.DB.prepare('SELECT COUNT(*) AS n FROM scores WHERE player = ?1 AND created > ?2').bind(player, now - 30000).first();
        if (recent && recent.n > 0) return json({ error: 'Please wait a moment before submitting again.' }, 429, origin);
        const today = await env.DB.prepare('SELECT COUNT(*) AS n FROM scores WHERE player = ?1 AND created > ?2').bind(player, now - 86400000).first();
        if (today && today.n >= 40) return json({ error: 'Daily limit reached.' }, 429, origin);
        await env.DB.prepare('INSERT INTO scores (player, name, mode, plat, diff, score, stage, version, created, week, conts, start) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?12)').bind(player, name, mode, plat, diff, score, stage, version, now, isoWeek(now), conts, start).run();
        return json({ ok: true }, 200, origin);
      }
      if (req.method === 'POST' && url.pathname === '/report') { // anonymous run report (play data), kept apart from scores
        if (!ALLOWED_ORIGINS.includes(origin)) return json({ error: 'origin not allowed' }, 403, origin);
        const txt = await req.text();
        if (txt.length > 24000) return json({ error: 'too big' }, 413, origin);
        const b = JSON.parse(txt);
        const player = String(b.player || ''), mode = String(b.mode || ''), plat = String(b.plat || ''), end = String(b.end || '');
        if (!/^[A-Za-z0-9-]{16,40}$/.test(player) || !MODES.includes(mode) || !PLATS.includes(plat) || !['over', 'quit', 'left'].includes(end)) return json({ error: 'bad report' }, 400, origin);
        const int = (v, lo, hi) => Math.max(lo, Math.min(hi, Math.floor(Number(v)) || 0));
        const now = Date.now();
        const recent = await env.DB.prepare('SELECT COUNT(*) AS n FROM runs WHERE player = ?1 AND created > ?2').bind(player, now - 86400000).first();
        if (recent && recent.n >= 300) return json({ error: 'Daily limit reached.' }, 429, origin);
        const data = JSON.stringify({ n: b.n, gap: b.gap, tut: b.tut, inp: b.inp, pk: b.pk, st: b.st, dt: b.dt, rt: b.rt ? 1 : 0 }); // rt: a Retro Run (the old campaign)
        await env.DB.prepare('INSERT INTO runs (player, version, mode, plat, diff, start, two_p, stage, score, conts, dur, end_kind, created, data) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?12, ?13, ?14)')
          .bind(player, String(b.v || '').slice(0, 12), mode, plat, int(b.diff, 0, 2), int(b.start, 1, 300), b.twoP ? 1 : 0, int(b.stage, 1, 300), int(b.score, 0, 99999999), int(b.conts, 0, 9), int(b.dur, 0, 86400), end, now, data).run();
        return json({ ok: true }, 200, origin);
      }
      if (req.method === 'POST' && url.pathname === '/rate') { // a Daily Sortie's star rating (1 to 5), one per player, date and composer version
        if (!ALLOWED_ORIGINS.includes(origin)) return json({ error: 'origin not allowed' }, 403, origin);
        const txt = await req.text();
        if (txt.length > 2000) return json({ error: 'too big' }, 413, origin);
        const b = JSON.parse(txt);
        const player = String(b.player || ''), plat = String(b.plat || ''), date = String(b.date || ''), kit = String(b.kit || ''), stars = Math.floor(Number(b.stars)), now = Date.now();
        const day = /^\d{4}-\d{2}-\d{2}$/.test(date) ? Date.parse(date + 'T00:00:00Z') : NaN;
        if (!/^[A-Za-z0-9-]{16,40}$/.test(player) || !PLATS.includes(plat) || !/^[a-z]{3,12}$/.test(kit) || !(stars >= 1 && stars <= 5) || !(Math.abs(day - now) <= 2 * 86400000)) return json({ error: 'bad rating' }, 400, origin);
        const int = (v, lo, hi) => Math.max(lo, Math.min(hi, Math.floor(Number(v)) || 0));
        const recent = await env.DB.prepare('SELECT COUNT(*) AS n FROM daily_ratings WHERE player = ?1 AND created > ?2').bind(player, now - 86400000).first();
        if (recent && recent.n >= 40) return json({ error: 'Daily limit reached.' }, 429, origin);
        const word = v => /^[a-z]{3,12}$/.test(String(v || '')) ? String(v) : null, twist = word(b.twist), flavour = word(b.flavour), tod = word(b.tod), dials = /^[A-Za-z]{2,16}(\+[A-Za-z]{2,16}){0,3}$/.test(String(b.dials || '')) ? String(b.dials) : null; // what was different that day (plan section 11, the ground plan): twist, flavour, the light and the ground dials (names joined by +); null from an older client
        const vals = [player, date, int(b.cv, 0, 99), kit, int(b.sub, 0, 99), int(b.diff, 0, 2), plat, stars, int(b.score, 0, 99999999), int(b.dur, 0, 86400), String(b.v || '').slice(0, 12), now];
        const upd = 'ON CONFLICT (player, date, cv) DO UPDATE SET stars = excluded.stars, diff = excluded.diff, score = excluded.score, dur = excluded.dur, version = excluded.version, created = excluded.created';
        const missing = e => /no column|no such column/i.test(String(e && e.message)); // schema.sql not yet applied on the live database: keep the rating with what the table has
        try { await env.DB.prepare('INSERT INTO daily_ratings (player, date, cv, kit, sub, diff, plat, stars, score, dur, version, created, twist, flavour, tod, dials) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?12, ?13, ?14, ?15, ?16) ' + upd).bind(...vals, twist, flavour, tod, dials).run(); }
        catch (e) { if (!missing(e)) throw e;
          try { await env.DB.prepare('INSERT INTO daily_ratings (player, date, cv, kit, sub, diff, plat, stars, score, dur, version, created, twist, flavour) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?12, ?13, ?14) ' + upd).bind(...vals, twist, flavour).run(); }
          catch (e2) { if (!missing(e2)) throw e2;
            await env.DB.prepare('INSERT INTO daily_ratings (player, date, cv, kit, sub, diff, plat, stars, score, dur, version, created) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?12) ' + upd).bind(...vals).run(); } }
        return json({ ok: true }, 200, origin);
      }
      if (req.method === 'POST' && url.pathname === '/feedback') { const fo = '*'; try { return await handleFeedback(req, env, fo); } catch (e) { return json({ error: String(e.message || e).slice(0, 200) }, 502, fo); } } /* (the reason goes back to the pause menu: only a method, a path and a status) */
      return json({ error: 'not found' }, 404, origin);
    } catch (e) {
      return json({ error: 'server error' }, 500, origin);
    }
  }
};
