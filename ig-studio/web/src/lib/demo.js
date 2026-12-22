// محرّك محاكاة للواجهة (يشتغل لما ما فيه سيرفر — نسخة العرض الستاتيك)
// يعرض نفس التدفق والخطوات والإحصائيات بدون أي اتصال حقيقي.

const FIRST = ['noor', 'layla', 'sara', 'yara', 'amal', 'jana', 'dana', 'reem', 'lina', 'maya', 'omar', 'adam', 'zaid', 'kareem'];
const LAST = ['ig', 'x', 'co', 'hq', 'me', 'daily', 'vibes', 'style', 'world'];

const rnd = (n) => Math.floor(Math.random() * n);
const pick = (a) => a[rnd(a.length)];

const FLOW = [
  'تجهيز بصمة المتصفح والبروكسي',
  'فتح صفحة تسجيل إنستقرام',
  'توليد بيانات الحساب (اسم/كلمة مرور)',
  'إنشاء بريد مؤقت للتحقق',
  'تعبئة نموذج التسجيل وإرساله',
  'انتظار كود التحقق',
  'إدخال الكود وتأكيد الحساب',
  'حفظ الجلسة (الكوكيز)',
];

const DEMO_CONFIG = {
  mode: 'simulate',
  concurrency: 2,
  headless: true,
  chromiumPath: '',
  proxyMode: 'perAccount',
  proxies: [],
  passwordLength: 14,
  verify: 'email',
  sms: { provider: '5sim', apiKey: '', country: 'russia', service: 'instagram' },
  email: { provider: 'mailtm', apiKey: '', baseUrl: '', domain: '', codeRegex: '(\\d{6})' },
  captcha: { provider: '2captcha', apiKey: '' },
  notify: { telegramToken: '', chatId: '' },
  limits: { actionDelayMs: 8000, maxFailStreak: 4 },
};

function mkAccount(i, status = 'success') {
  const u = `${pick(FIRST)}.${pick(LAST)}${rnd(90) + 10}`;
  return {
    id: `demo_${Math.random().toString(36).slice(2, 9)}`,
    username: u,
    password: `Px${Math.random().toString(36).slice(2, 10)}!7`,
    email: status === 'success' || status === 'notified' ? `${u}@mail.tm` : '',
    phone: '',
    proxy: i % 3 === 0 ? 'http://45.132.xx.xx:8000' : '',
    country: pick(['SA', 'AE', 'EG', 'MA', 'KW', 'QA']),
    verify: i % 5 === 0 ? 'sms' : 'email',
    status,
    mode: 'simulate',
    step: '',
    steps: [],
    createdAt: Date.now() - i * 1000 * 60 * 7,
  };
}

function seed() {
  const list = [];
  for (let i = 0; i < 11; i++) {
    const a = mkAccount(i);
    const r = i % 7;
    if (r === 0) {
      a.status = 'failed';
      a.error = 'كابتشا بدون محلل';
      a.steps = FLOW.slice(0, 4).map((m, k) => ({ t: Date.now() - (10 - k) * 6000, msg: m, level: 'info' }));
      a.steps.push({ t: Date.now(), msg: 'توقف: ظهر تحقق (كابتشا) — أضف مفتاح المحلل', level: 'err' });
      a.step = a.steps.at(-1).msg;
    } else if (r === 1 || r === 2) {
      a.status = 'running';
      a.steps = FLOW.slice(0, 3 + (i % 3)).map((m, k) => ({ t: Date.now() - (8 - k) * 4000, msg: m, level: 'info' }));
      a.step = a.steps.at(-1).msg;
      a.progress = a.steps.length;
    } else {
      a.steps = FLOW.map((m, k) => ({ t: Date.now() - (9 - k) * 5000, msg: m, level: 'info' }));
      a.steps.push({ t: Date.now(), msg: 'تم إنشاء الحساب بنجاح', level: 'ok' });
      if (i % 3 === 0) {
        a.status = 'notified';
        a.steps.push({ t: Date.now(), msg: 'تم إرسال البيانات إلى تلغرام', level: 'ok' });
      }
      a.step = a.steps.at(-1).msg;
    }
    list.push(a);
  }
  return list;
}

function statsOf(accounts) {
  const s = { total: accounts.length, success: 0, failed: 0, running: 0, notified: 0, queued: 0 };
  for (const a of accounts) {
    if (a.status === 'success') s.success++;
    else if (a.status === 'notified') { s.success++; s.notified++; }
    else if (a.status === 'failed') s.failed++;
    else if (a.status === 'running') s.running++;
    else if (a.status === 'queued') { s.running++; s.queued++; }
  }
  return s;
}

export function createDemoEngine(onUpdate) {
  let accounts = seed();
  let engagements = [];
  let config = { ...DEMO_CONFIG };
  let toast = null;

  const emit = () => {
    onUpdate({
      config,
      accounts: [...accounts],
      stats: statsOf(accounts),
      engagements: [...engagements],
      mode: 'simulate',
      demo: true,
      queue: { active: accounts.filter((a) => a.status === 'running').length, queued: accounts.filter((a) => a.status === 'queued').length },
      sessions: accounts.filter((a) => ['success', 'notified'].includes(a.status)).length,
      toast,
    });
    toast = null;
  };

  const timer = setInterval(() => {
    let changed = false;
    for (const a of accounts) {
      if (a.status === 'queued') {
        a.status = 'running';
        changed = true;
      } else if (a.status === 'running') {
        const idx = a.steps.length;
        if (idx < FLOW.length) {
          a.steps.push({ t: Date.now(), msg: FLOW[idx], level: 'info' });
          a.step = FLOW[idx];
          changed = true;
        } else {
          a.status = Math.random() < 0.85 ? 'success' : 'failed';
          if (a.status === 'failed') a.error = 'رفض إنستقرام (بروكسي ضعيف)';
          a.steps.push(
            a.status === 'success'
              ? { t: Date.now(), msg: 'تم إنشاء الحساب بنجاح', level: 'ok' }
              : { t: Date.now(), msg: 'فشل: رفض إنستقرام (بروكسي ضعيف)', level: 'err' }
          );
          a.step = a.steps.at(-1).msg;
          changed = true;
        }
      }
    }
    for (const job of engagements) {
      if (job.status !== 'running') continue;
      if (job.done + job.failed >= job.target) {
        job.status = 'success';
        changed = true;
        continue;
      }
      if (Math.random() < 0.6) {
        const n = job.done + job.failed;
        job.items.push({
          accountId: `demo_${n}`,
          username: accounts[n % accounts.length]?.username || `user${n}`,
          status: Math.random() < 0.9 ? 'success' : 'failed',
          msg: Math.random() < 0.9 ? 'تم التنفيذ' : 'الجلسة منتهية',
        });
        job.done++;
        changed = true;
      }
    }
    if (changed) emit();
  }, 1700);

  emit();

  return {
    stop: () => clearInterval(timer),
    state: () => ({
      config,
      accounts: [...accounts],
      stats: statsOf(accounts),
      engagements: [...engagements],
      mode: 'simulate',
      demo: true,
    }),
    async saveConfig(patch) {
      config = { ...config, ...patch };
      toast = { kind: 'info', text: 'وضع العرض: المفاتيح تُحفظ على سيرفرك بعد التثبيت — هنا للمعاينة فقط' };
      emit();
    },
    async batch({ count = 3, country = 'SA', verify = 'email' }) {
      for (let i = 0; i < count; i++) {
        const a = mkAccount(accounts.length + 1, 'queued');
        a.country = country;
        a.verify = verify;
        a.steps = [{ t: Date.now(), msg: 'تمت إضافة الحساب إلى الطابور', level: 'info' }];
        a.step = 'في الطابور';
        a.createdAt = Date.now();
        accounts.unshift(a);
      }
      toast = { kind: 'ok', text: `تمت إضافة ${count} حساب إلى الطابور (محاكاة)` };
      emit();
    },
    async retry(id) {
      const a = accounts.find((x) => x.id === id);
      if (!a) return;
      a.status = 'queued';
      a.steps = [{ t: Date.now(), msg: 'إعادة محاولة', level: 'info' }];
      a.step = 'في الطابور';
      toast = { kind: 'info', text: 'أُعيدت المحاولة (محاكاة)' };
      emit();
    },
    async remove(id) {
      accounts = accounts.filter((a) => a.id !== id);
      emit();
    },
    async clear() {
      accounts = [];
      emit();
    },
    async engage(body) {
      const job = {
        id: `demo_eng_${Math.random().toString(36).slice(2, 8)}`,
        postUrl: body.postUrl,
        action: body.action,
        target: Number(body.count) || 10,
        status: 'running',
        done: 0,
        failed: 0,
        items: [],
        createdAt: Date.now(),
      };
      engagements.unshift(job);
      toast = { kind: 'ok', text: `بدأ التفاعل على ${job.target} حساب (محاكاة)` };
      emit();
      return job;
    },
    async test(kind) {
      toast = { kind: 'info', text: 'الاختبار الحقيقي يتم على سيرفرك بعد التثبيت' };
      emit();
      return { ok: false, message: 'وضع العرض' };
    },
  };
}
