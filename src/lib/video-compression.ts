export type CompressedVideo = { file: File; duration: string; thumbnailDataUrl: string; originalSize: number };
export type VideoCompressionProgress = { currentTime: number; duration: number; percent: number };
export type VideoCompressionOptions = {
  signal?: AbortSignal;
  onProgress?: (progress: VideoCompressionProgress) => void;
};

function abortError(message = "تم إلغاء ضغط الفيديو."): DOMException {
  return new DOMException(message, "AbortError");
}

export async function compressVideo(input: File, options: VideoCompressionOptions = {}): Promise<CompressedVideo> {
  const { signal: externalSignal, onProgress } = options;
  if (!input.type.startsWith("video/")) throw new Error("اختر ملف فيديو صالحًا.");
  if (input.size > 300 * 1024 * 1024) throw new Error("حجم الفيديو الأصلي يتجاوز 300MB.");
  if (typeof MediaRecorder === "undefined") throw new Error("المتصفح لا يدعم ضغط الفيديو. استخدم Chrome أو Edge حديثًا.");
  if (externalSignal?.aborted) throw abortError();

  const controller = new AbortController();
  const signal = controller.signal;
  const abortFromCaller = () => controller.abort();
  const abortWhenHidden = () => {
    if (document.visibilityState === "hidden") controller.abort();
  };
  externalSignal?.addEventListener("abort", abortFromCaller, { once: true });
  document.addEventListener("visibilitychange", abortWhenHidden);
  if (document.visibilityState === "hidden") controller.abort();

  const sourceUrl = URL.createObjectURL(input);
  const video = document.createElement("video");
  video.preload = "auto";
  video.muted = true;
  video.playsInline = true;
  video.src = sourceUrl;
  let audioContext: AudioContext | null = null;
  let animationFrame = 0;
  let recorder: MediaRecorder | null = null;
  let stream: MediaStream | null = null;
  let rejectPlaybackAbort: ((reason: DOMException) => void) | null = null;
  const stopRecorder = () => {
    const activeRecorder = recorder as MediaRecorder | null;
    if (activeRecorder && activeRecorder.state === "recording") activeRecorder.stop();
  };

  const onAbort = () => {
    video.pause();
    stopRecorder();
    rejectPlaybackAbort?.(abortError());
  };
  signal.addEventListener("abort", onAbort);
  const throwIfAborted = () => {
    if (signal.aborted) throw abortError();
  };
  const reportProgress = () => {
    if (!Number.isFinite(video.duration) || video.duration <= 0) return;
    const currentTime = Math.min(video.currentTime, video.duration);
    onProgress?.({ currentTime, duration: video.duration, percent: Math.min(100, Math.max(0, currentTime / video.duration * 100)) });
  };

  try {
    await new Promise<void>((resolve, reject) => {
      const cleanup = () => {
        video.removeEventListener("loadedmetadata", loaded);
        video.removeEventListener("error", failed);
        signal.removeEventListener("abort", aborted);
      };
      const loaded = () => { cleanup(); resolve(); };
      const failed = () => { cleanup(); reject(new Error("تعذر قراءة الفيديو. تأكد من سلامة الملف.")); };
      const aborted = () => { cleanup(); reject(abortError()); };
      video.addEventListener("loadedmetadata", loaded, { once: true });
      video.addEventListener("error", failed, { once: true });
      signal.addEventListener("abort", aborted, { once: true });
      if (signal.aborted) aborted();
    });
    throwIfAborted();
    if (!Number.isFinite(video.duration) || video.duration <= 0) throw new Error("تعذر تحديد مدة الفيديو.");
    if (video.duration > 15 * 60) throw new Error("الحد الأقصى لمدة الفيديو هو 15 دقيقة.");
    const durationSeconds = Math.round(video.duration);
    const duration = `${String(Math.floor(durationSeconds / 60)).padStart(2, "0")}:${String(durationSeconds % 60).padStart(2, "0")}`;
    const scale = Math.min(1, 1280 / video.videoWidth, 720 / video.videoHeight);
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(2, Math.round(video.videoWidth * scale / 2) * 2);
    canvas.height = Math.max(2, Math.round(video.videoHeight * scale / 2) * 2);
    const context = canvas.getContext("2d");
    if (!context) throw new Error("تعذر تجهيز مساحة ضغط الفيديو.");
    const seek = (time: number) => new Promise<void>((resolve, reject) => {
      const cleanup = () => {
        video.removeEventListener("seeked", done);
        video.removeEventListener("error", failed);
        signal.removeEventListener("abort", aborted);
      };
      const done = () => { cleanup(); resolve(); };
      const failed = () => { cleanup(); reject(new Error("تعذر استخراج صورة الفيديو.")); };
      const aborted = () => { cleanup(); reject(abortError()); };
      video.addEventListener("seeked", done, { once: true });
      video.addEventListener("error", failed, { once: true });
      signal.addEventListener("abort", aborted, { once: true });
      if (signal.aborted) { aborted(); return; }
      video.currentTime = Math.min(time, Math.max(0, video.duration - 0.1));
    });
    await seek(Math.min(1, video.duration / 3));
    throwIfAborted();
    context.drawImage(video, 0, 0, canvas.width, canvas.height);
    const thumbnailDataUrl = canvas.toDataURL("image/webp", 0.82);
    await seek(0);
    throwIfAborted();
    const mimeType = ["video/webm;codecs=vp9,opus", "video/webm;codecs=vp8,opus", "video/webm"]
      .find((type) => MediaRecorder.isTypeSupported(type));
    if (!mimeType) throw new Error("لا يدعم المتصفح ترميز WebM المطلوب. جرّب Chrome أو Edge.");
    stream = canvas.captureStream(24);
    audioContext = new AudioContext();
    const source = audioContext.createMediaElementSource(video);
    const destination = audioContext.createMediaStreamDestination();
    source.connect(destination);
    const audioTracks = destination.stream.getAudioTracks();
    await audioContext.resume();
    throwIfAborted();
    const output = new MediaStream([...stream.getVideoTracks(), ...audioTracks]);
    const chunks: BlobPart[] = [];
    let rejectRecorder!: (reason: Error) => void;
    const recorderFailed = new Promise<never>((_, reject) => { rejectRecorder = reject; });
    const result = new Promise<Blob>((resolve, reject) => {
      recorder = new MediaRecorder(output, { mimeType, videoBitsPerSecond: 1_200_000, audioBitsPerSecond: 96_000 });
      recorder.ondataavailable = (event) => { if (event.data.size) chunks.push(event.data); };
      recorder.onerror = () => {
        const error = new Error("حدث خطأ أثناء ضغط الفيديو.");
        reject(error);
        rejectRecorder(error);
      };
      recorder.onstop = () => resolve(new Blob(chunks, { type: mimeType }));
      recorder.start(1000);
    });
    void result.catch(() => undefined);

    let rejectAbort!: (reason: DOMException) => void;
    const aborted = new Promise<never>((_, reject) => { rejectAbort = reject; });
    rejectPlaybackAbort = rejectAbort;
    if (signal.aborted) onAbort();

    const draw = () => {
      if (video.ended || video.paused) return;
      context.drawImage(video, 0, 0, canvas.width, canvas.height);
      reportProgress();
      animationFrame = requestAnimationFrame(draw);
    };
    const playbackEnded = new Promise<void>((resolve) => {
      video.onended = () => { reportProgress(); resolve(); };
    });
    video.addEventListener("timeupdate", reportProgress);
    try {
      video.muted = false;
      const startPlayback = signal.aborted ? Promise.reject(abortError()) : video.play().then(() => { draw(); });
      await Promise.race([startPlayback, playbackEnded, aborted, recorderFailed]);
    } finally {
      video.removeEventListener("timeupdate", reportProgress);
      rejectPlaybackAbort = null;
    }
    stopRecorder();
    const blob = await result;
    if (!blob.size) throw new Error("لم ينتج الضغط ملف فيديو صالحًا.");
    if (blob.size > 200 * 1024 * 1024) throw new Error("الفيديو بعد الضغط أكبر من الحد المسموح (200MB).");
    const file = new File([blob], input.name.replace(/\.[^.]+$/, "") + ".webm", { type: "video/webm" });
    onProgress?.({ currentTime: video.duration, duration: video.duration, percent: 100 });
    return { file, duration, thumbnailDataUrl, originalSize: input.size };
  } finally {
    signal.removeEventListener("abort", onAbort);
    externalSignal?.removeEventListener("abort", abortFromCaller);
    document.removeEventListener("visibilitychange", abortWhenHidden);
    rejectPlaybackAbort = null;
    cancelAnimationFrame(animationFrame);
    stopRecorder();
    stream?.getTracks().forEach((track) => track.stop());
    audioContext?.close().catch(() => undefined);
    video.pause();
    video.removeAttribute("src");
    video.load();
    URL.revokeObjectURL(sourceUrl);
  }
}
