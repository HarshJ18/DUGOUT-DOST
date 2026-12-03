interface TtsCacheEntry {
  audioBase64: string;
  contentType: string;
  createdAt: number;
}

const MAX_CACHE_ENTRIES = 120;
const ttsCache = new Map<string, TtsCacheEntry>();

export function getCachedTts(voiceId: string, text: string): TtsCacheEntry | null {
  const key = `${voiceId}::${text}`;
  const found = ttsCache.get(key);
  if (!found) return null;
  // Refresh LRU order
  ttsCache.delete(key);
  ttsCache.set(key, found);
  return found;
}

export function setCachedTts(
  voiceId: string,
  text: string,
  audioBase64: string,
  contentType: string
): void {
  const key = `${voiceId}::${text}`;
  if (ttsCache.size >= MAX_CACHE_ENTRIES) {
    const oldestKey = ttsCache.keys().next().value;
    if (oldestKey) ttsCache.delete(oldestKey);
  }
  ttsCache.set(key, {
    audioBase64,
    contentType,
    createdAt: Date.now()
  });
}

