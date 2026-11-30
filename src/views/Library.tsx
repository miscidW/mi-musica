import { useState } from "react";
import { DownloadCloud, Heart, HardDrive, Play, Shuffle, WifiOff } from "lucide-react";
import { useLibrary } from "@/context/LibraryContext";
import { usePlayer } from "@/context/PlayerContext";
import { TrackList } from "@/components/TrackRow";
import { formatBytes } from "@/lib/format";
import { useOnline } from "@/hooks/useInstall";
import { cn } from "@/utils/cn";
import type { Tab } from "@/types";

export function Library({ go }: { go: (t: Tab) => void }) {
  const { downloads, favorites, totalSize } = useLibrary();
  const { playQueue } = usePlayer();
  const [tab, setTab] = useState<"downloads" | "favorites">("downloads");
  const online = useOnline();

  const tracks = tab === "downloads" ? downloads.map((d) => d.track) : favorites;

  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-3xl font-extrabold">Mi biblioteca</h1>
        <p className="mt-1 flex items-center gap-2 text-sm text-zinc-400">
          <HardDrive className="h-4 w-4" />
          {downloads.length} descargadas · {formatBytes(totalSize)} · {favorites.length} favoritas
        </p>
      </header>

      {!online && (
        <div className="flex items-center gap-3 rounded-2xl border border-amber-500/30 bg-amber-500/10 p-4 text-sm text-amber-200">
          <WifiOff className="h-5 w-5 shrink-0" /> Modo sin conexión: solo se pueden reproducir las canciones descargadas.
        </div>
      )}

      <div className="inline-flex rounded-full bg-white/[0.07] p-1">
        {(
          [
            ["downloads", "Descargas", DownloadCloud],
            ["favorites", "Favoritas", Heart],
          ] as const
        ).map(([k, label, Icon]) => (
          <button key={k} onClick={() => setTab(k)} className={cn("flex items-center gap-2 rounded-full px-5 py-2 text-sm font-semibold transition", tab === k ? "bg-white text-black" : "text-zinc-300 hover:text-white")}>
            <Icon className="h-4 w-4" /> {label}
          </button>
        ))}
      </div>

      {tracks.length > 0 ? (
        <>
          <div className="flex gap-3">
            <button onClick={() => playQueue(tracks, 0)} className="flex items-center gap-2 rounded-full bg-fuchsia-500 px-6 py-3 font-semibold shadow-lg shadow-fuchsia-500/20 transition hover:bg-fuchsia-400 active:scale-95">
              <Play className="h-4 w-4 fill-current" /> Reproducir
            </button>
            <button onClick={() => playQueue(tracks, 0, true)} className="flex items-center gap-2 rounded-full bg-white/10 px-6 py-3 font-semibold transition hover:bg-white/20 active:scale-95">
              <Shuffle className="h-4 w-4" /> Aleatorio
            </button>
          </div>
          <TrackList tracks={tracks} />
        </>
      ) : (
        <div className="rounded-3xl border border-dashed border-white/10 px-6 py-16 text-center">
          <p className="text-5xl">{tab === "downloads" ? "📥" : "💜"}</p>
          <h3 className="mt-4 text-lg font-semibold">{tab === "downloads" ? "Aún no tienes descargas" : "Aún no tienes favoritas"}</h3>
          <p className="mx-auto mt-1 max-w-sm text-sm text-zinc-400">
            {tab === "downloads" ? "Toca el botón de descarga junto a cualquier canción para escucharla sin internet." : "Toca el corazón de las canciones que más te gusten."}
          </p>
          <button onClick={() => go("search")} className="mt-5 rounded-full bg-white px-6 py-2.5 text-sm font-semibold text-black transition hover:scale-105">
            Buscar música
          </button>
        </div>
      )}
    </div>
  );
}
