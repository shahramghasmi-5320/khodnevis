import type { SubtitleStyle } from "@/types/subtitle";

export type SubtitleTemplate = { id: string; name: string; description: string; style: SubtitleStyle };

export const templates: SubtitleTemplate[] = [
  { id: "simple", name: "ساده سفید", description: "روشن و خوانا", style: { fontFamily: "Vazirmatn", fontSize: 24, textColor: "#ffffff", activeColor: "#ffffff", backgroundColor: "#000000", opacity: 0, margin: 7, shadow: 4, weight: 600, position: "bottom", lineHeight: 1.45 } },
  { id: "cinematic", name: "سینمایی", description: "برای فیلم و مستند", style: { fontFamily: "Vazirmatn", fontSize: 27, textColor: "#fff4dc", activeColor: "#ffd166", backgroundColor: "#0a0a0a", opacity: 72, margin: 9, shadow: 8, weight: 700, position: "bottom", lineHeight: 1.35 } },
  { id: "podcast", name: "پادکستی", description: "کامل و واضح", style: { fontFamily: "Vazirmatn", fontSize: 22, textColor: "#ffffff", activeColor: "#a78bfa", backgroundColor: "#17152c", opacity: 82, margin: 5, shadow: 3, weight: 600, position: "bottom", lineHeight: 1.5 } },
  { id: "karaoke", name: "کلمه فعال رنگی", description: "برای کلیپ موسیقی", style: { fontFamily: "Vazirmatn", fontSize: 30, textColor: "#ffffff", activeColor: "#ffcf33", backgroundColor: "#111827", opacity: 20, margin: 7, shadow: 7, weight: 800, position: "bottom", lineHeight: 1.25 } },
  { id: "minimal", name: "مینیمال", description: "کم‌حجم و مدرن", style: { fontFamily: "Vazirmatn", fontSize: 21, textColor: "#f8fafc", activeColor: "#f8fafc", backgroundColor: "#000000", opacity: 10, margin: 5, shadow: 2, weight: 500, position: "bottom", lineHeight: 1.4 } },
  { id: "news", name: "خبری", description: "مناسب خبر و گزارش", style: { fontFamily: "Vazirmatn", fontSize: 23, textColor: "#ffffff", activeColor: "#ffffff", backgroundColor: "#c2410c", opacity: 92, margin: 4, shadow: 1, weight: 700, position: "bottom", lineHeight: 1.35 } },
  { id: "education", name: "آموزشی", description: "شفاف و متعادل", style: { fontFamily: "Vazirmatn", fontSize: 25, textColor: "#172554", activeColor: "#2563eb", backgroundColor: "#ffffff", opacity: 88, margin: 6, shadow: 3, weight: 650, position: "bottom", lineHeight: 1.45 } },
  { id: "social", name: "شبکه‌های اجتماعی", description: "بزرگ و برجسته", style: { fontFamily: "Vazirmatn", fontSize: 34, textColor: "#ffffff", activeColor: "#22d3ee", backgroundColor: "#111827", opacity: 85, margin: 8, shadow: 8, weight: 800, position: "center", lineHeight: 1.2 } },
  { id: "bold", name: "Bold", description: "حجم و تأکید بالا", style: { fontFamily: "Vazirmatn", fontSize: 32, textColor: "#ffffff", activeColor: "#facc15", backgroundColor: "#000000", opacity: 75, margin: 6, shadow: 6, weight: 900, position: "bottom", lineHeight: 1.2 } },
  { id: "black-box", name: "کادر مشکی", description: "پس‌زمینه کادر‌دار", style: { fontFamily: "Vazirmatn", fontSize: 24, textColor: "#ffffff", activeColor: "#ffffff", backgroundColor: "#000000", opacity: 95, margin: 7, shadow: 2, weight: 700, position: "bottom", lineHeight: 1.4 } },
  { id: "gradient", name: "گرادیانی", description: "جذاب و مدرن", style: { fontFamily: "Vazirmatn", fontSize: 26, textColor: "#ffffff", activeColor: "#67e8f9", backgroundColor: "#7c3aed", opacity: 78, margin: 7, shadow: 7, weight: 750, position: "bottom", lineHeight: 1.35 } },
  { id: "modern", name: "مدرن", description: "طراحی روز و حرفه‌ای", style: { fontFamily: "Vazirmatn", fontSize: 24, textColor: "#f8fafc", activeColor: "#2dd4bf", backgroundColor: "#0f172a", opacity: 82, margin: 6, shadow: 5, weight: 650, position: "bottom", lineHeight: 1.45 } },
];
