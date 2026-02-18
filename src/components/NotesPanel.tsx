"use client";

import { db } from "@/lib/db";
import { useLiveQuery } from "dexie-react-hooks";
import { useMemo, useState } from "react";
import type { Highlight, Note } from "@/lib/db";

function uid() {
  return crypto.randomUUID();
}

export default function NotesPanel({
  bookId,
  selectedHighlight,
  onClearSelection,
  onHighlightDeleted,
}: {
  bookId: string;
  selectedHighlight: Highlight | null;
  onClearSelection: () => void;
  onHighlightDeleted: (id: string) => void;
}) {
  const [pageFilter, setPageFilter] = useState<string>("");

  const pageFilterNum = useMemo(() => {
    const p = Number(pageFilter);
    return Number.isFinite(p) && p > 0 ? p : null;
  }, [pageFilter]);

  const highlights = useLiveQuery(async () => {
    const all = await db.highlights.where("bookId").equals(bookId).sortBy("createdAt");
    return pageFilterNum ? all.filter((h) => h.pageNumber === pageFilterNum) : all;
  }, [bookId, pageFilterNum]);

  const notes = useLiveQuery(async () => {
    const all = await db.notes.where("bookId").equals(bookId).sortBy("updatedAt");
    return pageFilterNum ? all.filter((n) => n.pageNumber === pageFilterNum) : all;
  }, [bookId, pageFilterNum]);

  const linkedNote = useLiveQuery(async () => {
    if (!selectedHighlight) return null;
    return (await db.notes.where("highlightId").equals(selectedHighlight.id).first()) ?? null;
  }, [selectedHighlight?.id]);

  const addOrEditNoteForHighlight = async (h: Highlight) => {
    const existing = await db.notes.where("highlightId").equals(h.id).first();
    const initial = existing?.content ?? "";
    const content = prompt(existing ? "Edit note:" : "Write note:", initial);
    if (content == null) return;

    if (existing) {
      await db.notes.update(existing.id, { content, updatedAt: Date.now() });
    } else {
      await db.notes.add({
        id: uid(),
        bookId,
        pageNumber: h.pageNumber,
        highlightId: h.id,
        content,
        createdAt: Date.now(),
        updatedAt: Date.now(),
      });
    }
  };

  const deleteHighlight = async (h: Highlight) => {
    const ok = confirm("Delete highlight? (linked note will also be deleted)");
    if (!ok) return;

    const note = await db.notes.where("highlightId").equals(h.id).first();
    if (note) await db.notes.delete(note.id);

    await db.highlights.delete(h.id);
    onHighlightDeleted(h.id);
    onClearSelection();
  };

  const addStandaloneNote = async () => {
    const pageNumber = pageFilterNum ?? 1;
    const content = prompt("Write page note:");
    if (!content) return;

    await db.notes.add({
      id: uid(),
      bookId,
      pageNumber,
      content,
      createdAt: Date.now(),
      updatedAt: Date.now(),
    });
  };

  const editStandaloneNote = async (n: Note) => {
    const content = prompt("Edit note:", n.content);
    if (content == null) return;
    await db.notes.update(n.id, { content, updatedAt: Date.now() });
  };

  const deleteNote = async (n: Note) => {
    const ok = confirm("Delete note?");
    if (!ok) return;
    await db.notes.delete(n.id);
  };

  return (
    <aside
      style={{
        position: "sticky",
        top: 12,
        alignSelf: "start",
        border: "1px solid #e5e5e5",
        borderRadius: 12,
        padding: 12,
        background: "white",
        height: "calc(100vh - 24px)",
        overflow: "auto",
        minWidth: 380,
      }}
    >
      <div style={{ display: "flex", gap: 10, alignItems: "center" }}>
        <h2 style={{ margin: 0, fontSize: 16, fontWeight: 700 }}>Notes</h2>

        <input
          placeholder="Filter page (e.g. 3)"
          value={pageFilter}
          onChange={(e) => setPageFilter(e.target.value)}
          style={{ padding: 8, width: 170 }}
        />
        <button
          onClick={addStandaloneNote}
          style={{
            marginLeft: "auto",
            padding: "6px 10px",
            borderRadius: 10,
            border: "1px solid #ddd",
            cursor: "pointer",
            background: "white",
          }}
        >
          + Page note
        </button>
      </div>

      {/* Selected highlight actions */}
      {selectedHighlight && (
        <div style={{ marginTop: 12, border: "1px solid #eee", borderRadius: 12, padding: 10 }}>
          <div style={{ fontSize: 12, color: "#666" }}>
            Selected Highlight • Page {selectedHighlight.pageNumber}
          </div>
          <div style={{ fontSize: 13, marginTop: 6 }}>{selectedHighlight.selectedText}</div>

          {linkedNote && (
            <div style={{ marginTop: 8, fontSize: 13, borderTop: "1px solid #f0f0f0", paddingTop: 8 }}>
              <div style={{ fontSize: 12, color: "#666" }}>Linked note</div>
              <div style={{ marginTop: 4 }}>{linkedNote.content}</div>
            </div>
          )}

          <div style={{ display: "flex", gap: 8, marginTop: 10 }}>
            <button
              onClick={() => addOrEditNoteForHighlight(selectedHighlight)}
              style={{ padding: "6px 10px", borderRadius: 10, border: "1px solid #ddd", background: "white" }}
            >
              {linkedNote ? "Edit note" : "Add note"}
            </button>
            <button
              onClick={() => deleteHighlight(selectedHighlight)}
              style={{ padding: "6px 10px", borderRadius: 10, border: "1px solid #ddd", background: "white" }}
            >
              Delete highlight
            </button>
            <button
              onClick={onClearSelection}
              style={{ marginLeft: "auto", padding: "6px 10px", borderRadius: 10, border: "1px solid #ddd", background: "white" }}
            >
              Clear
            </button>
          </div>
        </div>
      )}

      <div style={{ marginTop: 12 }}>
        <h3 style={{ fontSize: 13, marginBottom: 8 }}>Highlights</h3>
        {!highlights?.length ? (
          <div style={{ color: "#666", fontSize: 13 }}>No highlights yet. Select text on PDF.</div>
        ) : (
          <div style={{ display: "grid", gap: 10 }}>
            {highlights.map((h) => (
              <div key={h.id} style={{ border: "1px solid #eee", borderRadius: 10, padding: 10 }}>
                <div style={{ fontSize: 12, color: "#666" }}>Page {h.pageNumber}</div>
                <div style={{ fontSize: 13, marginTop: 6 }}>{h.selectedText}</div>
                <button
                  onClick={() => addOrEditNoteForHighlight(h)}
                  style={{
                    marginTop: 8,
                    padding: "6px 10px",
                    borderRadius: 10,
                    border: "1px solid #ddd",
                    cursor: "pointer",
                    background: "white",
                  }}
                >
                  + Add/Edit note
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      <div style={{ marginTop: 16 }}>
        <h3 style={{ fontSize: 13, marginBottom: 8 }}>All Notes</h3>
        {!notes?.length ? (
          <div style={{ color: "#666", fontSize: 13 }}>No notes yet.</div>
        ) : (
          <div style={{ display: "grid", gap: 10 }}>
            {notes.map((n) => (
              <div key={n.id} style={{ border: "1px solid #eee", borderRadius: 10, padding: 10 }}>
                <div style={{ fontSize: 12, color: "#666" }}>
                  Page {n.pageNumber} {n.highlightId ? "• linked" : "• page note"}
                </div>
                <div style={{ fontSize: 13, marginTop: 6 }}>{n.content}</div>
                <div style={{ display: "flex", gap: 8, marginTop: 8 }}>
                  <button
                    onClick={() => editStandaloneNote(n)}
                    style={{ padding: "6px 10px", borderRadius: 10, border: "1px solid #ddd", background: "white" }}
                  >
                    Edit
                  </button>
                  <button
                    onClick={() => deleteNote(n)}
                    style={{ padding: "6px 10px", borderRadius: 10, border: "1px solid #ddd", background: "white" }}
                  >
                    Delete
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </aside>
  );
}
