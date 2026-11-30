import { ArrowDownToLine, Check } from "lucide-react";
import type { Track } from "@/types";
import { isLocalTrack, useLibrary } from "@/context/LibraryContext";
import { cn } from "@/utils/cn";

export function DownloadButton({ track, className, label }: { track: Track; className?: string; label?: boolean }) {
  const { isDownloaded, progress, download, remove } = useLibrary();
  const done = isDownloaded(track.id);
  const pct = progress[track.id];
  const busy = pct !== undefined;
  if (isLocalTrack(track.id)) return null; // las canciones propias no se "descargan"

  const base = "relative grid h-9 place-items-center rounded-full transition hover:bg-white/10 active:scale-90";
  return (
    <button
      onClick={(e) => {
        e.stopPropagation();
        if (busy) return;
        if (done) remove(track.id);
        else download(track);
      }}
      title={done ? "Descargada · toca para quitar" : busy ? `Descargando ${pct}%` : "Descargar para escuchar sin internet"}
      aria-label="Descargar"
      className={cn(base, label ? "gap-2 px-4" : "w-9", className)}
    >
      {busy ? (
        <>
          <svg className="h-6 w-6 -rotate-90" viewBox="0 0 24 24">
            <circle cx="12" cy="12" r="9" fill="none" stroke="currentColor" strokeOpacity=".2" strokeWidth="2.5" />
            <circle cx="12" cy="12" r="9" fill="none" stroke="#c084fc" strokeWidth="2.5" strokeLinecap="round" strokeDasharray={56.5} strokeDashoffset={56.5 - (56.5 * pct) / 100} className="transition-all" />
          </svg>
          {label && <span className="text-sm font-medium">{pct}%</span>}
        </>
      ) : done ? (
        <>
          <span className="grid h-6 w-6 place-items-center rounded-full bg-emerald-500 text-black">
            <Check className="h-4 w-4" strokeWidth={3} />
          </span>
          {label && <span className="text-sm font-medium">Descargada</span>}
        </>
      ) : (
        <>
          <ArrowDownToLine className="h-5 w-5" />
          {label && <span className="text-sm font-medium">Descargar</span>}
        </>
      )}
    </button>
  );
}
