// Shrink a phone video before upload: re-encode in the browser at up to 720p,
// about 1.5 Mbps, no sound (form checks don't need it). A 30 s 4K clip of ~100 MB
// typically lands around 6 MB. Runs in real time (a 30 s clip takes ~30 s).
// Any failure, or a result that isn't clearly smaller, returns the original file.
const SMALL_ENOUGH = 8 * 1024 * 1024; // don't bother below 8 MB
export const MAX_ORIGINAL = 500 * 1024 * 1024; // what we'll try to shrink

function pickMime(): string | null {
  if (typeof MediaRecorder === "undefined") return null;
  for (const m of ["video/mp4;codecs=avc1", "video/mp4", "video/webm;codecs=vp9", "video/webm;codecs=vp8", "video/webm"])
    if (MediaRecorder.isTypeSupported(m)) return m;
  return null;
}

export function canCompressVideo(): boolean {
  return typeof document !== "undefined" && !!pickMime() && "captureStream" in HTMLCanvasElement.prototype;
}

export async function compressVideo(
  file: File,
  onProgress?: (pct: number) => void,
  opts: { maxSide?: number; bitrate?: number } = {},
): Promise<File> {
  if (file.size <= SMALL_ENOUGH || !canCompressVideo()) return file;
  const mime = pickMime()!;
  const maxSide = opts.maxSide ?? 1280;
  const url = URL.createObjectURL(file);
  const video = document.createElement("video");
  video.muted = true;
  video.playsInline = true;
  video.preload = "auto";
  video.src = url;
  // Some phones only decode frames for videos that are in the page
  video.style.cssText = "position:fixed;left:-9999px;top:0;width:2px;height:2px;opacity:0";
  document.body.appendChild(video);
  const cleanup = () => {
    URL.revokeObjectURL(url);
    video.remove();
  };
  try {
    await new Promise<void>((res, rej) => {
      video.onloadedmetadata = () => res();
      video.onerror = () => rej(new Error("load"));
      setTimeout(() => rej(new Error("timeout")), 15000);
    });
    const w0 = video.videoWidth;
    const h0 = video.videoHeight;
    const dur = video.duration;
    if (!w0 || !h0 || !Number.isFinite(dur)) return file;
    const scale = Math.min(1, maxSide / Math.max(w0, h0));
    const w = Math.round((w0 * scale) / 2) * 2;
    const h = Math.round((h0 * scale) / 2) * 2;
    const canvas = document.createElement("canvas");
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext("2d");
    if (!ctx) return file;
    const stream = canvas.captureStream(30);
    const rec = new MediaRecorder(stream, { mimeType: mime, videoBitsPerSecond: opts.bitrate ?? 1_500_000 });
    const chunks: Blob[] = [];
    rec.ondataavailable = (e) => e.data.size && chunks.push(e.data);
    const stopped = new Promise<void>((res) => (rec.onstop = () => res()));

    let raf = 0;
    const draw = () => {
      ctx.drawImage(video, 0, 0, w, h);
      onProgress?.(Math.min(99, Math.round((video.currentTime / dur) * 100)));
      if (!video.ended) raf = requestAnimationFrame(draw);
    };
    rec.start(1000);
    await video.play();
    draw();
    await new Promise<void>((res) => {
      video.onended = () => res();
      // Safety net: never wait much longer than the clip itself
      setTimeout(res, (dur + 10) * 1000);
    });
    cancelAnimationFrame(raf);
    rec.stop();
    await stopped;
    stream.getTracks().forEach((t) => t.stop());
    const type = mime.split(";")[0];
    const out = new Blob(chunks, { type });
    onProgress?.(100);
    if (!out.size || out.size > file.size * 0.8) return file;
    const base = file.name.replace(/\.[^.]+$/, "") || "video";
    return new File([out], `${base}.${type === "video/mp4" ? "mp4" : "webm"}`, { type });
  } catch {
    return file;
  } finally {
    cleanup();
  }
}
