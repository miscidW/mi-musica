import { useState } from "react";
import { ChevronDown, Heart, ListMusic, Mic, Music2, Save, SkipBack, SkipForward } from "lucide-react";
import { usePlayer } from "@/context/PlayerContext";
import { useLibrary } from "@/context/LibraryContext";
import { Cover } from "./Cover";
import { DownloadButton } from "./DownloadButton";
import { ProgressBar } from "./ProgressBar";
import { Equalizer } from "./Equalizer";
import { LyricsPanel } from "./Lyrics";
import { PlayButton, RepeatButton, ShuffleButton, VolumeControl } from "./PlayerBar";
import { formatTime } from "@/lib/format";
import { cn } from "@/utils/cn";

export function FullPlayer({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { current, queue, index, prev, next, playAt, isPlaying } = usePlayer();
  const { isFavorite, toggleFavorite, saveToDevice } = useLibrary();
  const [showQueue, setShowQueue] = useState(false);
  const [showLyrics, setShowLyrics] = useState(false);
  if (!current) return null;
  const fav = isFavorite(current.id);

  return (
    <div
      className={cn(
        "fixed inset-0 z-50 flex flex-col overflow-hidden bg-zinc-950 transition-transform duration-500 ease-[cubic-bezier(.22,1,.36,1)]",
        open ? "translate-y-0" : "pointer-events-none translate-y-full"
      )}
      aria-hidden={!open}
    >
      {current.artwork && <img src={current.artwork} alt="" className="absolute inset-0 h-full w-full scale-125 object-cover opacity-40 blur-3xl" />}
      <div className="absolute inset-0 bg-gradient-to-b from-black/30 via-zinc-950/60 to-zinc-950" />

      <div className="relative z-10 mx-auto flex h-full w-full max-w-2xl flex-col px-6 pb-[max(1.5rem,env(safe-area-inset-bottom))] pt-[max(1rem,env(safe-area-inset-top))]">
        <header className="flex items-center justify-between py-2">
          <button onClick={onClose} aria-label="Cerrar" className="grid h-11 w-11 place-items-center rounded-full bg-white/10 backdrop-blur hover:bg-white/20">
            <ChevronDown className="h-6 w-6" />
          </button>
          <div className="text-center">
            <p className="text-[11px] uppercase tracking-[0.2em] text-zinc-400">Reproduciendo</p>
            <p className="text-sm font-medium">{current.genre || "Mi Música"}</p>
          </div>
          <div className="flex gap-2">
            <button onClick={() => { setShowLyrics((v) => !v); setShowQueue(false); }} aria-label="Letras" className={cn("grid h-11 w-11 place-items-center rounded-full backdrop-blur", showLyrics && !showQueue ? "bg-fuchsia-500 text-white" : "bg-white/10 hover:bg-white/20")}>
              <Mic className="h-5 w-5" />
            </button>
            <button onClick={() => { setShowQueue((q) => !q); setShowLyrics(false); }} aria-label="Cola" className={cn("grid h-11 w-11 place-items-center rounded-full backdrop-blur", showQueue ? "bg-fuchsia-500 text-white" : "bg-white/10 hover:bg-white/20")}>
              <ListMusic className="h-5 w-5" />
            </button>
          </div>
        </header>

        {showQueue ? (
          <div className="mt-4 min-h-0 flex-1 overflow-y-auto rounded-3xl bg-black/30 p-2 backdrop-blur">
            <p className="px-3 py-2 text-sm font-semibold text-zinc-300">En cola · {queue.length} canciones</p>
            {queue.map((t, i) => (
              <button key={t.id + i} onClick={() => playAt(i)} className={cn("flex w-full items-center gap-3 rounded-2xl px-2 py-2 text-left hover:bg-white/10", i === index && "bg-white/10")}>
                <Cover track={t} className="h-11 w-11 rounded-lg" />
                <div className="min-w-0 flex-1">
                  <p className={cn("truncate text-sm font-medium", i === index && "text-fuchsia-300")}>{t.title}</p>
                  <p className="truncate text-xs text-zinc-400">{t.artist}</p>
                </div>
                {i === index && isPlaying ? <Equalizer /> : <span className="text-xs text-zinc-500">{formatTime(t.duration)}</span>}
              </button>
            ))}
          </div>
        ) : showLyrics ? (
          <LyricsPanel />
        ) : (
          <div className="flex flex-1 items-center justify-center py-4">
            <div className={cn("w-full max-w-[min(100%,22rem,42vh)] transition-transform duration-700", isPlaying ? "scale-100" : "scale-90")}>
              <Cover track={current} className="aspect-square w-full rounded-3xl shadow-[0_30px_80px_-10px_rgba(0,0,0,0.8)]" />
            </div>
          </div>
        )}

        <div className="mt-2">
          <div className="flex items-center gap-3">
            <div className="min-w-0 flex-1">
              <h2 className="truncate text-2xl font-bold">{current.title}</h2>
              <p className="flex items-center gap-1.5 truncate text-zinc-400">
                <Music2 className="h-4 w-4 shrink-0" />
                {current.artist}
              </p>
            </div>
            <button onClick={() => toggleFavorite(current)} aria-label="Favorito" className={cn("grid h-11 w-11 place-items-center rounded-full hover:bg-white/10", fav ? "text-rose-500" : "text-zinc-300")}>
              <Heart className={cn("h-6 w-6", fav && "fill-current")} />
            </button>
          </div>

          <div className="mt-5">
            <ProgressBar />
          </div>

          <div className="mt-3 flex items-center justify-between">
            <ShuffleButton />
            <button onClick={prev} aria-label="Anterior" className="grid h-14 w-14 place-items-center rounded-full hover:bg-white/10 active:scale-90">
              <SkipBack className="h-7 w-7 fill-current" />
            </button>
            <PlayButton size="lg" />
            <button onClick={next} aria-label="Siguiente" className="grid h-14 w-14 place-items-center rounded-full hover:bg-white/10 active:scale-90">
              <SkipForward className="h-7 w-7 fill-current" />
            </button>
            <RepeatButton />
          </div>

          <div className="mt-4 flex items-center justify-between gap-2 text-zinc-200">
            <DownloadButton track={current} label className="bg-white/10" />
            <button onClick={() => saveToDevice(current)} className="flex h-9 items-center gap-2 rounded-full bg-white/10 px-4 text-sm font-medium transition hover:bg-white/20 active:scale-95">
              <Save className="h-4 w-4" /> Guardar MP3
            </button>
            <div className="hidden sm:block">
              <VolumeControl />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
