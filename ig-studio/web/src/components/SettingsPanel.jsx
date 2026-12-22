import React, { useEffect, useMemo, useState } from 'react';
import {
  Settings2, Save, Server, Globe2, Mail, Smartphone, ShieldCheck, Bell, FlaskConical,
  CheckCircle2, XCircle, Loader2, Lock, Cpu,
} from 'lucide-react';
import { Card, Field, SectionTitle, Btn, Select, TextInput, Toggle } from './ui.jsx';

function Group({ icon: Icon, title, desc, children }) {
  return (
    <Card className="p-5">
      <SectionTitle icon={Icon} title={title} desc={desc} />
      <div className="space-y-3.5">{children}</div>
    </Card>
  );
}

export default function SettingsPanel({ config, onSave, onTest, demo }) {
  const [cfg, setCfg] = useState(config);
  const [proxyText, setProxyText] = useState(
    (config?.proxies || []).map((p) => (typeof p === 'string' ? p : p?.url)).filter(Boolean).join('\n')
  );
  const [saving, setSaving] = useState(false);
  const [testing, setTesting] = useState('');
  const [result, setResult] = useState(null);

  useEffect(() => {
    setCfg(config);
    setProxyText(
      (config?.proxies || []).map((p) => (typeof p === 'string' ? p : p?.url)).filter(Boolean).join('\n')
    );
  }, [config]);

  const set = (path, value) => {
    setCfg((prev) => {
      const next = structuredClone(prev || {});
      const keys = path.split('.');
      let cur = next;
      for (let i = 0; i < keys.length - 1; i++) {
        cur[keys[i]] = cur[keys[i]] || {};
        cur = cur[keys[i]];
      }
      cur[keys.at(-1)] = value;
      return next;
    });
  };

  const proxyCount = useMemo(
    () => proxyText.split('\n').map((s) => s.trim()).filter(Boolean).length,
    [proxyText]
  );

  const save = async () => {
    setSaving(true);
    const proxies = proxyText
      .split('\n')
      .map((s) => s.trim())
      .filter(Boolean)
      .map((url) => ({ url }));
    await onSave({ ...cfg, proxies });
    setSaving(false);
    setResult({ ok: true, message: 'تم الحفظ ✓' });
    setTimeout(() => setResult(null), 2600);
  };

  const test = async (kind) => {
    setTesting(kind);
    setResult(null);
    const r = await onTest(kind);
    setResult({ ok: !!r?.ok, message: r?.message || 'تم' });
    setTesting('');
    setTimeout(() => setResult(null), 7000);
  };

  const T = ({ kind, label }) => (
    <Btn className="h-9 px-3 text-[11.5px]" onClick={() => test(kind)} disabled={!!testing}>
      {testing === kind ? <Loader2 size={13} className="animate-spin" /> : <FlaskConical size={13} />} {label}
    </Btn>
  );

  return (
    <div className="space-y-4">
      {demo && (
        <div className="flex items-center gap-2 rounded-xl border border-amber-500/25 bg-amber-500/[0.07] px-3.5 py-2.5 text-[11.5px] text-amber-200">
          <Lock size={14} className="shrink-0" />
          هذي نسخة معاينة. المفاتيح تُحفظ على سيرفرك بعد التثبيت، وهنا تبقى في المتصفح فقط.
        </div>
      )}

      <div className="grid gap-4 xl:grid-cols-2">
        <Group icon={Settings2} title="الإعدادات العامة" desc="وضع التشغيل وسلوك المحرك">
          <Field label="وضع التشغيل" hint="تلقائي: حقيقي لو فيه بروكسي أو مفاتيح، وإلا محاكاة.">
            <Select
              value={cfg?.mode || 'auto'}
              onChange={(e) => set('mode', e.target.value)}
              options={[
                { value: 'auto', label: 'تلقائي (موصى به)' },
                { value: 'simulate', label: 'محاكاة فقط — بدون اتصال حقيقي' },
                { value: 'live', label: 'حقيقي دايماً' },
              ]}
            />
          </Field>

          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="عدد العمليات المتوازية" hint="2–3 آمنة. الزيادة = حظر أسرع.">
              <TextInput
                type="number"
                min="1"
                max="8"
                value={cfg?.concurrency ?? 2}
                onChange={(e) => set('concurrency', Math.max(1, Math.min(8, Number(e.target.value) || 1)))}
              />
            </Field>
            <Field label="طول كلمة المرور">
              <TextInput
                type="number"
                min="8"
                max="32"
                value={cfg?.passwordLength ?? 14}
                onChange={(e) => set('passwordLength', Math.max(8, Math.min(32, Number(e.target.value) || 14)))}
              />
            </Field>
          </div>

          <Field label="لغة المتصفح">
            <TextInput dir="ltr" value={cfg?.browserLocale || 'en-US'} onChange={(e) => set('browserLocale', e.target.value)} />
          </Field>

          <Field label="مسار كروم (اختياري)" hint="اتركه فاضي لاستخدام كروم بلاي رايت الافتراضي.">
            <TextInput dir="ltr" placeholder="/usr/bin/chromium" value={cfg?.chromiumPath || ''} onChange={(e) => set('chromiumPath', e.target.value)} />
          </Field>

          <Toggle
            checked={cfg?.headless !== false}
            onChange={(v) => set('headless', v)}
            label="تشغيل المتصفح مخفي (Headless)"
            desc="أطفئه لو تبي تشوف المتصفح وتتدخل يدوياً في الكابتشا."
          />
        </Group>

        <Group icon={Globe2} title="البروكسي" desc="بروكسي لكل حساب — أهم عامل للنجاح">
          <Field label={`قائمة البروكسيات — ${proxyCount}`} hint="سطر واحد لكل بروكسي. الصيغة: http://user:pass@host:port">
            <textarea
              dir="ltr"
              rows={7}
              value={proxyText}
              onChange={(e) => setProxyText(e.target.value)}
              placeholder={'http://user:pass@host:port'}
              className="input resize-y font-mono text-[11.5px] leading-relaxed"
            />
          </Field>
          <Field label="طريقة التوزيع">
            <Select
              value={cfg?.proxyMode || 'perAccount'}
              onChange={(e) => set('proxyMode', e.target.value)}
              options={[
                { value: 'perAccount', label: 'دوران — بروكسي مختلف لكل حساب' },
                { value: 'single', label: 'بروكسي واحد للكل (غير محبذ)' },
                { value: 'none', label: 'بدون بروكسي' },
              ]}
            />
          </Field>
        </Group>

        <Group icon={Mail} title="مزوّد البريد (التحقق)" desc="لاستلام كود التحقق">
          <Field label="المزوّد">
            <Select
              value={cfg?.email?.provider || 'mailtm'}
              onChange={(e) => set('email.provider', e.target.value)}
              options={[
                { value: 'mailtm', label: 'mail.tm — مجاني بدون مفتاح' },
                { value: 'generic', label: 'مزوّد عام عبر HTTP API' },
              ]}
            />
          </Field>

          {cfg?.email?.provider === 'generic' ? (
            <>
              <Field label="رابط API" hint="يدعم {email} و {key} كمتغيرات.">
                <TextInput dir="ltr" placeholder="https://your-mail-api.com/latest?email={email}" value={cfg?.email?.baseUrl || ''} onChange={(e) => set('email.baseUrl', e.target.value)} />
              </Field>
              <Field label="المفتاح">
                <TextInput dir="ltr" type="password" value={cfg?.email?.apiKey || ''} onChange={(e) => set('email.apiKey', e.target.value)} />
              </Field>
            </>
          ) : (
            <p className="rounded-xl border border-emerald-500/20 bg-emerald-500/[0.06] px-3 py-2.5 text-[11px] leading-relaxed text-emerald-200">
              mail.tm يعمل بدون تسجيل — ينشئ بريد لكل حساب تلقائياً ويقرأ الكود، بدون أي مفتاح.
            </p>
          )}

          <Field label="نمط كود التحقق (Regex)">
            <TextInput dir="ltr" value={cfg?.email?.codeRegex || '(\\d{6})'} onChange={(e) => set('email.codeRegex', e.target.value)} />
          </Field>
        </Group>

        <Group icon={Smartphone} title="مزوّد الأرقام (اختياري)" desc="للتحقق بالجوال">
          <Field label="المزوّد">
            <Select
              value={cfg?.sms?.provider || '5sim'}
              onChange={(e) => set('sms.provider', e.target.value)}
              options={[
                { value: '5sim', label: '5sim.net' },
                { value: 'sms-activate', label: 'sms-activate.org' },
              ]}
            />
          </Field>
          <Field label="مفتاح API">
            <TextInput dir="ltr" type="password" placeholder="API key" value={cfg?.sms?.apiKey || ''} onChange={(e) => set('sms.apiKey', e.target.value)} />
          </Field>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="الدولة">
              <TextInput dir="ltr" value={cfg?.sms?.country || 'russia'} onChange={(e) => set('sms.country', e.target.value)} />
            </Field>
            <Field label="الخدمة">
              <TextInput dir="ltr" value={cfg?.sms?.service || 'instagram'} onChange={(e) => set('sms.service', e.target.value)} />
            </Field>
          </div>
        </Group>

        <Group icon={ShieldCheck} title="محلّل الكابتشا" desc="بدونه أي تحقق = فشل">
          <Field label="المزوّد">
            <Select
              value={cfg?.captcha?.provider || '2captcha'}
              onChange={(e) => set('captcha.provider', e.target.value)}
              options={[
                { value: '2captcha', label: '2captcha (ومتوافقيه)' },
                { value: 'capsolver', label: 'CapSolver' },
              ]}
            />
          </Field>
          <Field label="مفتاح API">
            <TextInput dir="ltr" type="password" placeholder="API key" value={cfg?.captcha?.apiKey || ''} onChange={(e) => set('captcha.apiKey', e.target.value)} />
          </Field>
          <Field label="رابط بديل (اختياري)">
            <TextInput dir="ltr" placeholder="https://2captcha.com" value={cfg?.captcha?.baseUrl || ''} onChange={(e) => set('captcha.baseUrl', e.target.value)} />
          </Field>
        </Group>

        <Group icon={Bell} title="الإشعارات (تلغرام)" desc="توصل بيانات كل حساب جاهز مباشرة">
          <Field label="توكن البوت">
            <TextInput dir="ltr" type="password" placeholder="123456:ABC-DEF…" value={cfg?.notify?.telegramToken || ''} onChange={(e) => set('notify.telegramToken', e.target.value)} />
          </Field>
          <Field label="Chat ID">
            <TextInput dir="ltr" placeholder="123456789" value={cfg?.notify?.chatId || ''} onChange={(e) => set('notify.chatId', e.target.value)} />
          </Field>
          <p className="text-[11px] leading-relaxed text-slate-500">
            سوّي بوت من @BotFather → خذ التوكن → أرسل له رسالة → خذ chat_id من @userinfobot.
          </p>
        </Group>
      </div>

      <Card className="p-5">
        <SectionTitle icon={Cpu} title="فحص سريع" desc="تأكد من كل مفتاح قبل ما تبدا دفعة كبيرة" />
        <div className="flex flex-wrap gap-2">
          <T kind="browser" label="المتصفح" />
          <T kind="email" label="البريد" />
          <T kind="sms" label="الأرقام" />
          <T kind="captcha" label="الكابتشا" />
          <T kind="telegram" label="تلغرام" />
        </div>
        {result && (
          <div
            className={`mt-3 flex items-start gap-2 rounded-xl border px-3 py-2.5 text-[11.5px] leading-relaxed ${
              result.ok
                ? 'border-emerald-500/25 bg-emerald-500/[0.07] text-emerald-200'
                : 'border-rose-500/25 bg-rose-500/[0.07] text-rose-200'
            }`}
          >
            {result.ok ? <CheckCircle2 size={14} className="mt-0.5 shrink-0" /> : <XCircle size={14} className="mt-0.5 shrink-0" />}
            <span dir="auto">{result.message}</span>
          </div>
        )}
      </Card>

      <div className="sticky bottom-3 z-10">
        <div className="card flex items-center justify-between gap-3 p-3 pl-4 shadow-glow">
          <p className="text-[11.5px] text-slate-400">
            <Lock size={12} className="inline text-plum-400" /> الإعدادات تنحفظ في <b className="text-slate-300">ملف على سيرفرك</b> — ما تطلع لأي جهة.
          </p>
          <Btn variant="primary" className="h-10 px-5" onClick={save} disabled={saving}>
            {saving ? <Loader2 size={15} className="animate-spin" /> : <Save size={15} />}
            {saving ? 'يحفظ…' : 'حفظ الإعدادات'}
          </Btn>
        </div>
      </div>
    </div>
  );
}
