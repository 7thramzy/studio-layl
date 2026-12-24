export type CompressedVideo = { file: File; duration: string; thumbnailDataUrl: string; originalSize: number };

export async function compressVideo(input: File): Promise<CompressedVideo> {
  if (!input.type.startsWith("video/")) throw new Error("اختر ملف فيديو صالحًا.");
  if (input.size > 300 * 1024 * 1024) throw new Error("حجم الفيديو الأصلي يتجاوز 300MB.");
  if (typeof MediaRecorder === "undefined") throw new Error("المتصفح لا يدعم ضغط الفيديو. استخدم Chrome أو Edge حديثًا.");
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
  try {
    await new Promise<void>((resolve, reject) => {
      video.onloadedmetadata = () => resolve();
      video.onerror = () => reject(new Error("تعذر قراءة الفيديو. تأكد من سلامة الملف."));
    });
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
      const done = () => { video.removeEventListener("seeked", done); resolve(); };
      video.addEventListener("seeked", done, { once: true });
      video.addEventListener("error", () => reject(new Error("تعذر استخراج صورة الفيديو.")), { once: true });
      video.currentTime = Math.min(time, Math.max(0, video.duration - 0.1));
    });
    await seek(Math.min(1, video.duration / 3));
    context.drawImage(video, 0, 0, canvas.width, canvas.height);
    const thumbnailDataUrl = canvas.toDataURL("image/webp", 0.82);
    await seek(0);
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
    const output = new MediaStream([...stream.getVideoTracks(), ...audioTracks]);
    const chunks: BlobPart[] = [];
    const result = new Promise<Blob>((resolve, reject) => {
      recorder = new MediaRecorder(output, { mimeType, videoBitsPerSecond: 1_200_000, audioBitsPerSecond: 96_000 });
      recorder.ondataavailable = (event) => { if (event.data.size) chunks.push(event.data); };
      recorder.onerror = () => reject(new Error("حدث خطأ أثناء ضغط الفيديو."));
      recorder.onstop = () => resolve(new Blob(chunks, { type: mimeType }));
      recorder.start(1000);
    });
    const draw = () => {
      if (video.ended || video.paused) return;
      context.drawImage(video, 0, 0, canvas.width, canvas.height);
      animationFrame = requestAnimationFrame(draw);
    };
    const playbackEnded = new Promise<void>((resolve) => { video.onended = () => resolve(); });
    await video.play();
    video.muted = false;
    draw();
    await playbackEnded;
    const activeRecorder = recorder as MediaRecorder | null;
    if (activeRecorder?.state === "recording") activeRecorder.stop();
    const blob = await result;
    if (!blob.size) throw new Error("لم ينتج الضغط ملف فيديو صالحًا.");
    if (blob.size > 200 * 1024 * 1024) throw new Error("الفيديو بعد الضغط أكبر من الحد المسموح (200MB).");
    const file = new File([blob], input.name.replace(/\.[^.]+$/, "") + ".webm", { type: "video/webm" });
    return { file, duration, thumbnailDataUrl, originalSize: input.size };
  } finally {
    cancelAnimationFrame(animationFrame);
    const finalRecorder = recorder as MediaRecorder | null;
    if (finalRecorder?.state === "recording") finalRecorder.stop();
    stream?.getTracks().forEach((track) => track.stop());
    audioContext?.close().catch(() => undefined);
    video.pause();
    video.removeAttribute("src");
    video.load();
    URL.revokeObjectURL(sourceUrl);
  }
}
