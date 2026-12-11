"use client";

import { ChangeEvent, useEffect, useMemo, useRef, useState } from "react";
import {
  Archive, Clock3, Download, FileText, FolderOpen, Home,
  Languages, LayoutTemplate, Menu, Mic2, Plus, Search, Settings,
  Sparkles, Trash2, Upload, Volume2, WandSparkles, X
} from "lucide-react";
import type { SavedProject, Subtitle, SubtitleStyle } from "@/types/subtitle";
import { templates } from "@/lib/templates";
import { deleteProject, listProjects, saveProject } from "@/lib/storage/db";
import { parseSubtitleFile, subtitlesToSrt, subtitlesToVtt } from "@/lib/subtitles/formats";

const defaultStyle: SubtitleStyle = templates[0].style;
const makeId = () => crypto.randomUUID();

function formatTime(value: number) {
  const minutes = Math.floor(value / 60);
  const seconds = Math.floor(value % 60);
  return `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
}

function downloadText(filename: string, content: string) {
  const blob = new Blob([content], { type: "text/plain;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  anchor.click();
  URL.revokeObjectURL(url);
}

export default function KhodnevisApp() {
  const [view, setView] = useState<"home" | "editor">("home");
  const [projects, setProjects] = useState<SavedProject[]>([]);
  const [projectId, setProjectId] = useState<string>("project-main");
  const [projectName, setProjectName] = useState("پروژه بدون عنوان");
  const [subtitles, setSubtitles] = useState<Subtitle[]>([
    { id: "welcome-subtitle", start: 1.2, end: 4.1, text: "سلام، به خودنویس خوش آمدید" },
  ]);
  const [style, setStyle] = useState<SubtitleStyle>(defaultStyle);
  const [templateId, setTemplateId] = useState("simple");
  const [videoUrl, setVideoUrl] = useState<string>();
  const [videoName, setVideoName] = useState<string>();
  const [videoFile, setVideoFile] = useState<File>();
  const [selectedId, setSelectedId] = useState<string>(subtitles[0]?.id ?? "");
  const [query, setQuery] = useState("");
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [activeTab, setActiveTab] = useState<"subtitles" | "style" | "templates" | "ai">("subtitles");
  const [silences, setSilences] = useState<Array<{ start: number; end: number }>>([]);
  const [selectedSilences, setSelectedSilences] = useState<number[]>([]);
  const [sensitivity, setSensitivity] = useState(18);
  const [minSilence, setMinSilence] = useState(0.8);
  const [aiStatus, setAiStatus] = useState("");
  const [aiProgress, setAiProgress] = useState(0);
  const [aiRunning, setAiRunning] = useState(false);
  const [transcriptionContext, setTranscriptionContext] = useState("");
  const [renderProgress, setRenderProgress] = useState(0);
  const [rendering, setRendering] = useState(false);
  const [toast, setToast] = useState("");
  const videoRef = useRef<HTMLVideoElement>(null);
  const ffmpegRef = useRef<{ terminate: () => void } | undefined>(undefined);
  const workerRef = useRef<Worker | undefined>(undefined);
  const subtitleInputRef = useRef<HTMLInputElement>(null);
  const videoInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    listProjects().then(setProjects).catch(() => setProjects([]));
    if ("serviceWorker" in navigator && process.env.NODE_ENV === "production") {
      navigator.serviceWorker.register("/sw.js").catch(() => undefined);
    }
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(async () => {
      if (view !== "editor") return;
      await saveProject({
        id: projectId,
        name: projectName,
        updatedAt: Date.now(),
        subtitles,
        style,
        templateId,
        videoName,
      }).catch(() => undefined);
      setProjects(await listProjects().catch(() => []));
    }, 700);
    return () => window.clearTimeout(timer);
  }, [subtitles, style, templateId, projectName, projectId, videoName, view]);

  useEffect(() => () => {
    if (videoUrl) URL.revokeObjectURL(videoUrl);
  }, [videoUrl]);

  const currentTime = useRef(0);
  const [displayTime, setDisplayTime] = useState(0);
  const selected = subtitles.find((item) => item.id === selectedId);
  const filtered = useMemo(() => subtitles.filter((item) =>
    item.text.toLowerCase().includes(query.toLowerCase())
  ), [subtitles, query]);

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;
    const update = () => {
      currentTime.current = video.currentTime;
      setDisplayTime(video.currentTime);
    };
    video.addEventListener("timeupdate", update);
    return () => video.removeEventListener("timeupdate", update);
  }, [videoUrl, view]);

  const activeSubtitle = subtitles.find((item) => displayTime >= item.start && displayTime <= item.end);

  function createProject() {
    setProjectId(makeId());
    setProjectName("پروژه بدون عنوان");
    setSubtitles([]);
    setSelectedId("");
    setStyle(defaultStyle);
    setTemplateId("simple");
    setVideoUrl(undefined);
    setVideoName(undefined);
    setVideoFile(undefined);
    setView("editor");
  }

  async function openProject(project: SavedProject) {
    setProjectId(project.id);
    setProjectName(project.name);
    setSubtitles(project.subtitles);
    setStyle(project.style);
    setTemplateId(project.templateId);
    setVideoName(project.videoName);
    setSelectedId(project.subtitles[0]?.id ?? "");
    setView("editor");
  }

  function handleVideo(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;
    const allowed = ["video/mp4", "video/quicktime", "video/webm"];
    if (!allowed.includes(file.type)) {
      setToast("فرمت ویدئو نامعتبر است");
      return;
    }
    if (file.size > 1.5 * 1024 * 1024 * 1024) {
      setToast("حجم فایل باید کمتر از ۱.۵ گیگابایت باشد");
      return;
    }
    if (videoUrl) URL.revokeObjectURL(videoUrl);
    setVideoFile(file);
    setVideoName(file.name);
    setVideoUrl(URL.createObjectURL(file));
  }

  async function handleSubtitleFile(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;
    if (!/\.(srt|vtt)$/i.test(file.name)) {
      setToast("فقط فایل‌های SRT یا VTT پشتیبانی می‌شوند");
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setToast("حجم فایل زیرنویس نامعتبر است");
      return;
    }
    const items = parseSubtitleFile(await file.text());
    setSubtitles(items);
    setSelectedId(items[0]?.id ?? "");
  }

  function addSubtitle() {
    const start = currentTime.current;
    const item = { id: makeId(), start, end: start + 3, text: "متن جدید زیرنویس" };
    setSubtitles((items) => [...items, item].sort((a, b) => a.start - b.start));
    setSelectedId(item.id);
  }

  function updateSubtitle(id: string, patch: Partial<Subtitle>) {
    setSubtitles((items) => items.map((item) => item.id === id ? { ...item, ...patch } : item));
  }

  function deleteSubtitle(id: string) {
    setSubtitles((items) => items.filter((item) => item.id !== id));
  }

  function splitSubtitle() {
    if (!selected) return;
    const middle = (selected.start + selected.end) / 2;
    const words = selected.text.trim().split(/\s+/);
    if (words.length < 2) return;
    const splitAt = Math.ceil(words.length / 2);
    setSubtitles((items) => items.flatMap((item) =>
      item.id === selected.id
        ? [
            { ...item, end: middle, text: words.slice(0, splitAt).join(" ") },
            { id: makeId(), start: middle, end: item.end, text: words.slice(splitAt).join(" ") },
          ]
        : [item]
    ).sort((a, b) => a.start - b.start));
  }

  function mergeSubtitle() {
    if (!selected) return;
    const sorted = [...subtitles].sort((a, b) => a.start - b.start);
    const index = sorted.findIndex((item) => item.id === selected.id);
    const next = sorted[index + 1];
    if (!next) return;
    setSubtitles(sorted
      .filter((item) => item.id !== next.id)
      .map((item) => item.id === selected.id ? { ...item, end: next.end, text: `${item.text} ${next.text}` } : item));
  }

  async function detectSilence() {
    if (!videoFile) {
      setToast("ابتدا یک ویدئو انتخاب کنید");
      return;
    }
    setAiStatus("در حال تحلیل صدا...");
    const context = new AudioContext();
    const buffer = await videoFile.arrayBuffer();
    const audio = await context.decodeAudioData(buffer);
    const data = audio.getChannelData(0);
    const windowSize = Math.floor(audio.sampleRate * 0.05);
    const ranges: Array<{ start: number; end: number }> = [];
    let silenceStart: number | undefined;
    for (let i = 0; i < data.length; i += windowSize) {
      let sum = 0;
      const length = Math.min(windowSize, data.length - i);
      for (let j = 0; j < length; j++) sum += Math.abs(data[i + j]);
      const rms = sum / length;
      const silent = rms < sensitivity / 100;
      const time = i / audio.sampleRate;
      if (silent && silenceStart === undefined) silenceStart = time;
      if (!silent && silenceStart !== undefined) {
        if (time - silenceStart >= minSilence) ranges.push({ start: silenceStart, end: time });
        silenceStart = undefined;
      }
    }
    if (silenceStart !== undefined && audio.duration - silenceStart >= minSilence) {
      ranges.push({ start: silenceStart, end: audio.duration });
    }
    setSilences(ranges);
    setAiStatus(`${ranges.length} محدوده سکوت پیدا شد`);
    await context.close();
  }

  function removeSelectedSilences() {
    if (!selectedSilences.length) return;
    setSilences((items) => items.filter((_, index) => !selectedSilences.includes(index)));
    setSelectedSilences([]);
  }

  function startAutoTranscribe() {
    if (!videoFile) {
      setToast("ابتدا ویدئو را بارگذاری کنید");
      return;
    }
    if (!("Worker" in window)) {
      setToast("مرورگر از پردازش Worker پشتیبانی نمی‌کند");
      return;
    }
    setAiStatus("آماده‌سازی مدل...");
    setAiProgress(0);
    setAiRunning(true);
    void (async () => {
      try {
        setAiStatus("در حال استخراج و آماده‌سازی صدا...");
        const context = new AudioContext();
        const bytes = await videoFile.arrayBuffer();
        const audio = await context.decodeAudioData(bytes);

        const sourceRate = audio.sampleRate;
        const targetRate = 16000;
        const channelCount = audio.numberOfChannels;
        const mixed = new Float32Array(audio.length);
        for (let channel = 0; channel < channelCount; channel++) {
          const data = audio.getChannelData(channel);
          for (let i = 0; i < data.length; i++) mixed[i] += data[i] / channelCount;
        }

        const targetLength = Math.max(1, Math.round(mixed.length * targetRate / sourceRate));
        const samples = new Float32Array(targetLength);
        for (let i = 0; i < targetLength; i++) {
          const sourceIndex = i * sourceRate / targetRate;
          const low = Math.floor(sourceIndex);
          const high = Math.min(low + 1, mixed.length - 1);
          const fraction = sourceIndex - low;
          samples[i] = mixed[low] * (1 - fraction) + mixed[high] * fraction;
        }
        await context.close();

        if (!samples.length) {
          setAiStatus("صدای قابل پردازش در ویدئو پیدا نشد");
          setAiRunning(false);
          return;
        }

        const worker = new Worker(new URL("../workers/transcribe.worker.ts", import.meta.url), { type: "module" });
        workerRef.current = worker;
        worker.onmessage = (event) => {
          const message = event.data as { type: string; progress?: number; status?: string; error?: string; chunks?: Subtitle[] };
          if (message.type === "progress") {
            setAiProgress((previous) => Math.max(previous, Math.round(message.progress ?? 0)));
          }
          if (message.type === "status") {
            setAiStatus(message.status ?? "");
          }
          if (message.type === "error") {
            setAiStatus(message.error ?? "تبدیل آنلاین ناموفق بود");
            setAiRunning(false);
          }
          if (message.type === "result" && message.chunks) {
            setSubtitles(message.chunks);
            setSelectedId(message.chunks[0]?.id ?? "");
            setAiStatus(message.chunks.length ? "تبدیل گفتار به متن کامل شد" : "گفتاری در صدای ویدئو تشخیص داده نشد");
            setAiProgress(100);
            setAiRunning(false);
          }
        };
        worker.onerror = () => {
          setAiStatus("Worker پردازش صوت متوقف شد؛ لطفاً مرورگر را به‌روز کنید یا زیرنویس دستی را ادامه دهید");
          setAiRunning(false);
        };
        worker.postMessage(
          {
            type: "transcribe",
            samples: samples.buffer,
            samplingRate: targetRate,
            context: transcriptionContext,
          },
          [samples.buffer]
        );
      } catch {
        setAiStatus("استخراج صدا ناموفق بود؛ مرورگر یا کدک ویدئو را پشتیبانی نمی‌کند");
        setAiRunning(false);
      }
    })();
  }

  function cancelAi() {
    workerRef.current?.terminate();
    setAiStatus("عملیات لغو شد");
    setAiRunning(false);
  }

  async function renderMp4(resolution: "720p" | "1080p") {
    if (!videoFile) {
      setToast("برای خروجی MP4 ابتدا ویدئو اضافه کنید");
      return;
    }
    setRendering(true);
    setRenderProgress(0);
    try {
      await new Promise<void>((resolve, reject) => {
        const existing = document.querySelector<HTMLScriptElement>('script[data-khodnevis-ffmpeg]');
        if (existing) {
          if ((window as unknown as { FFmpegWASM?: unknown }).FFmpegWASM) resolve();
          else existing.addEventListener("load", () => resolve(), { once: true });
          return;
        }
        const script = document.createElement("script");
        script.dataset.khodnevisFfmpeg = "true";
        script.src = "https://unpkg.com/@ffmpeg/ffmpeg@0.12.15/dist/umd/ffmpeg.js";
        script.onload = () => resolve();
        script.onerror = () => reject(new Error("FFmpeg load failed"));
        document.head.appendChild(script);
      });
      const ffmpegApi = (window as unknown as {
        FFmpegWASM: { FFmpeg: new () => { load: (options: Record<string, string>) => Promise<void>; on: (event: string, callback: (data: { progress: number }) => void) => void; writeFile: (name: string, data: Uint8Array | string) => Promise<void>; exec: (args: string[]) => Promise<number>; readFile: (name: string) => Promise<Uint8Array | string>; terminate: () => void } };
      }).FFmpegWASM;
      const ffmpeg = new ffmpegApi.FFmpeg();
      ffmpegRef.current = ffmpeg;
      ffmpeg.on("progress", ({ progress }) => setRenderProgress(Math.min(99, Math.round(progress * 100))));
      const baseUrl = "https://unpkg.com/@ffmpeg/core@0.12.10/dist/umd";
      await ffmpeg.load({
        coreURL: `${baseUrl}/ffmpeg-core.js`,
        wasmURL: `${baseUrl}/ffmpeg-core.wasm`,
      });
      await ffmpeg.writeFile("input.mp4", new Uint8Array(await videoFile.arrayBuffer()));
      await ffmpeg.writeFile("subtitles.srt", subtitlesToSrt(subtitles));
      const height = resolution === "1080p" ? 1080 : 720;
      await ffmpeg.exec([
        "-i", "input.mp4", "-vf",
        `scale=-2:${height},subtitles=subtitles.srt`,
        "-c:a", "copy", "output.mp4",
      ]);
      const data = await ffmpeg.readFile("output.mp4");
      const bytes = data instanceof Uint8Array ? data : new Uint8Array();
      const blob = new Blob([bytes.slice().buffer], { type: "video/mp4" });
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = `${projectName}-${resolution}.mp4`;
      anchor.click();
      URL.revokeObjectURL(url);
      setRenderProgress(100);
      setToast("رندر MP4 کامل شد");
    } catch {
      setToast("رندر MP4 در این مرورگر پشتیبانی نشده است؛ خروجی SRT/VTT در دسترس است");
    } finally {
      ffmpegRef.current?.terminate();
      setRendering(false);
    }
  }

  function applyTemplate(id: string) {
    const template = templates.find((item) => item.id === id);
    if (!template) return;
    setTemplateId(id);
    setStyle({ ...template.style });
  }

  return (
    <div className="h-dvh overflow-hidden bg-[#09090b] text-zinc-100" dir="rtl">
      {toast && (
        <button onClick={() => setToast("")} className="fixed left-1/2 top-5 z-50 -translate-x-1/2 rounded-xl border border-white/10 bg-zinc-900 px-4 py-3 text-sm shadow-2xl">
          {toast} <X className="mr-2 inline h-4 w-4" />
        </button>
      )}
      {view === "home" ? (
        <HomeView
          projects={projects}
          onCreate={createProject}
          onOpen={openProject}
          onDelete={async (id) => { await deleteProject(id); setProjects(await listProjects()); }}
        />
      ) : (
        <div className="grid h-full grid-cols-1 md:grid-cols-[240px_minmax(0,1fr)_300px]">
          <aside className={`${sidebarOpen ? "fixed inset-y-0 right-0 z-40 w-[240px]" : "hidden"} border-l border-white/[0.06] bg-[#0d0d10] md:relative md:block`}>
            <div className="flex h-16 items-center justify-between border-b border-white/[0.06] px-4">
              <button onClick={() => setView("home")} className="flex items-center gap-2">
                <div className="grid h-9 w-9 place-items-center rounded-xl bg-violet-600"><Languages className="h-5 w-5" /></div>
                <div className="text-right"><b className="block text-sm">خودنویس</b><span className="text-[9px] tracking-[.25em] text-zinc-500">KHODNEVIS</span></div>
              </button>
              <button className="md:hidden" onClick={() => setSidebarOpen(false)}><X className="h-5 w-5" /></button>
            </div>
            <nav className="space-y-1 p-3">
              {([
                ["subtitles", FileText, "زیرنویس‌ها"],
                ["style", WandSparkles, "استایل"],
                ["templates", LayoutTemplate, "قالب‌ها"],
                ["ai", Sparkles, "هوش مصنوعی"],
              ] as const).map(([tab, Icon, label]) => (
                <button key={tab as string} onClick={() => { setActiveTab(tab as typeof activeTab); setSidebarOpen(false); }}
                  className={`flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-sm ${activeTab === tab ? "bg-violet-500/15 text-violet-300" : "text-zinc-400 hover:bg-white/[0.04]"}`}>
                  <Icon className="h-4 w-4" /> {label}
                </button>
              ))}
            </nav>
            <div className="absolute bottom-3 left-3 right-3">
              <button onClick={() => setView("home")} className="flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-sm text-zinc-400 hover:bg-white/[0.04]"><Home className="h-4 w-4" /> خانه</button>
              <button className="flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-sm text-zinc-400 hover:bg-white/[0.04]"><Settings className="h-4 w-4" /> تنظیمات</button>
            </div>
          </aside>

          <main className="flex min-w-0 flex-col">
            <header className="flex h-16 items-center justify-between border-b border-white/[0.06] px-3 md:px-5">
              <div className="flex items-center gap-2">
                <button className="rounded-lg p-2 md:hidden" onClick={() => setSidebarOpen(true)}><Menu className="h-5 w-5" /></button>
                <input value={projectName} onChange={(event) => setProjectName(event.target.value)} className="max-w-[150px] border-0 bg-transparent text-sm font-semibold outline-none md:max-w-xs" />
              </div>
              <div className="flex items-center gap-2">
                <input ref={videoInputRef} type="file" accept="video/mp4,video/quicktime,video/webm" className="hidden" onChange={handleVideo} />
                <button onClick={() => videoInputRef.current?.click()} className="hidden items-center gap-2 rounded-lg border border-white/10 px-3 py-2 text-xs hover:bg-white/[0.04] sm:flex"><Upload className="h-4 w-4" /> ویدئو</button>
                <input ref={subtitleInputRef} type="file" accept=".srt,.vtt" className="hidden" onChange={handleSubtitleFile} />
                <button onClick={() => subtitleInputRef.current?.click()} className="rounded-lg border border-white/10 p-2 hover:bg-white/[0.04]" title="ورود SRT/VTT"><FolderOpen className="h-4 w-4" /></button>
                <button onClick={() => downloadText(`${projectName}.srt`, subtitlesToSrt(subtitles))} className="flex items-center gap-2 rounded-lg bg-violet-600 px-3 py-2 text-xs font-bold hover:bg-violet-500"><Download className="h-4 w-4" /> خروجی</button>
              </div>
            </header>

            <div className="flex min-h-0 flex-1 flex-col">
              <section className="flex min-h-[280px] flex-1 items-center justify-center bg-[#060609] p-3 md:p-6">
                {videoUrl ? (
                  <div className="relative flex h-full max-h-[58vh] w-full items-center justify-center overflow-hidden rounded-xl border border-white/[0.06] bg-black">
                    <video ref={videoRef} src={videoUrl} controls className="h-full w-full object-contain" />
                    {activeSubtitle && (
                      <div style={{
                        position: "absolute",
                        bottom: style.position === "bottom" ? `${style.margin}%` : "auto",
                        top: style.position === "top" ? `${style.margin}%` : style.position === "center" ? "50%" : "auto",
                        transform: style.position === "center" ? "translateY(-50%)" : undefined,
                        color: style.textColor,
                        fontSize: `${style.fontSize}px`,
                        fontWeight: style.weight,
                        lineHeight: style.lineHeight,
                        textShadow: `0 ${style.shadow}px ${style.shadow * 2}px rgba(0,0,0,.9)`,
                        backgroundColor: `rgba(${parseInt(style.backgroundColor.slice(1, 3), 16)},${parseInt(style.backgroundColor.slice(3, 5), 16)},${parseInt(style.backgroundColor.slice(5, 7), 16)},${style.opacity / 100})`,
                        borderRadius: 8,
                        padding: "5px 12px",
                        maxWidth: "82%",
                        textAlign: "center",
                      }}>{activeSubtitle.text}</div>
                    )}
                  </div>
                ) : (
                  <button onClick={() => videoInputRef.current?.click()} className="grid h-full min-h-[240px] w-full max-w-3xl place-items-center rounded-xl border border-dashed border-zinc-700 bg-zinc-950/40 text-zinc-400 hover:border-violet-500/60">
                    <span className="text-center"><Upload className="mx-auto mb-3 h-8 w-8" /><b className="block text-sm">ویدئو را انتخاب کنید</b><small>MP4، MOV یا WebM</small></span>
                  </button>
                )}
              </section>

              <section className="h-[190px] border-t border-white/[0.06] bg-[#0d0d10] md:h-[230px]">
                <div className="flex h-10 items-center border-b border-white/[0.06] px-3 text-xs text-zinc-400">
                  <Clock3 className="ml-2 h-4 w-4" /> تایم‌لاین <span className="mr-auto font-mono">{formatTime(displayTime)}</span>
                </div>
                <div className="relative h-[148px] overflow-x-auto p-3 md:h-[188px]">
                  <div className="relative min-w-[700px]">
                    <div className="mb-2 h-8 rounded-md bg-zinc-900/80">
                      {subtitles.map((item) => (
                        <button key={item.id} onClick={() => { setSelectedId(item.id); if (videoRef.current) videoRef.current.currentTime = item.start; }}
                          className={`absolute top-1 h-6 overflow-hidden rounded-md border px-2 text-[10px] ${selectedId === item.id ? "border-violet-400 bg-violet-500/60" : "border-violet-500/20 bg-violet-500/25"}`}
                          style={{ right: `${item.start * 2}px`, width: `${Math.max(80, (item.end - item.start) * 2)}px` }}>
                          {item.text}
                        </button>
                      ))}
                    </div>
                    {silences.map((range, index) => (
                      <button key={index} onClick={() => setSelectedSilences((ids) => ids.includes(index) ? ids.filter((id) => id !== index) : [...ids, index])}
                        className={`absolute top-10 h-5 rounded bg-orange-400/30 ${selectedSilences.includes(index) ? "ring-2 ring-orange-400" : ""}`}
                        style={{ right: `${range.start * 2}px`, width: `${Math.max(20, (range.end - range.start) * 2)}px` }} />
                    ))}
                  </div>
                </div>
              </section>
            </div>
          </main>

          <aside className="hidden min-h-0 border-r border-white/[0.06] bg-[#0d0d10] md:block">
            {activeTab === "subtitles" && (
              <div className="flex h-full flex-col">
                <div className="flex h-16 items-center gap-2 border-b border-white/[0.06] px-3">
                  <div className="flex flex-1 items-center gap-2 rounded-lg border border-white/[0.06] bg-black/20 px-3"><Search className="h-4 w-4 text-zinc-500" /><input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="جست‌وجو..." className="h-9 w-full bg-transparent text-xs outline-none" /></div>
                  <button onClick={addSubtitle} className="grid h-9 w-9 place-items-center rounded-lg bg-violet-600"><Plus className="h-4 w-4" /></button>
                </div>
                <div className="min-h-0 flex-1 overflow-y-auto p-2">
                  {filtered.map((item) => (
                    <button key={item.id} onClick={() => setSelectedId(item.id)} className={`mb-2 w-full rounded-lg border p-3 text-right ${selectedId === item.id ? "border-violet-500/50 bg-violet-500/10" : "border-white/[0.05] hover:bg-white/[0.03]"}`}>
                      <div className="mb-2 flex items-center text-[10px] text-zinc-500"><span>{formatTime(item.start)}</span><span className="mx-1">—</span><span>{formatTime(item.end)}</span></div>
                      <p className="line-clamp-2 text-sm leading-6">{item.text}</p>
                    </button>
                  ))}
                </div>
                {selected && (
                  <div className="border-t border-white/[0.06] p-3">
                    <textarea value={selected.text} onChange={(e) => updateSubtitle(selected.id, { text: e.target.value })} className="h-20 w-full resize-none rounded-lg border border-white/[0.08] bg-black/20 p-3 text-sm outline-none focus:border-violet-500" />
                    <div className="mt-2 grid grid-cols-2 gap-2">
                      <label className="text-[10px] text-zinc-500">شروع<input type="number" step="0.1" value={selected.start} onChange={(e) => updateSubtitle(selected.id, { start: Number(e.target.value) })} className="mt-1 h-8 w-full rounded-md border border-white/[0.08] bg-black/20 px-2 text-xs" /></label>
                      <label className="text-[10px] text-zinc-500">پایان<input type="number" step="0.1" value={selected.end} onChange={(e) => updateSubtitle(selected.id, { end: Number(e.target.value) })} className="mt-1 h-8 w-full rounded-md border border-white/[0.08] bg-black/20 px-2 text-xs" /></label>
                    </div>
                    <div className="mt-2 flex gap-2">
                      <button onClick={splitSubtitle} className="flex-1 rounded-md border border-white/[0.08] py-2 text-[11px]">تقسیم</button>
                      <button onClick={mergeSubtitle} className="flex-1 rounded-md border border-white/[0.08] py-2 text-[11px]">ادغام</button>
                      <button onClick={() => deleteSubtitle(selected.id)} className="rounded-md px-2 text-red-400"><Trash2 className="h-4 w-4" /></button>
                    </div>
                  </div>
                )}
              </div>
            )}

            {activeTab === "style" && (
              <StylePanel style={style} setStyle={setStyle} />
            )}

            {activeTab === "templates" && (
              <div className="h-full overflow-y-auto p-3">
                <h3 className="mb-3 text-sm font-bold">قالب‌های آماده</h3>
                <div className="grid gap-2">
                  {templates.map((template) => (
                    <button key={template.id} onClick={() => applyTemplate(template.id)} className={`rounded-xl border p-3 text-right ${templateId === template.id ? "border-violet-500 bg-violet-500/10" : "border-white/[0.06] hover:bg-white/[0.03]"}`}>
                      <div className="mb-2 rounded-md px-3 py-4 text-center" style={{ background: template.style.backgroundColor, color: template.style.textColor, fontSize: 12 }}>متن زیرنویس</div>
                      <b className="text-xs">{template.name}</b><small className="mr-2 text-[10px] text-zinc-500">{template.description}</small>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {activeTab === "ai" && (
              <div className="h-full overflow-y-auto p-3">
                <h3 className="mb-3 flex items-center gap-2 text-sm font-bold"><Mic2 className="h-4 w-4 text-violet-400" /> زیرنویس خودکار</h3>
                <div className="rounded-xl border border-violet-500/20 bg-violet-500/[0.06] p-3">
                  <p className="text-xs leading-6 text-zinc-400">برای دقت بهتر فارسی از Whisper Large v3 آنلاین استفاده می‌شود. فقط صدا برای Groq فرستاده می‌شود و در این پروژه ذخیره نمی‌شود. نتیجه را به‌خصوص برای اسم‌ها و واژه‌های تخصصی بازبینی کنید؛ پلن رایگان محدودیت مصرف دارد.</p>
                  <label className="mt-3 block text-[11px] leading-5 text-zinc-400">
                    نام‌ها و واژه‌های خاص (اختیاری)
                    <textarea
                      value={transcriptionContext}
                      onChange={(event) => setTranscriptionContext(event.target.value)}
                      maxLength={200}
                      placeholder="مثلاً: خسرو پرویز، شبدیز، آن‌قدر"
                      className="mt-1 h-16 w-full resize-y rounded-lg border border-white/10 bg-black/20 p-2 text-xs text-zinc-100 outline-none focus:border-violet-500"
                    />
                  </label>
                  <button onClick={startAutoTranscribe} disabled={aiRunning} className="mt-3 w-full rounded-lg bg-violet-600 py-2.5 text-xs font-bold disabled:cursor-not-allowed disabled:opacity-50">شروع تبدیل آنلاین گفتار به متن (Groq)</button>
                  {(aiProgress > 0 || aiStatus) && (
                    <div className="mt-3">
                      <div className="mb-2 flex justify-between text-[10px] text-zinc-400"><span>{aiStatus}</span><span>{aiProgress}%</span></div>
                      <div className="h-1.5 overflow-hidden rounded-full bg-zinc-800"><div className="h-full bg-violet-500 transition-all" style={{ width: `${aiProgress}%` }} /></div>
                      <button onClick={cancelAi} className="mt-3 w-full rounded-lg border border-white/10 py-2 text-xs">لغو عملیات</button>
                    </div>
                  )}
                </div>

                <h3 className="mb-3 mt-5 flex items-center gap-2 text-sm font-bold"><Volume2 className="h-4 w-4 text-orange-400" /> تشخیص سکوت</h3>
                <div className="space-y-3 rounded-xl border border-white/[0.06] p-3">
                  <label className="block text-[11px] text-zinc-400">حساسیت <span className="float-left">{sensitivity}%</span><input className="range-control mt-2 w-full" type="range" min="1" max="40" value={sensitivity} onChange={(e) => setSensitivity(Number(e.target.value))} /></label>
                  <label className="block text-[11px] text-zinc-400">حداقل سکوت <span className="float-left">{minSilence.toFixed(1)} ث</span><input className="range-control mt-2 w-full" type="range" min="0.3" max="5" step="0.1" value={minSilence} onChange={(e) => setMinSilence(Number(e.target.value))} /></label>
                  <button onClick={detectSilence} className="w-full rounded-lg border border-white/10 py-2 text-xs">تحلیل سکوت‌ها</button>
                  {silences.length > 0 && <button onClick={removeSelectedSilences} disabled={!selectedSilences.length} className="w-full rounded-lg bg-orange-500/15 py-2 text-xs text-orange-300 disabled:opacity-40">حذف سکوت انتخاب‌شده ({selectedSilences.length})</button>}
                </div>

                <h3 className="mb-3 mt-5 text-sm font-bold">خروجی MP4</h3>
                <div className="space-y-2">
                  <button onClick={() => renderMp4("720p")} disabled={rendering} className="w-full rounded-lg border border-white/10 py-2.5 text-xs">رندر ۷۲۰p</button>
                  <button onClick={() => renderMp4("1080p")} disabled={rendering} className="w-full rounded-lg border border-white/10 py-2.5 text-xs">رندر ۱۰۸۰p</button>
                  {rendering && <div><div className="mb-1 text-[10px] text-zinc-400">در حال رندر {renderProgress}%</div><div className="h-1.5 rounded-full bg-zinc-800"><div className="h-full rounded-full bg-violet-500" style={{ width: `${renderProgress}%` }} /></div><button onClick={() => ffmpegRef.current?.terminate()} className="mt-2 w-full text-xs text-red-400">لغو رندر</button></div>}
                  <button onClick={() => downloadText(`${projectName}.vtt`, subtitlesToVtt(subtitles))} className="w-full rounded-lg border border-white/10 py-2.5 text-xs">دانلود VTT</button>
                </div>
              </div>
            )}
          </aside>
        </div>
      )}
    </div>
  );
}

function StylePanel({ style, setStyle }: { style: SubtitleStyle; setStyle: (style: SubtitleStyle) => void }) {
  const update = (patch: Partial<SubtitleStyle>) => setStyle({ ...style, ...patch });
  return (
    <div className="h-full overflow-y-auto p-3">
      <h3 className="mb-4 text-sm font-bold">استایل زیرنویس</h3>
      <div className="space-y-4">
        <label className="block text-xs text-zinc-400">فونت<select value={style.fontFamily} onChange={(e) => update({ fontFamily: e.target.value })} className="mt-2 w-full rounded-lg border border-white/[0.08] bg-zinc-900 p-2"><option>Vazirmatn</option><option>Tahoma</option><option>Arial</option></select></label>
        <RangeLabel label="اندازه" value={style.fontSize} min={14} max={44} onChange={(value) => update({ fontSize: value })} />
        <RangeLabel label="ضخامت" value={style.weight} min={400} max={900} step={50} onChange={(value) => update({ weight: value })} />
        <RangeLabel label="شفافیت پس‌زمینه" value={style.opacity} min={0} max={100} onChange={(value) => update({ opacity: value })} />
        <RangeLabel label="حاشیه" value={style.margin} min={0} max={20} onChange={(value) => update({ margin: value })} />
        <RangeLabel label="سایه" value={style.shadow} min={0} max={12} onChange={(value) => update({ shadow: value })} />
        <RangeLabel label="فاصله خطوط" value={style.lineHeight} min={1} max={2} step={0.05} onChange={(value) => update({ lineHeight: value })} />
        <div className="grid grid-cols-3 gap-2">
          <ColorLabel label="متن" value={style.textColor} onChange={(value) => update({ textColor: value })} />
          <ColorLabel label="فعال" value={style.activeColor} onChange={(value) => update({ activeColor: value })} />
          <ColorLabel label="زمینه" value={style.backgroundColor} onChange={(value) => update({ backgroundColor: value })} />
        </div>
        <label className="block text-xs text-zinc-400">موقعیت<select value={style.position} onChange={(e) => update({ position: e.target.value as SubtitleStyle["position"] })} className="mt-2 w-full rounded-lg border border-white/[0.08] bg-zinc-900 p-2"><option value="bottom">پایین</option><option value="center">وسط</option><option value="top">بالا</option></select></label>
      </div>
    </div>
  );
}

function RangeLabel({ label, value, min, max, step = 1, onChange }: { label: string; value: number; min: number; max: number; step?: number; onChange: (value: number) => void }) {
  return <label className="block text-xs text-zinc-400">{label}<span className="float-left">{value}</span><input className="range-control mt-2 w-full" type="range" min={min} max={max} step={step} value={value} onChange={(e) => onChange(Number(e.target.value))} /></label>;
}

function ColorLabel({ label, value, onChange }: { label: string; value: string; onChange: (value: string) => void }) {
  return <label className="text-[10px] text-zinc-400">{label}<input type="color" value={value} onChange={(e) => onChange(e.target.value)} className="mt-1 h-9 w-full rounded-md border-0 bg-transparent" /></label>;
}

function HomeView({ projects, onCreate, onOpen, onDelete }: { projects: SavedProject[]; onCreate: () => void; onOpen: (project: SavedProject) => void; onDelete: (id: string) => void }) {
  return (
    <div className="h-dvh overflow-y-auto bg-[#09090b]">
      <header className="mx-auto flex max-w-6xl items-center justify-between px-5 py-5">
        <div className="flex items-center gap-3"><div className="grid h-11 w-11 place-items-center rounded-xl bg-violet-600"><Languages className="h-6 w-6" /></div><div><h1 className="text-lg font-bold">خودنویس</h1><p className="text-[9px] tracking-[.25em] text-zinc-500">KHODNEVIS</p></div></div>
        <button className="rounded-lg p-2 text-zinc-400"><Settings className="h-5 w-5" /></button>
      </header>
      <main className="mx-auto max-w-6xl px-5 pb-10">
        <section className="relative mt-5 overflow-hidden rounded-2xl border border-white/[0.06] bg-gradient-to-l from-violet-950/40 to-zinc-950 p-6 md:p-9">
          <div className="relative z-10 max-w-xl"><span className="mb-3 inline-flex rounded-full border border-violet-400/20 bg-violet-400/10 px-3 py-1 text-xs text-violet-300">زیرنویس‌ساز هوشمند فارسی</span><h2 className="text-2xl font-black md:text-4xl">ویدئوی خود را به متن تبدیل کنید</h2><p className="mt-3 text-sm leading-7 text-zinc-400">پردازش کامل در مرورگر شما؛ سریع، خصوصی و بدون ارسال فایل به سرور.</p><button onClick={onCreate} className="mt-6 flex items-center gap-2 rounded-xl bg-violet-600 px-5 py-3 text-sm font-bold hover:bg-violet-500"><Plus className="h-5 w-5" /> پروژه جدید</button></div>
        </section>

        <section className="mt-8">
          <div className="mb-4 flex items-center justify-between"><h3 className="font-bold">پروژه‌های اخیر</h3><button onClick={onCreate} className="text-xs text-violet-400">مشاهده همه</button></div>
          {projects.length ? (
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {projects.map((project) => (
                <article key={project.id} className="group rounded-xl border border-white/[0.06] bg-zinc-950/60 p-4 hover:border-violet-500/30">
                  <button onClick={() => onOpen(project)} className="w-full text-right"><div className="mb-3 flex h-24 items-center justify-center rounded-lg bg-zinc-900"><Archive className="h-7 w-7 text-zinc-600" /></div><b className="block text-sm">{project.name}</b><small className="mt-1 block text-[10px] text-zinc-500">{project.subtitles.length} زیرنویس · {new Date(project.updatedAt).toLocaleDateString("fa-IR")}</small></button>
                  <button onClick={() => onDelete(project.id)} className="mt-2 text-xs text-red-400 opacity-0 group-hover:opacity-100"><Trash2 className="ml-1 inline h-3 w-3" /> حذف</button>
                </article>
              ))}
            </div>
          ) : (
            <button onClick={onCreate} className="flex w-full items-center justify-center rounded-xl border border-dashed border-zinc-800 py-10 text-sm text-zinc-500 hover:border-violet-500/40"><Plus className="ml-2 h-5 w-5" /> اولین پروژه را بسازید</button>
          )}
        </section>

        <section className="mt-8">
          <h3 className="mb-4 font-bold">ابزارهای زیرنویس</h3>
          <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
            {[
              [Sparkles, "تبدیل گفتار به متن"],
              [Volume2, "تشخیص سکوت"],
              [FileText, "ورود و خروجی"],
              [LayoutTemplate, "قالب‌های آماده"],
            ].map(([Icon, label]) => (
              <button key={label as string} onClick={onCreate} className="rounded-xl border border-white/[0.06] bg-zinc-950/60 p-4 text-right hover:border-violet-500/30"><Icon className="mb-3 h-5 w-5 text-violet-400" /><b className="text-xs">{label as string}</b></button>
            ))}
          </div>
        </section>
      </main>
    </div>
  );
}
