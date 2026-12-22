// مزوّدو الخدمات: بريد مؤقت / أرقام تحقق / محلل كابتشا / إشعار تلغرام
// كل شيء عبر fetch فقط — بدون أي مكتبات خارجية.

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function jfetch(url, opts = {}, timeout = 25000) {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), timeout);
  try {
    const res = await fetch(url, { ...opts, signal: ctrl.signal });
    const text = await res.text();
    let data = text;
    try { data = JSON.parse(text); } catch {}
    if (!res.ok) {
      const detail = typeof data === 'string' ? data.slice(0, 180) : JSON.stringify(data).slice(0, 180);
      throw new Error(`HTTP ${res.status} — ${detail}`);
    }
    return data;
  } finally {
    clearTimeout(t);
  }
}

export function extractCode(raw, regex) {
  if (!raw) return null;
  let re;
  try { re = new RegExp(regex || '(\\d{6})'); } catch { re = /(\d{6})/; }
  const m = String(raw).match(re);
  return m ? (m[1] || m[0]) : null;
}

/* ───────────────────────── البريد ───────────────────────── */

export const mail = {
  // mail.tm — بريد مؤقت مجاني عبر API (بدون مفتاح)
  async mailtmCreate() {
    const domains = await jfetch('https://api.mail.tm/domains?page=1');
    const list = (domains['hydra:member'] || domains || []).filter?.((d) => d && d.domain) || [];
    const domain = list[0]?.domain;
    if (!domain) throw new Error('mail.tm: لا يوجد دومين متاح حالياً');
    const user = `ig${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`;
    const address = `${user}@${domain}`;
    const password = `Zx${Math.random().toString(36).slice(2, 12)}!9`;
    await jfetch('https://api.mail.tm/accounts', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ address, password }),
    });
    const tok = await jfetch('https://api.mail.tm/token', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ address, password }),
    });
    return { address, password, token: tok.token, provider: 'mailtm' };
  },

  async mailtmWaitCode(mailbox, regex, timeoutMs = 180000, onTick) {
    const started = Date.now();
    while (Date.now() - started < timeoutMs) {
      const headers = { authorization: `Bearer ${mailbox.token}` };
      const msgs = await jfetch('https://api.mail.tm/messages?page=1', { headers }).catch(() => null);
      const list = msgs?.['hydra:member'] || [];
      for (const m of list.slice(0, 6)) {
        const full = await jfetch(`https://api.mail.tm/messages/${m.id}`, { headers }).catch(() => null);
        const body = full ? `${full.subject || ''} ${full.text || ''} ${JSON.stringify(full.html || '')}` : '';
        const code = extractCode(body, regex);
        if (code) return code;
      }
      onTick?.(Math.round((Date.now() - started) / 1000));
      await sleep(4000);
    }
    return null;
  },

  // مزوّد بريد عام عبر HTTP: يُرجع آخر رسالة، ونستخرج الكود منها
  async genericWaitCode(cfg, mailbox, timeoutMs = 180000, onTick) {
    if (!cfg.baseUrl) throw new Error('مزوّد البريد العام يحتاج رابط API في الإعدادات');
    const started = Date.now();
    while (Date.now() - started < timeoutMs) {
      const url = cfg.baseUrl
        .replace('{email}', encodeURIComponent(mailbox.address || ''))
        .replace('{key}', encodeURIComponent(cfg.apiKey || ''));
      const data = await jfetch(url, { headers: cfg.apiKey ? { authorization: `Bearer ${cfg.apiKey}` } : {} }).catch(() => null);
      const code = extractCode(typeof data === 'string' ? data : JSON.stringify(data || {}), cfg.codeRegex);
      if (code) return code;
      onTick?.(Math.round((Date.now() - started) / 1000));
      await sleep(5000);
    }
    return null;
  },
};

/* ───────────────────────── أرقام التحقق ───────────────────────── */

export const sms = {
  // 5sim.net
  async buy5sim(cfg) {
    if (!cfg.apiKey) throw new Error('مفتاح 5sim غير مضبوط');
    const base = cfg.baseUrl || 'https://5sim.net/v1';
    const country = cfg.country || 'russia';
    const operator = cfg.operator || 'any';
    const product = cfg.service || 'instagram';
    const data = await jfetch(`${base}/user/buy/activation/${country}/${operator}/${product}`, {
      headers: { authorization: `Bearer ${cfg.apiKey}`, accept: 'application/json' },
    });
    if (!data?.id) throw new Error('5sim: تعذّر شراء رقم');
    return { id: String(data.id), phone: String(data.phone || ''), provider: '5sim' };
  },

  async wait5sim(cfg, order, timeoutMs = 300000, onTick) {
    const base = cfg.baseUrl || 'https://5sim.net/v1';
    const started = Date.now();
    while (Date.now() - started < timeoutMs) {
      const data = await jfetch(`${base}/user/check/${order.id}`, {
        headers: { authorization: `Bearer ${cfg.apiKey}`, accept: 'application/json' },
      }).catch(() => null);
      const code = data?.sms?.[0]?.code;
      if (code) return String(code);
      if (data?.status === 'CANCELED' || data?.status === 'TIMEOUT') return null;
      onTick?.(Math.round((Date.now() - started) / 1000));
      await sleep(6000);
    }
    return null;
  },

  async finish5sim(cfg, order) {
    const base = cfg.baseUrl || 'https://5sim.net/v1';
    await jfetch(`${base}/user/finish/${order.id}`, {
      headers: { authorization: `Bearer ${cfg.apiKey}` },
    }).catch(() => null);
  },

  // sms-activate (وكل ما يشابهه من API)
  async buySmsActivate(cfg) {
    if (!cfg.apiKey) throw new Error('مفتاح sms-activate غير مضبوط');
    const base = cfg.baseUrl || 'https://api.sms-activate.org/stubs/handler_api.php';
    const service = cfg.service === 'instagram' ? 'ig' : (cfg.service || 'ig');
    const country = cfg.smsActivateCountry ?? 0;
    const data = await jfetch(`${base}?api_key=${encodeURIComponent(cfg.apiKey)}&action=getNumber&service=${service}&country=${country}`);
    const raw = String(data);
    if (!raw.startsWith('ACCESS_NUMBER')) throw new Error(`sms-activate: ${raw.slice(0, 120)}`);
    const [, id, phone] = raw.split(':');
    return { id, phone, provider: 'sms-activate' };
  },

  async waitSmsActivate(cfg, order, timeoutMs = 300000, onTick) {
    const base = cfg.baseUrl || 'https://api.sms-activate.org/stubs/handler_api.php';
    const started = Date.now();
    while (Date.now() - started < timeoutMs) {
      const data = await jfetch(`${base}?api_key=${encodeURIComponent(cfg.apiKey)}&action=getStatus&id=${order.id}`).catch(() => null);
      const raw = String(data || '');
      if (raw.startsWith('STATUS_OK')) return raw.split(':')[1];
      if (raw === 'STATUS_CANCEL') return null;
      onTick?.(Math.round((Date.now() - started) / 1000));
      await sleep(6000);
    }
    return null;
  },
};

/* ───────────────────────── محلل الكابتشا ───────────────────────── */

export const captcha = {
  async solve2captcha(cfg, { type, sitekey, pageurl }) {
    if (!cfg.apiKey) return null;
    const base = cfg.baseUrl || 'https://2captcha.com';
    const method = type === 'hcaptcha' ? 'hcaptcha' : type === 'turnstile' ? 'turnstile' : 'userrecaptcha';
    const param = type === 'hcaptcha' ? `sitekey=${encodeURIComponent(sitekey)}` : `googlekey=${encodeURIComponent(sitekey)}`;
    const create = await jfetch(`${base}/in.php?key=${encodeURIComponent(cfg.apiKey)}&method=${method}&${param}&pageurl=${encodeURIComponent(pageurl)}&json=1`);
    if (!create?.request) throw new Error(`2captcha: ${JSON.stringify(create).slice(0, 140)}`);
    const started = Date.now();
    while (Date.now() - started < 240000) {
      await sleep(5000);
      const res = await jfetch(`${base}/res.php?key=${encodeURIComponent(cfg.apiKey)}&action=get&id=${create.request}&json=1`).catch(() => null);
      if (res?.status === 1 && res.request) return res.request;
      if (res?.request && res.request !== 'CAPCHA_NOT_READY') throw new Error(`2captcha: ${res.request}`);
    }
    return null;
  },

  async solveCapsolver(cfg, { type, sitekey, pageurl }) {
    if (!cfg.apiKey) return null;
    const base = cfg.baseUrl || 'https://api.capsolver.com';
    const taskType = type === 'hcaptcha' ? 'HCaptchaTaskProxyLess' : 'ReCaptchaV2TaskProxyLess';
    const created = await jfetch(`${base}/createTask`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ clientKey: cfg.apiKey, task: { type: taskType, websiteURL: pageurl, websiteKey: sitekey } }),
    });
    if (!created?.taskId) throw new Error(`capsolver: ${JSON.stringify(created).slice(0, 140)}`);
    const started = Date.now();
    while (Date.now() - started < 240000) {
      await sleep(4000);
      const res = await jfetch(`${base}/getTaskResult`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ clientKey: cfg.apiKey, taskId: created.taskId }),
      }).catch(() => null);
      if (res?.status === 'ready') return res.solution?.gRecaptchaResponse || res.solution?.token || null;
    }
    return null;
  },
};

/* ───────────────────────── إشعار تلغرام ───────────────────────── */

export async function telegramSend(cfg, text) {
  if (!cfg?.telegramToken || !cfg?.chatId) return false;
  const url = `https://api.telegram.org/bot${cfg.telegramToken}/sendMessage`;
  await jfetch(url, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ chat_id: cfg.chatId, text, parse_mode: 'HTML', disable_web_page_preview: true }),
  }, 20000);
  return true;
}

export { sleep };
