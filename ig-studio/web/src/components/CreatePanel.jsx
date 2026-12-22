import React, { useState } from 'react';
import { motion } from 'framer-motion';
import {
  Rocket, Minus, Plus, Mail, Smartphone, ShieldAlert, ListOrdered, Gauge, Server, Info,
} from 'lucide-react';
import { Card, Field, Select, SectionTitle, Btn, Toggle } from './ui.jsx';

const COUNTRIES = [
  { value: 'SA', label: 'السعودية 🇸🇦' },
  { value: 'AE', label: 'الإمارات 🇦🇪' },
  { value: 'EG', label: 'مصر 🇪🇬' },
  { value: 'MA', label: 'المغرب 🇲🇦' },
  { value: 'KW', label: 'الكويت 🇰🇼' },
  { value: 'QA', label: 'قطر 🇶🇦' },
  { value: 'BH', label: 'البحرين 🇧🇭' },
  { value: 'OM', label: 'عُمان 🇴🇲' },
  { value: 'JO', label: 'الأردن 🇯🇴' },
  { value: 'IQ', label: 'العراق 🇮🇶' },
  { value: 'TR', label: 'تركيا 🇹🇷' },
  { value: 'US', label: 'أمريكا 🇺🇸' },
  { value: 'GB', label: 'بريطانيا 🇬🇧' },
  { value: 'DE', label: 'ألمانيا 🇩🇪' },
];

const STEPS_INFO = [
  'تشغيل متصفح منفصل لكل حساب ببصمة خاصة',
  'تعبئة التسجيل تلقائياً + انتظار كود التحقق',
  'حل التحقق (كابتشا) إن ظهر بمفتاحك',
  'حفظ جلسة الحساب + إرسال البيانات لتلغرام',
];

export default function CreatePanel({ config, onCreate, busy, mode, queue }) {
  const [count, setCount] = useState(3);
  const [country, setCountry] = useState('SA');
  const [verify, setVerify] = useState(config?.verify === 'sms' ? 'sms' : 'email');

  const proxyCount = (config?.proxies || []).filter((p) => (typeof p === 'string' ? p : p?.url)).length;
  const simulate = mode === 'simulate';
  const noProxyWarn = !simulate && proxyCount === 0;

  const clamp = (n) => Math.max(1, Math.min(50, n));

  return (
    <div className="grid gap-4 lg:grid-cols-[1.35fr_1fr]">
      <Card className="p-5">
        <SectionTitle
          icon={Rocket}
          title="إنشاء حسابات جديدة"
          desc="حدّد العدد والدولة ونوع التحقق — المحرك يتكفل بالباقي ويتابع كل خطوة لحظياً."
        />

        <div className="space-y-5">
          {/* العدد */}
          <div>
            <div className="mb-2 flex items-end justify-between">
              <span className="label mb-0">عدد الحسابات</span>
              <span className="text-3xl font-extrabold leading-none text-white tabular-nums">{count}</span>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setCount((c) => clamp(c - 1))}
                className="grid h-10 w-10 shrink-0 place-items-center rounded-xl border border-white/10 bg-white/[0.04] text-slate-300 transition hover:border-plum-500/40 hover:text-white"
              >
                <Minus size={16} />
              </button>
              <input
                type="range"
                min="1"
                max="50"
                value={count}
                onChange={(e) => setCount(clamp(Number(e.target.value)))}
                className="h-1.5 w-full cursor-pointer appearance-none rounded-full bg-white/10 accent-plum-500"
              />
              <button
                type="button"
                onClick={() => setCount((c) => clamp(c + 1))}
                className="grid h-10 w-10 shrink-0 place-items-center rounded-xl border border-white/10 bg-white/[0.04] text-slate-300 transition hover:border-plum-500/40 hover:text-white"
              >
                <Plus size={16} />
              </button>
            </div>
            <div className="mt-2 flex gap-1.5">
              {[1, 3, 5, 10, 25].map((n) => (
                <button
                  key={n}
                  onClick={() => setCount(n)}
                  className={`rounded-lg border px-2.5 py-1 text-[11px] font-bold transition ${
                    count === n
                      ? 'border-plum-500/50 bg-plum-500/15 text-plum-300'
                      : 'border-white/[0.07] bg-white/[0.02] text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {n}
                </button>
              ))}
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="الدولة / المنطقة">
              <Select value={country} onChange={(e) => setCountry(e.target.value)} options={COUNTRIES} />
            </Field>
            <Field label="التوازي" hint="يُضبط من الإعدادات">
              <div className="input flex items-center gap-2 text-slate-300">
                <Gauge size={15} className="text-plum-400" />
                <span className="font-bold">{config?.concurrency || 2} عمليات</span>
                <span className="text-slate-500">بنفس الوقت</span>
              </div>
            </Field>
          </div>

          {/* نوع التحقق */}
          <div>
            <span className="label">نوع التحقق</span>
            <div className="grid gap-2 sm:grid-cols-2">
              {[
                { k: 'email', icon: Mail, t: 'بريد إلكتروني', d: 'أسرع وأرخص — مزوّد بريد مؤقت' },
                { k: 'sms', icon: Smartphone, t: 'رقم جوال', d: 'أقوى للحسابات المهمة — يحتاج مزوّد أرقام' },
              ].map((o) => {
                const Icon = o.icon;
                const active = verify === o.k;
                return (
                  <button
                    key={o.k}
                    type="button"
                    onClick={() => setVerify(o.k)}
                    className={`rounded-xl border p-3 text-right transition ${
                      active
                        ? 'border-plum-500/55 bg-plum-500/[0.12] shadow-glow'
                        : 'border-white/[0.08] bg-black/25 hover:border-white/20'
                    }`}
                  >
                    <div className="flex items-center gap-2">
                      <Icon size={15} className={active ? 'text-plum-300' : 'text-slate-400'} />
                      <span className={`text-[13px] font-extrabold ${active ? 'text-white' : 'text-slate-300'}`}>{o.t}</span>
                    </div>
                    <p className="mt-1 text-[10.5px] leading-relaxed text-slate-500">{o.d}</p>
                  </button>
                );
              })}
            </div>
          </div>

          {noProxyWarn && (
            <div className="flex items-start gap-2 rounded-xl border border-amber-500/25 bg-amber-500/[0.07] p-3 text-[11.5px] leading-relaxed text-amber-200">
              <ShieldAlert size={15} className="mt-0.5 shrink-0" />
              <span>
                ما فيه بروكسي مضاف. أضف قائمة بروكسياتك من <b>الإعدادات → البروكسي</b> قبل التشغيل الحقيقي،
                وإلا كل الحسابات تطلع من نفس الـIP = فشل مضمون.
              </span>
            </div>
          )}

          <div className="flex flex-wrap items-center gap-3 border-t border-white/[0.06] pt-4">
            <Btn
              variant="primary"
              className="h-12 flex-1 px-6 text-[14px]"
              onClick={() => onCreate({ count, country, verify })}
              disabled={busy}
            >
              <Rocket size={17} />
              {busy ? 'جاري التشغيل…' : `ابدأ إنشاء ${count} حساب`}
            </Btn>
            <div className="text-[11px] leading-relaxed text-slate-500">
              <p className="font-bold text-slate-400">
                {simulate ? 'الوضع الحالي: محاكاة' : `الوضع الحالي: حقيقي · ${proxyCount} بروكسي`}
              </p>
              <p>تقدّر تعدّله من الإعدادات</p>
            </div>
          </div>
        </div>
      </Card>

      <div className="space-y-4">
        <Card className="p-5">
          <SectionTitle icon={ListOrdered} title="وش يصير لكل حساب" />
          <ol className="space-y-3">
            {STEPS_INFO.map((s, i) => (
              <li key={i} className="flex items-start gap-2.5">
                <span className="grid h-6 w-6 shrink-0 place-items-center rounded-lg border border-plum-500/25 bg-plum-500/10 text-[11px] font-extrabold text-plum-300">
                  {i + 1}
                </span>
                <span className="pt-0.5 text-[12px] leading-relaxed text-slate-400">{s}</span>
              </li>
            ))}
          </ol>
        </Card>

        <Card className="p-5">
          <SectionTitle icon={Server} title="حالة المحرك" />
          <div className="grid grid-cols-2 gap-2">
            <div className="rounded-xl border border-white/[0.07] bg-black/25 p-3">
              <p className="text-[10.5px] text-slate-500">قيد التنفيذ</p>
              <p className="text-xl font-extrabold text-amber-300 tabular-nums">{queue?.active ?? 0}</p>
            </div>
            <div className="rounded-xl border border-white/[0.07] bg-black/25 p-3">
              <p className="text-[10.5px] text-slate-500">في الطابور</p>
              <p className="text-xl font-extrabold text-slate-300 tabular-nums">{queue?.queued ?? 0}</p>
            </div>
          </div>
          <div className="mt-3 flex items-start gap-2 rounded-xl border border-white/[0.07] bg-white/[0.02] p-3">
            <Info size={14} className="mt-0.5 shrink-0 text-plum-400" />
            <p className="text-[11px] leading-relaxed text-slate-500">
              كل حساب له متصفح وجلسة منفصلة. لو حصل فشل، تقدر تعيد المحاولة من سجل الحسابات بضغطة.
            </p>
          </div>
        </Card>
      </div>
    </div>
  );
}
