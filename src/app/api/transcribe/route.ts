import { NextResponse } from "next/server";

export const maxDuration = 60;

const MAX_AUDIO_BYTES = 4 * 1024 * 1024;
const GROQ_TRANSCRIPTION_URL = "https://api.groq.com/openai/v1/audio/transcriptions";

export async function POST(request: Request) {
  const apiKey = process.env.GROQ_API_KEY;
  if (!apiKey) {
    return NextResponse.json(
      { error: "سرویس آنلاین تنظیم نشده است؛ GROQ_API_KEY را در تنظیمات محیطی پروژه وارد کنید." },
      { status: 503 },
    );
  }

  const origin = request.headers.get("origin");
  if (!origin || origin !== new URL(request.url).origin) {
    return NextResponse.json({ error: "درخواست غیرمجاز است." }, { status: 403 });
  }

  let formData: FormData;
  try {
    formData = await request.formData();
  } catch {
    return NextResponse.json({ error: "داده صوتی معتبر دریافت نشد." }, { status: 400 });
  }

  const file = formData.get("file");
  if (!(file instanceof File) || file.type !== "audio/wav") {
    return NextResponse.json({ error: "فایل صوتی WAV معتبر نیست." }, { status: 400 });
  }
  if (file.size === 0 || file.size > MAX_AUDIO_BYTES) {
    return NextResponse.json({ error: "اندازه بخش صوتی از حد مجاز بیشتر است." }, { status: 413 });
  }

  const upstreamForm = new FormData();
  upstreamForm.append("file", file, "audio.wav");
  upstreamForm.append("model", "whisper-large-v3");
  upstreamForm.append("language", "fa");
  upstreamForm.append("response_format", "verbose_json");
  upstreamForm.append("timestamp_granularities[]", "segment");
  upstreamForm.append("temperature", "0");
  const rawContext = formData.get("context");
  const context = typeof rawContext === "string"
    ? rawContext.replace(/[\u0000-\u001f\u007f]/g, " ").trim().slice(0, 200)
    : "";
  const prompt = [
    "گفتار فارسی است. متن را عیناً و بدون خلاصه‌سازی بنویس. از املای معیار فارسی و حروف «ی» و «ک» فارسی استفاده کن. واژه نامفهوم را حدس نزن.",
    context ? `املای درست نام‌ها و واژه‌های این فایل: ${context}.` : "",
  ].filter(Boolean).join(" ");
  upstreamForm.append("prompt", prompt);

  let upstream: Response;
  try {
    upstream = await fetch(GROQ_TRANSCRIPTION_URL, {
      method: "POST",
      headers: { Authorization: `Bearer ${apiKey}` },
      body: upstreamForm,
      signal: AbortSignal.timeout(55_000),
    });
  } catch {
    return NextResponse.json({ error: "ارتباط با سرویس تبدیل برقرار نشد؛ دوباره تلاش کنید." }, { status: 502 });
  }

  if (!upstream.ok) {
    const errorBody = await upstream.json().catch(() => null) as { error?: { message?: string } } | null;
    if (upstream.status === 429) {
      return NextResponse.json({ error: "سهمیه رایگان یا محدودیت درخواست سرویس پر شده است؛ بعداً دوباره تلاش کنید." }, { status: 429 });
    }
    if (upstream.status === 401) {
      return NextResponse.json({ error: "کلید Groq معتبر نیست؛ تنظیم GROQ_API_KEY را بررسی کنید." }, { status: 502 });
    }
    return NextResponse.json(
      { error: errorBody?.error?.message || "سرویس آنلاین نتوانست صدا را تبدیل کند." },
      { status: 502 },
    );
  }

  const transcription = await upstream.json() as {
    text?: string;
    segments?: Array<{ start?: number; end?: number; text?: string }>;
  };
  return NextResponse.json({
    text: transcription.text ?? "",
    segments: (transcription.segments ?? []).map((segment) => ({
      start: segment.start ?? 0,
      end: segment.end ?? segment.start ?? 0,
      text: segment.text ?? "",
    })),
  });
}
