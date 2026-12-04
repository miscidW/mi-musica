import { useEffect, useState } from "react";

export function greetingFor(d = new Date()) {
  const h = d.getHours();
  return h < 5 ? { t: "Buenas noches", e: "🌙" } : h < 12 ? { t: "Buenos días", e: "☀️" } : h < 19 ? { t: "Buenas tardes", e: "🌤️" } : { t: "Buenas noches", e: "🌙" };
}

// Saludo grande al abrir la app; se desvanece solo
export function Greeting() {
  const [phase, setPhase] = useState<"in" | "out" | "gone">("in");
  const g = greetingFor();
  useEffect(() => {
    const a = setTimeout(() => setPhase("out"), 2200);
    const b = setTimeout(() => setPhase("gone"), 2900);
    return () => {
      clearTimeout(a);
      clearTimeout(b);
    };
  }, []);
  if (phase === "gone") return null;
  return (
    <div
      onClick={() => setPhase("gone")}
      className={`fixed inset-0 z-[70] grid place-items-center bg-zinc-950/90 backdrop-blur-md transition-opacity duration-700 ${phase === "out" ? "opacity-0" : "opacity-100"}`}
    >
      <div className="text-center">
        <div className="text-6xl">{g.e}</div>
        <h1 className="mt-4 bg-gradient-to-r from-violet-400 via-fuchsia-400 to-rose-400 bg-clip-text text-4xl font-extrabold text-transparent sm:text-6xl">{g.t}</h1>
        <p className="mt-2 text-zinc-400">¿Qué vamos a escuchar hoy?</p>
      </div>
    </div>
  );
}
