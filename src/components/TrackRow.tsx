import { useEffect, useRef, useState } from "react";
import { Film, Heart, ListPlus, ListStart, MoreVertical, Pause, Play, Save, Trash2 } from "lucide-react";
import type { Track } from "@/types";
import { usePlayer } from "@/context/PlayerContext";
import { isLocalTrack, useLibrary } from "@/context/LibraryContext";
import { formatPlays, formatTime } from "@/lib/format";
import { Cover } from "./Cover";
import { DownloadButton } from "./DownloadButton";
import { Equalizer } from "./Equalizer";
import { removeAnim, setAnim, useAnim } from "@/lib/anim";
import { toast } from "@/lib/toast";
import { cn } from "@/utils/cn";

export function TrackRow({ track, list, index }: { track: Track; list: Track[]; index?: number }) {
  const { current, isPlaying, play, toggle, addToQueue, playNext } = usePlayer();
  const { isFavorite, toggleFavorite, saveToDevice, isDownloaded, remove } = useLibrary();
  const [menu, setMenu] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const animInput = useRef<HTMLInputElement>(null);
  const anim = useAnim(track.id);
  const active = current?.id === track.id;
  const fav = isFavorite(track.id);

  useEffect(() => {
    if (!menu) return;
    const h = (e: MouseEvent) => {
      if (!ref.current?.contains(e.target as Node)) setMenu(false);
    };
    document.addEventListener("mousedown", h);
    return () => document.removeEventListener("mousedown", h);
  }, [menu]);

  const onPlay = () => (active ? toggle() : play(track, list));

  return (
    <div
      onClick={onPlay}
      className={cn("group relative flex cursor-pointer items-center gap-3 rounded-2xl px-2 py-2 transition hover:bg-white/[0.06]", active && "bg-white/[0.07]", menu && "z-20")}
    >
      {index !== undefined && (
        <span className="hidden w-6 text-center text-sm tabular-nums text-zinc-500 sm:block">{active && isPlaying ? <Equalizer /> : index + 1}</span>
      )}
      <div className="relative">
        <Cover track={track} className="h-12 w-12 rounded-xl" />
        <div className={cn("absolute inset-0 grid place-items-center rounded-xl bg-black/50 text-white transition", active ? "opacity-100" : "opacity-0 group-hover:opacity-100")}>
          {active && isPlaying ? <Pause className="h-5 w-5 fill-current" /> : <Play className="h-5 w-5 fill-current" />}
        </div>
      </div>
      <div className="min-w-0 flex-1">
        <p className={cn("truncate text-[15px] font-medium", active ? "text-fuchsia-300" : "text-white")}>{track.title}</p>
        <p className="truncate text-sm text-zinc-400">
          {track.artist}
          {track.plays ? <span className="text-zinc-600"> · {formatPlays(track.plays)} reproducciones</span> : null}
        </p>
      </div>
      {isLocalTrack(track.id) && (
        <input
          ref={animInput}
          type="file"
          accept="image/*,video/*"
          className="hidden"
          onClick={(e) => e.stopPropagation()}
          onChange={async (e) => {
            const f = e.target.files?.[0];
            e.target.value = "";
            if (!f) return;
            try {
              const ok = await setAnim(track.id, f);
              toast(ok ? "Animación puesta" : "Elige una imagen, GIF o video", ok ? "ok" : "error");
            } catch {
              toast("No se pudo guardar la animación", "error");
            }
          }}
        />
      )}
      <span className="hidden w-12 text-right text-sm tabular-nums text-zinc-500 md:block">{formatTime(track.duration)}</span>
      <div className="flex items-center text-zinc-300" onClick={(e) => e.stopPropagation()}>
        <button
          onClick={() => toggleFavorite(track)}
          aria-label="Favorito"
          className={cn("grid h-9 w-9 place-items-center rounded-full transition hover:bg-white/10 active:scale-90", fav && "text-rose-500")}
        >
          <Heart className={cn("h-5 w-5", fav && "fill-current")} />
        </button>
        {!isLocalTrack(track.id) && <DownloadButton track={track} />}
        <div className="relative" ref={ref}>
          <button onClick={() => setMenu((m) => !m)} aria-label="Más opciones" className="grid h-9 w-9 place-items-center rounded-full transition hover:bg-white/10">
            <MoreVertical className="h-5 w-5" />
          </button>
          {menu && (
            <div className="mm-pop absolute right-0 top-10 z-30 w-64 overflow-hidden rounded-2xl border border-white/10 bg-zinc-900 p-1.5 text-sm shadow-2xl">
              <MenuItem icon={<ListStart className="h-4 w-4" />} onClick={() => (playNext(track), setMenu(false))}>
                Reproducir a continuación
              </MenuItem>
              <MenuItem icon={<ListPlus className="h-4 w-4" />} onClick={() => (addToQueue(track), setMenu(false))}>
                Añadir a la cola
              </MenuItem>
              <MenuItem icon={<Save className="h-4 w-4" />} onClick={() => (saveToDevice(track), setMenu(false))}>
                Guardar MP3 en el dispositivo
              </MenuItem>
              {isLocalTrack(track.id) && (
                <MenuItem icon={<Film className="h-4 w-4" />} onClick={() => (animInput.current?.click(), setMenu(false))}>
                  {anim ? "Cambiar animación" : "Poner animación (imagen, GIF o video)"}
                </MenuItem>
              )}
              {isLocalTrack(track.id) && anim && (
                <MenuItem icon={<Trash2 className="h-4 w-4" />} onClick={() => (removeAnim(track.id), setMenu(false))}>
                  Quitar animación
                </MenuItem>
              )}
              {isDownloaded(track.id) && (
                <MenuItem icon={<Trash2 className="h-4 w-4" />} danger onClick={() => (remove(track.id), setMenu(false))}>
                  {isLocalTrack(track.id) ? "Quitar de Mis archivos" : "Eliminar descarga"}
                </MenuItem>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function MenuItem({ icon, children, onClick, danger }: { icon: React.ReactNode; children: React.ReactNode; onClick: () => void; danger?: boolean }) {
  return (
    <button onClick={onClick} className={cn("flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left transition hover:bg-white/10", danger ? "text-rose-400" : "text-zinc-200")}>
      {icon}
      {children}
    </button>
  );
}

export function TrackList({ tracks }: { tracks: Track[] }) {
  return (
    <div className="flex flex-col">
      {tracks.map((t, i) => (
        <TrackRow key={t.id} track={t} list={tracks} index={i} />
      ))}
    </div>
  );
}

export function RowSkeleton({ n = 8 }: { n?: number }) {
  return (
    <div className="flex flex-col gap-1">
      {Array.from({ length: n }).map((_, i) => (
        <div key={i} className="flex items-center gap-3 px-2 py-2">
          <div className="h-12 w-12 animate-pulse rounded-xl bg-white/5" />
          <div className="flex-1 space-y-2">
            <div className="h-3.5 w-1/2 animate-pulse rounded bg-white/5" />
            <div className="h-3 w-1/3 animate-pulse rounded bg-white/5" />
          </div>
        </div>
      ))}
    </div>
  );
}
