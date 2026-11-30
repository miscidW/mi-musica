import { useCallback, useEffect, useState } from "react";
import { Play, Search, Shuffle, WifiOff } from "lucide-react";
import type { Tab, Track } from "@/types";
import { trendingTracks } from "@/lib/api";
import { usePlayer } from "@/context/PlayerContext";
import { TrackCard } from "@/components/TrackCard";
import { RowSkeleton, TrackList } from "@/components/TrackRow";
import { InstallCard } from "@/components/InstallCard";
import { useOnline } from "@/hooks/useInstall";

function greeting() {
  const h = new Date().getHours();
  return h < 6 ? "Buenas noches" : h < 13 ? "Buenos días" : h < 20 ? "Buenas tardes" : "Buenas noches";
}

export function Home({ go }: { go: (t: Tab) => void }) {
  const [week, setWeek] = useState<Track[]>([]);
  const [month, setMonth] = useState<Track[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const { playQueue } = usePlayer();
  const online = useOnline();

  const load = useCallback(() => {
    setLoading(true);
    setError(false);
    Promise.all([trendingTracks(undefined, "week"), trendingTracks(undefined, "month")])
      .then(([w, m]) => {
        setWeek(w);
        const ids = new Set(w.slice(0, 10).map((t) => t.id));
        setMonth(m.filter((t) => !ids.has(t.id)));
      })
      .catch(() => setError(true))
      .finally(() => setLoading(false));
  }, []);

  useEffect(load, [load, online]);

  const all = [...week, ...month];

  return (
    <div className="space-y-8">
      <section className="relative overflow-hidden rounded-[2rem] bg-gradient-to-br from-violet-600 via-fuchsia-600 to-rose-500 p-6 sm:p-10">
        <div className="pointer-events-none absolute -right-10 -top-10 h-64 w-64 rounded-full bg-white/20 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-16 left-1/3 h-56 w-56 rounded-full bg-black/20 blur-3xl" />
        <p className="relative text-sm font-medium text-white/80">{greeting()}</p>
        <h1 className="relative mt-1 max-w-lg text-3xl font-extrabold leading-tight sm:text-5xl">Tu música, en cualquier lugar</h1>
        <p className="relative mt-3 max-w-md text-white/80">Busca millones de canciones, descárgalas y escúchalas sin internet, incluso con el celular bloqueado.</p>
        <button onClick={() => go("search")} className="relative mt-6 flex w-full max-w-md items-center gap-3 rounded-full bg-white px-5 py-3.5 text-left text-zinc-500 shadow-xl transition hover:scale-[1.02]">
          <Search className="h-5 w-5 text-zinc-700" />
          ¿Qué quieres escuchar?
        </button>
        <div className="relative mt-4 flex flex-wrap gap-3">
          <button disabled={!all.length} onClick={() => playQueue(all, 0)} className="flex items-center gap-2 rounded-full bg-black/40 px-5 py-2.5 text-sm font-semibold backdrop-blur transition hover:bg-black/60 disabled:opacity-50">
            <Play className="h-4 w-4 fill-current" /> Reproducir tendencias
          </button>
          <button disabled={!all.length} onClick={() => playQueue(all, 0, true)} className="flex items-center gap-2 rounded-full bg-white/20 px-5 py-2.5 text-sm font-semibold backdrop-blur transition hover:bg-white/30 disabled:opacity-50">
            <Shuffle className="h-4 w-4" /> Aleatorio
          </button>
        </div>
      </section>

      <InstallCard />

      {!online && (
        <div className="flex items-center gap-3 rounded-2xl border border-amber-500/30 bg-amber-500/10 p-4 text-sm text-amber-200">
          <WifiOff className="h-5 w-5 shrink-0" />
          Sin conexión. Ve a <button onClick={() => go("library")} className="font-semibold underline">Mi biblioteca</button> para escuchar tus descargas.
        </div>
      )}

      {error && (
        <div className="rounded-2xl border border-white/10 bg-white/5 p-6 text-center">
          <p className="text-zinc-300">No se pudieron cargar las canciones.</p>
          <button onClick={load} className="mt-3 rounded-full bg-white px-5 py-2 text-sm font-semibold text-black">
            Reintentar
          </button>
        </div>
      )}

      <section>
        <h2 className="mb-4 text-xl font-bold">🔥 Top de la semana</h2>
        <div className="-mx-4 flex gap-4 overflow-x-auto px-4 pb-2 mm-noscroll sm:mx-0 sm:px-0">
          {loading
            ? Array.from({ length: 6 }).map((_, i) => <div key={i} className="aspect-[4/5] w-40 shrink-0 animate-pulse rounded-2xl bg-white/5 sm:w-44" />)
            : week.slice(0, 12).map((t) => <TrackCard key={t.id} track={t} list={week} />)}
        </div>
      </section>

      <section>
        <h2 className="mb-2 text-xl font-bold">Más escuchadas del mes</h2>
        {loading ? <RowSkeleton /> : <TrackList tracks={month} />}
      </section>
    </div>
  );
}
