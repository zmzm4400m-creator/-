// طبقة الاتصال بالسيرفر — لو ما فيه سيرفر (نسخة عرض ستاتيك) نرجع null ونشتغل بوضع المحاكاة
const API = '/api';

async function req(path, opts = {}) {
  const res = await fetch(`${API}${path}`, {
    headers: { 'content-type': 'application/json' },
    ...opts,
  });
  // استضافة ستاتيك بلا سيرفر: الرد يكون HTML وليس JSON → نعتبرها «بلا سيرفر»
  const ct = (res.headers.get('content-type') || '').toLowerCase();
  if (!ct.includes('application/json')) throw new Error('no-backend');
  const data = await res.json().catch(() => null);
  if (!res.ok) throw new Error(data?.error || `HTTP ${res.status}`);
  if (!data || typeof data !== 'object') throw new Error('no-backend');
  return data;
}

export const api = {
  health: () => req('/health'),
  state: async () => {
    const d = await req('/state');
    if (!Array.isArray(d.accounts)) throw new Error('no-backend');
    return d;
  },
  saveConfig: (config) => req('/config', { method: 'POST', body: JSON.stringify(config) }),
  batch: (body) => req('/batch', { method: 'POST', body: JSON.stringify(body) }),
  retry: (id) => req(`/accounts/${id}/retry`, { method: 'POST' }),
  remove: (id) => req(`/accounts/${id}`, { method: 'DELETE' }),
  clear: () => req('/accounts/clear', { method: 'POST' }),
  engage: (body) => req('/engage', { method: 'POST', body: JSON.stringify(body) }),
  test: (kind) => req(`/test/${kind}`, { method: 'POST' }),
};

export function openStream(onEvent, onDead) {
  if (typeof EventSource === 'undefined') return null;
  let es;
  try {
    es = new EventSource(`${API}/stream`);
  } catch {
    onDead?.();
    return null;
  }
  es.onmessage = (e) => {
    try {
      const data = JSON.parse(e.data);
      onEvent(data);
    } catch {}
  };
  es.onerror = () => {
    // في النسخة الستاتيك يموت الاتصال مباشرة → نعلن وضع العرض
    onDead?.();
    es.close();
  };
  return es;
}
