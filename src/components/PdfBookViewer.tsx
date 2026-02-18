"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { getPdfjs } from "@/lib/pdfjs";
import { db } from "@/lib/db";
import type { Highlight } from "@/lib/db";
import { selectionRectsAsPct } from "@/lib/selection";

function uid() {
  return crypto.randomUUID();
}

type Props = {
  bookId: string;
  pdfBlob: Blob;
  totalPages: number;
  scale?: number;
  onSelectHighlight?: (h: Highlight) => void;
  selectedHighlightId?: string | null;
};

export default function PdfBookViewer({
  bookId,
  pdfBlob,
  totalPages,
  scale = 1.4,
  onSelectHighlight,
  selectedHighlightId,
}: Props) {
  const [pdf, setPdf] = useState<any>(null);
  const [visiblePages, setVisiblePages] = useState<Set<number>>(new Set([1]));
  const ioRef = useRef<IntersectionObserver | null>(null);

  useEffect(() => {
    (async () => {
      const pdfjsLib = await getPdfjs();
      const data = await pdfBlob.arrayBuffer();
      const loadingTask = pdfjsLib.getDocument({ data });
      const loadedPdf = await loadingTask.promise;
      setPdf({ pdfjsLib, doc: loadedPdf });
    })();
  }, [pdfBlob]);

  useEffect(() => {
    if (!ioRef.current) {
      ioRef.current = new IntersectionObserver(
        (entries) => {
          setVisiblePages((prev) => {
            const next = new Set(prev);
            for (const e of entries) {
              const page = Number((e.target as HTMLElement).dataset.page);
              if (e.isIntersecting) next.add(page);
            }
            return next;
          });
        },
        { root: null, rootMargin: "1200px 0px", threshold: 0.01 }
      );
    }
    return () => ioRef.current?.disconnect();
  }, []);

  const pages = useMemo(() => Array.from({ length: totalPages }, (_, i) => i + 1), [totalPages]);

  if (!pdf) return <div style={{ padding: 12 }}>Loading PDF…</div>;

  return (
    <div style={{ display: "grid", gap: 16 }}>
      {pages.map((p) => (
        <Page
          key={p}
          pageNumber={p}
          bookId={bookId}
          pdf={pdf}
          scale={scale}
          visible={visiblePages.has(p)}
          observe={(el) => el && ioRef.current?.observe(el)}
          onSelectHighlight={onSelectHighlight}
          selectedHighlightId={selectedHighlightId}
        />
      ))}
    </div>
  );
}

function Page({
  pageNumber,
  bookId,
  pdf,
  scale,
  visible,
  observe,
  onSelectHighlight,
  selectedHighlightId,
}: {
  pageNumber: number;
  bookId: string;
  pdf: { pdfjsLib: any; doc: any };
  scale: number;
  visible: boolean;
  observe: (el: HTMLDivElement | null) => void;
  onSelectHighlight?: (h: Highlight) => void;
  selectedHighlightId?: string | null;
}) {
  const wrapRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const textLayerRef = useRef<HTMLDivElement | null>(null);

  const [viewportSize, setViewportSize] = useState<{ w: number; h: number } | null>(null);
  const [rendered, setRendered] = useState(false);
  const [highlights, setHighlights] = useState<Highlight[]>([]);

  useEffect(() => {
    let alive = true;
    (async () => {
      const list = await db.highlights.where({ bookId, pageNumber }).sortBy("createdAt");
      if (alive) setHighlights(list);
    })();
    return () => {
      alive = false;
    };
  }, [bookId, pageNumber]);

  useEffect(() => {
    if (!visible || rendered) return;

    (async () => {
      const page = await pdf.doc.getPage(pageNumber);
      const viewport = page.getViewport({ scale });

      setViewportSize({ w: Math.floor(viewport.width), h: Math.floor(viewport.height) });

      const canvas = canvasRef.current!;
      const ctx = canvas.getContext("2d")!;
      canvas.width = Math.floor(viewport.width);
      canvas.height = Math.floor(viewport.height);

      await page.render({ canvasContext: ctx, viewport }).promise;

      const textContent = await page.getTextContent();
      const textLayer = textLayerRef.current!;
      textLayer.innerHTML = "";

      await pdf.pdfjsLib.renderTextLayer({
        textContent,
        container: textLayer,
        viewport,
        textDivs: [],
      }).promise;

      setRendered(true);
    })();
  }, [visible, rendered, pdf, pageNumber, scale]);

  const onMouseUp = async () => {
    const wrap = wrapRef.current;
    if (!wrap) return;

    const sel = window.getSelection();
    if (!sel || sel.isCollapsed) return;

    const selectedText = sel.toString().trim();
    if (!selectedText) return;

    // Must be within this page
    const rects = selectionRectsAsPct(wrap);
    if (!rects.length) return;

    const newHL: Highlight = {
      id: uid(),
      bookId,
      pageNumber,
      selectedText,
      rects,
      color: "yellow",
      createdAt: Date.now(),
      updatedAt: Date.now(),
    };

    await db.highlights.add(newHL);
    setHighlights((prev) => [...prev, newHL]);

    sel.removeAllRanges();
  };

  const pickHighlight = (h: Highlight) => {
    onSelectHighlight?.(h);
  };

  return (
    <div
      ref={(el) => {
        wrapRef.current = el;
        observe(el);
      }}
      data-page={pageNumber}
      onMouseUp={onMouseUp}
      style={{
        position: "relative",
        width: viewportSize?.w ?? "auto",
        height: viewportSize?.h ?? "auto",
        border: "1px solid #e5e5e5",
        borderRadius: 10,
        overflow: "hidden",
        background: "white",
      }}
    >
      <div
        style={{
          position: "absolute",
          top: 8,
          right: 10,
          zIndex: 7,
          fontSize: 12,
          background: "rgba(0,0,0,0.6)",
          color: "white",
          padding: "2px 8px",
          borderRadius: 999,
        }}
      >
        {pageNumber}
      </div>

      <canvas ref={canvasRef} />

      {/* Highlights overlay (clickable) */}
      <div style={{ position: "absolute", inset: 0, zIndex: 5 }}>
        {highlights.map((hl) => (
          <div key={hl.id} style={{ position: "absolute", inset: 0 }}>
            {hl.rects.map((r, idx) => (
              <div
                key={idx}
                title={hl.selectedText}
                onClick={(e) => {
                  e.stopPropagation();
                  pickHighlight(hl);
                }}
                style={{
                  position: "absolute",
                  left: `${r.x * 100}%`,
                  top: `${r.y * 100}%`,
                  width: `${r.w * 100}%`,
                  height: `${r.h * 100}%`,
                  background:
                    hl.id === selectedHighlightId
                      ? "rgba(255, 235, 59, 0.75)"
                      : "rgba(255, 235, 59, 0.45)",
                  outline: hl.id === selectedHighlightId ? "2px solid rgba(0,0,0,0.25)" : "none",
                  borderRadius: 4,
                  cursor: "pointer",
                }}
              />
            ))}
          </div>
        ))}
      </div>

      {/* Text layer for selection */}
      <div
        ref={textLayerRef}
        style={{
          position: "absolute",
          inset: 0,
          zIndex: 6,
          color: "transparent",
        }}
      />
    </div>
  );
}
