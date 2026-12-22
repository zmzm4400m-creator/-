import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(process.cwd());
const DATA_DIR = path.join(ROOT, 'data');
const SESSIONS_DIR = path.join(DATA_DIR, 'sessions');

for (const d of [DATA_DIR, SESSIONS_DIR]) {
  if (!fs.existsSync(d)) fs.mkdirSync(d, { recursive: true });
}

const DEFAULT_CONFIG = {
  mode: 'auto', // auto | simulate | live
  concurrency: 2,
  headless: true,
  chromiumPath: '',
  browserLocale: 'en-US',
  proxyMode: 'perAccount', // perAccount | single | none
  proxies: [], // [{ url, label }]
  passwordLength: 14,
  verify: 'email', // email | sms
  sms: {
    provider: '5sim', // 5sim | sms-activate
    apiKey: '',
    baseUrl: '',
    country: 'russia',
    operator: 'any',
    service: 'instagram',
  },
  email: {
    provider: 'mailtm', // mailtm | generic
    apiKey: '',
    baseUrl: '',
    domain: '',
    codeRegex: '(\\d{6})',
  },
  captcha: {
    provider: '2captcha', // 2captcha | capsolver | none
    apiKey: '',
    baseUrl: '',
  },
  notify: {
    telegramToken: '',
    chatId: '',
  },
  limits: {
    actionDelayMs: 8000,
    maxFailStreak: 4,
  },
};

function readJson(file, fallback) {
  try {
    if (!fs.existsSync(file)) return fallback;
    const raw = fs.readFileSync(file, 'utf8');
    return raw.trim() ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

function writeJson(file, value) {
  const tmp = `${file}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(value, null, 2));
  fs.renameSync(tmp, file);
}

function deepMerge(base, patch) {
  if (Array.isArray(patch)) return patch.slice();
  if (patch === null || typeof patch !== 'object') return patch === undefined ? base : patch;
  const out = { ...(base && typeof base === 'object' ? base : {}) };
  for (const [k, v] of Object.entries(patch)) {
    out[k] = v && typeof v === 'object' && !Array.isArray(v) ? deepMerge(out[k] ?? {}, v) : v;
  }
  return out;
}

const configFile = path.join(DATA_DIR, 'config.json');
const accountsFile = path.join(DATA_DIR, 'accounts.json');
const engageFile = path.join(DATA_DIR, 'engagements.json');

let config = deepMerge(DEFAULT_CONFIG, readJson(configFile, {}));
let accounts = readJson(accountsFile, []);
let engagements = readJson(engageFile, []);

// أي حساب كان "قيد التنفيذ" عند إعادة التشغيل يعتبر متوقف
for (const a of accounts) {
  if (a.status === 'running' || a.status === 'queued') {
    a.status = 'failed';
    a.error = 'توقف السيرفر أثناء التنفيذ';
    a.steps = [...(a.steps || []), { t: Date.now(), msg: 'توقف السيرفر أثناء التنفيذ', level: 'err' }];
  }
}
for (const e of engagements) {
  if (e.status === 'running') e.status = 'stopped';
}

export const store = {
  getConfig() {
    return config;
  },
  saveConfig(patch) {
    config = deepMerge(config, patch || {});
    writeJson(configFile, config);
    return config;
  },
  getAccounts() {
    return accounts;
  },
  getAccount(id) {
    return accounts.find((a) => a.id === id);
  },
  addAccount(acc) {
    accounts.unshift(acc);
    if (accounts.length > 500) accounts = accounts.slice(0, 500);
    this.persistAccounts();
    return acc;
  },
  updateAccount(id, patch) {
    const a = this.getAccount(id);
    if (!a) return null;
    Object.assign(a, patch);
    this.persistAccounts();
    return a;
  },
  logStep(id, msg, level = 'info') {
    const a = this.getAccount(id);
    if (!a) return null;
    a.steps.push({ t: Date.now(), msg, level });
    if (a.steps.length > 200) a.steps = a.steps.slice(-200);
    a.step = msg;
    this.persistAccounts();
    return a;
  },
  persistAccounts() {
    writeJson(accountsFile, accounts);
  },
  clearAccounts() {
    accounts = [];
    this.persistAccounts();
    try {
      for (const f of fs.readdirSync(SESSIONS_DIR)) fs.unlinkSync(path.join(SESSIONS_DIR, f));
    } catch {}
  },
  removeAccount(id) {
    accounts = accounts.filter((a) => a.id !== id);
    this.persistAccounts();
    const s = path.join(SESSIONS_DIR, `${id}.json`);
    try { if (fs.existsSync(s)) fs.unlinkSync(s); } catch {}
  },
  getEngagements() {
    return engagements;
  },
  addEngagement(e) {
    engagements.unshift(e);
    engagements = engagements.slice(0, 40);
    writeJson(engageFile, engagements);
    return e;
  },
  updateEngagement(id, patch) {
    const e = engagements.find((x) => x.id === id);
    if (!e) return null;
    Object.assign(e, patch);
    writeJson(engageFile, engagements);
    return e;
  },
  sessionPath(id) {
    return path.join(SESSIONS_DIR, `${id}.json`);
  },
  hasSession(id) {
    return fs.existsSync(this.sessionPath(id));
  },
  stats() {
    const s = { total: accounts.length, success: 0, failed: 0, running: 0, notified: 0, queued: 0 };
    for (const a of accounts) {
      if (a.status === 'success') s.success++;
      else if (a.status === 'notified') { s.success++; s.notified++; }
      else if (a.status === 'failed') s.failed++;
      else if (a.status === 'running') s.running++;
      else if (a.status === 'queued') { s.running++; s.queued++; }
    }
    return s;
  },
};
