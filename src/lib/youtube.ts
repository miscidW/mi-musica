// Búsqueda con la API oficial de YouTube Data v3.
// La clave se puede pegar dentro de la app (se guarda en este dispositivo)
// o dejarla fija aquí abajo. Si la dejas fija, restríngela en Google Cloud a
// "Sitios web (HTTP referrer)": https://miscidw.github.io/*
const DEFAULT_KEY = "AIzaSyC0yCbqpuq_SeCWarm7kLBUNClstjciAtk";

const KEY_STORAGE = "mm:ytkey";

export interface YTVideo {
  id: string;
  title: string;
  channel: string;
  thumb: string;
}

export function getYTKey(): string {
  try {
    return (localStorage.getItem(KEY_STORAGE) || DEFAULT_KEY).trim();
  } catch {
    return DEFAULT_KEY;
  }
}

export function saveYTKey(key: string) {
  try {
    if (key.trim()) localStorage.setItem(KEY_STORAGE, key.trim());
    else localStorage.removeItem(KEY_STORAGE);
  } catch {
    /* sin almacenamiento */
  }
}

function decode(s: string): string {
  const doc = new DOMParser().parseFromString(s, "text/html");
  return doc.documentElement.textContent || s;
}

export async function searchYouTube(q: string, signal?: AbortSignal): Promise<YTVideo[]> {
  const key = getYTKey();
  if (!key) throw new Error("NO_KEY");
  const qs = new URLSearchParams({
    part: "snippet",
    type: "video",
    maxResults: "20",
    videoEmbeddable: "true",
    videoSyndicated: "true",
    safeSearch: "none",
    q,
    key,
  });
  const res = await fetch(`https://www.googleapis.com/youtube/v3/search?${qs}`, { signal });
  if (!res.ok) {
    let reason = "";
    try {
      const j = await res.json();
      reason = j?.error?.errors?.[0]?.reason || j?.error?.status || "";
    } catch {
      /* sin detalle */
    }
    if (reason === "quotaExceeded" || reason === "dailyLimitExceeded") throw new Error("QUOTA");
    if (res.status === 400 || res.status === 403) throw new Error("BAD_KEY");
    throw new Error("NETWORK");
  }
  const json = await res.json();
  return (json.items || [])
    .filter((it: any) => it?.id?.videoId)
    .map((it: any) => ({
      id: it.id.videoId as string,
      title: decode(it.snippet?.title || "Sin título"),
      channel: decode(it.snippet?.channelTitle || ""),
      thumb: it.snippet?.thumbnails?.medium?.url || it.snippet?.thumbnails?.default?.url || "",
    }));
}

// ---- Reproductor oficial (IFrame API) ----
let apiPromise: Promise<void> | null = null;

export function loadYouTubeApi(): Promise<void> {
  const w = window as any;
  if (w.YT && w.YT.Player) return Promise.resolve();
  if (apiPromise) return apiPromise;
  apiPromise = new Promise<void>((resolve, reject) => {
    const prev = w.onYouTubeIframeAPIReady;
    w.onYouTubeIframeAPIReady = () => {
      if (typeof prev === "function") prev();
      resolve();
    };
    const s = document.createElement("script");
    s.src = "https://www.youtube.com/iframe_api";
    s.async = true;
    s.onerror = () => {
      apiPromise = null;
      reject(new Error("NETWORK"));
    };
    document.head.appendChild(s);
  });
  return apiPromise;
}
