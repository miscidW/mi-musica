import { useEffect, useState } from "react";
import { ArrowDownToLine, Check, Loader2 } from "lucide-react";
import type { Track } from "@/types";
import { searchTracks } from "@/lib/api";
import { archiveTracks, searchArchive, type IAItem } from "@/lib/archive";
import { useLibrary } from "@/context/LibraryContext";
import { Cover } from "@/components/Cover";
import { RowSkeleton } from "@/components/TrackRow";
import { formatTime } from "@/lib/format";

export function DownloadSearch({ query }: { query: string }) {
  const { downloads, progress, downloadToFiles } = useLibrary();
  const [results, setResults] = useState<Track[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(false);
  const [searched, setSearched] = useState("");
  const [ia, setIa] = useState<IAItem[]>([]);
  const [iaFailed, setIaFailed] = useState(false);
  const [open, setOpen] = useState<string | null>(null);
  const [iaTracks, setIaTracks] = useState<Record<string, Track[] | "loading" | "error">>({});

  useEffect(() => {
    const q = query.trim();
    if (!q) {
      setResults([]);
      setIa([]);
      setSearched("");
      return;
    }
    setLoading(true);
    setError(false);
    const ctrl = new AbortController();
    const t = setTimeout(() => {
      Promise.allSettled([searchTracks(q, ctrl.signal), searchArchive(q, ctrl.signal)]).then(([a, b]) => {
        if (ctrl.signal.aborted) return;
        setResults(a.status === "fulfilled" ? a.value : []);
        setIa(b.status === "fulfilled" ? b.value : []);
        setIaFailed(b.status === "rejected");
        setError(a.status === "rejected" && b.status === "rejected");
        setOpen(null);
        setSearched(q);
        setLoading(false);
      });
    }, 400);
    return () => {
      clearTimeout(t);
      ctrl.abort();
    };
  }, [query]);

  const have = (t: Track) => downloads.some((d) => d.track.id.startsWith("local:") && d.track.title === t.title && d.track.artist === t.artist);

  const openItem = (it: IAItem) => {
    if (open === it.id) {
      setOpen(null);
      return;
    }
    setOpen(it.id);
    if (iaTracks[it.id]) return;
    setIaTracks((m) => ({ ...m, [it.id]: "loading" }));
    archiveTracks(it)
      .then((tr) => setIaTracks((m) => ({ ...m, [it.id]: tr })))
      .catch(() => setIaTracks((m) => ({ ...m, [it.id]: "error" })));
  };

  const row = (t: Track) => {
    const pct = progress["dl:" + t.id];
    const busy = pct !== undefined;
    const done = have(t);
    return (
      <div key={t.id} className="flex items-center gap-3 rounded-2xl px-2 py-2 hover:bg-white/[0.05]">
        <Cover track={t} className="h-12 w-12 rounded-xl" />
        <div className="min-w-0 flex-1">
          <p className="truncate text-[15px] font-medium">{t.title}</p>
          <p className="truncate text-sm text-zinc-400">
            {t.artist}
            {t.duration ? ` · ${formatTime(t.duration)}` : ""}
          </p>
        </div>
        <button
          disabled={busy || done}
          onClick={() => downloadToFiles(t)}
          className="flex h-10 min-w-[7rem] items-center justify-center gap-2 rounded-full bg-fuchsia-500 px-4 text-sm font-semibold transition hover:bg-fuchsia-400 active:scale-95 disabled:bg-white/10 disabled:text-zinc-300"
        >
          {busy ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" /> {pct}%
            </>
          ) : done ? (
            <>
              <Check className="h-4 w-4" /> Guardada
            </>
          ) : (
            <>
              <ArrowDownToLine className="h-4 w-4" /> Descargar
            </>
          )}
        </button>
      </div>
    );
  };

  if (!query.trim()) {
    return (
      <div className="py-16 text-center text-zinc-400">
        <p className="text-4xl">⬇️</p>
        <p className="mt-3 font-semibold text-white">Descargar a Mis archivos</p>
        <p className="mx-auto mt-1 max-w-xs text-sm">Escribe el nombre de una canción o artista. Las que descargues quedan en Biblioteca → Mis archivos y suenan sin internet.</p>
      </div>
    );
  }
  if (loading) return <RowSkeleton />;
  if (error) return <p className="py-16 text-center text-zinc-400">No se pudo conectar. Revisa tu internet e inténtalo de nuevo.</p>;
  if (!results.length && !ia.length) return <p className="py-16 text-center text-zinc-400">No encontramos “{searched || query}”. Prueba con otro nombre.</p>;

  return (
    <div>
      <h2 className="mb-2 text-lg font-bold">Resultados para “{searched}”</h2>
      {results.length > 0 && <p className="mb-1 text-xs font-bold uppercase tracking-wide text-fuchsia-300">Audius · música independiente</p>}
      <div className="flex flex-col">
        {results.map((t) => row(t))}
      </div>
      {ia.length > 0 && (
        <div className="mt-6">
          <p className="mb-1 text-xs font-bold uppercase tracking-wide text-amber-300">Internet Archive · música libre y de dominio público</p>
          <div className="flex flex-col">
            {ia.map((it) => {
              const st = iaTracks[it.id];
              return (
                <div key={it.id}>
                  <button onClick={() => openItem(it)} className="flex w-full items-center gap-3 rounded-2xl px-2 py-2 text-left hover:bg-white/[0.05]">
                    <div className="h-12 w-12 shrink-0 overflow-hidden rounded-xl bg-zinc-800">
                      <img src={`https://archive.org/services/img/${encodeURIComponent(it.id)}`} alt="" loading="lazy" className="h-full w-full object-cover" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="line-clamp-2 text-[15px] font-medium leading-snug">{it.title}</p>
                      <p className="truncate text-sm text-zinc-400">{it.creator}</p>
                    </div>
                    <span className="text-xs text-zinc-500">{open === it.id ? "Cerrar" : "Ver pistas"}</span>
                  </button>
                  {open === it.id && (
                    <div className="mb-2 ml-4 border-l border-white/10 pl-2">
                      {st === "loading" || st === undefined ? (
                        <p className="py-3 text-sm text-zinc-500">Cargando pistas…</p>
                      ) : st === "error" ? (
                        <p className="py-3 text-sm text-zinc-500">No se pudieron cargar las pistas.</p>
                      ) : st.length === 0 ? (
                        <p className="py-3 text-sm text-zinc-500">Este elemento no tiene archivos MP3 descargables.</p>
                      ) : (
                        st.map((t) => row(t))
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}
      {iaFailed && <p className="mt-4 text-center text-xs text-zinc-600">Internet Archive no respondió esta vez.</p>}
    </div>
  );
}
