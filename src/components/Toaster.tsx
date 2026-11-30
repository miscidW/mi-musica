import { useEffect, useState } from "react";
import { CheckCircle2, AlertCircle, Info } from "lucide-react";
import { subscribeToasts } from "@/lib/toast";

interface Item {
  id: number;
  text: string;
  kind: "ok" | "error" | "info";
}

export function Toaster() {
  const [items, setItems] = useState<Item[]>([]);
  useEffect(
    () =>
      subscribeToasts((m) => {
        setItems((p) => [...p.slice(-2), m]);
        setTimeout(() => setItems((p) => p.filter((x) => x.id !== m.id)), 3500);
      }),
    []
  );
  return (
    <div className="pointer-events-none fixed inset-x-0 top-3 z-[100] flex flex-col items-center gap-2 px-4">
      {items.map((t) => (
        <div key={t.id} className="mm-pop pointer-events-auto flex max-w-md items-center gap-3 rounded-2xl border border-white/10 bg-zinc-900/95 px-4 py-3 text-sm shadow-2xl backdrop-blur">
          {t.kind === "ok" ? <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-400" /> : t.kind === "error" ? <AlertCircle className="h-5 w-5 shrink-0 text-rose-400" /> : <Info className="h-5 w-5 shrink-0 text-sky-400" />}
          <span>{t.text}</span>
        </div>
      ))}
    </div>
  );
}
