import type { Subtitle } from "@/types/subtitle";

export function secondsToSrt(value: number) {
  const safe = Math.max(0, value);
  const ms = Math.round((safe - Math.floor(safe)) * 1000);
  const totalSeconds = Math.floor(safe);
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  return `${String(hours).padStart(2, "0")}:${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")},${String(ms).padStart(3, "0")}`;
}

export function secondsToVtt(value: number) {
  const safe = Math.max(0, value);
  const ms = Math.round((safe - Math.floor(safe)) * 1000);
  const totalSeconds = Math.floor(safe);
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  return `${String(hours).padStart(2, "0")}:${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}.${String(ms).padStart(3, "0")}`;
}

export function subtitlesToSrt(subtitles: Subtitle[]) {
  return subtitles
    .sort((a, b) => a.start - b.start)
    .map((item, index) => `${index + 1}\n${secondsToSrt(item.start)} --> ${secondsToSrt(item.end)}\n${item.text}`)
    .join("\n\n");
}

export function subtitlesToVtt(subtitles: Subtitle[]) {
  return `WEBVTT\n\n${subtitles
    .sort((a, b) => a.start - b.start)
    .map((item) => `${secondsToVtt(item.start)} --> ${secondsToVtt(item.end)}\n${item.text}`)
    .join("\n\n")}`;
}

function parseTime(value: string) {
  const clean = value.trim().replace(",", ".");
  const parts = clean.split(":").map(Number);
  if (parts.length === 3) return parts[0] * 3600 + parts[1] * 60 + parts[2];
  if (parts.length === 2) return parts[0] * 60 + parts[1];
  return Number(clean) || 0;
}

export function parseSubtitleFile(content: string): Subtitle[] {
  const cleaned = content.replace(/^\uFEFF/, "").replace(/\r/g, "").trim();
  if (cleaned.startsWith("WEBVTT")) {
    const blocks = cleaned.split(/\n\n+/).slice(1);
    return blocks.flatMap((block) => {
      const lines = block.split("\n").filter(Boolean);
      const timing = lines.find((line) => line.includes("-->"));
      if (!timing) return [];
      const [startText, endText] = timing.split("-->").map((part) => part.trim().split(" ")[0]);
      const timingIndex = lines.indexOf(timing);
      return [{
        id: crypto.randomUUID(),
        start: parseTime(startText),
        end: parseTime(endText),
        text: lines.slice(timingIndex + 1).join("\n").replace(/<[^>]+>/g, ""),
      }];
    });
  }

  const blocks = cleaned.split(/\n\n+/);
  return blocks.flatMap((block) => {
    const lines = block.split("\n").filter(Boolean);
    const timingIndex = lines.findIndex((line) => line.includes("-->"));
    if (timingIndex === -1) return [];
    const [startText, endText] = lines[timingIndex].split("-->").map((part) => part.trim());
    return [{
      id: crypto.randomUUID(),
      start: parseTime(startText),
      end: parseTime(endText),
      text: lines.slice(timingIndex + 1).join("\n"),
    }];
  });
}
