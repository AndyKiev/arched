// useFileUploadStore.ts
// Zustand store for FileAndDataUploadContainer
//
// Persistence note:
//   File objects cannot be serialised → they live in memory only.
//   Everything else (form data, row state, selection) survives navigation
//   as long as the React tree stays mounted.

import { create } from 'zustand';
import { v4 } from 'uuid';
// ─── Constants ────────────────────────────────────────────────────────────────

export const MAX_UPLOAD_FILES = 10;

// ─── Domain types ─────────────────────────────────────────────────────────────

export type UploadStatus = 'pending' | 'uploading' | 'uploaded' | 'error';

/** Per-file metadata + the form data attached to this specific file */
export interface FileRow {
    /** Stable client-side id (crypto.randomUUID) */
    id: string;
    /** Original File object – in-memory only */
    file: File;
    fileName: string;
    fileSize: number;
    fileType: string;
    direction: string | undefined;          // "in" | "out" | "internal"
    direction_label: string | undefined;    // localised label shown in grid
    auchan_legal_entity_id: string | number | undefined;
    /** Resolved display name for the auchan legal entity */
    auchan_legal_entity_name: string | undefined;
    legal_entity_id: number[];
    /** Comma-separated resolved names for all legal entities */
    legal_entity_names: string | undefined;
    supplier_id: number[];
    /** Comma-separated resolved names for all suppliers */
    supplier_names: string | undefined;
    doc_name: string;                          // derived from filename, editable
    doc_number: string;                        // text cell editor
    doc_date: string | undefined;              // date cell editor  (DD.MM.YYYY)
    doc_type_id: string | undefined;           // select cell editor
    amount: number | undefined;                // optional number cell editor

    // ── Row lifecycle ────────────────────────────────────────────────────────
    status: UploadStatus;
    errorMessage?: string;
}

/**
 * The subset of FileRow that carries user-entered data.
 * Excludes structural / lifecycle fields.
 */
export type FileRowFormData = Omit<
    FileRow,
    'id' | 'file' | 'fileName' | 'fileSize' | 'fileType' | 'status' | 'errorMessage'
>;

// ─── Default empty form values ────────────────────────────────────────────────

const emptyFormData: FileRowFormData = {
    auchan_legal_entity_id: undefined,
    auchan_legal_entity_name: undefined,
    legal_entity_id: [],
    legal_entity_names: undefined,
    supplier_id: [],
    supplier_names: undefined,
    doc_name: '',
    doc_type_id: undefined,
    doc_number: '',
    direction: undefined,
    direction_label: undefined,
    doc_date: undefined,
    amount: undefined,
};

// ─── Helpers ──────────────────────────────────────────────────────────────────

/** Strip the extension from a filename: "invoice_01.pdf" → "invoice_01" */
function fileNameWithoutExtension(fileName: string): string {
    const lastDot = fileName.lastIndexOf('.');
    return lastDot > 0 ? fileName.slice(0, lastDot) : fileName;
}

// ─── Return type for addFiles ─────────────────────────────────────────────────

interface AddFilesResult {
    /** Number of files successfully added */
    added: number;
    /** Number of files rejected (due to limit) */
    rejected: number;
}

// ─── Store interface ──────────────────────────────────────────────────────────

interface FileUploadState {
    rows: FileRow[];
    selectedIds: Set<string>;

    // ── File management ──
    /** Add files to the store. Returns count of added vs rejected files. */
    addFiles: (files: File[]) => AddFilesResult;
    removeFile: (id: string) => void;
    /** Wipe everything – called after the whole upload batch finishes */
    clearAll: () => void;
    /** Get number of remaining slots before hitting MAX_UPLOAD_FILES */
    getRemainingSlots: () => number;

    // ── Selection ──
    toggleSelect: (id: string) => void;
    selectAll: () => void;
    deselectAll: () => void;
    setSelectedIds: (ids: Set<string>) => void;

    // ── Data ──
    /** Stamp a partial form payload onto every currently-selected row */
    applyFormDataToSelected: (data: Partial<FileRowFormData>) => void;
    /** Patch a single field on a single row (inline DataGrid edits) */
    updateRowField: <K extends keyof FileRowFormData>(
        id: string,
        field: K,
        value: FileRowFormData[K]
    ) => void;

    // ── Upload lifecycle ──
    setRowStatus: (id: string, status: UploadStatus, errorMessage?: string) => void;
}


// ─── Store ────────────────────────────────────────────────────────────────────

export const useFileUploadStore = create<FileUploadState>((set, get) => ({
    rows: [],
    selectedIds: new Set(),

    // ── File management ──────────────────────────────────────────────────────

    addFiles: (files) => {
        const currentCount = get().rows.length;
        const availableSlots = MAX_UPLOAD_FILES - currentCount;

        // No slots available — reject all files
        if (availableSlots <= 0) {
            return { added: 0, rejected: files.length };
        }

        // Take only what fits within the limit
        const filesToAdd = files.slice(0, availableSlots);
        const rejectedCount = files.length - filesToAdd.length;

        const newRows: FileRow[] = filesToAdd.map((file) => ({
            id: v4(),
            file,
            fileName: file.name,
            fileSize: file.size,
            fileType: file.type,
            ...emptyFormData,
            // Pre-fill doc_name from the filename (without extension)
            doc_name: fileNameWithoutExtension(file.name),
            status: 'pending',
        }));

        set((s) => ({ rows: [...s.rows, ...newRows] }));

        return {
            added: filesToAdd.length,
            rejected: rejectedCount,
        };
    },

    removeFile: (id) =>
        set((s) => ({
            rows: s.rows.filter((r) => r.id !== id),
            selectedIds: new Set([...s.selectedIds].filter((sid) => sid !== id)),
        })),

    clearAll: () => set({ rows: [], selectedIds: new Set() }),

    getRemainingSlots: () => {
        return MAX_UPLOAD_FILES - get().rows.length;
    },

    // ── Selection ────────────────────────────────────────────────────────────

    toggleSelect: (id) =>
        set((s) => {
            const next = new Set(s.selectedIds);
            if (next.has(id)) {
                next.delete(id);
            } else {
                next.add(id);
            }
            return { selectedIds: next };
        }),

    selectAll: () =>
        set((s) => ({ selectedIds: new Set(s.rows.map((r) => r.id)) })),

    deselectAll: () => set({ selectedIds: new Set() }),

    setSelectedIds: (ids) => set({ selectedIds: ids }),

    // ── Data ─────────────────────────────────────────────────────────────────

    applyFormDataToSelected: (data) =>
        set((s) => ({
            rows: s.rows.map((row) =>
                s.selectedIds.has(row.id) ? { ...row, ...data } : row
            ),
        })),

    updateRowField: (id, field, value) =>
        set((s) => ({
            rows: s.rows.map((row) =>
                row.id === id ? { ...row, [field]: value } : row
            ),
        })),

    // ── Upload lifecycle ─────────────────────────────────────────────────────

    setRowStatus: (id, status, errorMessage) =>
        set((s) => ({
            rows: s.rows.map((row) =>
                row.id === id ? { ...row, status, errorMessage } : row
            ),
        })),
}));
