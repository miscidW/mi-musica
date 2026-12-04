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
    .replace(/\s*-\s*topic\b/gi, " ")
    .replace(/\bvevo\b/gi, " ")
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

function norm(s: string): string {
  return s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9 ]+/g, " ").replace(/\s+/g, " ").trim();
}

function score(it: any, title: string, duration: number): number {
  const tw = new Set(norm(title).split(" ").filter(Boolean));
  const iw = norm(it.trackName || "").split(" ").filter(Boolean);
  const common = iw.filter((w) => tw.has(w)).length;
  const sim = common / Math.max(1, Math.max(tw.size, iw.length));
  const dur = duration ? Math.min(60, Math.abs((it.duration || 0) - duration)) / 60 : 0;
  return sim * 3 - dur + (it.syncedLyrics ? 0.5 : 0);
}

function build(items: any[], title: string, duration: number): Lyrics | null {
  const usable = items.filter((i) => i.syncedLyrics || i.plainLyrics);
  usable.sort((x, y) => score(y, title, duration) - score(x, title, duration));
  const best = usable[0];
  if (!best) return null;
  if (best.syncedLyrics) {
    const lines = parseLrc(best.syncedLyrics);
    if (lines.length) return { lines, synced: true };
  }
  if (best.plainLyrics) return { lines: String(best.plainLyrics).split("\n").map((text) => ({ t: -1, text: text.trim() })), synced: false };
  return null;
}

// Búsqueda libre (la usa el cuadro "Buscar letra")
export async function searchLyrics(q: string, duration = 0, signal?: AbortSignal): Promise<Lyrics | null> {
  return build(await query({ q }, signal), q, duration);
}

export async function fetchLyrics(title: string, artist: string, duration: number, signal?: AbortSignal): Promise<Lyrics | null> {
  let t = clean(title);
  let a = artist === "Mis archivos" ? "" : clean(artist);
  // "Artista - Canción" dentro del título
  const m = t.match(/^(.+?)\s+[-–—]\s+(.+)$/);
  if (m) {
    a = m[1].trim();
    t = m[2].trim();
  }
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

  const tries: Record<string, string>[] = [];
  if (a) tries.push({ track_name: t, artist_name: a });
  if (a) tries.push({ q: `${a} ${t}` });
  tries.push({ q: t }, { track_name: t });
  let result: Lyrics | null = null;
  let failed = 0;
  for (const p of tries) {
    try {
      result = build(await query(p, signal), t, duration);
    } catch (e: any) {
      if (e?.name === "AbortError") throw e;
      failed++;
    }
    if (result) break;
  }
  if (!result && failed === tries.length) throw new Error("NETWORK");
  mem.set(key, result);
  try {
    if (result) localStorage.setItem("mm:lyr:" + key, JSON.stringify(result));
  } catch {
    /* sin espacio */
  }
  return result;
}
