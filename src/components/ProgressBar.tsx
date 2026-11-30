import { useEffect, useState } from "react";
import { usePlayer } from "@/context/PlayerContext";
import { formatTime } from "@/lib/format";
import { cn } from "@/utils/cn";

export function ProgressBar({ showTimes = true, thin = false, className }: { showTimes?: boolean; thin?: boolean; className?: string }) {
  const { audioRef, current, seek } = usePlayer();
  const [time, setTime] = useState(0);
  const [dur, setDur] = useState(0);
  const [drag, setDrag] = useState<number | null>(null);

  useEffect(() => {
    const a = audioRef.current;
    if (!a) return;
    const upd = () => {
      setTime(a.currentTime || 0);
      setDur(isFinite(a.duration) ? a.duration : 0);
    };
    upd();
    a.addEventListener("timeupdate", upd);
    a.addEventListener("durationchange", upd);
    a.addEventListener("loadedmetadata", upd);
    return () => {
      a.removeEventListener("timeupdate", upd);
      a.removeEventListener("durationchange", upd);
      a.removeEventListener("loadedmetadata", upd);
    };
  }, [audioRef]);

  const total = dur || current?.duration || 0;
  const value = drag ?? time;
  const pct = total ? Math.min(100, (value / total) * 100) : 0;

  if (thin) {
    return (
      <div className={cn("h-[3px] w-full bg-white/10", className)}>
        <div className="h-full bg-fuchsia-400" style={{ width: `${pct}%` }} />
      </div>
    );
  }

  return (
    <div className={cn("flex w-full items-center gap-3", className)}>
      {showTimes && <span className="w-10 text-right text-xs tabular-nums text-zinc-400">{formatTime(value)}</span>}
      <input
        type="range"
        min={0}
        max={total || 1}
        step={0.1}
        value={value}
        onChange={(e) => setDrag(Number(e.target.value))}
        onPointerUp={() => {
          if (drag !== null) seek(drag);
          setDrag(null);
        }}
        onKeyUp={() => {
          if (drag !== null) seek(drag);
          setDrag(null);
        }}
        onClick={(e) => e.stopPropagation()}
        aria-label="Progreso"
        className="mm-range flex-1"
        style={{ ["--p" as string]: `${pct}%` }}
      />
      {showTimes && <span className="w-10 text-xs tabular-nums text-zinc-400">{formatTime(total)}</span>}
    </div>
  );
}
