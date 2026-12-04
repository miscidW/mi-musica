import { useEffect, useState } from "react";
import { Home as HomeIcon, Library as LibIcon, Music2, Search } from "lucide-react";
import type { Tab } from "@/types";
import { LibraryProvider } from "@/context/LibraryContext";
import { PlayerProvider, usePlayer } from "@/context/PlayerContext";
import { Home } from "@/views/Home";
import { SearchView } from "@/views/Search";
import { Library } from "@/views/Library";
import { PlayerBar } from "@/components/PlayerBar";
import { FullPlayer } from "@/components/FullPlayer";
import { Toaster } from "@/components/Toaster";
import { Greeting } from "@/components/Greeting";
import { Assistant } from "@/components/Assistant";
import { cn } from "@/utils/cn";

const NAV: { id: Tab; label: string; icon: typeof HomeIcon }[] = [
  { id: "home", label: "Inicio", icon: HomeIcon },
  { id: "search", label: "Buscar", icon: Search },
  { id: "library", label: "Mi biblioteca", icon: LibIcon },
];

function Shell() {
  const [tab, setTab] = useState<Tab>("home");
  const [query, setQuery] = useState("");
  const [full, setFull] = useState(false);
  const { current, toggle } = usePlayer();

  const go = (t: Tab) => {
    setTab(t);
    document.getElementById("main")?.scrollTo({ top: 0 });
  };

  useEffect(() => {
    const h = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement).tagName;
      if (e.code === "Space" && tag !== "INPUT" && tag !== "TEXTAREA" && tag !== "BUTTON") {
        e.preventDefault();
        toggle();
      }
      if (e.key === "Escape") setFull(false);
    };
    window.addEventListener("keydown", h);
    return () => window.removeEventListener("keydown", h);
  }, [toggle]);

  return (
    <div className="flex h-dvh bg-zinc-950 text-white">
      {/* Barra lateral (escritorio) */}
      <aside className="hidden w-64 shrink-0 flex-col border-r border-white/5 bg-black/40 p-5 md:flex">
        <div className="mb-8 flex items-center gap-3 px-2">
          <div className="grid h-10 w-10 place-items-center rounded-xl bg-gradient-to-br from-violet-500 to-fuchsia-500 shadow-lg shadow-fuchsia-500/30">
            <Music2 className="h-5 w-5" />
          </div>
          <span className="text-xl font-extrabold tracking-tight">Mi Música</span>
        </div>
        <nav className="space-y-1">
          {NAV.map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              onClick={() => go(id)}
              className={cn("flex w-full items-center gap-4 rounded-xl px-4 py-3 text-left font-medium transition", tab === id ? "bg-white/10 text-white" : "text-zinc-400 hover:bg-white/5 hover:text-white")}
            >
              <Icon className="h-5 w-5" />
              {label}
            </button>
          ))}
        </nav>
        <p className="mt-auto px-2 text-xs leading-relaxed text-zinc-600">Música gratuita de artistas independientes vía Audius.</p>
      </aside>

      <main id="main" className={cn("relative min-w-0 flex-1 overflow-y-auto px-4 pt-[max(1rem,env(safe-area-inset-top))] sm:px-8", current ? "pb-48 md:pb-36" : "pb-28 md:pb-10")}>
        <div className="pointer-events-none fixed inset-0 -z-0 bg-[radial-gradient(60rem_30rem_at_70%_-10%,rgba(168,85,247,0.15),transparent)]" />
        <div className="relative mx-auto max-w-5xl">
          {tab === "home" && <Home go={go} />}
          {tab === "search" && <SearchView query={query} setQuery={setQuery} />}
          {tab === "library" && <Library go={go} />}
        </div>
      </main>

      {/* Navegación inferior (móvil) */}
      <nav className="fixed inset-x-0 bottom-0 z-40 grid h-[calc(4rem+env(safe-area-inset-bottom))] grid-cols-3 border-t border-white/10 bg-zinc-950/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-xl md:hidden">
        {NAV.map(({ id, label, icon: Icon }) => (
          <button key={id} onClick={() => go(id)} className={cn("flex flex-col items-center justify-center gap-1 text-[11px] font-medium transition", tab === id ? "text-fuchsia-400" : "text-zinc-500")}>
            <Icon className="h-6 w-6" />
            {label === "Mi biblioteca" ? "Biblioteca" : label}
          </button>
        ))}
      </nav>

      <PlayerBar onExpand={() => setFull(true)} />
      <FullPlayer open={full} onClose={() => setFull(false)} />
      <Assistant />
      <Greeting />
      <Toaster />
    </div>
  );
}

export default function App() {
  return (
    <LibraryProvider>
      <PlayerProvider>
        <Shell />
      </PlayerProvider>
    </LibraryProvider>
  );
}
