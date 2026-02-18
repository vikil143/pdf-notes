import type { RectPct } from "./db";

export function selectionRectsAsPct(container: HTMLElement): RectPct[] {
  const sel = window.getSelection();
  if (!sel || sel.isCollapsed || sel.rangeCount === 0) return [];

  const range = sel.getRangeAt(0);
  const clientRects = Array.from(range.getClientRects()).filter((r) => r.width > 1 && r.height > 1);

  const c = container.getBoundingClientRect();

  // Convert to pct + clamp
  const rects = clientRects
    .map((r) => {
      const x = (r.left - c.left) / c.width;
      const y = (r.top - c.top) / c.height;
      const w = r.width / c.width;
      const h = r.height / c.height;

      const clamp = (v: number) => Math.max(0, Math.min(1, v));
      return { x: clamp(x), y: clamp(y), w: clamp(w), h: clamp(h) };
    })
    // remove duplicates (sometimes pdfjs gives overlaps)
    .filter((r) => r.w > 0 && r.h > 0);

  // merge close rects (optional simple merge)
  return rects;
}
