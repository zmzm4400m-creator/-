import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  LayoutDashboard, Rocket, Zap, Settings as SettingsIcon, Instagram, Wifi, WifiOff,
  Sparkles, RefreshCw, Info, FlaskConical,
} from 'lucide-react';
import { api, openStream } from './lib/api.js';
import { createDemoEngine } from './lib/demo.js';
import Stats from './components/Stats.jsx';
import Accounts from './components/Accounts.jsx';
import CreatePanel from './components/CreatePanel.jsx';
import EngagePanel from './components/EngagePanel.jsx';
import SettingsPanel from './components/SettingsPanel.jsx';

const TABS = [
  { k: 'dash', label: 'لوحة التحكم', icon: LayoutDashboard },
  { k: 'create', label: 'إنشاء حسابات', icon: Rocket },
  { k: 'engage', label: 'إنشاء تفاعلات', icon: Zap },
  { k: 'settings', label: 'الإعدادات', icon: SettingsIcon },
];

function recompute(accounts) {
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

const EMPTY = {
  config: { proxies: [], email: {}, sms: {}, captcha: {}, notify: {} },
  accounts: [],
  stats: { total: 0, success: 0, failed: 0, running: 0, notified: 0, queued: 0 },
  engagements: [],
  queue: { active: 0, queued: 0 },
  sessions: 0,
  mode: 'simulate',
};

export default function App() {
  const [tab, setTab] = useState('dash');
  const [data, setData] = useState(EMPTY);
  const [phase, setPhase] = useState('boot'); // boot | live | demo
  const [busy, setBusy] = useState(false);
  const [toasts, setToasts] = useState([]);
  const engineRef = useRef(null);

  const toast = useCallback((kind, text) => {
    const id = Math.random().toString(36).slice(2);
    setToasts((t) => [...t, { id, kind, text }]);
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 4200);
  }, []);

  /* ————— الاتصال بالسيرفر أو التحول لوضع العرض ————— */
  useEffect(() => {
    let killed = false;
    let poll = null;
    let es = null;

    const goDemo = () => {
      if (killed || engineRef.current) return;
      const engine = createDemoEngine((d) => {
        if (!killed) setData({ ...EMPTY, ...d });
      });
      engineRef.current = engine;
      setPhase('demo');
      toast('info', 'وضع العرض — هذي واجهة تفاعلية بالبيانات. المحرك الحقيقي يشتغل على سيرفرك.');
    };

    (async () => {
      try {
        const st = await api.state();
        if (killed) return;
        setData({ ...EMPTY, ...st });
        setPhase('live');

        es = openStream(
          ({ type, payload }) => {
            if (killed) return;
            setData((prev) => {
              if (type === 'state') return { ...EMPTY, ...payload };
              if (type === 'account') {
                const accounts = prev.accounts.some((a) => a.id === payload.id)
                  ? prev.accounts.map((a) => (a.id === payload.id ? payload : a))
                  : [payload, ...prev.accounts];
                return { ...prev, accounts, stats: recompute(accounts) };
              }
              if (type === 'stats') return { ...prev, stats: payload };
              if (type === 'config') return { ...prev, config: payload };
              if (type === 'engagement') {
                const engagements = prev.engagements.some((e) => e.id === payload.id)
                  ? prev.engagements.map((e) => (e.id === payload.id ? payload : e))
                  : [payload, ...prev.engagements];
                return { ...prev, engagements };
              }
              return prev;
            });
          },
          () => {} // فشل الستريم مو مشكلة — يظل التحديث بالـ polling
        );

        poll = setInterval(async () => {
          try {
            const s = await api.state();
            if (!killed) setData({ ...EMPTY, ...s });
          } catch {}
        }, 6000);
      } catch {
        goDemo();
      }
    })();

    return () => {
      killed = true;
      es?.close();
      if (poll) clearInterval(poll);
      engineRef.current?.stop?.();
      engineRef.current = null;
    };
  }, [toast]);

  /* ————— أفعال ————— */
  const isDemo = phase === 'demo';

  const refresh = async () => {
    if (isDemo) return;
    try {
      const s = await api.state();
      setData({ ...EMPTY, ...s });
    } catch {
      toast('err', 'تعذّر الاتصال بالسيرفر');
    }
  };

  const onCreate = async (body) => {
    setBusy(true);
    try {
      if (isDemo) {
        await engineRef.current.batch(body);
      } else {
        await api.batch(body);
        await refresh();
      }
      if (!isDemo) toast('ok', `تمت إضافة ${body.count} حساب إلى الطابور`);
      setTab('dash');
    } catch (e) {
      toast('err', String(e.message || e).slice(0, 120));
    }
    setBusy(false);
  };

  const onRetry = async (id) => {
    try {
      if (isDemo) await engineRef.current.retry(id);
      else { await api.retry(id); await refresh(); }
      toast('info', 'أُعيدت المحاولة');
    } catch (e) {
      toast('err', String(e.message || e).slice(0, 120));
    }
  };

  const onRemove = async (id) => {
    try {
      if (isDemo) await engineRef.current.remove(id);
      else { await api.remove(id); await refresh(); }
    } catch (e) {
      toast('err', String(e.message || e).slice(0, 120));
    }
  };

  const onClear = async () => {
    try {
      if (isDemo) await engineRef.current.clear();
      else { await api.clear(); await refresh(); }
      toast('ok', 'تم تفريغ السجل');
    } catch (e) {
      toast('err', String(e.message || e).slice(0, 120));
    }
  };

  const onEngage = async (body) => {
    setBusy(true);
    try {
      if (isDemo) await engineRef.current.engage(body);
      else { await api.engage(body); await refresh(); }
      toast('ok', `بدأ التفاعل على ${body.count} حساب`);
    } catch (e) {
      toast('err', String(e.message || e).slice(0, 120));
    }
    setBusy(false);
  };

  const onSave = async (cfg) => {
    try {
      if (isDemo) {
        await engineRef.current.saveConfig(cfg);
        setData((d) => ({ ...d, config: cfg }));
      } else {
        const r = await api.saveConfig(cfg);
        setData((d) => ({ ...d, config: r.config, mode: r.mode }));
        toast('ok', 'تم حفظ الإعدادات ✓');
      }
    } catch (e) {
      toast('err', String(e.message || e).slice(0, 120));
    }
  };

  const onTest = async (kind) => {
    if (isDemo) {
      const r = await engineRef.current.test(kind);
      toast('info', 'وضع العرض: الاختبار الحقيقي على سيرفرك');
      return r;
    }
    try {
      return await api.test(kind);
    } catch (e) {
      return { ok: false, message: String(e.message || e).slice(0, 140) };
    }
  };

  const modeChip = useMemo(() => {
    if (phase === 'demo') return { t: 'وضع العرض', cls: 'bg-amber-500/12 text-amber-300 border border-amber-500/25', icon: FlaskConical };
    if (data.mode === 'live') return { t: 'تشغيل حقيقي', cls: 'bg-emerald-500/12 text-emerald-300 border border-emerald-500/25', icon: Wifi };
    return { t: 'محاكاة', cls: 'bg-violet-500/12 text-violet-300 border border-violet-500/25', icon: Sparkles };
  }, [data.mode, phase]);

  const ModeIcon = modeChip.icon;

  if (phase === 'boot') {
    return (
      <div className="grid min-h-screen place-items-center">
        <div className="flex flex-col items-center gap-3">
          <div className="grid h-14 w-14 place-items-center rounded-2xl border border-plum-500/30 bg-plum-500/10 text-plum-300">
            <Instagram size={26} className="animate-pulse" />
          </div>
          <p className="text-[12.5px] font-bold text-slate-400">جاري تحميل لوحة IG Studio…</p>
        </div>
      </div>
    );
  }

  return (
    <div className="relative min-h-screen">
      <div className="grid-noise pointer-events-none fixed inset-x-0 top-0 h-64 opacity-40" />

      {/* الهيدر */}
      <header className="sticky top-0 z-30 border-b border-white/[0.06] bg-ink/80 backdrop-blur-xl">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center gap-3 px-4 py-3 sm:gap-4">
          <div className="flex items-center gap-3">
            <span className="grid h-11 w-11 place-items-center rounded-2xl text-white shadow-glow" style={{ background: 'linear-gradient(135deg,#a855f7,#6d28d9 60%,#4338ca)' }}>
              <Instagram size={21} />
            </span>
            <div>
              <h1 className="text-[16px] font-extrabold leading-tight text-white">
                IG Studio <span className="text-[10px] font-bold text-plum-400">v1.0</span>
              </h1>
              <p className="text-[10.5px] text-slate-500">إدارة وإنشاء حسابات إنستقرام</p>
            </div>
          </div>

          <span className={`chip mr-auto ${modeChip.cls}`}>
            <ModeIcon size={12} className={phase === 'live' && data.mode === 'live' ? 'live-dot' : ''} />
            {modeChip.t}
          </span>

          <div className="hidden items-center gap-2 text-[11px] text-slate-500 sm:flex">
            <span className="rounded-lg border border-white/[0.07] bg-white/[0.03] px-2 py-1">
              جلسات: <b className="text-emerald-300 tabular-nums">{data.sessions ?? 0}</b>
            </span>
            <button onClick={refresh} className="grid h-8 w-8 place-items-center rounded-lg border border-white/[0.07] bg-white/[0.03] text-slate-400 transition hover:text-white">
              <RefreshCw size={14} />
            </button>
          </div>
        </div>

        {/* التبويبات */}
        <div className="mx-auto max-w-7xl px-4 pb-2.5">
          <div className="flex gap-1 overflow-x-auto">
            {TABS.map((t) => {
              const Icon = t.icon;
              const active = tab === t.k;
              return (
                <button
                  key={t.k}
                  onClick={() => setTab(t.k)}
                  className={`tab shrink-0 ${active ? 'tab-active' : ''}`}
                >
                  <Icon size={15} className={active ? 'text-plum-300' : ''} />
                  {t.label}
                  {t.k === 'dash' && data.stats.running > 0 && (
                    <span className="ml-0.5 inline-flex h-4 min-w-4 items-center justify-center rounded-full bg-amber-500/20 px-1 text-[9.5px] font-extrabold text-amber-300 tabular-nums">
                      {data.stats.running}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      </header>

      {/* المحتوى */}
      <main className="mx-auto max-w-7xl space-y-4 px-4 py-5">
        <AnimatePresence mode="wait">
          <motion.div
            key={tab}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.2 }}
          >
            {tab === 'dash' && (
              <div className="space-y-4">
                <Stats stats={data.stats} />
                <Accounts
                  accounts={data.accounts}
                  onRetry={onRetry}
                  onRemove={onRemove}
                  onClear={onClear}
                  busy={busy}
                />
              </div>
            )}

            {tab === 'create' && (
              <CreatePanel
                config={data.config}
                onCreate={onCreate}
                busy={busy}
                mode={data.mode}
                queue={data.queue}
              />
            )}

            {tab === 'engage' && (
              <EngagePanel
                engagements={data.engagements}
                sessions={data.sessions}
                onStart={onEngage}
                busy={busy}
              />
            )}

            {tab === 'settings' && (
              <SettingsPanel
                config={data.config}
                onSave={onSave}
                onTest={onTest}
                demo={isDemo}
              />
            )}
          </motion.div>
        </AnimatePresence>

        <footer className="flex flex-wrap items-center justify-between gap-2 pb-6 pt-2 text-[10.5px] text-slate-600">
          <span className="inline-flex items-center gap-1.5">
            <Info size={12} />
            كل البيانات والجلسات تنحفظ على سيرفرك فقط — لا يوجد أي وسيط خارجي.
          </span>
          <span className="inline-flex items-center gap-1.5">
            {phase === 'live' ? <Wifi size={12} className="text-emerald-400" /> : <WifiOff size={12} className="text-amber-400" />}
            {phase === 'live' ? 'متصل بالمحرك' : 'واجهة معاينة'}
          </span>
        </footer>
      </main>

      {/* التنبيهات */}
      <div className="pointer-events-none fixed bottom-4 left-4 z-50 flex w-[min(92vw,340px)] flex-col gap-2">
        <AnimatePresence>
          {toasts.map((t) => (
            <motion.div
              key={t.id}
              initial={{ opacity: 0, y: 16, scale: 0.97 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 8, scale: 0.97 }}
              className={`pointer-events-auto rounded-xl border px-3.5 py-2.5 text-[11.5px] font-semibold leading-relaxed backdrop-blur-xl ${
                t.kind === 'ok'
                  ? 'border-emerald-500/30 bg-emerald-500/12 text-emerald-100'
                  : t.kind === 'err'
                  ? 'border-rose-500/30 bg-rose-500/12 text-rose-100'
                  : 'border-plum-500/30 bg-plum-500/12 text-violet-100'
              }`}
            >
              {t.text}
            </motion.div>
          ))}
        </AnimatePresence>
      </div>
    </div>
  );
}
