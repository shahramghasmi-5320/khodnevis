# خودنویس (KHODNEVIS)

یک زیرنویس‌ساز فارسی و ویرایشگر ویدئو. ویدئو روی دستگاه می‌ماند؛ برای تبدیل آنلاین، فقط صدای استخراج‌شده در قطعه‌های کوتاه به Groq فرستاده می‌شود.

## اجرا در محیط توسعه

```bash
npm install
npm run dev
```

آدرس `http://localhost:3000` را باز کنید.

برای فعال‌کردن تبدیل گفتار به متن آنلاین، یک حساب Groq بسازید و کلید API را در `.env.local` قرار دهید:

```env
GROQ_API_KEY=کلید_شخصی_شما
```

سرویس Groq پلن رایگان محدود دارد. هنگام رسیدن به محدودیت، درخواست‌ها با پیام مشخص متوقف می‌شوند؛ کلید را در کد یا GitHub قرار ندهید.

## Build و اجرای نسخه تولید

```bash
npm run build
npm start
```

## انتشار روی GitHub

```bash
git init
git add .
git commit -m "Initial commit"
git branch -M main
git remote add origin https://github.com/USERNAME/khodnevis.git
git push -u origin main
```

## انتشار روی Vercel

1. مخزن پروژه را روی GitHub ایجاد و پوش کنید.
2. در `vercel.com/new` مخزن را وارد کنید.
3. گزینه‌های پیش‌فرض Next.js را بپذیرید و روی Deploy کلیک کنید.
4. در بخش Environment Variables مقدار `GROQ_API_KEY` را اضافه و سپس Deploy را اجرا کنید. فایل `.env.example` نمونه متغیر را دارد.

## امکانات فعلی

- رابط فارسی RTL و طراحی Dark Mode Responsive
- آپلود و پیش‌نمایش MP4، MOV و WebM
- ایجاد، ویرایش، حذف، تقسیم، ادغام و جست‌وجوی زیرنویس
- ویرایش زمان‌بندی و تایم‌لاین بصری
- ورود و خروجی SRT و VTT
- ۱۲ قالب آماده و کنترل‌های استایل زنده
- ذخیره پروژه‌ها در IndexedDB
- تشخیص سکوت با Web Audio API
- زیرنویس خودکار آنلاین با Whisper Large v3 Turbo روی پلن رایگان محدود Groq
- رندر MP4 از طریق FFmpeg.wasm روی دستگاه
- آماده‌سازی PWA و کش اپلیکیشن
