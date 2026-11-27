/** Resolve an asset URL against the document base (CSS `url()` inside a custom property resolves against the stylesheet otherwise). */
export const absUrl = (u: string): string => {
  if (typeof document === 'undefined' || /^(data:|blob:|https?:|\/\/)/.test(u)) return u
  try { return new URL(u, document.baseURI).href } catch { return u }
}
