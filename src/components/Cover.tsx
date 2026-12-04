import { useEffect, useState } from "react";
import { Music2 } from "lucide-react";
import type { Track } from "@/types";
import { gradientFor } from "@/lib/format";
import { useAnim } from "@/lib/anim";
import { cn } from "@/utils/cn";

export function Cover({ track, className }: { track: Track; className?: string }) {
  const [failed, setFailed] = useState(false);
  const anim = useAnim(track.id);
  useEffect(() => setFailed(false), [track.artwork]);
  return (
    <div className={cn("relative overflow-hidden bg-zinc-800 shrink-0", className)} style={{ background: failed || !track.artwork ? gradientFor(track.id) : undefined }}>
      {anim ? (
        anim.kind === "video" ? (
          <video src={anim.url} autoPlay loop muted playsInline preload="auto" className="absolute inset-0 h-full w-full object-cover" />
        ) : (
          <img src={anim.url} alt="" draggable={false} className={cn("absolute inset-0 h-full w-full object-cover", anim.kind === "image" && "mm-pan")} />
        )
      ) : track.artwork && !failed ? (
        <img src={track.artwork} alt="" loading="lazy" onError={() => setFailed(true)} className="absolute inset-0 h-full w-full object-cover" draggable={false} />
      ) : (
        <div className="absolute inset-0 grid place-items-center text-white/70">
          <Music2 className="h-1/2 w-1/2" />
        </div>
      )}
    </div>
  );
}
