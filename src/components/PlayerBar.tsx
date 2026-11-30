import { ChevronUp, Heart, Loader2, Pause, Play, Repeat, Repeat1, Shuffle, SkipBack, SkipForward, Volume1, Volume2, VolumeX } from "lucide-react";
import { usePlayer } from "@/context/PlayerContext";
import { useLibrary } from "@/context/LibraryContext";
import { Cover } from "./Cover";
import { DownloadButton } from "./DownloadButton";
import { ProgressBar } from "./ProgressBar";
import { cn } from "@/utils/cn";

export function PlayButton({ size = "md", className }: { size?: "sm" | "md" | "lg"; className?: string }) {
  const { isPlaying, isBuffering, toggle } = usePlayer();
  const dims = size === "lg" ? "h-16 w-16" : size === "md" ? "h-11 w-11" : "h-10 w-10";
  const icon = size === "lg" ? "h-7 w-7" : "h-5 w-5";
  return (
    <button
      onClick={(e) => {
        e.stopPropagation();
        toggle();
      }}
      aria-label={isPlaying ? "Pausar" : "Reproducir"}
      className={cn("grid place-items-center rounded-full bg-white text-black shadow-lg transition hover:scale-105 active:scale-95", dims, className)}
    >
      {isBuffering && isPlaying ? <Loader2 className={cn(icon, "animate-spin")} /> : isPlaying ? <Pause className={cn(icon, "fill-current")} /> : <Play className={cn(icon, "ml-0.5 fill-current")} />}
    </button>
  );
}

export function RepeatButton({ className }: { className?: string }) {
  const { repeat, cycleRepeat } = usePlayer();
  return (
    <button onClick={cycleRepeat} aria-label="Repetir" className={cn("relative grid h-10 w-10 place-items-center rounded-full transition hover:bg-white/10", repeat !== "off" ? "text-fuchsia-400" : "text-zinc-400", className)}>
      {repeat === "one" ? <Repeat1 className="h-5 w-5" /> : <Repeat className="h-5 w-5" />}
    </button>
  );
}

export function ShuffleButton({ className }: { className?: string }) {
  const { shuffle, toggleShuffle } = usePlayer();
  return (
    <button onClick={toggleShuffle} aria-label="Aleatorio" className={cn("grid h-10 w-10 place-items-center rounded-full transition hover:bg-white/10", shuffle ? "text-fuchsia-400" : "text-zinc-400", className)}>
      <Shuffle className="h-5 w-5" />
    </button>
  );
}

export function VolumeControl() {
  const { volume, setVolume } = usePlayer();
  const Icon = volume === 0 ? VolumeX : volume < 0.5 ? Volume1 : Volume2;
  return (
    <div className="flex items-center gap-2">
      <button onClick={() => setVolume(volume === 0 ? 0.8 : 0)} className="text-zinc-400 transition hover:text-white" aria-label="Volumen">
        <Icon className="h-5 w-5" />
      </button>
      <input type="range" min={0} max={1} step={0.01} value={volume} onChange={(e) => setVolume(Number(e.target.value))} className="mm-range w-24" style={{ ["--p" as string]: `${volume * 100}%` }} aria-label="Volumen" />
    </div>
  );
}

export function PlayerBar({ onExpand }: { onExpand: () => void }) {
  const { current, prev, next, isPlaying } = usePlayer();
  const { isFavorite, toggleFavorite } = useLibrary();
  if (!current) return null;
  const fav = isFavorite(current.id);

  return (
    <div className="fixed inset-x-0 bottom-[calc(4rem+env(safe-area-inset-bottom))] z-40 px-2 md:bottom-0 md:left-64 md:px-0">
      {/* Móvil: mini reproductor */}
      <div onClick={onExpand} className="relative cursor-pointer overflow-hidden rounded-2xl border border-white/10 bg-zinc-900/95 shadow-2xl backdrop-blur-xl md:hidden">
        <div className="flex items-center gap-3 p-2 pr-3">
          <Cover track={current} className={cn("h-11 w-11 rounded-xl", isPlaying && "mm-spin-slow")} />
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-semibold">{current.title}</p>
            <p className="truncate text-xs text-zinc-400">{current.artist}</p>
          </div>
          <PlayButton size="sm" />
          <button
            onClick={(e) => {
              e.stopPropagation();
              next();
            }}
            aria-label="Siguiente"
            className="grid h-10 w-10 place-items-center text-zinc-200"
          >
            <SkipForward className="h-5 w-5 fill-current" />
          </button>
        </div>
        <ProgressBar thin className="absolute inset-x-0 bottom-0" />
      </div>

      {/* Escritorio */}
      <div className="hidden h-24 items-center gap-6 border-t border-white/10 bg-zinc-950/90 px-6 backdrop-blur-xl md:grid md:grid-cols-[1fr_1.4fr_1fr]">
        <div className="flex min-w-0 items-center gap-3">
          <Cover track={current} className="h-14 w-14 rounded-xl shadow-lg" />
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold">{current.title}</p>
            <p className="truncate text-xs text-zinc-400">{current.artist}</p>
          </div>
          <button onClick={() => toggleFavorite(current)} aria-label="Favorito" className={cn("ml-1 grid h-9 w-9 shrink-0 place-items-center rounded-full hover:bg-white/10", fav ? "text-rose-500" : "text-zinc-400")}>
            <Heart className={cn("h-5 w-5", fav && "fill-current")} />
          </button>
        </div>
        <div className="flex flex-col items-center gap-1">
          <div className="flex items-center gap-2">
            <ShuffleButton />
            <button onClick={prev} aria-label="Anterior" className="grid h-10 w-10 place-items-center text-zinc-200 hover:text-white">
              <SkipBack className="h-5 w-5 fill-current" />
            </button>
            <PlayButton />
            <button onClick={next} aria-label="Siguiente" className="grid h-10 w-10 place-items-center text-zinc-200 hover:text-white">
              <SkipForward className="h-5 w-5 fill-current" />
            </button>
            <RepeatButton />
          </div>
          <ProgressBar />
        </div>
        <div className="flex items-center justify-end gap-3 text-zinc-300">
          <DownloadButton track={current} />
          <VolumeControl />
          <button onClick={onExpand} aria-label="Pantalla completa" className="grid h-9 w-9 place-items-center rounded-full hover:bg-white/10">
            <ChevronUp className="h-5 w-5" />
          </button>
        </div>
      </div>
    </div>
  );
}
