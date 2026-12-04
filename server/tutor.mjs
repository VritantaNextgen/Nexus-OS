// NEXUS-CS tutor endpoint (and optional static file server). Node 18+, no dependencies.
//
//   ANTHROPIC_API_KEY=sk-ant-...  STATIC_DIR=../dist  node server/tutor.mjs
//
// GET  /api/tutor   -> {"ok":true,"ready":bool}   (the page shows the tutor only when ready)
// POST /api/tutor   {"input": "...prompt...", "mode": "text"|"json"} -> {"text": "..."} or {"json": {...}}
//
// Env: PORT (8787), ANTHROPIC_API_KEY, TUTOR_MODEL (claude-haiku-5-5), TUTOR_MAX_TOKENS (700),
//      TUTOR_RATE (20 requests per IP per 10 minutes), ALLOWED_ORIGIN (e.g. https://learn.example.com),
//      STATIC_DIR (serve the built site too; leave empty when nginx serves it), TRUST_PROXY=1 behind nginx.
import http from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import path from 'node:path';

const PORT = Number(process.env.PORT || 8787);
const KEY = process.env.ANTHROPIC_API_KEY || '';
const MODEL = process.env.TUTOR_MODEL || 'claude-haiku-5-5';
const MAX_TOKENS = Number(process.env.TUTOR_MAX_TOKENS || 700);
const RATE = Number(process.env.TUTOR_RATE || 20);
const WINDOW_MS = 10 * 60 * 1000;
const ORIGIN = process.env.ALLOWED_ORIGIN || '';
const STATIC = process.env.STATIC_DIR ? path.resolve(process.env.STATIC_DIR) : '';
const TRUST_PROXY = process.env.TRUST_PROXY === '1';
const SYSTEM = 'You are the tutor inside NEXUS-CS, a free study atlas for software and systems engineers. ' +
  'Be accurate at senior-engineer level, warm and concise. Never invent facts, numbers or sources. ' +
  'Stay on computing topics. Follow the format the request asks for.';

const hits = new Map();
function limited(ip) {
  const now = Date.now(), arr = (hits.get(ip) || []).filter((t) => now - t < WINDOW_MS);
  if (arr.length >= RATE) { hits.set(ip, arr); return true; }
  arr.push(now); hits.set(ip, arr);
  if (hits.size > 5000) for (const [k, v] of hits) if (!v.some((t) => now - t < WINDOW_MS)) hits.delete(k);
  return false;
}
const send = (res, code, obj, extra = {}) => { res.writeHead(code, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', ...extra }); res.end(JSON.stringify(obj)); };

async function readBody(req, max = 16 * 1024) {
  let size = 0; const chunks = [];
  for await (const c of req) { size += c.length; if (size > max) throw Object.assign(new Error('too large'), { status: 413 }); chunks.push(c); }
  return Buffer.concat(chunks).toString('utf8');
}

function extractJson(text) {
  const s = text.indexOf('{'), e = text.lastIndexOf('}');
  if (s < 0 || e <= s) throw new Error('no JSON in reply');
  return JSON.parse(text.slice(s, e + 1));
}

async function ask(input, mode) {
  const prompt = mode === 'json' ? `${input}\n\nReply with a single JSON object only: no prose, no code fences.` : input;
  const r = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: { 'x-api-key': KEY, 'anthropic-version': '2023-06-01', 'content-type': 'application/json' },
    body: JSON.stringify({ model: MODEL, max_tokens: MAX_TOKENS, system: SYSTEM, messages: [{ role: 'user', content: prompt }] }),
  });
  if (!r.ok) throw Object.assign(new Error(`upstream ${r.status}`), { status: r.status === 429 ? 429 : 502 });
  const data = await r.json();
  const text = (data.content || []).filter((b) => b.type === 'text').map((b) => b.text).join('').trim();
  return mode === 'json' ? { json: extractJson(text) } : { text, truncated: data.stop_reason === 'max_tokens' };
}

const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.json': 'application/json; charset=utf-8', '.css': 'text/css; charset=utf-8', '.png': 'image/png', '.svg': 'image/svg+xml', '.xml': 'application/xml', '.txt': 'text/plain; charset=utf-8', '.webmanifest': 'application/manifest+json' };
async function serveStatic(req, res) {
  let rel = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  let file = path.join(STATIC, rel);
  if (!file.startsWith(STATIC)) return send(res, 403, { error: 'forbidden' });
  try {
    let st = await stat(file);
    if (st.isDirectory()) { file = path.join(file, 'index.html'); st = await stat(file); }
    const body = await readFile(file);
    const ext = path.extname(file);
    res.writeHead(200, { 'content-type': TYPES[ext] || 'application/octet-stream', 'cache-control': ext === '.html' ? 'no-cache' : 'public, max-age=3600', 'x-content-type-options': 'nosniff' });
    res.end(body);
  } catch { send(res, 404, { error: 'not found' }); }
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://x');
  if (url.pathname === '/api/tutor') {
    if (ORIGIN && req.headers.origin && req.headers.origin !== ORIGIN) return send(res, 403, { error: 'origin not allowed' });
    if (req.method === 'GET') return send(res, 200, { ok: true, ready: Boolean(KEY) });
    if (req.method !== 'POST') return send(res, 405, { error: 'method not allowed' });
    if (!KEY) return send(res, 503, { error: 'tutor not configured' });
    const ip = (TRUST_PROXY && String(req.headers['x-forwarded-for'] || '').split(',')[0].trim()) || req.socket.remoteAddress || '?';
    if (limited(ip)) return send(res, 429, { error: 'slow down' }, { 'retry-after': '60' });
    try {
      const body = JSON.parse(await readBody(req));
      const input = typeof body.input === 'string' ? body.input.slice(0, 6000) : '';
      const mode = body.mode === 'json' ? 'json' : 'text';
      if (!input.trim()) return send(res, 400, { error: 'input required' });
      return send(res, 200, await ask(input, mode));
    } catch (e) {
      return send(res, e.status || 500, { error: e.status === 413 ? 'request too large' : 'tutor unavailable' });
    }
  }
  if (STATIC && (req.method === 'GET' || req.method === 'HEAD')) return serveStatic(req, res);
  send(res, 404, { error: 'not found' });
});
server.listen(PORT, () => console.log(`nexus tutor on :${PORT} (model ${MODEL}, key ${KEY ? 'set' : 'missing'}${STATIC ? `, serving ${STATIC}` : ''})`));
