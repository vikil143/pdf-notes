import Dexie, { Table } from "dexie";

export type Book = {
  id: string;
  title: string;
  fileName: string;
  totalPages: number;
  fileBlob: Blob;
  createdAt: number;
};

export type RectPct = { x: number; y: number; w: number; h: number };

export type Highlight = {
  id: string;
  bookId: string;
  pageNumber: number;
  selectedText: string;

  rects: RectPct[];      // ✅ multi-rect
  color: string;

  createdAt: number;
  updatedAt: number;
};

export type Note = {
  id: string;
  bookId: string;
  pageNumber: number;
  highlightId?: string;
  content: string;
  createdAt: number;
  updatedAt: number;
};

class AppDB extends Dexie {
  books!: Table<Book, string>;
  highlights!: Table<Highlight, string>;
  notes!: Table<Note, string>;

  constructor() {
    super("pdf_notes_db");

    this.version(3).stores({
      books: "id, title, createdAt",
      highlights: "id, bookId, pageNumber, createdAt, updatedAt",
      notes: "id, bookId, pageNumber, highlightId, updatedAt",
    });
  }
}

export const db = new AppDB();
