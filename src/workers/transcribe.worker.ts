import { env, pipeline } from "@huggingface/transformers";

type WorkerMessage = { type: "transcribe"; samples: ArrayBuffer; samplingRate: number };
type ModelProgress = {
  status?: string;
  progress?: number;
};

self.onmessage = async (event: MessageEvent<WorkerMessage>) => {
  if (event.data.type !== "transcribe") return;

  try {
    env.allowLocalModels = false;
    env.useBrowserCache = true;
    if (env.backends?.onnx?.wasm) {
      env.backends.onnx.wasm.numThreads = 1;
    }

    (self as unknown as { postMessage: (message: unknown) => void }).postMessage({
      type: "status",
      status: "در حال دانلود مدل Whisper...",
    });

    let highestProgress = 0;
    const recognizer = await pipeline(
      "automatic-speech-recognition",
      "Xenova/whisper-base",
      {
        dtype: "q8",
        progress_callback: (progress: ModelProgress) => {
          if (progress.status !== "progress_total" && progress.status !== "progress") return;
          highestProgress = Math.max(highestProgress, progress.progress ?? 0);
          (self as unknown as { postMessage: (message: unknown) => void }).postMessage({
            type: "progress",
            progress: Math.min(99, highestProgress),
          });
        },
      }
    );

    (self as unknown as { postMessage: (message: unknown) => void }).postMessage({
      type: "status",
      status: "مدل آماده شد؛ در حال پردازش صداست. این مرحله بسته به دستگاه ممکن است زمان ببرد.",
    });

    const samples = new Float32Array(event.data.samples);
    const result = await (recognizer as unknown as (input: unknown, options: Record<string, unknown>) => Promise<{ text?: string; chunks?: Array<{ text?: string; timestamp?: [number | null, number | null] }> }>)(samples, {
      chunk_length_s: 30,
      stride_length_s: 5,
      return_timestamps: true,
      language: "fa",
      task: "transcribe",
      sampling_rate: event.data.samplingRate,
      temperature: 0,
      condition_on_previous_text: false,
      no_speech_threshold: 0.6,
    });

    const chunks = Array.isArray(result.chunks)
      ? result.chunks
          .filter((chunk: { text?: string; timestamp?: [number | null, number | null] }) => chunk.text?.trim())
          .filter((chunk: { text?: string }) => {
            const text = chunk.text?.trim() ?? "";
            if (!text) return false;
            const repeated = /(.{2,})\1{2,}/.test(text);
            return !repeated;
          })
          .map((chunk: { text?: string; timestamp?: [number | null, number | null] }) => ({
            id: crypto.randomUUID(),
            start: chunk.timestamp?.[0] ?? 0,
            end: chunk.timestamp?.[1] ?? (chunk.timestamp?.[0] ?? 0) + 2,
            text: chunk.text!.trim(),
          }))
      : [{
          id: crypto.randomUUID(),
          start: 0,
          end: 0,
          text: typeof result.text === "string" ? result.text.trim() : "",
        }];

    (self as unknown as { postMessage: (message: unknown) => void }).postMessage({
      type: "result",
      chunks,
    });
  } catch (error) {
    const detail = error instanceof Error ? error.message : String(error);
    (self as unknown as { postMessage: (message: unknown) => void }).postMessage({
      type: "status",
      status: `اجرای مدل ناموفق بود: ${detail.slice(0, 180)}`,
    });
  }
};
