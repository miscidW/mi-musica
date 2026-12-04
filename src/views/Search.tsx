import { useEffect, useRef, useState } from "react";
import { ArrowLeft, Clock, Search as SearchIcon, X } from "lucide-react";
import type { Track } from "@/types";
import { searchTracks, trendingTracks } from "@/lib/api";
import { RowSkeleton, TrackList } from "@/components/TrackRow";
import { usePlayer } from "@/context/PlayerContext";
import { DownloadSearch } from "@/views/DownloadSearch";
import { YouTubeSearch, type YTRequest } from "@/views/YouTubeSearch";
import { cn } from "@/utils/cn";

const GENRES = [
  { name: "Latin", label: "Latino", color: "from-orange-500 to-rose-600", emoji: "💃" },
  { name: "Pop", label: "Pop", color: "from-pink-500 to-fuchsia-700", emoji: "🎤" },
  { name: "Hip-Hop/Rap", label: "Hip-Hop / Rap", color: "from-amber-500 to-yellow-700", emoji: "🧢" },
  { name: "Electronic", label: "Electrónica", color: "from-cyan-500 to-blue-700", emoji: "🎛️" },
  { name: "Rock", label: "Rock", color: "from-red-600 to-zinc-800", emoji: "🎸" },
  { name: "R&B/Soul", label: "R&B / Soul", color: "from-purple-500 to-indigo-800", emoji: "🎷" },
  { name: "Reggae", label: "Reggae", color: "from-green-500 to-emerald-800", emoji: "🌴" },
  { name: "Lo-Fi", label: "Lo-Fi", color: "from-teal-500 to-slate-700", emoji: "☕" },
  { name: "Ambient", label: "Ambiental", color: "from-sky-500 to-violet-700", emoji: "🌙" },
  { name: "Jazz", label: "Jazz", color: "from-yellow-600 to-stone-800", emoji: "🎺" },
  { name: "Metal", label: "Metal", color: "from-zinc-600 to-black", emoji: "🤘" },
  { name: "Acoustic", label: "Acústica", color: "from-lime-500 to-green-800", emoji: "🪕" },
];

function loadRecent(): string[] {
  try {
    return JSON.parse(localStorage.getItem("mm:recent") || "[]");
  } catch {
    return [];
  }
}

export function SearchView({ query, setQuery }: { query: string; setQuery: (q: string) => void }) {
  const [results, setResults] = useState<Track[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(false);
  const [genre, setGenre] = useState<(typeof GENRES)[number] | null>(null);
  const [recent, setRecent] = useState<string[]>(loadRecent);
  const [searched, setSearched] = useState("");
  const [mode, setMode] = useState<"standard" | "youtube" | "download">("standard");
  const [ytReq, setYtReq] = useState<YTRequest | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const { playQueue } = usePlayer();

  useEffect(() => {
    inputRef.current?.focus({ preventScroll: true });
  }, []);

  const saveRecent = (q: string) => {
    const next = [q, ...recent.filter((r) => r.toLowerCase() !== q.toLowerCase())].slice(0, 8);
    setRecent(next);
    localStorage.setItem("mm:recent", JSON.stringify(next));
  };

  // Búsqueda con retardo
  useEffect(() => {
    if (mode !== "standard") return;
    const q = query.trim();
    if (!q) {
      if (!genre) setResults([]);
      setSearched("");
      setLoading(false);
      return;
    }
    setGenre(null);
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
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [query, mode]);

  const submitYouTube = () => {
    const q = query.trim();
    if (!q) return;
    saveRecent(q);
    setYtReq((r) => ({ q, n: (r?.n ?? 0) + 1 }));
    inputRef.current?.blur();
  };

  const openGenre = (g: (typeof GENRES)[number]) => {
    setQuery("");
    setGenre(g);
    setLoading(true);
    setError(false);
    setResults([]);
    trendingTracks(g.name, "week")
      .then(setResults)
      .catch(() => setError(true))
      .finally(() => setLoading(false));
  };

  const showBrowse = !query.trim() && !genre;

  return (
    <div>
      <div className="sticky top-0 z-20 -mx-4 bg-zinc-950/85 px-4 pb-4 pt-1 backdrop-blur-xl sm:-mx-8 sm:px-8">
        <div className="relative">
          {genre && !query ? (
            <button onClick={() => setGenre(null)} className="absolute left-4 top-1/2 -translate-y-1/2 text-zinc-500 hover:text-white" aria-label="Volver">
              <ArrowLeft className="h-5 w-5" />
            </button>
          ) : (
            <SearchIcon className="absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-zinc-500" />
          )}
          <input
            ref={inputRef}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && query.trim()) {
                if (mode === "youtube") {
                  submitYouTube();
                  return;
                }
                saveRecent(query.trim());
                (e.target as HTMLInputElement).blur();
              }
            }}
            type="search"
            enterKeyHint="search"
            placeholder="Busca canciones o artistas…"
            className="w-full rounded-full border border-white/10 bg-white/[0.07] py-3.5 pl-12 pr-12 text-base outline-none transition placeholder:text-zinc-500 focus:border-fuchsia-400/60 focus:bg-white/10 [&::-webkit-search-cancel-button]:hidden"
          />
          {query && (
            <button onClick={() => setQuery("")} aria-label="Borrar" className="absolute right-3 top-1/2 grid h-8 w-8 -translate-y-1/2 place-items-center rounded-full text-zinc-400 hover:bg-white/10">
              <X className="h-5 w-5" />
            </button>
          )}
        </div>
        <div className="mt-3 flex gap-2">
          {(
            [
              ["standard", "Estándar"],
              ["youtube", "YouTube"],
              ["download", "Descargar"],
            ] as const
          ).map(([k, label]) => (
            <button
              key={k}
              onClick={() => setMode(k)}
              className={cn("rounded-full px-4 py-1.5 text-xs font-bold uppercase tracking-wide transition", mode === k ? "bg-fuchsia-500 text-white" : "border border-white/15 text-zinc-300 hover:bg-white/10")}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {mode === "download" && <DownloadSearch query={query} />}

      {mode === "youtube" && <YouTubeSearch query={query} request={ytReq} onSubmit={submitYouTube} />}

      {mode === "standard" && showBrowse && (
        <div className="space-y-8">
          {recent.length > 0 && (
            <section>
              <div className="mb-3 flex items-center justify-between">
                <h2 className="text-lg font-bold">Búsquedas recientes</h2>
                <button
                  onClick={() => {
                    setRecent([]);
                    localStorage.removeItem("mm:recent");
                  }}
                  className="text-sm text-zinc-400 hover:text-white"
                >
                  Borrar
                </button>
              </div>
              <div className="flex flex-wrap gap-2">
                {recent.map((r) => (
                  <button key={r} onClick={() => setQuery(r)} className="flex items-center gap-2 rounded-full bg-white/[0.07] px-4 py-2 text-sm transition hover:bg-white/15">
                    <Clock className="h-4 w-4 text-zinc-500" />
                    {r}
                  </button>
                ))}
              </div>
            </section>
          )}
          <section>
            <h2 className="mb-3 text-lg font-bold">Explorar géneros</h2>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
              {GENRES.map((g) => (
                <button key={g.name} onClick={() => openGenre(g)} className={`relative h-24 overflow-hidden rounded-2xl bg-gradient-to-br p-4 text-left text-lg font-bold transition hover:scale-[1.03] active:scale-95 sm:h-28 ${g.color}`}>
                  {g.label}
                  <span className="absolute -bottom-2 -right-1 rotate-12 text-5xl opacity-80">{g.emoji}</span>
                </button>
              ))}
            </div>
          </section>
        </div>
      )}

      {mode === "standard" && !showBrowse && (
        <div>
          <div className="mb-2 flex items-center justify-between">
            <h2 className="text-lg font-bold">{genre && !query ? `Lo mejor de ${genre.label}` : searched ? `Resultados para “${searched}”` : "Buscando…"}</h2>
            {results.length > 0 && !loading && (
              <button onClick={() => playQueue(results, 0)} className="rounded-full bg-fuchsia-500 px-4 py-1.5 text-sm font-semibold transition hover:bg-fuchsia-400">
                Reproducir todo
              </button>
            )}
          </div>
          {loading ? (
            <RowSkeleton />
          ) : error ? (
            <p className="py-16 text-center text-zinc-400">No se pudo conectar. Revisa tu internet e inténtalo de nuevo.</p>
          ) : results.length === 0 ? (
            <div className="py-16 text-center">
              <p className="text-4xl">🔍</p>
              <p className="mt-3 font-semibold">No encontramos “{searched || query}”</p>
              <p className="text-sm text-zinc-400">Prueba con otro nombre de canción o artista.</p>
              <button
                onClick={() => {
                  setMode("youtube");
                  setYtReq((r) => ({ q: (searched || query).trim(), n: (r?.n ?? 0) + 1 }));
                }}
                className="mt-5 rounded-full bg-fuchsia-500 px-6 py-2.5 text-sm font-semibold transition hover:bg-fuchsia-400 active:scale-95"
              >
                Buscar también en YouTube
              </button>
            </div>
          ) : (
            <TrackList tracks={results} />
          )}
        </div>
      )}
    </div>
  );
}
