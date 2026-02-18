"use client";

import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import { db } from "@/lib/db";
import PdfBookViewer from "@/components/PdfBookViewer";
import NotesPanel from "@/components/NotesPanel";
import type { Highlight, Book } from "@/lib/db";
import Link from "next/link";

export default function BookPage() {
  const params = useParams<{ id: string }>();
  const bookId = params.id;

  const [book, setBook] = useState<Book | null>(null);
  const [selected, setSelected] = useState<Highlight | null>(null);

  useEffect(() => {
    (async () => {
      const b = await db.books.get(bookId);
      setBook(b ?? null);
    })();
  }, [bookId]);

  if (!book) return <main style={{ padding: 16 }}>Loading book…</main>;

  return (
    <main style={{ padding: 12 }}>
      <div style={{ display: "flex", gap: 10, alignItems: "center", marginBottom: 10 }}>
        <Link href="/library" style={{ padding: "6px 10px", borderRadius: 10, border: "1px solid #ddd", background: "white" }}>
          ← Library
        </Link>
        <div style={{ fontWeight: 800 }}>{book.title}</div>
        <div style={{ color: "#666", fontSize: 12 }}>{book.totalPages} pages</div>
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "1fr 380px", gap: 12 }}>
        <div style={{ overflow: "auto" }}>
          <PdfBookViewer
            bookId={bookId}
            pdfBlob={book.fileBlob}
            totalPages={book.totalPages}
            selectedHighlightId={selected?.id ?? null}
            onSelectHighlight={(h) => setSelected(h)}
          />
        </div>

        <NotesPanel
          bookId={bookId}
          selectedHighlight={selected}
          onClearSelection={() => setSelected(null)}
          onHighlightDeleted={(id) => {
            if (selected?.id === id) setSelected(null);
          }}
        />
      </div>
    </main>
  );
}
