import type { Meilisearch } from 'meilisearch';

/**
 * Search layer (target architecture: Meilisearch).
 * - MEILI_HOST set  -> Meilisearch `products` index (typeahead-grade search).
 * - MEILI_HOST unset -> returns null and callers fall back to Postgres ILIKE.
 * Indexing is push-based: after product create/update call indexProduct().
 */
let client: Meilisearch | null = null;
let tried = false;

export function isMeiliConfigured(): boolean { return Boolean(process.env.MEILI_HOST); }

async function getClient(): Promise<Meilisearch | null> {
  if (!isMeiliConfigured()) return null;
  if (client) return client;
  if (tried) return null;
  tried = true;
  try {
    const { Meilisearch: Ctor } = await import('meilisearch');
    client = new Ctor({ host: process.env.MEILI_HOST!, apiKey: process.env.MEILI_MASTER_KEY || process.env.MEILI_API_KEY || '' });
    return client;
  } catch { return null; }
}

export interface IndexedProduct { id: string; name: string; description?: string | null; price?: number | null; [k: string]: unknown }

export async function searchProductsIndex(q: string, limit = 20): Promise<IndexedProduct[] | null> {
  const c = await getClient();
  if (!c) return null;
  try {
    const res = await c.index('products').search(q, { limit });
    return res.hits as IndexedProduct[];
  } catch { return null; }
}

export async function indexProduct(p: IndexedProduct): Promise<boolean> {
  const c = await getClient();
  if (!c) return false;
  try { await c.index('products').addDocuments([p]); return true; } catch { return false; }
}

export async function deleteProductFromIndex(id: string): Promise<void> {
  const c = await getClient();
  if (!c) return;
  try { await c.index('products').deleteDocument(id); } catch { /* ignore */ }
}
