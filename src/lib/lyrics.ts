// Letras desde LRCLIB (servicio gratuito y abierto, sin clave): https://lrclib.net
export interface LyricLine {
  t: number; // segundos (-1 si la letra no está sincronizada)
  text: string;
}
export interface Lyrics {
  lines: LyricLine[];
  synced: boolean;
}

const mem = new Map<string, Lyrics | null>();

function clean(s: string): string {
  return s
    .replace(/\(.*?\)|\[.*?\]/g, " ")
    .replace(/\b(official|video|audio|lyrics?|letra|oficial|hd|4k|remaster(ed)?)\b/gi, " ")
    .replace(/\b(feat\.?|ft\.?|con)\b.*$/i, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function parseLrc(lrc: string): LyricLine[] {
  const out: LyricLine[] = [];
  for (const raw of lrc.split("\n")) {
    const times = [...raw.matchAll(/\[(\d+):(\d+(?:\.\d+)?)\]/g)];
    if (!times.length) continue;
    const text = raw.replace(/\[[^\]]*\]/g, "").trim();
    for (const m of times) out.push({ t: Number(m[1]) * 60 + Number(m[2]), text });
  }
  return out.sort((a, b) => a.t - b.t);
}

async function query(params: Record<string, string>, signal?: AbortSignal): Promise<any[]> {
  const res = await fetch(`https://lrclib.net/api/search?${new URLSearchParams(params)}`, { signal });
  if (!res.ok) throw new Error("NETWORK");
  const j = await res.json();
  return Array.isArray(j) ? j : [];
}

export async function fetchLyrics(title: string, artist: string, duration: number, signal?: AbortSignal): Promise<Lyrics | null> {
  const t = clean(title);
  const a = artist === "Mis archivos" ? "" : clean(artist);
  const key = `${a}|${t}`.toLowerCase();
  if (mem.has(key)) return mem.get(key)!;
  try {
    const c = localStorage.getItem("mm:lyr:" + key);
    if (c) {
      const v = JSON.parse(c);
      mem.set(key, v);
      return v;
    }
  } catch {
    /* sin caché */
  }

  let items = await query(a ? { track_name: t, artist_name: a } : { q: t }, signal);
  if (!items.length) items = await query({ q: `${a} ${t}`.trim() }, signal);
  const usable = items.filter((i) => i.syncedLyrics || i.plainLyrics);
  // Preferir letra sincronizada y la duración más parecida
  usable.sort((x, y) => {
    const sx = x.syncedLyrics ? 0 : 1000;
    const sy = y.syncedLyrics ? 0 : 1000;
    return sx + Math.abs((x.duration || 0) - duration) - (sy + Math.abs((y.duration || 0) - duration));
  });
  const best = usable[0];
  let result: Lyrics | null = null;
  if (best?.syncedLyrics) {
    const lines = parseLrc(best.syncedLyrics);
    if (lines.length) result = { lines, synced: true };
  }
  if (!result && best?.plainLyrics) {
    result = { lines: String(best.plainLyrics).split("\n").map((text) => ({ t: -1, text: text.trim() })), synced: false };
  }
  mem.set(key, result);
  try {
    if (result) localStorage.setItem("mm:lyr:" + key, JSON.stringify(result));
  } catch {
    /* sin espacio */
  }
  return result;
}
