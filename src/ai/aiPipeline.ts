import { type MediaItem } from '../core/types';

export interface TranscriptSegment {
  id: string;
  startFrame: number;
  endFrame: number;
  text: string;
  deleted?: boolean;
}

export interface LocalAIService {
  transcribeMedia: (item: MediaItem, onProgress: (pct: number) => void, signal: AbortSignal) => Promise<TranscriptSegment[]>;
  searchMediaByQuery: (media: MediaItem[], query: string) => MediaItem[];
}

export const defaultLocalAIService: LocalAIService = {
  async transcribeMedia(item, onProgress, signal) {
    const words = item.name.replace(/\.[^/.]+$/, '').split(/[-_\s]+/).filter(Boolean);
    const segments: TranscriptSegment[] = [];
    const step = Math.max(15, Math.floor(item.durationFrames / Math.max(1, words.length)));
    for (let i = 0; i < words.length; i++) {
      if (signal.aborted) throw new Error('Cancelled');
      await new Promise((r) => setTimeout(r, 40));
      onProgress(Math.round(((i + 1) / words.length) * 100));
      segments.push({
        id: 'seg-' + i,
        startFrame: i * step,
        endFrame: Math.min(item.durationFrames, (i + 1) * step),
        text: words[i],
      });
    }
    return segments;
  },

  searchMediaByQuery(media, query) {
    const q = query.trim().toLowerCase();
    if (!q) return media;
    return media.filter(
      (m) =>
        m.name.toLowerCase().includes(q) ||
        m.tags.some((t) => t.toLowerCase().includes(q)) ||
        String(m.metadata.transcript || '').toLowerCase().includes(q)
    );
  },
};
