# العملاء والخطط والديمو — Vortigate Motion

> نفس نظام Doodle World بالضبط، **بدون Supabase**. الأوامر بالإنجليزية والشرح بالعربية.

## 1. الفكرة

نسخة واحدة على `https://motion.vortigate.com/` تخدم كل العملاء. كل عميل = ملف واحد:

```
app/clients/<client-id>/client.json
```

| الرابط | ماذا يفتح |
|---|---|
| `https://motion.vortigate.com/` | المنصة العامة (`clients/public`)، أو العميل المحفوظ على هذا الجهاز |
| `/?client=public` | المنصة العامة: تصفح كل الألعاب، والمجانية فقط قابلة للعب |
| `/?client=demo` | الديمو العام: بدون تسجيل، ألعاب مختارة، جلسات محددة الوقت |
| `/?client=uno` | العميل UNO: يطلب الدخول، ثم ألعابه وهويته فقط |

* عند فتح رابط عميل مدفوع لأول مرة يتذكره الجهاز (مثل Doodle World).
* المجلدات التي تبدأ بـ `_` قوالب أو أرشيف، ولا يمكن فتحها.
* رابط لعميل غير موجود، أو منتهي، أو موقوف، أو لم يبدأ بعد، يُظهر شاشة واضحة بدل الدخول.

## 2. الخطط (`app/config/plans.json`)

| الخطة | دخول | الألعاب | ألعاب مقفلة ظاهرة | الهوية | محطات |
|---|---|---|---|---|---|
| `public` | لا | المجانية فقط | نعم (مع رسالة اشتراك) | — | — |
| `demo` | لا | قائمة `demo.games` | نعم | — | — |
| `home` | نعم | الكل | لا | لا | 1 |
| `school` | نعم | الكل | لا | شعار | 10 |
| `play-center` | نعم | الكل | لا | شعار + ألوان | 5 |
| `enterprise` | نعم | الكل + ألعاب خاصة | لا | كاملة | 50 |

كل قيمة قابلة للتعديل في `plans.json`، ويمكن تغطيتها لعميل واحد داخل `client.json`.

## 3. ملف العميل

```json
{
  "id": "uno",
  "plan": "play-center",
  "active": true,
  "displayName": { "en": "UNO Play Center", "ar": "مركز أونو للألعاب" },
  "subscription": { "start": "2026-12-01", "end": "2027-11-30" },
  "auth": { "username": "uno", "passwordSha256": "…" },
  "games": { "enabled": [], "disabled": [] },
  "categories": [],
  "maxStations": 5,
  "features": { "fullBodyTracking": true, "saveResults": true, "replay": true },
  "branding": { "name": {…}, "logo": "assets/clients/uno/logo.svg", "colors": { "primary": "#E4572E" } },
  "home": { "featuredGame": "bowling", "heroTitle": {…}, "heroText": {…}, "announcement": {…} },
  "contactUrl": "https://motion.vortigate.com/#/page/contact"
}
```

| الحقل | المعنى |
|---|---|
| `active` | `false` = إيقاف فوري، وتظهر شاشة "الحساب موقوف" |
| `subscription` | البداية والنهاية، ويوم النهاية مشمول حتى 23:59 |
| `auth` | اسم المستخدم + hash كلمة المرور (نفس معادلة Doodle World: `sha256("<id>:<password>")`) |
| `games.enabled` | فارغة = كل ألعاب الخطة. أسماء ألعاب = هذه فقط |
| `games.disabled` | ألعاب تُخفى عن هذا العميل |
| `categories` | فارغة = الكل، أو تصنيفات محددة فقط |
| `maxStations` | عدد المحطات المتفق عليه (معلومة تظهر للعميل، ولا يمكن فرضها بدون سيرفر) |
| `features` | `fullBodyTracking`، `saveResults`، `replay`… |
| `branding` / `home` | الشعار والألوان ومحتوى الصفحة الرئيسية (حسب ما تسمح به الخطة) |

## 4. الديمو (`clients/demo/client.json`)

```json
"demo": {
  "games": ["hand-challenge", "fruit-slice", "motion-adventure", "body-challenge", "boxing-fit", "ski-slalom", "bowling"],
  "sessionMinutes": 3,
  "maxSessionsPerDay": 10,
  "replay": true,
  "saveResults": false,
  "features": { "fullBodyTracking": true }
}
```

* لعب حقيقي بالكاميرا، وليس فيديو. شريط "الوضع التجريبي" ظاهر، ومؤقت الجلسة في اللعبة.
* عند انتهاء الوقت تظهر شاشة "انتهى وقت التجربة" مع زر "احصل على النسخة الكاملة".
* `maxSessionsPerDay` يُحسب لكل متصفح، ومسح بيانات المتصفح يعيد العداد (حد معروف لموقع ثابت).

## 5. إضافة عميل

**الأسهل:** `npm run admin` ثم "عميل جديد" (انظر `docs/ADMIN.md`).

أو من سطر الأوامر:

```bash
npm run new-client -- uno-amman --plan play-center --user uno --months 12 --name-en "UNO Amman" --name-ar "أونو عمّان"
```

ثم انشر: `git add -A && git commit -m "Add client uno-amman" && git push` (أو زر "نشر التغييرات" في لوحة الإدارة).

## 6. العمليات اليومية

| أريد أن… | ماذا أفعل |
|---|---|
| أجدد الاشتراك | غيّر `subscription.end` (أو زر +12 شهر في لوحة الإدارة)، ثم انشر |
| أوقف العميل فوراً | `"active": false`، ثم انشر |
| أغيّر كلمة المرور | لوحة الإدارة ← كلمة مرور جديدة، أو `npm run hash-password -- <id> '<pw>'` |
| أفعّل أو أعطّل ألعاباً | لوحة الإدارة ← الألعاب المفعّلة / المعطّلة |
| أغيّر قيود الديمو | لوحة الإدارة ← العرض التجريبي |

* تصل التغييرات إلى أجهزة العملاء خلال 5 دقائق أو عند إعادة التحميل، بعد انتهاء نشر GitHub Actions.
* تغيير ساعة الكمبيوتر للخلف لا يفيد: الوقت يؤخذ من السيرفر ويُحفظ أحدث وقت شوهد.

## 7. حدود الحماية (بدون سيرفر)

راجع `docs/SUBSCRIPTIONS.md`. باختصار: الحماية تمنع الاستخدام العادي والزوار، لكن ملفات الألعاب عامة على GitHub Pages، وعدد الأجهزة وإحصائيات الاستخدام لا يمكن فرضها أو جمعها مركزياً. كل التحقق يمر عبر `core/access-provider.js`، فيمكن إضافة سيرفر لاحقاً بدون إعادة بناء المنصة.
