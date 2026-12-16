# النشر على GitHub Pages + motion.vortigate.com

## 1. المستودع (مرة واحدة)

1. أنشئ مستودعاً جديداً على GitHub باسم `vortigate-motion` في حساب **MuhyeAlRaie** (خاص Private أو عام).
2. من مجلد المشروع:
   ```bash
   git init
   git add -A
   git commit -m "Vortigate Motion 1.0"
   git branch -M main
   git remote add origin https://github.com/MuhyeAlRaie/vortigate-motion.git
   git push -u origin main
   ```
3. في GitHub: **Settings ← Pages ← Build and deployment ← Source = GitHub Actions**.
   ملاحظة: GitHub Pages لمستودع خاص يحتاج حساباً مدفوعاً (Pro). مع الحساب المجاني اجعل المستودع عاماً، مثل Doodle World.

## 2. الدومين

1. الملف `app/CNAME` فيه `motion.vortigate.com`.
2. عند مزود الـ DNS لـ `vortigate.com` أضف سجلاً:
   `CNAME   motion   →   muhyealraie.github.io`
3. في GitHub ← Settings ← Pages: تأكد أن Custom domain = `motion.vortigate.com`، وفعّل **Enforce HTTPS**. الكاميرا تحتاج HTTPS.

## 3. ماذا يحدث عند كل push

`.github/workflows/deploy.yml`:
1. `npm test` (الاختبارات)
2. `npm run check-clients` (أي ملف عميل خاطئ يوقف النشر، فلا يتعطل أي عميل)
3. `npm run check-games`
4. `npm run vendor:models` (تحميل نماذج MediaPipe لتُخدم من نفس الدومين)
5. نشر مجلد `app/` فقط

## 4. لا أسرار في المستودع

لا يوجد أي مفتاح سري، ولا Supabase، ولا خدمات مدفوعة. كلمات مرور العملاء مخزنة كـ hash فقط. لوحة الإدارة لا تُنشر.

## 5. محلياً

```bash
npm run serve         # http://localhost:8080
npm run vendor:models # اختياري: تحميل النماذج محلياً (بدونها تُحمّل من خوادم Google عند أول تشغيل)
```
