import type { Row } from '../lib/metrics'

/** Site rows plus the rows uploaded in this browser; an uploaded document that the site data already has (published since) is left out. */
export function mergeUploads(site: Row[], uploaded: Row[]): Row[] {
  const docs = new Set(site.map(r => r.doc))
  return [...site, ...uploaded.filter(r => !docs.has(r.doc))]
}
