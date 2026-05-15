# Dorx Agent Discord - Project Rules

## 📂 المشروع
- **الاسم:** dorx-agent-discord
- **المسار:** `/home/userland/dorx-agent-discord`
- **الريبو:** https://github.com/KTAI-Official/dorx-agent-discord
- **الفرع الرئيسي:** `main`

## 🔐 GitHub Token
- تم تخزين التوكن في git credential store (ملف `.git-credentials`)
- ما تنساش: التوكن مربوط بحسابك الشخصي
- **الأمان:** ملف `.git-credentials` و `.env` مضافين لـ `.gitignore` عشان ما تتحملش على الريبو

## 🚀 رفع التعديلات (Push)
```bash
git add .
git commit -m "وصف التعديل"
git push origin main
```
التوكن مخزن تلقائياً، ما رح يطلب منك تعيد إدخاله.

## 📜 القوانين
1. **ما تحملش `.env`** - فيه Discord Bot Token وأسرار الحساب
2. **ما تحملش `.git-credentials`** - فيه GitHub Token
3. **قبل ما ترفع تعديلات:** تأكد من `.gitignore` عشان ما تنزل ملفات حساسة
4. **الـ remote URL:** `https://github.com/KTAI-Official/dorx-agent-discord.git` (بدون توكن بالـ URL)
5. **التوكن:** مخزن في git credential store (ملف `.git-credentials`). لو احتجت تعيد تعيينه: `git credential-store store`

## 📦 تشغيل المشروع
- `npm run dev` → للتطوير
- `npm run build` → للبناء
- `npm start` → للتشغيل الإنتاجي

## ⚙️ المتغيرات البيئية (Environment Variables)
موجودة في ملف `.env`:
- `DISCORD_BOT_TOKEN` - توكن بوت الديسكورد
- `DISCORD_CLIENT_ID`
- `DISCORD_CLIENT_SECRET`
- `SESSION_SECRET`
- `NODE_ENV=production`
- `PORT=1096`

## 🛠 التقنيات المستخدمة
- Discord.js v14
- Express + React (Vite)
- PostgreSQL + Drizzle ORM
- Tailwind CSS
- TypeScript
- Shoukaku (Music)
- ffmpeg

## 💡 ملاحظات
- إذا أحد غيرك اشتغل على المشروع، يتأكد يكون مسوي `git pull` أولاً
- التوكن حق GitHub شخصي وما يصير تشاركه مع أحد
- أي ملفات حساسة تأكد إنها في `.gitignore` قبل الإضافة
