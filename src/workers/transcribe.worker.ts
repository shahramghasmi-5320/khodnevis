type WorkerMessage = {
  type: "transcribe";
  samples: ArrayBuffer;
  samplingRate: number;
  context?: string;
};

type TranscriptionSegment = {
  start: number;
  end: number;
  text: string;
};

type TranscriptionResponse = {
  segments?: TranscriptionSegment[];
  text?: string;
  error?: string;
};

function normalizePersianText(value: string) {
  return value
    .normalize("NFC")
    .replace(/ي/g, "ی")
    .replace(/ك/g, "ک")
    .replace(/نمی\s+(?=[\p{L}])/gu, "نمی‌")
    .replace(/می\s+(?=[\p{L}])/gu, "می‌")
    .replace(/\s+([،؛:!?؟,.])/gu, "$1")
    .replace(/([،؛:!?؟,.])(?=\S)/gu, "$1 ")
    .trim();
}

function makeWav(samples: Float32Array, sampleRate: number) {
  const bytesPerSample = 2;
  const dataSize = samples.length * bytesPerSample;
  const buffer = new ArrayBuffer(44 + dataSize);
  const view = new DataView(buffer);
  const writeString = (offset: number, value: string) => {
    for (let i = 0; i < value.length; i++) view.setUint8(offset + i, value.charCodeAt(i));
  };

  writeString(0, "RIFF");
  view.setUint32(4, 36 + dataSize, true);
  writeString(8, "WAVE");
  writeString(12, "fmt ");
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 1, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * bytesPerSample, true);
  view.setUint16(32, bytesPerSample, true);
  view.setUint16(34, 16, true);
  writeString(36, "data");
  view.setUint32(40, dataSize, true);

  for (let i = 0; i < samples.length; i++) {
    const sample = Math.max(-1, Math.min(1, samples[i]));
    view.setInt16(44 + i * bytesPerSample, sample < 0 ? sample * 0x8000 : sample * 0x7fff, true);
  }
  return new Blob([buffer], { type: "audio/wav" });
}

self.onmessage = async (event: MessageEvent<WorkerMessage>) => {
  if (event.data.type !== "transcribe") return;

  try {
    const samples = new Float32Array(event.data.samples);
    const sampleRate = event.data.samplingRate;
    const chunkSeconds = 30;
    const chunkSamples = sampleRate * chunkSeconds;
    const totalChunks = Math.ceil(samples.length / chunkSamples);
    const subtitles: Array<{ id: string; start: number; end: number; text: string }> = [];

    for (let index = 0; index < totalChunks; index++) {
      const startSample = index * chunkSamples;
      const endSample = Math.min(startSample + chunkSamples, samples.length);
      const offsetSeconds = startSample / sampleRate;
      const audioFile = makeWav(samples.subarray(startSample, endSample), sampleRate);
      const formData = new FormData();
      formData.append("file", audioFile, `audio-part-${index + 1}.wav`);
      if (event.data.context?.trim()) {
        formData.append("context", event.data.context.trim().slice(0, 200));
      }

      (self as unknown as { postMessage: (message: unknown) => void }).postMessage({
        type: "status",
        status: `ارسال بخش ${index + 1} از ${totalChunks} برای تبدیل آنلاین...`,
      });

      const response = await fetch(new URL("/api/transcribe", self.location.origin), {
        method: "POST",
        body: formData,
      });
      const result = await response.json() as TranscriptionResponse;
      if (!response.ok) {
        throw new Error(result.error || `خطا از سرویس تبدیل (${response.status})`);
      }

      if (result.segments?.length) {
        for (const segment of result.segments) {
          const text = normalizePersianText(segment.text ?? "");
          if (!text) continue;
          subtitles.push({
            id: crypto.randomUUID(),
            start: offsetSeconds + Math.max(0, segment.start),
            end: offsetSeconds + Math.max(segment.start, segment.end),
            text,
          });
        }
      } else if (result.text?.trim()) {
        subtitles.push({
          id: crypto.randomUUID(),
          start: offsetSeconds,
          end: endSample / sampleRate,
          text: normalizePersianText(result.text),
        });
      }

      (self as unknown as { postMessage: (message: unknown) => void }).postMessage({
        type: "progress",
        progress: Math.round(((index + 1) / totalChunks) * 100),
      });
    }

    (self as unknown as { postMessage: (message: unknown) => void }).postMessage({
      type: "result",
      chunks: subtitles.sort((a, b) => a.start - b.start),
    });
  } catch (error) {
    const detail = error instanceof Error ? error.message : String(error);
    (self as unknown as { postMessage: (message: unknown) => void }).postMessage({
      type: "error",
      error: detail.slice(0, 200),
    });
  }
};
