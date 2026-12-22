import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { store } from './store.mjs';
import {
  setEmitter, enqueue, buildAccount, resolveMode, queueState,
  buildEngagement, runEngagement,
} from './runner.mjs';
import { mail, sms, telegramSend } from './providers.mjs';
import { getChromium, launchOptions } from './browser.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const WEB_DIR = [
  path.join(ROOT, 'web', 'dist'),
  path.join(ROOT, 'public'),
].find((d) => fs.existsSync(d)) || path.join(ROOT, 'web', 'dist');

const PORT = Number(process.env.PORT) || 3000;
const HOST = process.env.HOST || '0.0.0.0';

/* ───────────────────────── SSE ───────────────────────── */

const clients = new Set();

setEmitter((type, payload) => {
  const chunk = `data: ${JSON.stringify({ type, payload })}\n\n`;
  for (const res of clients) {
    try { res.write(chunk); } catch {}
  }
});

/* ───────────────────────── أدوات ───────────────────────── */

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.woff2': 'font/woff2',
  '.ico': 'image/x-icon',
  '.map': 'application/json',
};

function sendJson(res, code, data) {
  const body = JSON.stringify(data);
  res.writeHead(code, {
    'content-type': 'application/json; charset=utf-8',
    'cache-control': 'no-store',
  });
  res.end(body);
}

function readBody(req, limit = 1_000_000) {
  return new Promise((resolve, reject) => {
    let size = 0;
    const chunks = [];
    req.on('data', (c) => {
      size += c.length;
      if (size > limit) { reject(new Error('body too large')); req.destroy(); return; }
      chunks.push(c);
    });
    req.on('end', () => {
      const raw = Buffer.concat(chunks).toString('utf8');
      if (!raw) return resolve({});
      try { resolve(JSON.parse(raw)); } catch { resolve({}); }
    });
    req.on('error', reject);
  });
}

function statePayload() {
  const cfg = store.getConfig();
  return {
    config: cfg,
    accounts: store.getAccounts(),
    stats: store.stats(),
    engagements: store.getEngagements(),
    queue: queueState(),
    mode: resolveMode(cfg),
    sessions: (() => {
      const mode = resolveMode(cfg);
      return store
        .getAccounts()
        .filter((a) => ['success', 'notified'].includes(a.status) && (mode === 'simulate' || store.hasSession(a.id)))
        .length;
    })(),
    serverTime: Date.now(),
  };
}

/* ───────────────────────── API ───────────────────────── */

async function handleApi(req, res, url) {
  const p = url.pathname;
  const method = req.method || 'GET';

  if (p === '/api/health') {
    return sendJson(res, 200, { ok: true, mode: resolveMode(store.getConfig()), time: Date.now() });
  }

  if (p === '/api/state' && method === 'GET') {
    return sendJson(res, 200, statePayload());
  }

  if (p === '/api/stream' && method === 'GET') {
    res.writeHead(200, {
      'content-type': 'text/event-stream; charset=utf-8',
      'cache-control': 'no-cache, no-transform',
      connection: 'keep-alive',
    });
    res.write(`retry: 3000\n\n`);
    res.write(`data: ${JSON.stringify({ type: 'state', payload: statePayload() })}\n\n`);
    clients.add(res);
    const ping = setInterval(() => {
      try { res.write(': ping\n\n'); } catch {}
    }, 20000);
    req.on('close', () => {
      clearInterval(ping);
      clients.delete(res);
    });
    return;
  }

  if (p === '/api/config' && method === 'POST') {
    const body = await readBody(req);
    const cfg = store.saveConfig(body);
    for (const c of clients) {
      try { c.write(`data: ${JSON.stringify({ type: 'config', payload: cfg })}\n\n`); } catch {}
    }
    return sendJson(res, 200, { ok: true, config: cfg, mode: resolveMode(cfg) });
  }

  if (p === '/api/batch' && method === 'POST') {
    const body = await readBody(req);
    const cfg = store.getConfig();
    const count = Math.max(1, Math.min(50, Number(body.count) || 1));
    const opts = {
      country: body.country || '',
      verify: body.verify === 'sms' ? 'sms' : 'email',
    };
    const created = [];
    for (let i = 0; i < count; i++) {
      const acc = buildAccount(cfg, i, opts);
      store.addAccount(acc);
      created.push(acc);
    }
    enqueue(created.map((a) => a.id));
    for (const a of created) setEmitterEmit(a.id);
    return sendJson(res, 200, { ok: true, created: created.length, ids: created.map((a) => a.id) });
  }

  const retry = p.match(/^\/api\/accounts\/([\w-]+)\/retry$/);
  if (retry && method === 'POST') {
    const acc = store.getAccount(retry[1]);
    if (!acc) return sendJson(res, 404, { ok: false, error: 'not found' });
    store.updateAccount(acc.id, {
      status: 'queued', step: 'في الطابور', error: null,
      steps: [...(acc.steps || []), { t: Date.now(), msg: 'إعادة محاولة', level: 'info' }],
    });
    enqueue([acc.id]);
    setEmitterEmit(acc.id);
    return sendJson(res, 200, { ok: true });
  }

  const del = p.match(/^\/api\/accounts\/([\w-]+)$/);
  if (del && method === 'DELETE') {
    store.removeAccount(del[1]);
    broadcast('state', statePayload());
    return sendJson(res, 200, { ok: true });
  }

  if (p === '/api/accounts/clear' && method === 'POST') {
    store.clearAccounts();
    broadcast('state', statePayload());
    return sendJson(res, 200, { ok: true });
  }

  if (p === '/api/engage' && method === 'POST') {
    const body = await readBody(req);
    const cfg = store.getConfig();
    if (!body.postUrl || !/^https?:\/\//i.test(body.postUrl)) {
      return sendJson(res, 400, { ok: false, error: 'رابط المنشور غير صالح' });
    }
    const job = buildEngagement(cfg, body);
    store.addEngagement(job);
    broadcast('engagement', job);
    runEngagement(job.id).catch(() => {});
    return sendJson(res, 200, { ok: true, job });
  }

  const test = p.match(/^\/api\/test\/(email|sms|telegram|browser|captcha)$/);
  if (test && method === 'POST') {
    const cfg = store.getConfig();
    const kind = test[1];
    try {
      if (kind === 'telegram') {
        if (!cfg.notify?.telegramToken || !cfg.notify?.chatId) throw new Error('أدخل توكن البوت ومعرّف المحادثة');
        await telegramSend(cfg.notify, '🔔 اختبار من IG Studio — الإشعارات تعمل');
        return sendJson(res, 200, { ok: true, message: 'وصلت رسالة الاختبار إلى تلغرام' });
      }
      if (kind === 'email') {
        if (cfg.email?.provider === 'mailtm') {
          const box = await mail.mailtmCreate();
          return sendJson(res, 200, { ok: true, message: `تم إنشاء بريد تجريبي: ${box.address}` });
        }
        if (!cfg.email?.baseUrl) throw new Error('أدخل رابط API لمزوّد البريد');
        await fetch(cfg.email.baseUrl.replace('{key}', cfg.email.apiKey || '').replace('{email}', ''));
        return sendJson(res, 200, { ok: true, message: 'تم الوصول إلى مزوّد البريد' });
      }
      if (kind === 'sms') {
        if (!cfg.sms?.apiKey) throw new Error('أدخل مفتاح مزوّد الأرقام');
        const order = cfg.sms.provider === 'sms-activate'
          ? await sms.buySmsActivate(cfg.sms)
          : await sms.buy5sim(cfg.sms);
        return sendJson(res, 200, { ok: true, message: `تم شراء رقم اختباري: ${order.phone}` });
      }
      if (kind === 'captcha') {
        if (!cfg.captcha?.apiKey) throw new Error('أدخل مفتاح محلل الكابتشا');
        const r = await fetch(
          cfg.captcha.provider === 'capsolver'
            ? (cfg.captcha.baseUrl || 'https://api.capsolver.com') + '/getBalance'
            : (cfg.captcha.baseUrl || 'https://2captcha.com') + `/res.php?key=${encodeURIComponent(cfg.captcha.apiKey)}&action=getbalance&json=1`,
          cfg.captcha.provider === 'capsolver'
            ? { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ clientKey: cfg.captcha.apiKey }) }
            : {},
        );
        const data = await r.json().catch(() => ({}));
        return sendJson(res, 200, { ok: true, message: `المحلل متاح — ${JSON.stringify(data).slice(0, 90)}` });
      }
      if (kind === 'browser') {
        const chromium = await getChromium();
        const b = await chromium.launch(launchOptions(cfg, { headless: true }));
        const version = b.version();
        await b.close();
        return sendJson(res, 200, { ok: true, message: `المتصفح يعمل — ${version}` });
      }
    } catch (e) {
      return sendJson(res, 200, { ok: false, message: String(e.message || e).slice(0, 200) });
    }
  }

  return sendJson(res, 404, { ok: false, error: 'unknown endpoint' });
}

function broadcast(type, payload) {
  const chunk = `data: ${JSON.stringify({ type, payload })}\n\n`;
  for (const c of clients) {
    try { c.write(chunk); } catch {}
  }
}

function setEmitterEmit(id) {
  broadcast('account', store.getAccount(id));
  broadcast('stats', store.stats());
}

/* ───────────────────────── ستاتيك ───────────────────────── */

function serveStatic(req, res, url) {
  let rel = decodeURIComponent(url.pathname);
  if (rel === '/') rel = '/index.html';
  const file = path.normalize(path.join(WEB_DIR, rel));
  if (!file.startsWith(WEB_DIR)) { res.writeHead(403); return res.end('forbidden'); }
  if (fs.existsSync(file) && fs.statSync(file).isFile()) {
    res.writeHead(200, {
      'content-type': MIME[path.extname(file).toLowerCase()] || 'application/octet-stream',
      'cache-control': path.basename(file) === 'index.html' ? 'no-store' : 'public, max-age=3600',
    });
    return fs.createReadStream(file).pipe(res);
  }
  const index = path.join(WEB_DIR, 'index.html');
  if (fs.existsSync(index)) {
    res.writeHead(200, { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store' });
    return fs.createReadStream(index).pipe(res);
  }
  res.writeHead(404, { 'content-type': 'text/plain; charset=utf-8' });
  res.end('IG Studio API يعمل. ابنِ الواجهة: cd web && npm i && npm run build');
}

/* ───────────────────────── السيرفر ───────────────────────── */

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url || '/', `http://${req.headers.host || 'localhost'}`);
  res.setHeader('access-control-allow-origin', '*');
  res.setHeader('access-control-allow-headers', 'content-type');
  res.setHeader('access-control-allow-methods', 'GET,POST,DELETE,OPTIONS');
  if (req.method === 'OPTIONS') { res.writeHead(204); return res.end(); }

  try {
    if (url.pathname.startsWith('/api/')) return await handleApi(req, res, url);
    return serveStatic(req, res, url);
  } catch (e) {
    return sendJson(res, 500, { ok: false, error: String(e.message || e).slice(0, 200) });
  }
});

server.listen(PORT, HOST, () => {
  const cfg = store.getConfig();
  console.log(`IG Studio → http://${HOST}:${PORT}  [mode: ${resolveMode(cfg)}]`);
  console.log(`الحسابات: ${store.getAccounts().length} | الطابور: ${queueState().queued}`);
});
