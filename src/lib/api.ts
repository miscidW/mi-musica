import type { Track } from "@/types";

const BASE = "https://api.audius.co/v1";
const APP = "MiMusica";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function mapTrack(t: any): Track | null {
  if (!t || t.is_delete || t.is_unlisted) return null;
  if (t.is_streamable === false) return null;
  if (t.access && t.access.stream === false) return null;
  const art = t.artwork?.["480x480"] || t.artwork?.["1000x1000"] || t.artwork?.["150x150"];
  return {
    id: String(t.id),
    title: t.title || "Sin título",
    artist: t.user?.name || "Artista desconocido",
    artwork: art,
    duration: Number(t.duration) || 0,
    genre: t.genre || undefined,
    plays: t.play_count,
    streamUrl: `${BASE}/tracks/${t.id}/stream?app_name=${APP}`,
  };
}

async function get(path: string, params: Record<string, string | number>, signal?: AbortSignal) {
  const qs = new URLSearchParams({ ...Object.fromEntries(Object.entries(params).map(([k, v]) => [k, String(v)])), app_name: APP });
  const res = await fetch(`${BASE}${path}?${qs}`, { signal });
  if (!res.ok) throw new Error("Error de red " + res.status);
  const json = await res.json();
  return (json.data ?? []) as unknown[];
}

export async function searchTracks(query: string, signal?: AbortSignal): Promise<Track[]> {
  const data = await get("/tracks/search", { query, limit: 40 }, signal);
  return data.map(mapTrack).filter((t): t is Track => !!t);
}

export async function trendingTracks(genre?: string, time: "week" | "month" | "allTime" = "week", signal?: AbortSignal): Promise<Track[]> {
  const params: Record<string, string | number> = { limit: 30, time };
  if (genre) params.genre = genre;
  const data = await get("/tracks/trending", params, signal);
  return data.map(mapTrack).filter((t): t is Track => !!t);
}
