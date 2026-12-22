import React from 'react';
import { motion } from 'framer-motion';
import { CheckCircle2, XCircle, Loader2, Send, Clock, ChevronDown } from 'lucide-react';

export function Card({ className = '', children, hover = false, ...rest }) {
  return (
    <div className={`card ${hover ? 'card-hover' : ''} ${className}`} {...rest}>
      {children}
    </div>
  );
}

export function SectionTitle({ icon: Icon, title, desc, action }) {
  return (
    <div className="mb-5 flex items-start justify-between gap-4">
      <div className="flex items-start gap-3">
        {Icon && (
          <span className="mt-0.5 grid h-10 w-10 shrink-0 place-items-center rounded-xl border border-plum-500/25 bg-plum-500/10 text-plum-400">
            <Icon size={19} />
          </span>
        )}
        <div>
          <h2 className="text-[17px] font-extrabold leading-tight text-white">{title}</h2>
          {desc && <p className="mt-1 text-[12.5px] leading-relaxed text-slate-400">{desc}</p>}
        </div>
      </div>
      {action}
    </div>
  );
}

export function Btn({ variant = 'ghost', className = '', children, ...rest }) {
  const cls = variant === 'primary' ? 'btn-primary' : variant === 'danger' ? 'btn-danger' : 'btn-ghost';
  return (
    <button className={`${cls} ${className}`} {...rest}>
      {children}
    </button>
  );
}

export function Field({ label, hint, children, className = '' }) {
  return (
    <label className={`block ${className}`}>
      {label && <span className="label">{label}</span>}
      {children}
      {hint && <span className="hint block">{hint}</span>}
    </label>
  );
}

export function TextInput({ className = '', ...rest }) {
  return <input className={`input ${className}`} {...rest} />;
}

export function Select({ options = [], className = '', ...rest }) {
  return (
    <div className="relative">
      <select className={`input appearance-none pl-9 ${className}`} {...rest}>
        {options.map((o) => (
          <option key={o.value} value={o.value} className="bg-ink2 text-slate-100">
            {o.label}
          </option>
        ))}
      </select>
      <ChevronDown size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" />
    </div>
  );
}

export function Toggle({ checked, onChange, label, desc }) {
  return (
    <button
      type="button"
      onClick={() => onChange(!checked)}
      className="flex w-full items-center justify-between gap-4 rounded-xl border border-white/[0.07] bg-black/25 px-3.5 py-3 text-right transition hover:border-plum-500/30"
    >
      <span>
        <span className="block text-[13px] font-bold text-slate-200">{label}</span>
        {desc && <span className="mt-0.5 block text-[11px] text-slate-500">{desc}</span>}
      </span>
      <span
        className={`relative h-6 w-11 shrink-0 rounded-full transition-colors duration-300 ${
          checked ? 'bg-plum-500' : 'bg-white/12'
        }`}
        style={{ backgroundColor: checked ? '#a855f7' : 'rgba(255,255,255,.12)' }}
      >
        <motion.span
          layout
          transition={{ type: 'spring', stiffness: 500, damping: 34 }}
          className="absolute top-0.5 h-5 w-5 rounded-full bg-white shadow"
          style={{ right: checked ? 2 : 22 }}
        />
      </span>
    </button>
  );
}

const STATUS = {
  success: { label: 'نجاح', cls: 'bg-emerald-500/12 text-emerald-300 border border-emerald-500/25', icon: CheckCircle2 },
  notified: { label: 'تم إشعارها', cls: 'bg-violet-500/14 text-violet-300 border border-violet-500/30', icon: Send },
  failed: { label: 'فشل', cls: 'bg-rose-500/12 text-rose-300 border border-rose-500/25', icon: XCircle },
  running: { label: 'قيد التنفيذ', cls: 'bg-amber-500/12 text-amber-300 border border-amber-500/25', icon: Loader2 },
  queued: { label: 'في الطابور', cls: 'bg-slate-500/12 text-slate-300 border border-slate-500/25', icon: Clock },
  stopped: { label: 'متوقف', cls: 'bg-slate-500/12 text-slate-400 border border-slate-500/25', icon: XCircle },
};

export function StatusChip({ status }) {
  const s = STATUS[status] || STATUS.queued;
  const Icon = s.icon;
  return (
    <span className={`chip ${s.cls}`}>
      <Icon size={12} className={status === 'running' ? 'animate-spin' : ''} />
      {s.label}
    </span>
  );
}

export function Avatar({ name = '?', size = 34 }) {
  const hue = [...name].reduce((a, c) => a + c.charCodeAt(0), 0) % 360;
  return (
    <span
      className="grid shrink-0 place-items-center rounded-full text-[12px] font-extrabold text-white/90"
      style={{
        width: size,
        height: size,
        background: `linear-gradient(135deg, hsl(${hue} 70% 42%), hsl(${(hue + 55) % 360} 75% 34%))`,
        boxShadow: 'inset 0 0 0 1px rgba(255,255,255,.12)',
      }}
    >
      {String(name).replace(/[^a-zA-Z0-9\u0600-\u06FF]/g, '').slice(0, 2).toUpperCase() || '?'}
    </span>
  );
}

export function Empty({ icon: Icon, title, desc, action }) {
  return (
    <div className="flex flex-col items-center justify-center gap-3 px-6 py-16 text-center">
      <span className="grid h-14 w-14 place-items-center rounded-2xl border border-white/10 bg-white/[0.03] text-slate-500">
        {Icon ? <Icon size={24} /> : '✳'}
      </span>
      <div>
        <p className="text-sm font-bold text-slate-300">{title}</p>
        {desc && <p className="mt-1 text-[12px] text-slate-500">{desc}</p>}
      </div>
      {action}
    </div>
  );
}
