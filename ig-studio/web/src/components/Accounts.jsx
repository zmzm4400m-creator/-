import React, { useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  ChevronDown, Copy, Eye, EyeOff, RefreshCw, Search, Trash2, Users, ShieldCheck, Eraser, KeyRound, Download,
} from 'lucide-react';
import { Avatar, Btn, Empty, StatusChip } from './ui.jsx';

const clr = (lvl) =>
  lvl === 'ok' ? 'text-emerald-300 border-emerald-400/60' :
  lvl === 'err' ? 'text-rose-300 border-rose-400/60' :
  lvl === 'warn' ? 'text-amber-300 border-amber-400/60' :
  'text-slate-400 border-slate-500/50';

const time = (t) =>
  new Date(t).toLocaleTimeString('ar-EG', { hour: '2-digit', minute: '2-digit', second: '2-digit' });

export default function Accounts({ accounts = [], onRetry, onRemove, onClear, busy }) {
  const [open, setOpen] = useState({});
  const [q, setQ] = useState('');
  const [filter, setFilter] = useState('all');
  const [showPass, setShowPass] = useState({});
  const [copied, setCopied] = useState('');

  const list = useMemo(() => {
    return accounts.filter((a) => {
      const okF =
        filter === 'all' ? true :
        filter === 'success' ? ['success', 'notified'].includes(a.status) :
        filter === 'failed' ? a.status === 'failed' :
        filter === 'running' ? ['running', 'queued'].includes(a.status) : true;
      const okQ = !q || `${a.username} ${a.email} ${a.country}`.toLowerCase().includes(q.toLowerCase());
      return okF && okQ;
    });
  }, [accounts, filter, q]);

  const copy = async (acc) => {
    const text = `username: ${acc.username}\npassword: ${acc.password}\nemail: ${acc.email || acc.phone || '-'}`;
    try {
      await navigator.clipboard.writeText(text);
      setCopied(acc.id);
      setTimeout(() => setCopied(''), 1600);
    } catch {}
  };

  const exportCsv = () => {
    const rows = [
      ['username', 'password', 'email', 'phone', 'proxy', 'country', 'verify', 'status', 'created'],
      ...list.map((a) => [
        a.username, a.password, a.email || '', a.phone || '', a.proxy || '',
        a.country || '', a.verify || '',
        a.status, a.createdAt ? new Date(a.createdAt).toISOString() : '',
      ]),
    ];
    const csv = rows
      .map((r) => r.map((c) => `"${String(c ?? '').replace(/"/g, '""')}"`).join(','))
      .join('\r\n');
    const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `ig-accounts-${new Date().toISOString().slice(0, 10)}.csv`;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 3000);
  };

  const FILTERS = [
    { k: 'all', l: 'الكل' },
    { k: 'success', l: 'نجاح' },
    { k: 'running', l: 'قيد التنفيذ' },
    { k: 'failed', l: 'فشل' },
  ];

  return (
    <div className="card overflow-hidden">
      <div className="flex flex-wrap items-center gap-2.5 border-b border-white/[0.06] p-3.5">
        <div className="flex items-center gap-2 text-[13px] font-bold text-slate-200">
          <Users size={16} className="text-plum-400" />
          الحسابات
          <span className="rounded-lg bg-white/[0.06] px-2 py-0.5 text-[11px] font-extrabold text-slate-300 tabular-nums">
            {accounts.length}
          </span>
        </div>

        <div className="mr-auto flex flex-wrap items-center gap-2">
          <div className="flex rounded-xl border border-white/[0.07] bg-black/25 p-0.5">
            {FILTERS.map((f) => (
              <button
                key={f.k}
                onClick={() => setFilter(f.k)}
                className={`rounded-lg px-2.5 py-1 text-[11.5px] font-bold transition ${
                  filter === f.k ? 'bg-white/[0.09] text-white' : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                {f.l}
              </button>
            ))}
          </div>

          <div className="relative">
            <Search size={14} className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-500" />
            <input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="بحث…"
              className="input h-8 w-32 py-0 pr-8 text-[12px] sm:w-44"
            />
          </div>

          {accounts.length > 0 && (
            <Btn className="h-8 px-2.5 py-0 text-[11.5px]" onClick={exportCsv}>
              <Download size={13} /> CSV
            </Btn>
          )}

          {accounts.length > 0 && (
            <Btn variant="danger" className="h-8 px-2.5 py-0 text-[11.5px]" onClick={onClear} disabled={busy}>
              <Eraser size={13} /> تفريغ
            </Btn>
          )}
        </div>
      </div>

      {list.length === 0 ? (
        <Empty
          icon={Users}
          title="ما فيه حسابات بعد"
          desc="روح لتبويب «إنشاء حسابات» وابدأ أول دفعة — كل خطوة تنعرض هنا لحظياً."
        />
      ) : (
        <div className="divide-y divide-white/[0.05]">
          {list.map((a, i) => {
            const isOpen = !!open[a.id];
            const steps = a.steps || [];
            return (
              <div key={a.id} className="group">
                <button
                  onClick={() => setOpen((s) => ({ ...s, [a.id]: !s[a.id] }))}
                  className="flex w-full items-center gap-3 px-3.5 py-3 text-right transition hover:bg-white/[0.025]"
                >
                  <span className="w-5 shrink-0 text-center text-[11px] font-bold text-slate-600 tabular-nums">
                    {i + 1}
                  </span>
                  <Avatar name={a.username} />

                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5">
                      <span dir="ltr" className="truncate text-[13px] font-extrabold text-slate-100">
                        {a.username}
                      </span>
                      {a.proxy ? (
                        <span title="بروكسي مخصص" className="text-plum-400">
                          <ShieldCheck size={12} />
                        </span>
                      ) : null}
                    </div>
                    <p dir="ltr" className="truncate text-right text-[10.5px] text-slate-500">
                      {a.email || a.phone || '—'}
                    </p>
                  </div>

                  <div className="hidden min-w-0 flex-[1.2] md:block">
                    <p className="truncate text-[11.5px] text-slate-400">{a.step || '—'}</p>
                    <p className="text-[10px] text-slate-600">
                      {a.country || '—'} · {a.verify === 'sms' ? 'رقم' : 'بريد'} · {a.mode === 'simulate' ? 'محاكاة' : 'حقيقي'}
                    </p>
                  </div>

                  <StatusChip status={a.status} />

                  <ChevronDown
                    size={16}
                    className={`shrink-0 text-slate-500 transition-transform ${isOpen ? 'rotate-180' : ''}`}
                  />
                </button>

                <AnimatePresence initial={false}>
                  {isOpen && (
                    <motion.div
                      initial={{ height: 0, opacity: 0 }}
                      animate={{ height: 'auto', opacity: 1 }}
                      exit={{ height: 0, opacity: 0 }}
                      transition={{ duration: 0.22 }}
                      className="overflow-hidden bg-black/25"
                    >
                      <div className="grid gap-4 p-4 md:grid-cols-[1.5fr_1fr]">
                        {/* الخطوات */}
                        <div>
                          <p className="mb-2.5 text-[11.5px] font-bold text-slate-400">سجل الخطوات</p>
                          <div className="space-y-2.5">
                            {steps.map((s, k) => (
                              <div key={k} className="flex items-start gap-2">
                                <span className={`mt-1.5 h-2 w-2 shrink-0 rounded-full border ${clr(s.level)}`} />
                                <div className="min-w-0">
                                  <p
                                    className={`text-[11.5px] leading-relaxed ${
                                      s.level === 'err' ? 'text-rose-300' : s.level === 'ok' ? 'text-emerald-300' : s.level === 'warn' ? 'text-amber-300' : 'text-slate-300'
                                    }`}
                                  >
                                    {s.msg}
                                  </p>
                                  <p className="text-[9.5px] font-semibold text-slate-600 tabular-nums">{time(s.t)}</p>
                                </div>
                              </div>
                            ))}
                            {!steps.length && <p className="text-[11.5px] text-slate-500">ما فيه خطوات بعد…</p>}
                          </div>
                        </div>

                        {/* البيانات */}
                        <div className="space-y-2">
                          <p className="text-[11.5px] font-bold text-slate-400">بيانات الحساب</p>

                          <div className="rounded-xl border border-white/[0.07] bg-black/30 p-2.5">
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-[10.5px] text-slate-500">كلمة المرور</span>
                              <div className="flex items-center gap-1">
                                <code dir="ltr" className="text-[11.5px] font-bold text-slate-200">
                                  {showPass[a.id] ? a.password : '••••••••••'}
                                </code>
                                <button
                                  onClick={() => setShowPass((s) => ({ ...s, [a.id]: !s[a.id] }))}
                                  className="rounded-md p-1 text-slate-500 hover:bg-white/5 hover:text-slate-300"
                                >
                                  {showPass[a.id] ? <EyeOff size={12} /> : <Eye size={12} />}
                                </button>
                              </div>
                            </div>
                            <div className="mt-2 flex items-center justify-between gap-2 border-t border-white/[0.06] pt-2">
                              <span className="text-[10.5px] text-slate-500">البروكسي</span>
                              <code dir="ltr" className="truncate text-[10.5px] text-slate-400">
                                {a.proxy || 'بدون'}
                              </code>
                            </div>
                            <div className="mt-2 flex items-center justify-between gap-2 border-t border-white/[0.06] pt-2">
                              <span className="text-[10.5px] text-slate-500">الجلسة</span>
                              <span className={`text-[10.5px] font-bold ${a.status === 'success' || a.status === 'notified' ? 'text-emerald-300' : 'text-slate-500'}`}>
                                {a.status === 'success' || a.status === 'notified' ? 'محفوظة ✓' : 'لا توجد'}
                              </span>
                            </div>
                          </div>

                          <div className="flex flex-wrap gap-1.5">
                            <Btn className="h-8 px-2.5 py-0 text-[11px]" onClick={() => copy(a)}>
                              <Copy size={12} /> {copied === a.id ? 'تم النسخ ✓' : 'نسخ'}
                            </Btn>
                            <Btn className="h-8 px-2.5 py-0 text-[11px]" onClick={() => onRetry(a.id)} disabled={busy}>
                              <RefreshCw size={12} /> إعادة
                            </Btn>
                            <Btn
                              variant="danger"
                              className="h-8 px-2.5 py-0 text-[11px]"
                              onClick={() => onRemove(a.id)}
                              disabled={busy}
                            >
                              <Trash2 size={12} /> حذف
                            </Btn>
                          </div>

                          {a.error && (
                            <p className="rounded-lg border border-rose-500/20 bg-rose-500/[0.07] px-2.5 py-2 text-[11px] leading-relaxed text-rose-300">
                              {a.error}
                            </p>
                          )}
                        </div>
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            );
          })}
        </div>
      )}

      <div className="flex items-center justify-between gap-3 border-t border-white/[0.06] px-4 py-2.5 text-[10.5px] text-slate-500">
        <span className="inline-flex items-center gap-1.5">
          <KeyRound size={12} />
          البيانات تُخزَّن عندك فقط (سيرفرك) ولا تُرسل لأي طرف.
        </span>
        <span className="tabular-nums">{list.length} من {accounts.length}</span>
      </div>
    </div>
  );
}
