import { useState } from "react";
import { MoonStar, X } from "lucide-react";
import { useInstall } from "@/hooks/useInstall";

export function InstallCard() {
  const { standalone, canPrompt, install, ios } = useInstall();
  const [hidden, setHidden] = useState(() => localStorage.getItem("mm:hide-install") === "1");
  if (standalone || hidden) return null;

  return (
    <div className="relative overflow-hidden rounded-3xl border border-white/10 bg-gradient-to-r from-violet-600/30 via-fuchsia-600/20 to-transparent p-5">
      <button
        onClick={() => {
          localStorage.setItem("mm:hide-install", "1");
          setHidden(true);
        }}
        aria-label="Cerrar"
        className="absolute right-3 top-3 grid h-8 w-8 place-items-center rounded-full text-zinc-400 hover:bg-white/10"
      >
        <X className="h-4 w-4" />
      </button>
      <div className="flex items-start gap-4">
        <div className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-white/10">
          <MoonStar className="h-6 w-6 text-fuchsia-300" />
        </div>
        <div className="pr-6">
          <h3 className="font-semibold">Escucha con la pantalla apagada</h3>
          <p className="mt-1 text-sm text-zinc-300">
            {canPrompt
              ? "Instala la app en tu celular: la música seguirá sonando con la pantalla bloqueada o mientras usas otras aplicaciones, con controles en la notificación."
              : ios
              ? "En iPhone toca Compartir ⎋ y luego “Añadir a pantalla de inicio” para instalarla. La música seguirá sonando con la pantalla bloqueada."
              : "Abre el menú del navegador y elige “Instalar app” o “Añadir a pantalla de inicio”. La música seguirá sonando con la pantalla bloqueada y en otras apps."}
          </p>
          {canPrompt && (
            <button onClick={install} className="mt-3 rounded-full bg-white px-5 py-2 text-sm font-semibold text-black transition hover:scale-105 active:scale-95">
              Instalar app
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
