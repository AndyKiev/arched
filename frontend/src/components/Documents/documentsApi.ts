// documentsApi.ts
import { axiosInstance } from '../../api/axiosInstance.ts';
import type { DocIdsRequest, OptionalDocsFilterFormValues } from './documents.types_v_3.ts';
import type { DocumentsResponse } from './DocumentsContainer.tsx';
import type { SortField, SortOrder } from './SortControl.tsx';


export interface DocType {
    id: number;
    name: string;
}

export interface GetDocumentsParams_v_3 {
    number?: string;
    direction?: string;
    date_from?: string;
    date_to?: string;
    date_created_from?: string;
    date_created_to?: string;
    doc_source_id?: string;     // comma-separated IDs
    doc_type_id?: string;       // comma-separated IDs
    supplier_id?: number[];
    site_id?: number[];
    legal_entity_id?: number[];
    amount_from?: number;
    amount_to?: number;
    limit?: number;
    offset?: number;
}

export interface GetDocumentsParams extends Omit<GetDocumentsParams_v_3, 'limit' | 'offset'> {
    /** 1-based page number (as expected by the backend) */
    page: number;
    size: number;
    name?: string;
    doc_number?: string;
    auchan_legal_entity_id?: string;
    /** Single doc group selected in the sidebar; backend param is nullable. */
    doc_group_id?: number;
    amount?: number;
    /** Field to sort by — omit to use backend default ordering. */
    sort_by?: SortField;
    /** Sort direction — only meaningful when sort_by is set. */
    sort_order?: SortOrder;
}

const PARAMS_SERIALIZER = {
    // Produces ?legal_entity_id=1&legal_entity_id=2 (no brackets)
    indexes: null as null,
};

/**
 * Serialises OptionalDocsFilterFormValues into a plain object safe to pass as
 * axios params for the report endpoint.
 * - string[] fields are joined to comma-separated strings
 * - null / undefined values are dropped
 * - auchan_legal_entity_id is coerced to string
 */
const serializeReportParams = (params: OptionalDocsFilterFormValues): Record<string, unknown> => {
    const p: Record<string, unknown> = {};

    if (params.name)              p['name']              = params.name;
    if (params.doc_number)        p['doc_number']        = params.doc_number;
    if (params.direction)         p['direction']         = params.direction;
    if (params.date_from)         p['date_from']         = params.date_from;
    if (params.date_to)           p['date_to']           = params.date_to;
    if (params.date_created_from) p['date_created_from'] = params.date_created_from;
    if (params.date_created_to)   p['date_created_to']   = params.date_created_to;
    if (params.site_id?.length)   p['site_id']           = params.site_id;
    if (params.doc_source_id?.length) {
        p['doc_source_id'] = (params.doc_source_id as (string | number)[]).map(String).join(',');
    }
    if (params.doc_type_id?.length) {
        p['doc_type_id'] = params.doc_type_id.join(',');
    }
    if (params.auchan_legal_entity_id !== undefined && params.auchan_legal_entity_id !== '') {
        p['auchan_legal_entity_id'] = String(params.auchan_legal_entity_id);
    }

    if (params.legal_entity_id?.length) p['legal_entity_id'] = params.legal_entity_id;
    if (params.supplier_id?.length)    p['supplier_id']     = params.supplier_id;
    if (params.doc_group_id != null)   p['doc_group_id']    = params.doc_group_id;

    if (params.amount      != null) p['amount']      = params.amount;
    if (params.amount_from != null) p['amount_from'] = params.amount_from;
    if (params.amount_to   != null) p['amount_to']   = params.amount_to;

    return p;
};

export const documentsApi = {

    getDocTypes: async (): Promise<DocType[]> => {
        const response = await axiosInstance.get('/rosters/doc_types');
        return response.data;
    },

    getAccessDocTypes: async (
        params: { doc_source_id?: number; doc_group_id?: number } = {},
    ): Promise<DocType[]> => {
        const query: Record<string, number> = {};
        if (params.doc_source_id != null) query.doc_source_id = params.doc_source_id;
        if (params.doc_group_id != null) query.doc_group_id = params.doc_group_id;
        const response = await axiosInstance.get('/rosters/access_doc_types', { params: query });
        return Array.isArray(response.data) ? response.data : [];
    },

    // ── New paginated endpoint ────────────────────────────────────────────────
    getDocuments: async (
        params: GetDocumentsParams,
    ): Promise<DocumentsResponse> => {
        const response = await axiosInstance.get('/documents', {
            params,
            paramsSerializer: PARAMS_SERIALIZER,
        });
        return response.data;
    },

    // ── Report by selected IDs ────────────────────────────────────────────────
    downloadReportByIds: async (ids: number[]): Promise<Blob> => {
        const response = await axiosInstance.get('/documents/report/by_ids', {
            params: { doc_ids: ids },
            paramsSerializer: PARAMS_SERIALIZER,
            responseType: 'blob',
            headers: { 'Accept': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' },
        });
        return response.data;
    },

    // ── Report endpoint ───────────────────────────────────────────────────────
    downloadReport: async (params: OptionalDocsFilterFormValues): Promise<Blob> => {
        const response = await axiosInstance.get('/documents/report/all', {
            params: serializeReportParams(params),
            paramsSerializer: PARAMS_SERIALIZER,
            responseType: 'blob',
            headers: { 'Accept': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' },
        });
        return response.data;
    },

    // ── File operations ───────────────────────────────────────────────────────
    downloadFiles: async (data: DocIdsRequest): Promise<Blob> => {
        const response = await axiosInstance.post('/documents/download', data, {
            responseType: 'blob',
            headers: { 'Content-Type': 'application/json' },
        });
        return response.data;
    },

    sendToEmail: async (data: DocIdsRequest): Promise<string> => {
        const response = await axiosInstance.post('/documents/send_letter', data, {
            headers: { 'Content-Type': 'application/json' },
        });
        return response.data;
    },

    // OPTION 1: Direct URL — pass straight to <iframe src>. No download at all.
    getPreviewUrl: (docId: number): string => {
        const baseURL = axiosInstance.defaults.baseURL || '';
        return `${baseURL}/documents/${docId}/preview`;
    },

    // ── Delete document ───────────────────────────────────────────────────────
    // Available only for documents where can_delete === true (currently those
    // coming from doc_source_id === 5 / "Завантажені").
    // TODO: remove the doc_source_id === 5 guard once a proper feature flag is available.
    deleteDocument: async (docId: number): Promise<{ detail: string }> => {
        const response = await axiosInstance.delete(`/documents/${docId}`);
        return response.data;
    },

    // OPTION 2: Blob fallback — downloads to memory only, never to disk.
    previewDocument: async (docId: number): Promise<Blob> => {
        const response = await axiosInstance.post(
            '/documents/download',
            { id: [docId], file_type: ['pdf'] },
            { responseType: 'blob', headers: { 'Content-Type': 'application/json' } },
        );
        return response.data;
    },
};