// محرّك التنفيذ: إنشاء حسابات / تفاعلات — حقيقي عبر متصفح، أو محاكاة كاملة للاختبار
import fs from 'node:fs';
import { store } from './store.mjs';
import { mail, sms, captcha, telegramSend, sleep } from './providers.mjs';
import { getChromium, launchOptions, proxyFromUrl } from './browser.mjs';

let emit = () => {};
export function setEmitter(fn) {
  emit = fn;
}

const rnd = (n) => Math.floor(Math.random() * n);
const pick = (arr) => arr[rnd(arr.length)];

const USER_BASES = [
  'noor', 'layla', 'sara', 'yara', 'amal', 'jana', 'dana', 'reem', 'lina', 'maya',
  'omar', 'adam', 'zaid', 'kareem', 'yousef', 'tariq', 'faris', 'ali', 'hamza', 'sami',
  'nova', 'aria', 'luna', 'mira', 'rose', 'sky', 'moon', 'star', 'leo', 'max',
];

function usernameFor() {
  const base = pick(USER_BASES);
  const style = rnd(4);
  if (style === 0) return `${base}.${pick(['ig', 'x', 'co', 'hq', 'me'])}${rnd(90) + 10}`;
  if (style === 1) return `_${base}${rnd(9000) + 100}`;
  if (style === 2) return `${base}${base.slice(0, 2)}${rnd(900) + 100}`;
  return `${base}.${pick(['daily', 'world', 'life', 'vibes', 'style'])}`;
}

function passwordFor(len = 14) {
  const chars = 'abcdefghijkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let out = '';
  for (let i = 0; i < len; i++) out += chars[rnd(chars.length)];
  return `${out}!7`;
}

function log(acc, msg, level = 'info') {
  const a = store.logStep(acc.id, msg, level);
  emit('account', a);
}

export function resolveMode(cfg) {
  if (cfg.mode === 'simulate') return 'simulate';
  if (cfg.mode === 'live') return 'live';
  // auto: حقيقي إذا فيه بروكسي أو مفتاح بريد/أرقام، وإلا محاكاة
  const hasProxy = (cfg.proxies || []).some((p) => p && (p.url || p));
  const hasCreds = Boolean(cfg.email?.apiKey || cfg.email?.baseUrl || cfg.sms?.apiKey || cfg.notify?.telegramToken);
  return hasProxy || hasCreds ? 'live' : 'simulate';
}

/* ───────────────────────── الطابور ───────────────────────── */

let active = 0;
const queue = [];

export function enqueue(accountIds) {
  for (const id of accountIds) {
    if (!queue.includes(id)) queue.push(id);
  }
  pump();
}

function pump() {
  const cfg = store.getConfig();
  const limit = Math.max(1, Math.min(8, Number(cfg.concurrency) || 1));
  while (active < limit && queue.length) {
    const id = queue.shift();
    const acc = store.getAccount(id);
    if (!acc) continue;
    active++;
    processAccount(acc)
      .catch(() => {})
      .finally(() => {
        active--;
        emit('stats', store.stats());
        pump();
      });
  }
}

export function queueState() {
  return { active, queued: queue.length };
}

/* ───────────────────────── إعداد الحساب ───────────────────────── */

export function buildAccount(cfg, index, opts = {}) {
  const proxies = (cfg.proxies || []).map((p) => (typeof p === 'string' ? { url: p } : p)).filter((p) => p?.url);
  const proxy = proxies.length && cfg.proxyMode !== 'none' ? proxies[index % proxies.length].url : '';
  let username = opts.username || usernameFor();
  if (!opts.username) {
    const taken = new Set(store.getAccounts().map((a) => a.username));
    for (let guard = 0; guard < 25 && taken.has(username); guard++) username = usernameFor();
    if (taken.has(username)) username = `${username}${rnd(9000) + 1000}`;
  }
  const creds = {
    username,
    password: passwordFor(Number(cfg.passwordLength) || 14),
    email: '',
    phone: '',
    proxy,
    country: opts.country || '',
    verify: opts.verify || cfg.verify || 'email',
  };
  return {
    id: `acc_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`,
    username: creds.username,
    password: creds.password,
    email: creds.email,
    phone: '',
    proxy: creds.proxy,
    country: creds.country,
    verify: creds.verify,
    status: 'queued',
    step: 'في الطابور',
    steps: [{ t: Date.now(), msg: 'تمت إضافة الحساب إلى الطابور', level: 'info' }],
    createdAt: Date.now(),
    mode: resolveMode(cfg),
  };
}

/* ───────────────────────── تنفيذ حساب ───────────────────────── */

async function processAccount(acc) {
  const cfg = store.getConfig();
  const mode = resolveMode(cfg);
  store.updateAccount(acc.id, { status: 'running', mode, startedAt: Date.now() });
  emit('account', store.getAccount(acc.id));
  emit('stats', store.stats());

  try {
    if (mode === 'simulate') await runSimulated(acc, cfg);
    else await runLive(acc, cfg);
  } catch (e) {
    const msg = (e && e.message ? e.message : String(e)).slice(0, 240);
    log(acc, `توقف: ${msg}`, 'err');
    store.updateAccount(acc.id, { status: 'failed', error: msg, finishedAt: Date.now() });
    emit('account', store.getAccount(acc.id));
  }
}

/* ── وضع المحاكاة: خطوات واقعية بنفس التدفق، بدون شبكة ── */

async function runSimulated(acc, cfg) {
  const steps = [
    ['تجهيز بصمة المتصفح والبروكسي', 700],
    [`فتح صفحة تسجيل إنستقرام${acc.proxy ? ' عبر البروكسي' : ''}`, 900],
    ['توليد بيانات الحساب (اسم/كلمة مرور)', 600],
    [acc.verify === 'email' ? 'إنشاء بريد مؤقت للتحقق' : 'طلب رقم تحقق من المزوّد', 1100],
    ['تعبئة نموذج التسجيل وإرساله', 1000],
    ['انتظار كود التحقق', 1600],
    ['إدخال الكود وتأكيد الحساب', 900],
    ['حفظ الجلسة (الكوكيز)', 600],
  ];
  for (const [msg, wait] of steps) {
    await sleep(wait);
    log(acc, msg);
  }
  store.updateAccount(acc.id, {
    email: acc.verify === 'email' ? `demo_${acc.username}@mail.tm` : '',
    phone: acc.verify === 'sms' ? `+1 555 ${rnd(900) + 100} ${rnd(9000) + 1000}` : '',
    status: 'success',
    finishedAt: Date.now(),
  });
  log(acc, 'تم إنشاء الحساب بنجاح (محاكاة)', 'ok');
  emit('account', store.getAccount(acc.id));

  const text = `✅ <b>حساب جديد جاهز</b>\n👤 ${acc.username}\n🔑 ${acc.password}\n📧 ${store.getAccount(acc.id).email || '—'}`;
  if (cfg.notify?.telegramToken && cfg.notify?.chatId) {
    try {
      await telegramSend(cfg.notify, text);
      store.updateAccount(acc.id, { status: 'notified' });
      log(acc, 'تم إرسال بيانات الحساب إلى تلغرام', 'ok');
      emit('account', store.getAccount(acc.id));
    } catch (e) {
      log(acc, `تعذّر إشعار تلغرام: ${String(e.message || e).slice(0, 120)}`, 'warn');
    }
  }
}

/* ── الوضع الحقيقي ── */

const SEL = {
  email: ['input[name="email"]', 'input[name="emailOrPhone"]', 'input[aria-label*="Email" i]', 'input[type="text"]'],
  password: ['input[name="pass"]', 'input[type="password"]', 'input[aria-label*="Password" i]'],
  username: ['input[name="username"]', 'input[aria-label*="Username" i]', 'input[aria-label*="user name" i]'],
  submit: ['button[type="submit"]', 'button:has-text("Sign up")', 'button:has-text("Next")', 'div[role="button"]:has-text("Sign up")'],
  month: ['select[title="Month"]', 'select[aria-label*="Month" i]'],
  day: ['select[title="Day"]', 'select[aria-label*="Day" i]'],
  year: ['select[title="Year"]', 'select[aria-label*="Year" i]'],
  code: ['input[name="email_confirmation_code"]', 'input[aria-label*="confirmation code" i]', 'input[name="confirmationCode"]', 'input[inputmode="numeric"]'],
};

async function firstVisible(page, selectors, timeout = 6000) {
  const until = Date.now() + timeout;
  while (Date.now() < until) {
    for (const s of selectors) {
      const el = await page.$(s).catch(() => null);
      if (el && (await el.isVisible().catch(() => false))) return el;
    }
    await sleep(250);
  }
  return null;
}

async function detectCaptcha(page) {
  const frames = page.frames();
  for (const f of frames) {
    const u = f.url() || '';
    if (u.includes('hcaptcha')) return { type: 'hcaptcha', frame: f, url: u };
    if (u.includes('recaptcha')) return { type: 'recaptcha', frame: f, url: u };
    if (u.includes('arkoselabs') || u.includes('funcaptcha')) return { type: 'arkose', frame: f, url: u };
  }
  const html = (await page.content().catch(() => '')).slice(0, 400000);
  if (/hcaptcha/i.test(html)) return { type: 'hcaptcha' };
  if (/recaptcha/i.test(html)) return { type: 'recaptcha' };
  if (/arkose|funcaptcha/i.test(html)) return { type: 'arkose' };
  return null;
}

async function pageHasPasswordError(page) {
  const txt = await page.locator('body').innerText().catch(() => '');
  return /(couldn't create|try again|invalid|not available|taken|go back|something went wrong)/i.test(txt);
}

async function getSitekey(page, type) {
  const attr = type === 'hcaptcha' ? 'data-sitekey' : 'data-sitekey';
  const el = await page.$(`[${attr}]`).catch(() => null);
  if (el) return el.getAttribute(attr).catch(() => null);
  const html = await page.content().catch(() => '');
  const m = html.match(/data-sitekey="([^"]+)"/) || html.match(/sitekey["']?\s*[:=]\s*["']([^"']+)["']/);
  return m ? m[1] : null;
}

async function serveCaptcha(acc, cfg, page, cap) {
  if (!cap) return true;
  if (cap.type === 'arkose') {
    log(acc, 'ظهر تحقق Arkose (شديد) — يحتاج متصفح مرئي/يدوي', 'warn');
    throw new Error('تحقق Arkose — شغّل headless=false وسجّل الحل يدوياً');
  }
  if (!cfg.captcha?.apiKey) {
    log(acc, 'ظهر تحقق (كابتشا) — أضف مفتاح محلل الكابتشا من الإعدادات', 'warn');
    throw new Error('كابتشا بدون محلل');
  }
  log(acc, `محاولة حل كابتشا (${cap.type}) عبر ${cfg.captcha.provider}`, 'warn');
  const sitekey = await getSitekey(page, cap.type);
  if (!sitekey) throw new Error('لم أستخرج مفتاح الكابتشا من الصفحة');
  const url = page.url();
  const token = cfg.captcha.provider === 'capsolver'
    ? await captcha.solveCapsolver(cfg.captcha, { type: cap.type, sitekey, pageurl: url })
    : await captcha.solve2captcha(cfg.captcha, { type: cap.type, sitekey, pageurl: url });
  if (!token) throw new Error('فشل حل الكابتشا');
  await page.evaluate(({ token, type }) => {
    const names = type === 'hcaptcha'
      ? ['h-captcha-response', 'g-recaptcha-response']
      : ['g-recaptcha-response'];
    for (const n of names) {
      let ta = document.querySelector(`textarea[name="${n}"]`);
      if (!ta) {
        ta = document.createElement('textarea');
        ta.name = n;
        ta.style.display = 'none';
        document.body.appendChild(ta);
      }
      ta.value = token;
    }
    document.querySelectorAll('form').forEach((f) => f.dispatchEvent(new Event('submit', { bubbles: true })));
  }, { token, type: cap.type }).catch(() => {});
  log(acc, 'تم حقن رمز الكابتشا', 'ok');
  return true;
}

async function runLive(acc, cfg) {
  const chromium = await getChromium();
  const proxy = proxyFromUrl(acc.proxy);

  log(acc, 'تشغيل المتصفح' + (proxy ? ' مع بروكسي مخصص' : ' (بدون بروكسي)'));
  const browser = await chromium.launch(launchOptions(cfg));

  let mailbox = null;
  try {
    const context = await browser.newContext({
      proxy,
      locale: cfg.browserLocale || 'en-US',
      viewport: { width: 1280, height: 900 },
      userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
    });
    await context.addInitScript(() => {
      Object.defineProperty(navigator, 'webdriver', { get: () => undefined });
      Object.defineProperty(navigator, 'languages', { get: () => ['en-US', 'en'] });
      Object.defineProperty(navigator, 'plugins', { get: () => [1, 2, 3, 4, 5] });
      window.chrome = window.chrome || { runtime: {} };
    });

    if (acc.verify === 'email') {
      log(acc, 'تجهيز بريد للتحقق');
      if (cfg.email?.provider === 'mailtm') {
        mailbox = await mail.mailtmCreate();
        acc.email = mailbox.address;
        store.updateAccount(acc.id, { email: mailbox.address });
        emit('account', store.getAccount(acc.id));
        log(acc, `البريد جاهز: ${mailbox.address}`);
      } else if (cfg.email?.baseUrl) {
        mailbox = { address: cfg.email.address || '', provider: 'generic' };
        log(acc, 'استخدام مزوّد البريد المضبوط في الإعدادات');
      } else {
        throw new Error('لا يوجد مزوّد بريد مضبوط (الإعدادات → البريد)');
      }
    }

    const page = await context.newPage();
    page.setDefaultTimeout(25000);
    log(acc, 'فتح صفحة التسجيل');
    await page.goto('https://www.instagram.com/accounts/emailsignup/', { waitUntil: 'domcontentloaded', timeout: 60000 });
    await sleep(2500 + rnd(2000));

    const cap = await detectCaptcha(page);
    if (cap) await serveCaptcha(acc, cfg, page, cap);

    log(acc, 'تعبئة بيانات الحساب');
    const emailEl = await firstVisible(page, SEL.email, 15000);
    if (!emailEl) throw new Error('لم أجد حقل البريد/الهاتف — قد تكون الصفحة تغيّرت');
    await emailEl.click();
    await emailEl.type(acc.verify === 'email' ? mailbox.address : acc.phone || '', { delay: 40 + rnd(60) });
    await sleep(600 + rnd(700));

    const passEl = await firstVisible(page, SEL.password, 8000);
    if (passEl) {
      await passEl.click();
      await passEl.type(acc.password, { delay: 50 + rnd(80) });
    }
    await sleep(700 + rnd(600));

    const userEl = await firstVisible(page, SEL.username, 6000);
    if (userEl) {
      await userEl.click();
      await page.keyboard.press('Control+A').catch(() => {});
      await userEl.type(acc.username, { delay: 45 + rnd(70) });
    }
    await sleep(900 + rnd(900));

    if (acc.verify === 'sms' && cfg.sms?.apiKey) {
      log(acc, 'شراء رقم تحقق من المزوّد');
      const order = cfg.sms.provider === 'sms-activate' ? await sms.buySmsActivate(cfg.sms) : await sms.buy5sim(cfg.sms);
      acc.phone = order.phone;
      acc._order = order;
      store.updateAccount(acc.id, { phone: order.phone });
      emit('account', store.getAccount(acc.id));
      log(acc, `الرقم جاهز: ${order.phone}`);
    }

    log(acc, 'إرسال نموذج التسجيل');
    const submit = await firstVisible(page, SEL.submit, 10000);
    if (!submit) throw new Error('لم أجد زر التسجيل');
    await submit.click();
    await sleep(4000 + rnd(2000));

    const cap2 = await detectCaptcha(page);
    if (cap2) await serveCaptcha(acc, cfg, page, cap2);

    // تاريخ الميلاد إن ظهر
    const mSel = await firstVisible(page, SEL.month, 4000);
    if (mSel) {
      log(acc, 'اختيار تاريخ الميلاد');
      await page.selectOption(SEL.month[0], String(1 + rnd(12))).catch(() => {});
      await page.selectOption(SEL.day[0], String(1 + rnd(27))).catch(() => {});
      await page.selectOption(SEL.year[0], String(1988 + rnd(12))).catch(() => {});
      const next = await firstVisible(page, SEL.submit, 4000);
      if (next) await next.click().catch(() => {});
      await sleep(3000 + rnd(1500));
    }

    log(acc, 'انتظار كود التحقق');
    let code = null;
    if (acc.verify === 'email' && mailbox) {
      code = cfg.email?.provider === 'mailtm'
        ? await mail.mailtmWaitCode(mailbox, cfg.email?.codeRegex, 180000, (s) => {
            if (s % 30 === 0) log(acc, `بانتظار البريد… ${s} ثانية`);
          })
        : await mail.genericWaitCode(cfg.email, mailbox, 180000);
    } else if (acc.verify === 'sms' && acc._order) {
      code = cfg.sms.provider === 'sms-activate'
        ? await sms.waitSmsActivate(cfg.sms, acc._order, 300000)
        : await sms.wait5sim(cfg.sms, acc._order, 300000);
    }
    if (!code) throw new Error('لم يصل كود التحقق');
    log(acc, `وصل الكود: ${code}`, 'ok');

    const codeEl = await firstVisible(page, SEL.code, 15000);
    if (codeEl) {
      await codeEl.click();
      await codeEl.type(code, { delay: 80 });
      const confirm = await firstVisible(page, SEL.submit, 6000);
      if (confirm) await confirm.click();
      await sleep(6000 + rnd(3000));
    }

    const url = page.url();
    const bodyTxt = await page.locator('body').innerText().catch(() => '');
    const ok = /instagram\.com\/(?!accounts\/emailsignup)/.test(url) || /(welcome|you're all set|تم)/i.test(bodyTxt);
    if (!ok && (await pageHasPasswordError(page))) {
      throw new Error('إنستقرام رفض التسجيل (البروكسي/البصمة)');
    }

    await context.storageState({ path: store.sessionPath(acc.id) }).catch(() => {});
    store.updateAccount(acc.id, { status: 'success', finishedAt: Date.now() });
    log(acc, 'تم إنشاء الحساب وحفظ الجلسة', 'ok');
    emit('account', store.getAccount(acc.id));

    try {
      await telegramSend(cfg.notify, `✅ <b>حساب جديد</b>\n👤 ${acc.username}\n🔑 ${acc.password}\n📧 ${acc.email || acc.phone}`);
      store.updateAccount(acc.id, { status: 'notified' });
      log(acc, 'تم إشعار تلغرام', 'ok');
    } catch (e) {
      log(acc, `تعذّر إشعار تلغرام: ${String(e.message || e).slice(0, 120)}`, 'warn');
    }
  } finally {
    await browser.close().catch(() => {});
    if (acc._order?.provider === '5sim') sms.finish5sim(cfg.sms, acc._order).catch(() => {});
  }
}

/* ───────────────────────── التفاعلات (إعجاب/متابعة) ───────────────────────── */

export function buildEngagement(cfg, body) {
  return {
    id: `eng_${Date.now().toString(36)}`,
    postUrl: body.postUrl || '',
    action: body.action || 'like',
    target: Math.max(1, Math.min(200, Number(body.count) || 1)),
    delayMs: Math.max(1500, Number(body.delayMs) || 8000),
    status: 'running',
    done: 0,
    failed: 0,
    items: [],
    createdAt: Date.now(),
    mode: resolveMode(cfg),
  };
}

export async function runEngagement(jobId) {
  const job = store.getEngagements().find((e) => e.id === jobId);
  if (!job) return;
  const cfg = store.getConfig();
  const pool = store.getAccounts().filter(
    (a) => ['success', 'notified'].includes(a.status) && (job.mode === 'simulate' || store.hasSession(a.id)),
  );
  const chosen = pool.slice(0, job.target);

  if (!chosen.length) {
    store.updateEngagement(jobId, {
      status: 'failed',
      items: [{ accountId: '-', username: '-', status: 'failed', msg: 'لا توجد حسابات بجلسات محفوظة — أنشئ حسابات أولاً' }],
    });
    emit('engagement', store.getEngagements().find((e) => e.id === jobId));
    return;
  }

  for (const acc of chosen) {
    const item = { accountId: acc.id, username: acc.username, status: 'running', msg: '' };
    const j = store.getEngagements().find((e) => e.id === jobId);
    j.items.push(item);
    item.index = j.items.length - 1;
    store.updateEngagement(jobId, j);
    emit('engagement', store.getEngagements().find((e) => e.id === jobId));

    try {
      if (job.mode === 'simulate') {
        await sleep(900 + rnd(1200));
        item.status = 'success';
        item.msg = job.action === 'like' ? 'تم الإعجاب (محاكاة)' : job.action === 'follow' ? 'تمت المتابعة (محاكاة)' : 'تم الحفظ (محاكاة)';
      } else {
        await doEngageLive(acc, job, cfg, (m) => {
          item.msg = m;
        });
        item.status = 'success';
      }
      j.done++;
    } catch (e) {
      item.status = 'failed';
      item.msg = String(e.message || e).slice(0, 160);
      j.failed++;
    }
    store.updateEngagement(jobId, j);
    emit('engagement', store.getEngagements().find((e) => e.id === jobId));
    await sleep(job.delayMs);
  }
}

async function doEngageLive(acc, job, cfg, note) {
  const chromium = await getChromium();
  const proxy = proxyFromUrl(acc.proxy);
  const browser = await chromium.launch(launchOptions(cfg, { args: ['--no-sandbox', '--disable-dev-shm-usage'] }));
  try {
    const context = await browser.newContext({
      storageState: store.sessionPath(acc.id),
      locale: 'en-US',
      userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
      proxy,
    });
    const page = await context.newPage();
    note('فتح المنشور');
    await page.goto(job.postUrl, { waitUntil: 'domcontentloaded', timeout: 60000 });
    await sleep(2500 + rnd(2500));

    if (job.action === 'like') {
      const like = page.locator('[aria-label="Like"], [aria-label="أعجبني"]').first();
      if (await like.count()) { await like.click(); note('تم الإعجاب'); }
      else {
        const heart = page.locator('svg[aria-label="Like"]').first();
        if (await heart.count()) { await heart.click(); note('تم الإعجاب'); }
        else throw new Error('زر الإعجاب غير ظاهر');
      }
    } else if (job.action === 'follow') {
      const follow = page.locator('button:has-text("Follow"), button:has-text("متابعة")').first();
      if (!(await follow.count())) throw new Error('زر المتابعة غير ظاهر');
      await follow.click();
      note('تمت المتابعة');
    } else {
      const save = page.locator('[aria-label="Save"], [aria-label="حفظ"]').first();
      if (!(await save.count())) throw new Error('زر الحفظ غير ظاهر');
      await save.click();
      note('تم الحفظ');
    }
    await sleep(1500 + rnd(1200));
  } finally {
    await browser.close().catch(() => {});
  }
}
