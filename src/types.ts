export interface Track {
  id: string;
  title: string;
  artist: string;
  artwork?: string;
  duration: number;
  genre?: string;
  plays?: number;
  streamUrl: string;
}

export interface DownloadMeta {
  track: Track;
  size: number;
  savedAt: number;
}

export type RepeatMode = "off" | "all" | "one";
export type Tab = "home" | "search" | "library";
