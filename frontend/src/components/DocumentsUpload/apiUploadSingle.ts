// apiUploadSingle.ts
import type { FileRowFormData } from './useFileUploadStore';
import { axiosInstance } from "../../api/axiosInstance.ts";

// ─── Only the fields actually sent to the backend ────────────────────────────
// Using Pick keeps callers from having to supply display-only name fields
// (auchan_legal_entity_name, legal_entity_names, supplier_names) that are
// stored in the Zustand row for UI purposes but never sent to the API.
type UploadMeta = Pick<
    FileRowFormData,
    | 'auchan_legal_entity_id'
    | 'legal_entity_id'
    | 'supplier_id'
    | 'doc_name'
    | 'doc_type_id'
    | 'doc_number'
    | 'doc_date'
    | 'direction'
    | 'amount'
>;

interface DocumentUploadMetadata {
    auchan_legal_entity_id: string | number | undefined;
    legal_entity_id: number[];
    supplier_id: number[];
    name: string;
    doc_type_id: string | undefined;
    doc_number: string;
    date: string | undefined;       // DD.MM.YYYY
    direction: string | undefined;
    amount: number | undefined;
}

export interface UploadResponse {
    status: number;
    statusText: string;
    data: {
        auchan_legal_entity_id: number;
        doc_type_id: number;
        direction: string;
        number: string;
        name: string;
        date: string;
        status: string;
        upload_method: string;
        date_created: string;
        doc_source_id: number;
        external_id: string;
        legal_entities: Array<Record<string, unknown>>;
        id: number;
        created: string;
    };
    headers: Record<string, string | number | boolean | string[] | undefined>;
}

export const apiUploadSingle = async (
    file: File,
    rowId: string,
    meta: UploadMeta,
): Promise<UploadResponse> => {

    const metadata: DocumentUploadMetadata = {
        auchan_legal_entity_id: meta.auchan_legal_entity_id,
        legal_entity_id:        meta.legal_entity_id,
        supplier_id:            meta.supplier_id,
        name:                   meta.doc_name,
        doc_type_id:            meta.doc_type_id,
        doc_number:             meta.doc_number,
        date:                   meta.doc_date,
        amount:                 meta.amount,
        direction:              meta.direction,
    };

    console.log('[upload] file:', file.name, '| metadata:', JSON.stringify(metadata, null, 2));

    const fd = new FormData();
    fd.append('file', file);
    fd.append('metadata', JSON.stringify(metadata));

    const response = await axiosInstance.post('/documents/upload', fd, {
        headers: { 'Content-Type': 'multipart/form-data' },
    });

    console.log('[upload] response:', {
        status: response.status,
        statusText: response.statusText,
        data: response.data,
        headers: response.headers,
    });

    const headersRecord: Record<string, string> = {};
    Object.entries(response.headers).forEach(([key, value]) => {
        if (value !== undefined && value !== null) {
            headersRecord[key] = String(value);
        }
    });

    return {
        status: response.status,
        statusText: response.statusText,
        data: response.data,
        headers: headersRecord,
    };
};