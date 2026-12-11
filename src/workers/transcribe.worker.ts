import { env, pipeline } from "@huggingface/transformers";

type WorkerMessage = { type: "transcribe"; samples: ArrayBuffer; samplingRate: number };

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

    const recognizer = await pipeline(
      "automatic-speech-recognition",
      "Xenova/whisper-tiny",
      {
        dtype: "q8",
        progress_callback: (progress: { progress?: number; status?: string }) => {
          (self as unknown as { postMessage: (message: unknown) => void }).postMessage({
            type: "progress",
            progress: progress.progress ?? 0,
          });
        },
      }
    );

    (self as unknown as { postMessage: (message: unknown) => void }).postMessage({
      type: "status",
      status: "در حال تبدیل گفتار...",
    });

    const samples = new Float32Array(event.data.samples);
    const result = await (recognizer as unknown as (input: unknown, options: Record<string, unknown>) => Promise<{ text?: string; chunks?: Array<{ text?: string; timestamp?: [number | null, number | null] }> }>)(samples, {
      chunk_length_s: 30,
      stride_length_s: 5,
      return_timestamps: true,
      language: "fa",
      task: "transcribe",
      sampling_rate: event.data.samplingRate,
    });

    const chunks = Array.isArray(result.chunks)
      ? result.chunks
          .filter((chunk: { text?: string; timestamp?: [number | null, number | null] }) => chunk.text?.trim())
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
