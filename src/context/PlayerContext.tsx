import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode, type RefObject } from "react";
import type { RepeatMode, Track } from "@/types";
import { useLibrary } from "./LibraryContext";
import { toast } from "@/lib/toast";

export interface ExtCtl { play: () => void; pause: () => void; next: () => void; prev: () => void; seek: (t: number) => void; cur: () => number }

interface PlayerCtx {
  ext: RefObject<ExtCtl | null>;
  audioRef: RefObject<HTMLAudioElement | null>;
  current: Track | null;
  queue: Track[];
  index: number;
  isPlaying: boolean;
  isBuffering: boolean;
  shuffle: boolean;
  repeat: RepeatMode;
  volume: number;
  play: (track: Track, queue?: Track[]) => void;
  playQueue: (queue: Track[], start?: number, shuffle?: boolean) => void;
  playAt: (i: number) => void;
  toggle: () => void;
  next: () => void;
  prev: () => void;
  seek: (t: number) => void;
  setVolume: (v: number) => void;
  toggleShuffle: () => void;
  cycleRepeat: () => void;
  addToQueue: (t: Track) => void;
  playNext: (t: Track) => void;
}

const Ctx = createContext<PlayerCtx>(null!);
export const usePlayer = () => useContext(Ctx);

export function PlayerProvider({ children }: { children: ReactNode }) {
  const lib = useLibrary();
  const audioRef = useRef<HTMLAudioElement>(null);
  const objUrl = useRef<string | null>(null);
  const ext = useRef<ExtCtl | null>(null);
  const [queue, setQueue] = useState<Track[]>([]);
  const [index, setIndex] = useState(-1);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isBuffering, setIsBuffering] = useState(false);
  const [shuffle, setShuffle] = useState(false);
  const [repeat, setRepeat] = useState<RepeatMode>("off");
  const [volume, setVolumeState] = useState(() => Number(localStorage.getItem("mm:vol") ?? 0.9));

  const current = queue[index] ?? null;
  const downloadedRef = useRef(lib.isDownloaded);
  downloadedRef.current = lib.isDownloaded;
  const getOfflineRef = useRef(lib.getOfflineUrl);
  getOfflineRef.current = lib.getOfflineUrl;

  // Cargar y reproducir la pista actual
  useEffect(() => {
    if (!current) return;
    const a = audioRef.current!;
    let cancelled = false;

    const start = async (src: string) => {
      a.src = src;
      setIsBuffering(true);
      try {
        await a.play();
      } catch (e) {
        if ((e as DOMException).name !== "AbortError") setIsPlaying(false);
      }
    };

    if (downloadedRef.current(current.id)) {
      getOfflineRef.current(current.id).then((u) => {
        if (cancelled) {
          if (u) URL.revokeObjectURL(u);
          return;
        }
        if (objUrl.current) URL.revokeObjectURL(objUrl.current);
        objUrl.current = u;
        start(u ?? current.streamUrl);
      });
    } else {
      if (objUrl.current) {
        URL.revokeObjectURL(objUrl.current);
        objUrl.current = null;
      }
      start(current.streamUrl);
    }
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [current?.id]);

  useEffect(() => {
    if (audioRef.current) audioRef.current.volume = volume;
    localStorage.setItem("mm:vol", String(volume));
  }, [volume]);

  const seek = useCallback((t: number) => {
    const a = audioRef.current;
    if (a && isFinite(t)) a.currentTime = t;
  }, []);

  const play = useCallback(
    (track: Track, q?: Track[]) => {
      const a = audioRef.current;
      if (current && current.id === track.id && !q) {
        if (a) a.paused ? a.play() : a.pause();
        return;
      }
      const list = q && q.length ? q : [track];
      const i = Math.max(0, list.findIndex((t) => t.id === track.id));
      if (current && current.id === track.id && list[i] && a) {
        // misma pista dentro de una lista nueva
        setQueue(list);
        setIndex(i);
        if (a.paused) a.play();
        return;
      }
      setQueue(list);
      setIndex(i);
    },
    [current]
  );

  const playQueue = useCallback((q: Track[], start = 0, sh = false) => {
    if (!q.length) return;
    setShuffle(sh);
    setQueue(q);
    setIndex(sh ? Math.floor(Math.random() * q.length) : start);
  }, []);

  const playAt = useCallback((i: number) => setIndex(i), []);

  const toggle = useCallback(() => {
    const a = audioRef.current;
    if (!a || !current) return;
    if (a.paused) a.play().catch(() => {});
    else a.pause();
  }, [current]);

  const goNext = useCallback(
    (auto: boolean) => {
      const a = audioRef.current;
      if (!queue.length || !a) return;
      if (auto && repeat === "one") {
        a.currentTime = 0;
        a.play().catch(() => {});
        return;
      }
      let ni: number;
      if (shuffle && queue.length > 1) {
        do {
          ni = Math.floor(Math.random() * queue.length);
        } while (ni === index);
      } else {
        ni = index + 1;
        if (ni >= queue.length) {
          if (repeat === "all" || !auto) ni = 0;
          else {
            setIsPlaying(false);
            return;
          }
        }
      }
      if (ni === index) {
        a.currentTime = 0;
        a.play().catch(() => {});
      } else setIndex(ni);
    },
    [queue, index, repeat, shuffle]
  );

  const next = useCallback(() => goNext(false), [goNext]);

  const prev = useCallback(() => {
    const a = audioRef.current;
    if (!a || !queue.length) return;
    if (a.currentTime > 3 || index <= 0) {
      a.currentTime = 0;
      return;
    }
    setIndex(index - 1);
  }, [queue, index]);

  const setVolume = useCallback((v: number) => setVolumeState(Math.min(1, Math.max(0, v))), []);
  const toggleShuffle = useCallback(() => setShuffle((s) => !s), []);
  const cycleRepeat = useCallback(() => setRepeat((r) => (r === "off" ? "all" : r === "all" ? "one" : "off")), []);

  const addToQueue = useCallback(
    (t: Track) => {
      if (!queue.length) {
        setQueue([t]);
        setIndex(0);
        return;
      }
      setQueue((q) => [...q, t]);
      toast("Añadida a la cola", "ok");
    },
    [queue.length]
  );

  const playNext = useCallback(
    (t: Track) => {
      if (!queue.length) {
        setQueue([t]);
        setIndex(0);
        return;
      }
      setQueue((q) => {
        const n = [...q];
        n.splice(index + 1, 0, t);
        return n;
      });
      toast("Se reproducirá a continuación", "ok");
    },
    [queue.length, index]
  );

  // ---- Media Session: controles en pantalla de bloqueo / notificación ----
  const actions = useRef({ next, prev, seek, toggle });
  actions.current = { next, prev, seek, toggle };

  useEffect(() => {
    if (!("mediaSession" in navigator) || !current) return;
    const art = current.artwork;
    navigator.mediaSession.metadata = new MediaMetadata({
      title: current.title,
      artist: current.artist,
      album: current.genre ? `${current.genre} · Mi Música` : "Mi Música",
      artwork: art
        ? [96, 128, 192, 256, 384, 512].map((s) => ({ src: art, sizes: `${s}x${s}`, type: "image/jpeg" }))
        : [{ src: new URL("icon-512.png", document.baseURI).href, sizes: "512x512", type: "image/png" }],
    });
  }, [current]);

  useEffect(() => {
    if (!("mediaSession" in navigator)) return;
    const ms = navigator.mediaSession;
    const set = (name: MediaSessionAction, fn: MediaSessionActionHandler | null) => {
      try {
        ms.setActionHandler(name, fn);
      } catch {
        /* no soportado */
      }
    };
    const a = () => audioRef.current!;
    set("play", () => (ext.current ? ext.current.play() : a().play().catch(() => {})));
    set("pause", () => (ext.current ? ext.current.pause() : a().pause()));
    set("previoustrack", () => (ext.current ? ext.current.prev() : actions.current.prev()));
    set("nexttrack", () => (ext.current ? ext.current.next() : actions.current.next()));
    set("seekbackward", (d) => (ext.current ? ext.current.seek(ext.current.cur() - (d.seekOffset || 10)) : actions.current.seek(a().currentTime - (d.seekOffset || 10))));
    set("seekforward", (d) => (ext.current ? ext.current.seek(ext.current.cur() + (d.seekOffset || 10)) : actions.current.seek(a().currentTime + (d.seekOffset || 10))));
    set("seekto", (d) => {
      if (d.seekTime != null) (ext.current ? ext.current.seek(d.seekTime) : actions.current.seek(d.seekTime));
    });
    return () => {
      (["play", "pause", "previoustrack", "nexttrack", "seekbackward", "seekforward", "seekto"] as MediaSessionAction[]).forEach((n) => set(n, null));
    };
  }, []);

  const lastPos = useRef(0);
  const updatePosition = () => {
    const a = audioRef.current;
    if (!a || !("mediaSession" in navigator) || !isFinite(a.duration) || a.duration <= 0) return;
    const now = Date.now();
    if (now - lastPos.current < 1000) return;
    lastPos.current = now;
    try {
      navigator.mediaSession.setPositionState({ duration: a.duration, position: Math.min(a.currentTime, a.duration), playbackRate: a.playbackRate });
    } catch {
      /* ignorar */
    }
  };

  const onError = () => {
    const a = audioRef.current;
    if (!a || !a.src || a.src === window.location.href) return;
    setIsPlaying(false);
    setIsBuffering(false);
    toast(navigator.onLine ? "No se pudo reproducir esta canción" : "Sin conexión: descarga la canción para escucharla offline", "error");
  };

  const value = useMemo<PlayerCtx>(
    () => ({
      ext,
      audioRef,
      current,
      queue,
      index,
      isPlaying,
      isBuffering,
      shuffle,
      repeat,
      volume,
      play,
      playQueue,
      playAt,
      toggle,
      next,
      prev,
      seek,
      setVolume,
      toggleShuffle,
      cycleRepeat,
      addToQueue,
      playNext,
    }),
    [current, queue, index, isPlaying, isBuffering, shuffle, repeat, volume, play, playQueue, playAt, toggle, next, prev, seek, setVolume, toggleShuffle, cycleRepeat, addToQueue, playNext]
  );

  return (
    <Ctx.Provider value={value}>
      {children}
      <audio
        ref={audioRef}
        preload="auto"
        playsInline
        onPlay={() => {
          setIsPlaying(true);
          if ("mediaSession" in navigator) navigator.mediaSession.playbackState = "playing";
        }}
        onPause={() => {
          setIsPlaying(false);
          if ("mediaSession" in navigator) navigator.mediaSession.playbackState = "paused";
        }}
        onWaiting={() => setIsBuffering(true)}
        onPlaying={() => setIsBuffering(false)}
        onCanPlay={() => setIsBuffering(false)}
        onLoadedMetadata={updatePosition}
        onTimeUpdate={updatePosition}
        onEnded={() => goNext(true)}
        onError={onError}
      />
    </Ctx.Provider>
  );
}
