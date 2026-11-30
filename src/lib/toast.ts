type Listener = (msg: { id: number; text: string; kind: "ok" | "error" | "info" }) => void;
const listeners = new Set<Listener>();
let counter = 0;

export function toast(text: string, kind: "ok" | "error" | "info" = "info") {
  const msg = { id: ++counter, text, kind };
  listeners.forEach((l) => l(msg));
}

export function subscribeToasts(l: Listener) {
  listeners.add(l);
  return () => {
    listeners.delete(l);
  };
}
