import { useEffect, useRef, useState } from "react";
import { Pause, Play, Send, X } from "lucide-react";
import type { Track } from "@/types";
import { searchTracks, trendingTracks } from "@/lib/api";
import { usePlayer } from "@/context/PlayerContext";
import { Cover } from "./Cover";
import { Equalizer } from "./Equalizer";
import { greetingFor } from "./Greeting";
import { cn } from "@/utils/cn";

const ICONS = ["🎧", "🎵", "🤖", "🎤", "🎸", "🔥", "💜", "🌴", "👾", "🦄", "🎹", "⭐", "🐱", "🚀", "😎", "🎶"];

const GENRES: [RegExp, string, string][] = [
  [/reggaeton|latin|salsa|bachata|cumbia|merengue/, "Latin", "latina"],
  [/hip ?hop|rap|trap/, "Hip-Hop/Rap", "de rap y hip-hop"],
  [/electr|edm|techno|house|dance/, "Electronic", "electrónica"],
  [/r ?& ?b|rnb|soul/, "R&B/Soul", "de R&B y soul"],
  [/reggae/, "Reggae", "reggae"],
  [/lo ?-?fi|estudiar|concentr/, "Lo-Fi", "lo-fi para concentrarte"],
  [/ambient|relaj|dormir|calma/, "Ambient", "ambiental para relajarte"],
  [/jazz/, "Jazz", "de jazz"],
  [/metal/, "Metal", "de metal"],
  [/rock/, "Rock", "de rock"],
  [/acust|guitarra/, "Acoustic", "acústica"],
  [/pop/, "Pop", "pop"],
];

const FILLER = /\b(busca(me|r)?|quiero|escuchar|ponme|pon|poner|la|el|una|un|cancion(es)?|musica|que|se|llama|dice|no|me|acuerdo|se(pa)?|el nombre|nombre|de|del|por favor|ayudame|ayuda|algo|como|tipo|esa|ese|donde|cantan|canta|artista|tema)\b/g;

const norm = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

interface Msg {
  from: "bot" | "me";
  text: string;
  tracks?: Track[];
}

async function reply(input: string): Promise<Msg> {
  const raw = input.trim();
  const t = norm(raw);
  if (/^(hola|buenas|hey|ey|que tal|holi)\b/.test(t) && t.length < 25) {
    return { from: "bot", text: `¡${greetingFor().t}! 👋 Dime qué te gustaría escuchar, o pídeme "lo más popular" o un género (rock, reggaetón, lo-fi…).` };
  }
  if (/gracias/.test(t)) return { from: "bot", text: "¡De nada! 💜 Si quieres otra, solo dime." };
  if (/(quien eres|que eres|que haces|que puedes)/.test(t)) {
    return { from: "bot", text: "Soy tu ayudante de música. Te muestro lo más escuchado, canciones por género y te ayudo a encontrar una si no recuerdas el nombre." };
  }
  const g = GENRES.find(([re]) => re.test(t));
  const wantsTop = /(album|albumes|novedad|tendencia|popular|lo mejor|mas escuchad|recomiend|que hay|que escuchar|sorprende|top|nuevo)/.test(t);
  if (g || wantsTop) {
    const list = await trendingTracks(g?.[1], "week");
    if (!list.length) return { from: "bot", text: "No encontré nada ahora mismo. Revisa tu internet e inténtalo de nuevo." };
    return { from: "bot", text: g ? `Esto es lo más escuchado esta semana en música ${g[2]}:` : "Esto es lo más escuchado esta semana:", tracks: list.slice(0, 6) };
  }
  // Búsqueda: prioriza lo que esté entre comillas
  const quoted = raw.match(/["“”«»']([^"“”«»']{3,})["“”«»']/);
  let q = quoted ? quoted[1] : norm(raw).replace(FILLER, " ").replace(/[^a-z0-9ñ ]/g, " ").replace(/\s+/g, " ").trim();
  if (q.length < 2) {
    return { from: "bot", text: "Cuéntame más: ¿recuerdas el artista, alguna palabra de la letra o el género? Con eso la busco 🔎" };
  }
  let found = await searchTracks(q);
  if (!found.length && q.split(" ").length > 2) {
    q = q.split(" ").slice(0, 3).join(" ");
    found = await searchTracks(q);
  }
  if (!found.length) {
    return { from: "bot", text: `No encontré nada con “${q}”. Prueba con el nombre del artista, otra palabra de la canción, o usa la pestaña YouTube en Buscar.` };
  }
  return { from: "bot", text: `Encontré esto con “${q}”. ¿Es alguna de estas?`, tracks: found.slice(0, 5) };
}

export function Assistant() {
  const { playQueue, current, isPlaying, isBuffering, toggle } = usePlayer();
  const [icon, setIcon] = useState(() => {
    try {
      return localStorage.getItem("mm:boticon") || "🎧";
    } catch {
      return "🎧";
    }
  });
  const [open, setOpen] = useState(false);
  const [picker, setPicker] = useState(false);
  const [msgs, setMsgs] = useState<Msg[]>([{ from: "bot", text: `${greetingFor().t} 👋 Soy tu ayudante de música. Pídeme lo más popular, un género, o descríbeme una canción que no recuerdes.` }]);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const end = useRef<HTMLDivElement>(null);
  const timer = useRef<number | undefined>(undefined);
  const long = useRef(false);

  useEffect(() => {
    end.current?.scrollIntoView({ behavior: "smooth" });
  }, [msgs, busy, open]);

  const pick = (i: string) => {
    setIcon(i);
    setPicker(false);
    try {
      localStorage.setItem("mm:boticon", i);
    } catch {
      /* sin almacenamiento */
    }
  };

  const send = async (s?: string) => {
    const v = (s ?? text).trim();
    if (!v || busy) return;
    setText("");
    setMsgs((m) => [...m, { from: "me", text: v }]);
    setBusy(true);
    try {
      const r = await reply(v);
      setMsgs((m) => [...m, r]);
    } catch {
      setMsgs((m) => [...m, { from: "bot", text: "No pude conectarme. Revisa tu internet e inténtalo otra vez." }]);
    }
    setBusy(false);
  };

  const down = () => {
    long.current = false;
    timer.current = window.setTimeout(() => {
      long.current = true;
      setPicker(true);
      navigator.vibrate?.(30);
    }, 550);
  };
  const up = () => {
    clearTimeout(timer.current);
    if (!long.current) setOpen((o) => !o);
  };

  return (
    <>
      <button
        onPointerDown={down}
        onPointerUp={up}
        onPointerLeave={() => clearTimeout(timer.current)}
        onPointerCancel={() => clearTimeout(timer.current)}
        onContextMenu={(e) => e.preventDefault()}
        aria-label="Ayudante de música"
        style={{ touchAction: "manipulation", WebkitTouchCallout: "none", userSelect: "none" }}
        className="fixed bottom-[calc(10rem+env(safe-area-inset-bottom))] right-4 z-[45] grid h-14 w-14 animate-bounce place-items-center rounded-full bg-gradient-to-br from-violet-500 to-fuchsia-500 text-3xl shadow-xl shadow-fuchsia-500/40 [animation-duration:3s] active:scale-90 md:bottom-28"
      >
        {icon}
      </button>

      {picker && (
        <div className="fixed inset-0 z-[60] grid place-items-center bg-black/60 p-6" onClick={() => setPicker(false)}>
          <div className="w-full max-w-xs rounded-3xl border border-white/10 bg-zinc-900 p-5" onClick={(e) => e.stopPropagation()}>
            <p className="mb-3 text-center font-semibold">Elige el icono de tu bolita</p>
            <div className="grid grid-cols-4 gap-2">
              {ICONS.map((i) => (
                <button key={i} onClick={() => pick(i)} className={cn("grid h-14 place-items-center rounded-2xl text-3xl transition hover:bg-white/10 active:scale-90", i === icon && "bg-fuchsia-500/30 ring-2 ring-fuchsia-400")}>
                  {i}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {open && (
        <div className="fixed inset-x-0 bottom-0 z-[55] mx-auto flex h-[75dvh] max-w-lg flex-col rounded-t-3xl border border-white/10 bg-zinc-950/98 shadow-2xl backdrop-blur-xl">
          <div className="flex items-center gap-3 border-b border-white/10 px-4 py-3">
            <span className="text-2xl">{icon}</span>
            <div className="flex-1">
              <p className="font-bold leading-tight">Ayudante de música</p>
              <p className="text-xs text-zinc-500">Mantén apretada la bolita para cambiar su icono</p>
            </div>
            <button onClick={() => setOpen(false)} aria-label="Cerrar" className="grid h-9 w-9 place-items-center rounded-full hover:bg-white/10">
              <X className="h-5 w-5" />
            </button>
          </div>
          {current && (
            <div className="flex items-center gap-3 border-b border-white/10 bg-fuchsia-500/10 px-4 py-2">
              <Cover track={current} className="h-9 w-9 rounded-lg" />
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-semibold">{current.title}</p>
                <p className="truncate text-xs text-fuchsia-300">{isBuffering ? "Cargando… (tu conexión puede tardar)" : isPlaying ? "Sonando ahora" : "En pausa"}</p>
              </div>
              <button onClick={toggle} aria-label={isPlaying ? "Pausar" : "Reproducir"} className="grid h-9 w-9 place-items-center rounded-full bg-white/10 hover:bg-white/20">
                {isPlaying ? <Pause className="h-4 w-4 fill-current" /> : <Play className="h-4 w-4 fill-current" />}
              </button>
            </div>
          )}
          <div className="min-h-0 flex-1 space-y-3 overflow-y-auto px-4 py-4">
            {msgs.map((m, i) => (
              <div key={i} className={cn("flex", m.from === "me" ? "justify-end" : "justify-start")}>
                <div className={cn("max-w-[88%] rounded-2xl px-4 py-2.5 text-[15px] leading-snug", m.from === "me" ? "bg-fuchsia-500 text-white" : "bg-white/10")}>
                  <p>{m.text}</p>
                  {m.tracks && (
                    <div className="mt-2 space-y-1">
                      {m.tracks.map((t, k) => (
                        <button key={t.id} onClick={() => (current?.id === t.id ? toggle() : playQueue(m.tracks!, k))} className="flex w-full items-center gap-2 rounded-xl bg-black/30 p-1.5 text-left hover:bg-black/50">
                          <Cover track={t} className="h-10 w-10 rounded-lg" />
                          <span className="min-w-0 flex-1">
                            <span className="block truncate text-sm font-medium">{t.title}</span>
                            <span className="block truncate text-xs text-zinc-400">{t.artist}</span>
                          </span>
                          {current?.id === t.id ? isBuffering ? <span className="mr-1 text-[10px] text-fuchsia-300">Cargando…</span> : isPlaying ? <Equalizer /> : <Pause className="mr-1 h-4 w-4 shrink-0 fill-current" /> : <Play className="mr-1 h-4 w-4 shrink-0 fill-current" />}
                        </button>
                      ))}
                      <button onClick={() => playQueue(m.tracks!, 0)} className="mt-1 w-full rounded-full bg-white/10 py-1.5 text-xs font-semibold hover:bg-white/20">
                        Reproducir todas
                      </button>
                    </div>
                  )}
                </div>
              </div>
            ))}
            {busy && <p className="text-sm text-zinc-500">Pensando…</p>}
            <div ref={end} />
          </div>
          <div className="flex gap-2 overflow-x-auto px-4 pb-2 [scrollbar-width:none]">
            {["Lo más popular", "Música para relajarme", "Rock", "Reggaetón"].map((s) => (
              <button key={s} onClick={() => send(s)} className="shrink-0 rounded-full border border-white/15 px-3 py-1.5 text-xs text-zinc-300 hover:bg-white/10">
                {s}
              </button>
            ))}
          </div>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              send();
            }}
            className="flex gap-2 px-4 pb-[max(1rem,env(safe-area-inset-bottom))] pt-1"
          >
            <input value={text} onChange={(e) => setText(e.target.value)} placeholder="Escribe aquí…" className="min-w-0 flex-1 rounded-full border border-white/10 bg-white/10 px-4 py-3 text-base outline-none focus:border-fuchsia-400/60" />
            <button type="submit" disabled={!text.trim() || busy} aria-label="Enviar" className="grid h-12 w-12 place-items-center rounded-full bg-fuchsia-500 disabled:opacity-40">
              <Send className="h-5 w-5" />
            </button>
          </form>
        </div>
      )}
    </>
  );
}
