import { useCallback, useEffect, useRef, useState } from "react";
import { Mic, Play, Search as SearchIcon } from "lucide-react";
import { getYTKey, loadYouTubeApi, saveYTKey, searchYouTube, type YTVideo } from "@/lib/youtube";
import { usePlayer, type ExtCtl } from "@/context/PlayerContext";
import { RowSkeleton } from "@/components/TrackRow";
import { LyricsPanel } from "@/components/Lyrics";
import { Equalizer } from "@/components/Equalizer";
import { toast } from "@/lib/toast";
import { cn } from "@/utils/cn";

// 1 segundo de silencio: mantiene viva la sesión multimedia para que salga la notificación
const SILENT = (() => {
  const n = 8000, b = new Uint8Array(44 + n), v = new DataView(b.buffer);
  const w = (o: number, t: string) => [...t].forEach((c, i) => v.setUint8(o + i, c.charCodeAt(0)));
  w(0, "RIFF"); v.setUint32(4, 36 + n, true); w(8, "WAVEfmt "); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true);
  v.setUint32(24, 8000, true); v.setUint32(28, 8000, true); v.setUint16(32, 1, true); v.setUint16(34, 8, true); w(36, "data"); v.setUint32(40, n, true);
  b.fill(128, 44);
  let s = ""; for (let i = 0; i < b.length; i++) s += String.fromCharCode(b[i]);
  return "data:audio/wav;base64," + btoa(s);
})();

export interface YTRequest {
  q: string;
  n: number;
}

const ERRORS: Record<string, string> = {
  QUOTA: "Se acabaron las búsquedas de YouTube por hoy. Vuelve a intentarlo mañana.",
  BAD_KEY: "La clave de YouTube no funciona. Revisa que esté bien copiada.",
  NETWORK: "No se pudo conectar. Revisa tu internet e inténtalo de nuevo.",
};

export function YouTubeSearch({ query, request, onSubmit }: { query: string; request: YTRequest | null; onSubmit: () => void }) {
  const { audioRef, ext } = usePlayer();
  const [key, setKey] = useState(getYTKey);
  const [draft, setDraft] = useState("");
  const [results, setResults] = useState<YTVideo[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [nowIdx, setNowIdx] = useState(-1);
  const [started, setStarted] = useState(false);
  const [paused, setPaused] = useState(false);
  const [showLyr, setShowLyr] = useState(false);

  const host = useRef<HTMLDivElement>(null);
  const player = useRef<any>(null);
  const pending = useRef<string | null>(null);
  const resultsRef = useRef<YTVideo[]>([]);
  const idxRef = useRef(-1);
  resultsRef.current = results;
  idxRef.current = nowIdx;
  const silent = useRef<HTMLAudioElement | null>(null);
  const shouldPlay = useRef(false);
  const playIdxRef = useRef<(i: number) => void>(() => {});

  const setSession = (i: number) => {
    const v = resultsRef.current[i];
    if (!v || !("mediaSession" in navigator)) return;
    try {
      navigator.mediaSession.metadata = new MediaMetadata({
        title: v.title,
        artist: v.channel.replace(/\s*-\s*Topic$/i, ""),
        album: "YouTube · Mi Música",
        artwork: v.thumb ? [{ src: v.thumb, sizes: "320x180", type: "image/jpeg" }] : [],
      });
    } catch { /* sin soporte */ }
  };
  const ctl = useRef<ExtCtl>({
    play: () => { shouldPlay.current = true; player.current?.playVideo?.(); },
    pause: () => { shouldPlay.current = false; player.current?.pauseVideo?.(); },
    next: () => { const n = idxRef.current + 1; if (n < resultsRef.current.length) playIdxRef.current(n); },
    prev: () => {
      const t = player.current?.getCurrentTime?.() || 0;
      if (t > 4 || idxRef.current <= 0) player.current?.seekTo?.(0, true);
      else playIdxRef.current(idxRef.current - 1);
    },
    seek: (t) => player.current?.seekTo?.(Math.max(0, t), true),
    cur: () => player.current?.getCurrentTime?.() || 0,
  });

  // Buscar cuando el usuario pulsa Enter o el botón
  useEffect(() => {
    const q = request?.q.trim();
    if (!q || !key) return;
    const ctrl = new AbortController();
    setLoading(true);
    setError("");
    searchYouTube(q, ctrl.signal)
      .then((r) => {
        setResults(r);
        setNowIdx(-1);
        idxRef.current = -1;
        setLoading(false);
      })
      .catch((e) => {
        if (e.name === "AbortError") return;
        setError(ERRORS[e.message] || ERRORS.NETWORK);
        setLoading(false);
      });
    return () => ctrl.abort();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [request, key]);

  const playIdx = useCallback(
    async (i: number) => {
      const v = resultsRef.current[i];
      if (!v) return;
      setNowIdx(i);
      idxRef.current = i;
      setStarted(true);
      audioRef.current?.pause(); // solo suena una cosa a la vez
      shouldPlay.current = true;
      ext.current = ctl.current;
      setSession(i);
      if (!silent.current) { silent.current = new Audio(SILENT); silent.current.loop = true; }
      silent.current.play().catch(() => {});

      const advance = () => {
        const n = idxRef.current + 1;
        if (idxRef.current >= 0 && n < resultsRef.current.length) playIdx(n);
      };

      try {
        await loadYouTubeApi();
      } catch {
        toast("No se pudo cargar el reproductor de YouTube. Revisa tu internet", "error");
        return;
      }
      if (player.current && typeof player.current.loadVideoById === "function") {
        player.current.loadVideoById(v.id);
        return;
      }
      if (player.current) {
        pending.current = v.id; // el reproductor aún se está iniciando
        return;
      }
      const container = host.current;
      if (!container) return;
      container.innerHTML = "";
      const el = document.createElement("div");
      container.appendChild(el);
      const YT = (window as any).YT;
      player.current = new YT.Player(el, {
        width: "100%",
        height: "100%",
        videoId: v.id,
        playerVars: { autoplay: 1, playsinline: 1, rel: 0, modestbranding: 1 },
        events: {
          onReady: (e: any) => {
            if (pending.current) {
              e.target.loadVideoById(pending.current);
              pending.current = null;
            } else e.target.playVideo();
          },
          onStateChange: (e: any) => {
            if (e.data === 0) advance(); // terminó
            if (e.data === 1) {
              setPaused(false);
              audioRef.current?.pause();
              silent.current?.play().catch(() => {});
              if ("mediaSession" in navigator) navigator.mediaSession.playbackState = "playing";
            }
            if (e.data === 2) {
              setPaused(true);
              if (!document.hidden) shouldPlay.current = false;
              if ("mediaSession" in navigator) navigator.mediaSession.playbackState = "paused";
            }
          },
          onError: () => {
            toast("Este video no se puede reproducir aquí. Pasando al siguiente…", "error");
            advance();
          },
        },
      });
    },
    [audioRef]
  );

  playIdxRef.current = playIdx;

  // Notificación / pantalla apagada: posición en la notificación y reintento de reproducir
  useEffect(() => {
    const id = setInterval(() => {
      const p = player.current;
      if (!p || typeof p.getPlayerState !== "function") return;
      try {
        const st = p.getPlayerState();
        if (document.hidden && shouldPlay.current && st !== 1 && st !== 3) p.playVideo();
        const d = p.getDuration?.() || 0;
        if ("mediaSession" in navigator && d > 0 && st === 1) navigator.mediaSession.setPositionState({ duration: d, position: Math.min(p.getCurrentTime(), d), playbackRate: 1 });
      } catch { /* ignorar */ }
    }, 1000);
    const vis = () => {
      if (document.hidden && shouldPlay.current) setTimeout(() => { try { player.current?.playVideo?.(); } catch { /* nada */ } }, 400);
    };
    document.addEventListener("visibilitychange", vis);
    return () => { clearInterval(id); document.removeEventListener("visibilitychange", vis); };
  }, []);

  // Si empieza la música normal, pausa YouTube
  useEffect(() => {
    const a = audioRef.current;
    if (!a) return;
    const h = () => {
      shouldPlay.current = false;
      ext.current = null;
      silent.current?.pause();
      try {
        player.current?.pauseVideo?.();
      } catch {
        /* sin reproductor */
      }
    };
    a.addEventListener("play", h);
    return () => a.removeEventListener("play", h);
  }, [audioRef]);

  // Al salir de la búsqueda se cierra el reproductor
  useEffect(
    () => () => {
      shouldPlay.current = false;
      ext.current = null;
      silent.current?.pause();
      if ("mediaSession" in navigator) navigator.mediaSession.playbackState = "none";
      try {
        player.current?.destroy?.();
      } catch {
        /* nada */
      }
      player.current = null;
    },
    []
  );

  if (!key) {
    return (
      <div className="rounded-3xl border border-white/10 bg-white/[0.04] p-5">
        <h3 className="text-lg font-bold">🔑 Conecta YouTube</h3>
        <p className="mt-2 text-sm leading-relaxed text-zinc-400">
          Para buscar en YouTube hace falta una clave gratuita de Google (YouTube Data API v3). Pégala aquí una sola vez; se guarda solo en este dispositivo.
        </p>
        <input
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          placeholder="Pega tu clave (empieza con AIza…)"
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
          className="mt-4 w-full rounded-2xl border border-white/10 bg-white/[0.07] px-4 py-3 text-sm outline-none focus:border-fuchsia-400/60"
        />
        <button
          disabled={!draft.trim()}
          onClick={() => {
            saveYTKey(draft);
            setKey(getYTKey());
            setDraft("");
          }}
          className="mt-3 rounded-full bg-fuchsia-500 px-6 py-2.5 text-sm font-semibold transition hover:bg-fuchsia-400 disabled:opacity-40"
        >
          Guardar clave
        </button>
      </div>
    );
  }

  const q = query.trim();
  const searched = request?.q.trim() ?? "";

  return (
    <div>
      {q && q !== searched && (
        <button onClick={onSubmit} className="mb-4 flex w-full items-center justify-center gap-2 rounded-full bg-fuchsia-500 px-5 py-3 font-semibold transition hover:bg-fuchsia-400 active:scale-95">
          <SearchIcon className="h-5 w-5" /> Buscar “{q}” en YouTube
        </button>
      )}

      {/* Reproductor oficial de YouTube (debe verse, lo exigen sus reglas) */}
      <div className={cn("relative mb-4 overflow-hidden rounded-2xl bg-black", !started && "hidden")} style={{ aspectRatio: "16 / 9" }}>
        <div ref={host} className="absolute inset-0 [&_iframe]:absolute [&_iframe]:inset-0 [&_iframe]:h-full [&_iframe]:w-full" />
      </div>

      {started && nowIdx >= 0 && results[nowIdx] && (
        <div className="mb-4">
          <button onClick={() => setShowLyr((v) => !v)} className={cn("flex items-center gap-2 rounded-full px-4 py-2 text-sm font-semibold transition", showLyr ? "bg-fuchsia-500 text-white" : "bg-white/10 hover:bg-white/20")}>
            <Mic className="h-4 w-4" /> {showLyr ? "Ocultar letra" : "Ver letra"}
          </button>
          {showLyr && (
            <LyricsPanel
              className="!mt-3 h-72 flex-none"
              src={{ id: results[nowIdx].id, title: results[nowIdx].title, artist: results[nowIdx].channel.replace(/\s*-\s*Topic$|VEVO$/i, ""), duration: 0 }}
              getTime={() => {
                try {
                  return player.current?.getCurrentTime?.() || 0;
                } catch {
                  return 0;
                }
              }}
              onSeek={(t) => player.current?.seekTo?.(t, true)}
            />
          )}
        </div>
      )}

      {loading ? (
        <RowSkeleton />
      ) : error ? (
        <div className="py-12 text-center">
          <p className="text-zinc-300">{error}</p>
          {error === ERRORS.BAD_KEY && (
            <button
              onClick={() => {
                saveYTKey("");
                setKey(getYTKey());
              }}
              className="mt-4 rounded-full bg-white/10 px-5 py-2 text-sm font-semibold hover:bg-white/20"
            >
              Cambiar la clave
            </button>
          )}
        </div>
      ) : results.length > 0 ? (
        <div>
          <h2 className="mb-2 text-lg font-bold">YouTube · “{searched}”</h2>
          <div className="flex flex-col">
            {results.map((v, i) => {
              const active = i === nowIdx;
              return (
                <button key={v.id} onClick={() => playIdx(i)} className={cn("flex items-center gap-3 rounded-2xl px-2 py-2 text-left transition hover:bg-white/[0.06]", active && "bg-white/[0.07]")}>
                  <div className="relative h-12 w-[5.3rem] shrink-0 overflow-hidden rounded-lg bg-zinc-800">
                    {v.thumb && <img src={v.thumb} alt="" loading="lazy" className="absolute inset-0 h-full w-full object-cover" draggable={false} />}
                    <div className={cn("absolute inset-0 grid place-items-center bg-black/50", active ? "opacity-100" : "opacity-0")}>{active && !paused ? <Equalizer /> : <Play className="h-5 w-5 fill-current" />}</div>
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className={cn("line-clamp-2 text-[15px] font-medium leading-snug", active ? "text-fuchsia-300" : "text-white")}>{v.title}</p>
                    <p className="truncate text-sm text-zinc-400">{v.channel}</p>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      ) : searched ? (
        <div className="py-16 text-center">
          <p className="text-4xl">🔍</p>
          <p className="mt-3 font-semibold">No encontramos “{searched}” en YouTube</p>
          <p className="text-sm text-zinc-400">Prueba con otro nombre.</p>
        </div>
      ) : (
        <p className="py-16 text-center text-sm text-zinc-400">Escribe el nombre de una canción o artista y pulsa Buscar.</p>
      )}

      <button
        onClick={() => {
          saveYTKey("");
          setKey(getYTKey());
        }}
        className="mt-8 block text-xs text-zinc-600 underline hover:text-zinc-400"
      >
        Cambiar clave de YouTube
      </button>
    </div>
  );
}
