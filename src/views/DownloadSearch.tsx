import { useEffect, useState } from "react";
import { ArrowDownToLine, Check, Loader2 } from "lucide-react";
import type { Track } from "@/types";
import { searchTracks } from "@/lib/api";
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

  useEffect(() => {
    const q = query.trim();
    if (!q) {
      setResults([]);
      setSearched("");
      return;
    }
    setLoading(true);
    setError(false);
    const ctrl = new AbortController();
    const t = setTimeout(() => {
      searchTracks(q, ctrl.signal)
        .then((r) => {
          setResults(r);
          setSearched(q);
          setLoading(false);
        })
        .catch((e) => {
          if (e.name === "AbortError") return;
          setError(true);
          setLoading(false);
        });
    }, 400);
    return () => {
      clearTimeout(t);
      ctrl.abort();
    };
  }, [query]);

  const have = (t: Track) => downloads.some((d) => d.track.id.startsWith("local:") && d.track.title === t.title && d.track.artist === t.artist);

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
  if (!results.length) return <p className="py-16 text-center text-zinc-400">No encontramos “{searched || query}”. Prueba con otro nombre.</p>;

  return (
    <div>
      <h2 className="mb-2 text-lg font-bold">Resultados para “{searched}”</h2>
      <div className="flex flex-col">
        {results.map((t) => {
          const pct = progress["dl:" + t.id];
          const busy = pct !== undefined;
          const done = have(t);
          return (
            <div key={t.id} className="flex items-center gap-3 rounded-2xl px-2 py-2 hover:bg-white/[0.05]">
              <Cover track={t} className="h-12 w-12 rounded-xl" />
              <div className="min-w-0 flex-1">
                <p className="truncate text-[15px] font-medium">{t.title}</p>
                <p className="truncate text-sm text-zinc-400">
                  {t.artist} · {formatTime(t.duration)}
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
        })}
      </div>
    </div>
  );
}
