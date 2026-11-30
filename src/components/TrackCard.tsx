import { Pause, Play } from "lucide-react";
import type { Track } from "@/types";
import { usePlayer } from "@/context/PlayerContext";
import { Cover } from "./Cover";
import { cn } from "@/utils/cn";

export function TrackCard({ track, list }: { track: Track; list: Track[] }) {
  const { current, isPlaying, play, toggle } = usePlayer();
  const active = current?.id === track.id;
  return (
    <button onClick={() => (active ? toggle() : play(track, list))} className="group w-40 shrink-0 text-left sm:w-44">
      <div className="relative">
        <Cover track={track} className="aspect-square w-full rounded-2xl shadow-lg shadow-black/40 transition group-hover:scale-[1.02]" />
        <span
          className={cn(
            "absolute bottom-2 right-2 grid h-11 w-11 place-items-center rounded-full bg-fuchsia-500 text-white shadow-xl transition",
            active ? "translate-y-0 opacity-100" : "translate-y-2 opacity-0 group-hover:translate-y-0 group-hover:opacity-100"
          )}
        >
          {active && isPlaying ? <Pause className="h-5 w-5 fill-current" /> : <Play className="ml-0.5 h-5 w-5 fill-current" />}
        </span>
      </div>
      <p className={cn("mt-2.5 truncate text-sm font-semibold", active ? "text-fuchsia-300" : "text-white")}>{track.title}</p>
      <p className="truncate text-xs text-zinc-400">{track.artist}</p>
    </button>
  );
}
