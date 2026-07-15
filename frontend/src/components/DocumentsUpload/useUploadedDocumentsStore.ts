// useUploadedDocumentsStore.ts
import { create } from 'zustand';

interface UploadedDocument {
    id: number;
    name: string;
    number: string;
    date: string;
    amount?: number;
    doc_type_id: number;
    direction: string;
    auchan_legal_entity_id: number;
    status: string;
    created: string;
    fileName: string;
}

interface UploadedDocumentsState {
    uploadedDocuments: UploadedDocument[];
    addUploadedDocument: (doc: UploadedDocument) => void;
    addUploadedDocuments: (docs: UploadedDocument[]) => void;
    clearUploadedDocuments: () => void;
    removeUploadedDocument: (id: number) => void;
}

export const useUploadedDocumentsStore = create<UploadedDocumentsState>((set) => ({
    uploadedDocuments: [],

    addUploadedDocument: (doc) =>
        set((state) => ({
            uploadedDocuments: [doc, ...state.uploadedDocuments]
        })),

    addUploadedDocuments: (docs) =>
        set((state) => ({
            uploadedDocuments: [...docs, ...state.uploadedDocuments]
        })),

    clearUploadedDocuments: () =>
        set({ uploadedDocuments: [] }),

    removeUploadedDocument: (id) =>
        set((state) => ({
            uploadedDocuments: state.uploadedDocuments.filter(doc => doc.id !== id)
        }))
}));