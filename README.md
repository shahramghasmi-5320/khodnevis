# خودنویس (KHODNEVIS)

یک زیرنویس‌ساز فارسی و ویرایشگر ویدئو در مرورگر. پردازش فایل‌ها روی دستگاه اجرا می‌شود و ویدئوها به سرور ارسال نمی‌شوند.

## اجرا در محیط توسعه

```bash
npm install
npm run dev
```

آدرس `http://localhost:3000` را باز کنید.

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
4. این نسخه به API Key، دیتابیس یا Secret نیاز ندارد.

## امکانات فعلی

- رابط فارسی RTL و طراحی Dark Mode Responsive
- آپلود و پیش‌نمایش MP4، MOV و WebM
- ایجاد، ویرایش، حذف، تقسیم، ادغام و جست‌وجوی زیرنویس
- ویرایش زمان‌بندی و تایم‌لاین بصری
- ورود و خروجی SRT و VTT
- ۱۲ قالب آماده و کنترل‌های استایل زنده
- ذخیره پروژه‌ها در IndexedDB
- تشخیص سکوت با Web Audio API
- زیرنویس خودکار Whisper با Transformers.js در Web Worker
- رندر MP4 از طریق FFmpeg.wasm روی دستگاه
- آماده‌سازی PWA و کش اپلیکیشن
