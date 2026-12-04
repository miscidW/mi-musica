import { useEffect, useRef, useState } from "react";
import { usePlayer } from "@/context/PlayerContext";
import { fetchLyrics, searchLyrics, type Lyrics } from "@/lib/lyrics";
import { cn } from "@/utils/cn";

interface Src {
  title: string;
  artist: string;
  duration: number;
  id: string;
}

// Sin props: usa la canción del reproductor. Con props: usa otra fuente (p. ej. YouTube)
export function LyricsPanel({ src, getTime, onSeek, className }: { src?: Src; getTime?: () => number; onSeek?: (t: number) => void; className?: string } = {}) {
  const { audioRef, current: cur } = usePlayer();
  const current = src ?? cur;
  const [lyrics, setLyrics] = useState<Lyrics | null>(null);
  const [status, setStatus] = useState<"loading" | "ok" | "none" | "error">("loading");
  const [active, setActive] = useState(-1);
  const box = useRef<HTMLDivElement>(null);
  const lineRefs = useRef<(HTMLParagraphElement | null)[]>([]);
  const [manual, setManual] = useState("");
  const [busy, setBusy] = useState(false);
  const id = current?.id;

  const manualSearch = async () => {
    const q = manual.trim();
    if (!q) return;
    setBusy(true);
    try {
      const l = await searchLyrics(q, current?.duration || 0);
      setLyrics(l);
      setActive(-1);
      setStatus(l ? "ok" : "none");
    } catch {
      setStatus("error");
    }
    setBusy(false);
  };

  useEffect(() => {
    if (!current) return;
    setLyrics(null);
    setActive(-1);
    setStatus("loading");
    const ctrl = new AbortController();
    fetchLyrics(current.title, current.artist, current.duration, ctrl.signal)
      .then((l) => {
        setLyrics(l);
        setStatus(l ? "ok" : "none");
      })
      .catch((e) => {
        if (e.name !== "AbortError") setStatus("error");
      });
    return () => ctrl.abort();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  // Línea que se está cantando ahora
  useEffect(() => {
    if (!lyrics?.synced) return;
    const upd = () => {
      const t = (getTime ? getTime() : audioRef.current?.currentTime || 0) + 0.25;
      let lo = 0;
      let hi = lyrics.lines.length - 1;
      let r = -1;
      while (lo <= hi) {
        const m = (lo + hi) >> 1;
        if (lyrics.lines[m].t <= t) {
          r = m;
          lo = m + 1;
        } else hi = m - 1;
      }
      setActive((prev) => (prev === r ? prev : r));
    };
    upd();
    const iv = setInterval(upd, 250);
    return () => clearInterval(iv);
  }, [lyrics]);

  // Mantener la línea activa en el centro
  useEffect(() => {
    const el = lineRefs.current[active];
    const c = box.current;
    if (!el || !c) return;
    c.scrollTo({ top: el.offsetTop - c.clientHeight / 2 + el.clientHeight / 2, behavior: "smooth" });
  }, [active]);

  const msg =
    status === "loading"
      ? "Buscando la letra…"
      : status === "none"
        ? "No encontramos la letra de esta canción."
        : status === "error"
          ? "No se pudo cargar la letra. Revisa tu internet."
          : "";

  return (
    <div ref={box} className={cn("relative mt-4 min-h-0 flex-1 overflow-y-auto rounded-3xl bg-black/30 px-5 py-6 backdrop-blur [scrollbar-width:none]", className)}>
      {msg ? (
        <div className="grid h-full place-items-center text-center">
          <div className="w-full">
            <p className="text-zinc-400">{msg}</p>
            {status !== "loading" && (
              <div className="mx-auto mt-5 flex max-w-xs flex-col gap-2">
                <input
                  value={manual}
                  onChange={(e) => setManual(e.target.value)}
                  onKeyDown={(e) => e.key === "Enter" && manualSearch()}
                  placeholder="Artista y canción, ej: Bad Bunny Tití"
                  className="rounded-full border border-white/10 bg-white/10 px-4 py-2.5 text-sm outline-none focus:border-fuchsia-400/60"
                />
                <button onClick={manualSearch} disabled={busy || !manual.trim()} className="rounded-full bg-fuchsia-500 px-5 py-2 text-sm font-semibold disabled:opacity-40">
                  {busy ? "Buscando…" : "Buscar letra"}
                </button>
              </div>
            )}
          </div>
        </div>
      ) : (
        <div className="pb-[40%] pt-[30%]">
          {lyrics?.lines.map((l, i) => (
            <p
              key={i}
              ref={(el) => {
                lineRefs.current[i] = el;
              }}
              onClick={() => {
                if (!lyrics.synced || l.t < 0) return;
                if (onSeek) onSeek(l.t);
                else if (audioRef.current) audioRef.current.currentTime = l.t;
              }}
              className={cn(
                "origin-left py-1.5 text-2xl font-bold leading-snug transition-all duration-500",
                !lyrics.synced && "text-lg font-medium text-zinc-200",
                lyrics.synced && (i === active ? "scale-110 text-white [text-shadow:0_0_18px_rgba(232,121,249,0.9)]" : "scale-100 text-white/35"),
                !l.text && "min-h-6"
              )}
            >
              {l.text || "♪"}
            </p>
          ))}
        </div>
      )}
    </div>
  );
}
