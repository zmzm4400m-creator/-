// تحميل محرّك المتصفح بمرونة: يشتغل مع حزمة playwright أو playwright-core
// ويدعم أيضاً التثبيت المحلي داخل مجلد المشروع أو العام (npm i -g)
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const CANDIDATES = ['playwright', 'playwright-core', '@playwright/test'];

let cached = null;

export async function getChromium() {
  if (cached) return cached;
  const errors = [];
  for (const name of CANDIDATES) {
    try {
      const mod = await import(name);
      const chromium = mod.chromium || mod.default?.chromium;
      if (chromium) {
        cached = chromium;
        return chromium;
      }
    } catch (e) {
      errors.push(`${name}: ${String(e.message || e).slice(0, 80)}`);
    }
  }
  throw new Error(
    'محرّك المتصفح غير مثبت — نفّذ: npm install playwright && npx playwright install chromium',
  );
}

// مسار المتصفح: من الإعدادات أو المسار الافتراضي للحزمة
export function launchOptions(cfg = {}, extra = {}) {
  const opts = {
    headless: cfg.headless !== false,
    args: ['--no-sandbox', '--disable-dev-shm-usage', '--disable-blink-features=AutomationControlled'],
    ...extra,
  };
  if (cfg.chromiumPath) opts.executablePath = cfg.chromiumPath;
  return opts;
}

export function proxyFromUrl(raw) {
  if (!raw) return undefined;
  let s = String(raw).trim();
  if (!s) return undefined;
  if (!/^https?:\/\//i.test(s)) s = `http://${s}`;
  const m = s.match(/^https?:\/\/(?:([^:@/]+):([^@/]*)@)?([^/]+)$/i);
  if (!m) return { server: s };
  const [, user, pass, host] = m;
  const out = { server: `http://${host}` };
  if (user) {
    out.username = decodeURIComponent(user);
    out.password = decodeURIComponent(pass || '');
  }
  return out;
}
