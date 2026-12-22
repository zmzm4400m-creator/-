import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { Heart, UserPlus, Bookmark, Zap, Link2, Timer, Users, CircleDot } from 'lucide-react';
import { Card, Field, SectionTitle, Btn } from './ui.jsx';

const ACTIONS = [
  { k: 'like', l: 'إعجاب', icon: Heart },
  { k: 'follow', l: 'متابعة', icon: UserPlus },
  { k: 'save', l: 'حفظ', icon: Bookmark },
];

export default function EngagePanel({ engagements = [], sessions = 0, onStart, busy }) {
  const [postUrl, setPostUrl] = useState('');
  const [action, setAction] = useState('like');
  const [count, setCount] = useState(Math.min(5, Math.max(1, sessions || 3)));
  const [delaySec, setDelaySec] = useState(9);

  const err = postUrl && !/^https?:\/\/(www\.)?instagram\.com\//i.test(postUrl) ? 'الرابط لازم يكون من instagram.com' : '';

  return (
    <div className="grid gap-4 lg:grid-cols-[1.15fr_1fr]">
      <Card className="p-5">
        <SectionTitle
          icon={Zap}
          title="إنشاء تفاعلات"
          desc="تشغيل حساباتك المحفوظة على منشور أو حساب معيّن — إعجاب، متابعة، أو حفظ."
        />

        <div className="space-y-4">
          <Field label="رابط المنشور / الحساب" hint={err || 'مثال: https://www.instagram.com/p/XXXXXXX/'}>
            <div className="relative">
              <Link2 size={15} className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-slate-500" />
              <input
                dir="ltr"
                value={postUrl}
                onChange={(e) => setPostUrl(e.target.value)}
                placeholder="https://www.instagram.com/p/…"
                className="input pr-9 text-left"
              />
            </div>
          </Field>

          <div>
            <span className="label">نوع التفاعل</span>
            <div className="grid grid-cols-3 gap-2">
              {ACTIONS.map((a) => {
                const Icon = a.icon;
                const active = action === a.k;
                return (
                  <button
                    key={a.k}
                    type="button"
                    onClick={() => setAction(a.k)}
                    className={`flex flex-col items-center gap-1.5 rounded-xl border px-2 py-3 transition ${
                      active
                        ? 'border-plum-500/55 bg-plum-500/[0.12] text-white shadow-glow'
                        : 'border-white/[0.08] bg-black/25 text-slate-400 hover:border-white/20'
                    }`}
                  >
                    <Icon size={17} className={active ? 'text-plum-300' : ''} />
                    <span className="text-[12px] font-bold">{a.l}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="عدد الحسابات المستخدمة">
              <div className="relative">
                <Users size={15} className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-slate-500" />
                <input
                  type="number"
                  min="1"
                  max="200"
                  value={count}
                  onChange={(e) => setCount(Math.max(1, Math.min(200, Number(e.target.value) || 1)))}
                  className="input pr-9 font-bold tabular-nums"
                />
              </div>
            </Field>

            <Field label={`التأخير بين العمليات — ${delaySec} ثانية`}>
              <input
                type="range"
                min="3"
                max="90"
                value={delaySec}
                onChange={(e) => setDelaySec(Number(e.target.value))}
                className="mt-2 h-1.5 w-full cursor-pointer appearance-none rounded-full bg-white/10 accent-plum-500"
              />
            </Field>
          </div>

          <div className="flex items-center gap-2 rounded-xl border border-white/[0.07] bg-white/[0.02] p-3">
            <CircleDot size={14} className="shrink-0 text-emerald-400" />
            <p className="text-[11.5px] text-slate-400">
              جلسات محفوظة وجاهزة للاستخدام: <b className="text-emerald-300">{sessions}</b>
            </p>
          </div>

          <Btn
            variant="primary"
            className="h-12 w-full text-[14px]"
            disabled={busy || !postUrl || !!err}
            onClick={() => onStart({ postUrl, action, count, delayMs: delaySec * 1000 })}
          >
            <Zap size={17} /> ابدأ التفاعل
          </Btn>
        </div>
      </Card>

      <Card className="p-5">
        <SectionTitle icon={Timer} title="سجل العمليات" />
        {engagements.length === 0 ? (
          <div className="flex flex-col items-center gap-2 py-10 text-center">
            <span className="grid h-12 w-12 place-items-center rounded-xl border border-white/10 bg-white/[0.03] text-slate-500">
              <Zap size={20} />
            </span>
            <p className="text-[12.5px] font-bold text-slate-400">ما فيه عمليات بعد</p>
            <p className="max-w-[230px] text-[11px] leading-relaxed text-slate-500">
              أول عملية تبداها تنعرض هنا مع نتيجة كل حساب على حدة.
            </p>
          </div>
        ) : (
          <div className="space-y-2.5">
            {engagements.slice(0, 6).map((j) => {
              const total = j.target || 1;
              const done = (j.done || 0) + (j.failed || 0);
              const pct = Math.min(100, Math.round((done / total) * 100));
              return (
                <motion.div
                  key={j.id}
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="rounded-xl border border-white/[0.07] bg-black/25 p-3"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="flex items-center gap-1.5 text-[11.5px] font-bold text-slate-200">
                      {j.action === 'like' ? <Heart size={13} className="text-rose-400" /> : j.action === 'follow' ? <UserPlus size={13} className="text-sky-400" /> : <Bookmark size={13} className="text-amber-400" />}
                      {j.action === 'like' ? 'إعجاب' : j.action === 'follow' ? 'متابعة' : 'حفظ'} · {total} حساب
                    </span>
                    <span className={`chip ${j.status === 'running' ? 'bg-amber-500/12 text-amber-300' : j.status === 'success' ? 'bg-emerald-500/12 text-emerald-300' : 'bg-rose-500/12 text-rose-300'}`}>
                      {j.status === 'running' ? 'جاري' : j.status === 'success' ? 'مكتمل' : 'فشل'}
                    </span>
                  </div>
                  <p dir="ltr" className="mt-1 truncate text-left text-[10px] text-slate-500">{j.postUrl}</p>
                  <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-white/[0.06]">
                    <motion.div
                      animate={{ width: `${pct}%` }}
                      transition={{ duration: 0.4 }}
                      className="h-full rounded-full"
                      style={{ background: 'linear-gradient(90deg,#a855f7,#6366f1)' }}
                    />
                  </div>
                  <div className="mt-1.5 flex justify-between text-[10px] text-slate-500 tabular-nums">
                    <span>نجح {j.done || 0} · فشل {j.failed || 0}</span>
                    <span>{pct}%</span>
                  </div>
                </motion.div>
              );
            })}
          </div>
        )}
      </Card>
    </div>
  );
}
