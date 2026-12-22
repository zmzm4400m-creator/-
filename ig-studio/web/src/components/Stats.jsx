import React from 'react';
import { motion } from 'framer-motion';
import { CheckCircle2, XCircle, Loader2, Send, TrendingUp } from 'lucide-react';

const CARDS = [
  {
    key: 'success',
    label: 'نجاح',
    icon: CheckCircle2,
    color: '#34d399',
    ring: 'rgba(52,211,153,.35)',
    glow: 'rgba(16,185,129,.22)',
  },
  {
    key: 'failed',
    label: 'فشل',
    icon: XCircle,
    color: '#fb7185',
    ring: 'rgba(251,113,133,.32)',
    glow: 'rgba(244,63,94,.18)',
  },
  {
    key: 'running',
    label: 'قيد التنفيذ',
    icon: Loader2,
    color: '#fbbf24',
    ring: 'rgba(251,191,36,.32)',
    glow: 'rgba(245,158,11,.18)',
    spin: true,
  },
  {
    key: 'notified',
    label: 'تم إشعارها',
    icon: Send,
    color: '#c084fc',
    ring: 'rgba(192,132,252,.34)',
    glow: 'rgba(168,85,247,.22)',
  },
];

export default function Stats({ stats }) {
  const total = Math.max(1, stats.total);
  const rate = Math.round((stats.success / total) * 100);

  return (
    <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
      {CARDS.map((c, i) => {
        const Icon = c.icon;
        const value = stats[c.key] ?? 0;
        return (
          <motion.div
            key={c.key}
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: i * 0.06, duration: 0.35 }}
            className="card relative overflow-hidden p-4"
          >
            <div
              className="pointer-events-none absolute -left-8 -top-10 h-24 w-24 rounded-full blur-2xl"
              style={{ background: c.glow }}
            />
            <div className="flex items-center gap-3">
              <span
                className="grid h-10 w-10 shrink-0 place-items-center rounded-xl"
                style={{ background: `${c.ring}`, color: c.color, boxShadow: `inset 0 0 0 1px ${c.ring}` }}
              >
                <Icon size={18} className={c.spin && value > 0 ? 'animate-spin' : ''} />
              </span>
              <div className="min-w-0">
                <p className="text-[11.5px] font-semibold text-slate-400">{c.label}</p>
                <p className="text-2xl font-extrabold leading-tight text-white tabular-nums">{value}</p>
              </div>
            </div>
          </motion.div>
        );
      })}

      <div className="card col-span-2 flex items-center gap-4 p-4 lg:col-span-4">
        <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-plum-500/15 text-plum-400">
          <TrendingUp size={18} />
        </span>
        <div className="min-w-0 flex-1">
          <div className="mb-1.5 flex items-baseline justify-between gap-3">
            <p className="text-[12.5px] font-bold text-slate-300">نسبة النجاح</p>
            <p className="text-[12.5px] font-extrabold text-white tabular-nums">
              {rate}% <span className="font-semibold text-slate-500">من {stats.total} حساب</span>
            </p>
          </div>
          <div className="h-2 overflow-hidden rounded-full bg-white/[0.06]">
            <motion.div
              initial={{ width: 0 }}
              animate={{ width: `${rate}%` }}
              transition={{ duration: 0.7, ease: 'easeOut' }}
              className="h-full rounded-full"
              style={{ background: 'linear-gradient(90deg,#34d399,#a855f7)' }}
            />
          </div>
        </div>
      </div>
    </div>
  );
}
