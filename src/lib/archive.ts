// Internet Archive: música libre y grabaciones de dominio público (sin clave)
import type { Track } from "@/types";

export interface IAItem {
  id: string;
  title: string;
  creator: string;
}

export async function searchArchive(q: string, signal?: AbortSignal): Promise<IAItem[]> {
  const qs = new URLSearchParams({ q: `(${q}) AND mediatype:audio`, rows: "15", output: "json", sort: "downloads desc" });
  ["identifier", "title", "creator"].forEach((f) => qs.append("fl[]", f));
  const res = await fetch(`https://archive.org/advancedsearch.php?${qs}`, { signal });
  if (!res.ok) throw new Error("NETWORK");
  const j = await res.json();
  const docs: any[] = j?.response?.docs ?? [];
  return docs.map((d) => ({
    id: String(d.identifier),
    title: Array.isArray(d.title) ? d.title[0] : d.title || d.identifier,
    creator: Array.isArray(d.creator) ? d.creator.join(", ") : d.creator || "Internet Archive",
  }));
}

function secs(v: any): number {
  if (!v) return 0;
  const s = String(v);
  if (s.includes(":")) return s.split(":").reduce((a, p) => a * 60 + Number(p), 0);
  return Math.round(Number(s)) || 0;
}

// Pistas MP3 de un elemento (un álbum puede traer varias)
export async function archiveTracks(item: IAItem, signal?: AbortSignal): Promise<Track[]> {
  const res = await fetch(`https://archive.org/metadata/${encodeURIComponent(item.id)}`, { signal });
  if (!res.ok) throw new Error("NETWORK");
  const j = await res.json();
  const files: any[] = (j?.files ?? []).filter((f: any) => /mp3/i.test(f.format || "") || /\.mp3$/i.test(f.name || ""));
  // Quita derivados repetidos (mismo nombre base)
  const seen = new Set<string>();
  const uniq = files.filter((f) => {
    const k = String(f.name).replace(/\.[^.]+$/, "");
    if (seen.has(k)) return false;
    seen.add(k);
    return true;
  });
  return uniq.slice(0, 40).map((f) => ({
    id: `ia:${item.id}/${f.name}`,
    title: f.title || String(f.name).replace(/\.[^.]+$/, ""),
    artist: f.creator || item.creator,
    duration: secs(f.length),
    artwork: `https://archive.org/services/img/${encodeURIComponent(item.id)}`,
    streamUrl: `https://archive.org/download/${encodeURIComponent(item.id)}/${String(f.name).split("/").map(encodeURIComponent).join("/")}`,
  }));
}
