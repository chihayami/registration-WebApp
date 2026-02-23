import { CACHE_KEY_PRACTICES, CACHE_KEY_VENUES } from '../constants';

/**
 * 練習データキャッシュをクリアする
 */
export function clearPracticesCache(): void {
  const cache = CacheService.getScriptCache();
  if (cache) {
    cache.remove(CACHE_KEY_PRACTICES);
  }
}

/**
 * 会場データキャッシュをクリアする
 */
export function clearVenuesCache(): void {
  const cache = CacheService.getScriptCache();
  if (cache) {
    cache.remove(CACHE_KEY_VENUES);
  }
}
