import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import type { DownloadMeta, Track } from "@/types";
import { deleteDownload, getBlob, listDownloads, saveDownload } from "@/lib/db";
import { fileName } from "@/lib/format";
import { toast } from "@/lib/toast";

interface LibraryCtx {
  downloads: DownloadMeta[];
  favorites: Track[];
  progress: Record<string, number>;
  isDownloaded: (id: string) => boolean;
  isFavorite: (id: string) => boolean;
  toggleFavorite: (t: Track) => void;
  download: (t: Track) => Promise<void>;
  remove: (id: string) => Promise<void>;
  getOfflineUrl: (id: string) => Promise<string | null>;
  saveToDevice: (t: Track) => Promise<void>;
  totalSize: number;
  ready: boolean;
}

const Ctx = createContext<LibraryCtx>(null!);
export const useLibrary = () => useContext(Ctx);

function loadFavs(): Track[] {
  try {
    return JSON.parse(localStorage.getItem("mm:favs") || "[]");
  } catch {
    return [];
  }
}

export function LibraryProvider({ children }: { children: ReactNode }) {
  const [downloads, setDownloads] = useState<DownloadMeta[]>([]);
  const [favorites, setFavorites] = useState<Track[]>(loadFavs);
  const [progress, setProgress] = useState<Record<string, number>>({});
  const [ready, setReady] = useState(false);
  const artUrls = useRef<string[]>([]);
  const active = useRef(new Set<string>());

  useEffect(() => {
    (async () => {
      try {
        const rows = await listDownloads();
        const metas = rows.map((r) => {
          let artwork = r.track.artwork;
          if (r.art) {
            const u = URL.createObjectURL(r.art);
            artUrls.current.push(u);
            // Usa la portada guardada si no hay conexión
            if (!navigator.onLine) artwork = u;
            else artwork = r.track.artwork || u;
          }
          return { track: { ...r.track, artwork }, size: r.size, savedAt: r.savedAt };
        });
        setDownloads(metas);
      } catch {
        /* IndexedDB no disponible */
      }
      setReady(true);
    })();
  }, []);

  useEffect(() => {
    localStorage.setItem("mm:favs", JSON.stringify(favorites));
  }, [favorites]);

  const downloadedIds = useMemo(() => new Set(downloads.map((d) => d.track.id)), [downloads]);
  const favIds = useMemo(() => new Set(favorites.map((f) => f.id)), [favorites]);

  const toggleFavorite = useCallback((t: Track) => {
    setFavorites((prev) => {
      if (prev.some((p) => p.id === t.id)) return prev.filter((p) => p.id !== t.id);
      toast("Añadida a favoritos", "ok");
      return [t, ...prev];
    });
  }, []);

  const download = useCallback(async (t: Track) => {
    if (active.current.has(t.id)) return;
    active.current.add(t.id);
    setProgress((p) => ({ ...p, [t.id]: 0 }));
    try {
      navigator.storage?.persist?.();
      const res = await fetch(t.streamUrl);
      if (!res.ok) throw new Error("fallo");
      const total = Number(res.headers.get("content-length")) || t.duration * 20000 || 4_000_000;
      const chunks: BlobPart[] = [];
      let received = 0;
      let last = 0;
      if (res.body) {
        const reader = res.body.getReader();
        for (;;) {
          const { done, value } = await reader.read();
          if (done) break;
          chunks.push(value);
          received += value.length;
          const pct = Math.min(97, Math.floor((received / total) * 100));
          if (pct !== last) {
            last = pct;
            setProgress((p) => ({ ...p, [t.id]: pct }));
          }
        }
      } else {
        const b = await res.blob();
        chunks.push(b);
        received = b.size;
      }
      const blob = new Blob(chunks, { type: res.headers.get("content-type") || "audio/mpeg" });
      let art: Blob | undefined;
      if (t.artwork) {
        try {
          const ar = await fetch(t.artwork);
          if (ar.ok) art = await ar.blob();
        } catch {
          /* sin portada */
        }
      }
      const savedAt = Date.now();
      await saveDownload({ id: t.id, track: t, size: blob.size, savedAt, art }, blob);
      let artwork = t.artwork;
      if (!artwork && art) {
        artwork = URL.createObjectURL(art);
        artUrls.current.push(artwork);
      }
      setDownloads((prev) => [{ track: { ...t, artwork }, size: blob.size, savedAt }, ...prev.filter((d) => d.track.id !== t.id)]);
      toast(`“${t.title}” descargada. Ya puedes escucharla sin internet`, "ok");
    } catch {
      toast(`No se pudo descargar “${t.title}”`, "error");
    } finally {
      active.current.delete(t.id);
      setProgress((p) => {
        const n = { ...p };
        delete n[t.id];
        return n;
      });
    }
  }, []);

  const remove = useCallback(async (id: string) => {
    await deleteDownload(id);
    setDownloads((prev) => prev.filter((d) => d.track.id !== id));
    toast("Descarga eliminada", "info");
  }, []);

  const getOfflineUrl = useCallback(async (id: string) => {
    try {
      const blob = await getBlob(id);
      return blob ? URL.createObjectURL(blob) : null;
    } catch {
      return null;
    }
  }, []);

  const saveToDevice = useCallback(
    async (t: Track) => {
      try {
        let blob = await getBlob(t.id);
        if (!blob) {
          toast("Preparando archivo MP3…", "info");
          const res = await fetch(t.streamUrl);
          if (!res.ok) throw new Error();
          blob = await res.blob();
        }
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = fileName(t.title, t.artist);
        document.body.appendChild(a);
        a.click();
        a.remove();
        setTimeout(() => URL.revokeObjectURL(url), 60_000);
        toast("Archivo MP3 guardado en tu dispositivo", "ok");
      } catch {
        toast("No se pudo guardar el archivo", "error");
      }
    },
    []
  );

  const totalSize = useMemo(() => downloads.reduce((s, d) => s + d.size, 0), [downloads]);

  const value = useMemo<LibraryCtx>(
    () => ({
      downloads,
      favorites,
      progress,
      isDownloaded: (id) => downloadedIds.has(id),
      isFavorite: (id) => favIds.has(id),
      toggleFavorite,
      download,
      remove,
      getOfflineUrl,
      saveToDevice,
      totalSize,
      ready,
    }),
    [downloads, favorites, progress, downloadedIds, favIds, toggleFavorite, download, remove, getOfflineUrl, saveToDevice, totalSize, ready]
  );

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
