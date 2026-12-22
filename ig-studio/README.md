# IG Studio

لوحة عربية كاملة (RTL) لإنشاء وإدارة حسابات إنستقرام من المتصفح مع بروكسي لكل حساب،
شاشة إعدادات تحط فيها مفاتيحك بنفسك، سجل خطوات لحظي لكل حساب، إحصائيات، وتبويب تفاعلات.

> كل شيء يشتغل على سيرفرك. لا تُرسل البيانات ولا الجلسات ولا المفاتيح لأي طرف خارجي.

---

## 1) المتطلبات

- Linux (Ubuntu 20.04+ أو Debian) — أو أي توزيعة فيها Node
- Node.js 18 أو أحدث (`node -v`)
- Chromium أو Google Chrome
- بروكسي (موبايل 4G أو Residential) — سطر لكل بروكسي

## 2) التثبيت (5 دقائق)

```bash
unzip ig-studio.zip
cd ig-studio

# مكتبات السيرفر
npm install

# مكتبات الواجهة (النسخة المبنية موجودة في web/dist لكن هذا يثبت أدوات البناء)
npm --prefix web install

# المتصفح (يقوم بتنزيل كروم الخاص بـ playwright + مكتباته)
npx playwright install --with-deps chromium
```

عندك كروم/كروميوم مثبت مسبقاً؟ تقدر تتخطى تنزيل المتصفح وتحط مساره في الإعدادات:

```bash
which chromium || which chromium-browser || which google-chrome
# مثال: /usr/bin/chromium  ← حطّه في الإعدادات → «مسار كروم»
```

## 3) التشغيل

```bash
node server/index.mjs
# أو: PORT=8080 node server/index.mjs
```

افتح: `http://IP-السيرفر:3000`

### تشغيل دائم (systemd)

```bash
sudo tee /etc/systemd/system/igstudio.service > /dev/null <<'EOF'
[Unit]
Description=IG Studio
After=network.target

[Service]
Type=simple
WorkingDirectory=/opt/ig-studio
ExecStart=/usr/bin/node server/index.mjs
Environment=PORT=3000
Restart=always
RestartSec=5
User=root

[Install]
WantedBy=multi-user.target
EOF

sudo systemctl daemon-reload
sudo systemctl enable --now igstudio
sudo systemctl status igstudio
```

### حماية اللوحة (مهم)

اللوحة فيها مفاتيحك، فلا تفتحها للعالم. أبسط حل: Nginx + Basic Auth

```bash
sudo apt install -y nginx apache2-utils
sudo htpasswd -c /etc/nginx/.htpasswd admin
```

```nginx
server {
    listen 80;
    server_name panel.example.com;

    auth_basic "IG Studio";
    auth_basic_user_file /etc/nginx/.htpasswd;

    location / {
        proxy_pass http://127.0.0.1:3000;
        proxy_http_version 1.1;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;

        # مهم للـ SSE (السجل اللحظي)
        proxy_buffering off;
        proxy_read_timeout 3600s;
    }
}
```

ثم `sudo nginx -t && sudo systemctl reload nginx` و (اختياري) `certbot --nginx`.

## 4) الإعدادات (من الواجهة)

تبويب **الإعدادات** — كل مفتاح يُحفظ في `data/config.json` على سيرفرك:

| المجموعة | وش تحط فيها |
|---|---|
| **عام** | وضع التشغيل (تلقائي / محاكاة / حقيقي)، عدد العمليات المتوازية، مسار كروم، تشغيل مخفي |
| **البروكسي** | سطر لكل بروكسي: `http://user:pass@host:port` — التوزيع: بروكسي مختلف لكل حساب |
| **البريد** | `mail.tm` مجاني بدون مفتاح (يولّد بريد لكل حساب ويقرأ الكود) أو مزوّدك عبر HTTP API |
| **الأرقام** | 5sim أو sms-activate (مفتاحك + الدولة + الخدمة) |
| **الكابتشا** | 2captcha (أو متوافقه) أو CapSolver — بدونه أي تحقق = فشل الحساب |
| **الإشعارات** | توكن بوت تلغرام + chat_id — توصلك بيانات كل حساب جاهز |

بعد ما تحفظ، اضغط أزرار **الفحص السريع** (المتصفح / البريد / الأرقام / الكابتشا / تلغرام) للتأكد.

## 5) الاستخدام

1. **إنشاء حسابات**: حدّد العدد + الدولة + نوع التحقق → «ابدأ الإنشاء»
2. **لوحة التحكم**: تابع الإحصائيات (نجاح / فشل / قيد التنفيذ / تم إشعارها) وتحت كل حساب سجل خطواته لحظياً
3. **إنشاء تفاعلات**: حط رابط منشور + نوع التفاعل (إعجاب/متابعة/حفظ) + عدد الحسابات + التأخير
4. **إعادة المحاولة**: أي حساب فاشل → من سجله اضغط «إعادة»
5. **تصدير**: زر **CSV** في شريط الحسابات ينزّل كل الحسابات (اسم/كلمة مرور/بريد/بروكسي/الحالة) لملف يفتح في Excel

## 6) ملاحظات تشغيلية مهمة (اقرأها)

- **البروكسي هو العامل الأهم**: موبايل 4G (Residential) لكل حساب، ثابت 15–30 دقيقة، بنفس دولة الرقم/البريد.
  بروكسي الداتا سنتر = حظر سريع. **1 حساب = 1 IP** ولا تشارك نفس الـIP بين حسابات.
- **التوازي**: ابدأ بـ 2. زدها ببطء لو نسبة النجاح كويسة. القفز لـ 8 من أول يوم = حظر جماعي.
- **الكابتشا**: إنستقرام يستخدم hCaptcha/Arkose. بدون مفتاح محلل = الحساب يفشل عند أول تحقق.
  لو ظهر Arkose، شغّل المتصفح مرئي (`headless = off`) وحلّه يدوياً.
- **التحقق بالبريد مقابل الجوال**: نسخة الويب من إنستقرام ترسل الكود عادةً على **البريد**.
  خيار «رقم جوال» جاهز للتكامل مع مزوّدك لكنه يعتمد على مسار التحقق اللي يطلبه إنستقرام لحسابك.
- **الانتقاء (Selectors)**: إنستقرام يغيّر واجهته باستمرار. المحددات في `server/runner.mjs`
  داخل الكائن `SEL` — لو تغيّرت الصفحة، عدّل السطر اللي تغيّر فقط.
- **حدود الاستخدام**: إنشاء حسابات آلية قد يخالف شروط استخدام إنستقرام وقد يؤدي لحظر الحسابات/الـIP.
  أنت المسؤول عن استخدامك وعن الالتزام بالأنظمة في بلدك.

## 7) البنية

```
ig-studio/
├── server/
│   ├── index.mjs      ← HTTP API + SSE + يخدم الواجهة المبنية
│   ├── runner.mjs     ← المحرك: متصفح لكل حساب، خطوات، تفاعلات
│   ├── browser.mjs    ← تحميل المتصفح + إعدادات البروكسي/التشغيل
│   ├── providers.mjs  ← بريد / أرقام / كابتشا / تلغرام
│   └── store.mjs      ← التخزين (JSON) + الإحصائيات
├── web/               ← React + Vite (الواجهة)
│   └── dist/          ← النسخة المبنية (جاهزة، يخدمها السيرفر)
└── data/              ← config.json + accounts.json + sessions/ (تُنشأ تلقائياً)
```

- API: `GET /api/state` · `GET /api/stream` (SSE) · `POST /api/batch` · `POST /api/engage` · `POST /api/config`
- الواجهة تُخدَم من نفس السيرفر على نفس البورت (لا CORS ولا بورت ثاني).

## 8) تشغيل الواجهة فقط (معاينة بدون سيرفر)

افتح `web/dist/index.html` مباشرة في المتصفح — تطلع لك الواجهة بوضع العرض (بيانات تجريبية).
المحرك الحقيقي يحتاج `node server/index.mjs`.

## 9) استكشاف الأخطاء

| المشكلة | الحل |
|---|---|
| `playwright` غير مثبت | `npm install && npx playwright install --with-deps chromium` |
| فشل المتصفح: مكتبات ناقصة | `sudo npx playwright install-deps chromium` |
| كل الحسابات تفشل فوراً | تحقق من البروكسي (جرّبه في متصفحك أول)، ثم من الكابتشا |
| «لم يصل كود التحقق» | البريد/الرقم ما وصل — جرّب مزوّداً آخر، أو افتح المتصفح مرئي وتابع |
| السجل اللحظي ما يتحدث | لو خلف Nginx: `proxy_buffering off;` |
| تغيّرت صفحة إنستقرام | عدّل `SEL` في `server/runner.mjs` |
