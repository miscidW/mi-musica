// Animación de portada para canciones de "Mis archivos":
// video o GIF → se repite solo; imagen fija → se desliza de lado a lado.
import { useEffect, useState } from "react";
import { deleteBlob, getBlob, putBlob } from "@/lib/db";

export interface Anim {
  url: string;
  kind: "video" | "gif" | "image";
}

const cache = new Map<string, Anim | null>();
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

function toAnim(blob: Blob): Anim {
  const t = blob.type || "";
  const kind = t.startsWith("video/") ? "video" : t === "image/gif" ? "gif" : "image";
  return { url: URL.createObjectURL(blob), kind };
}

export async function setAnim(id: string, file: File): Promise<boolean> {
  if (!file.type.startsWith("image/") && !file.type.startsWith("video/")) return false;
  await putBlob("anim:" + id, file);
  const old = cache.get(id);
  if (old) URL.revokeObjectURL(old.url);
  cache.set(id, toAnim(file));
  emit();
  return true;
}

export async function removeAnim(id: string) {
  await deleteBlob("anim:" + id);
  const old = cache.get(id);
  if (old) URL.revokeObjectURL(old.url);
  cache.set(id, null);
  emit();
}

export function useAnim(id: string): Anim | null {
  const [, force] = useState(0);
  useEffect(() => {
    if (!id.startsWith("local:")) return;
    const l = () => force((n) => n + 1);
    listeners.add(l);
    if (!cache.has(id)) {
      getBlob("anim:" + id)
        .then((b) => {
          cache.set(id, b ? toAnim(b) : null);
          emit();
        })
        .catch(() => cache.set(id, null));
    }
    return () => {
      listeners.delete(l);
    };
  }, [id]);
  return id.startsWith("local:") ? (cache.get(id) ?? null) : null;
}
