"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { db } from "@/lib/db";
import { getPdfjs } from "@/lib/pdfjs";

function uid() {
  return crypto.randomUUID();
}

export default function Home() {
  const router = useRouter();
  const [title, setTitle] = useState("");

  const onPickPdf = async (file: File) => {
    const blob = new Blob([await file.arrayBuffer()], { type: "application/pdf" });

    const pdfjsLib = await getPdfjs();
    const data = await blob.arrayBuffer();
    const loadingTask = pdfjsLib.getDocument({ data });
    const pdf = await loadingTask.promise;

    const id = uid();
    await db.books.add({
      id,
      title: title || file.name.replace(/\.pdf$/i, ""),
      fileName: file.name,
      totalPages: pdf.numPages,
      fileBlob: blob,
      createdAt: Date.now(),
    });

    router.push(`/book/${id}`);
  };

  return (
    <main style={{ padding: 16 }}>
      <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
        <h1 style={{ fontSize: 20, fontWeight: 800, margin: 0 }}>PDF Book + Notes</h1>
        <Link
          href="/library"
          style={{ marginLeft: "auto", padding: "6px 10px", borderRadius: 10, border: "1px solid #ddd", background: "white" }}
        >
          Open Library →
        </Link>
      </div>

      <div style={{ marginTop: 12, display: "flex", gap: 12, alignItems: "center" }}>
        <input
          placeholder="Book title (optional)"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          style={{ padding: 8, width: 340 }}
        />
        <input
          type="file"
          accept="application/pdf"
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) onPickPdf(f);
          }}
        />
      </div>

      <p style={{ marginTop: 12, color: "#555" }}>
        Select text to create highlights (multi-line supported). Click a highlight to edit/delete and manage notes.
      </p>
    </main>
  );
}
