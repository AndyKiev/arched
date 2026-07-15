// components/DocTypes/docTypesApi.ts
//
// API layer for the standalone Doc Types feature. Mirrors the project pattern:
// a dedicated *Api.ts file that owns endpoint paths, request/response types and
// the thin axios calls used by TanStack Query hooks.
//
// Endpoints (rosters router):
//   GET    /rosters/doc_types              -> list[DocTypeLargeRead] (nested children)
//   POST   /rosters/doc_types              -> create a parent doc type -> DocTypeRead
//   PATCH  /rosters/doc_types              -> partial update (doc_type_id query param)
//   DELETE /rosters/doc_types              -> delete parent (doc_type_id query param)
//   POST   /rosters/doc_types_by_sources   -> create a child link, returns DocTypesBySourceRead
//   PATCH  /rosters/doc_types_by_sources   -> partial update child (doc_types_by_source_id)
//   DELETE /rosters/doc_types_by_sources/  -> delete child (trailing slash — see note)

import { axiosInstance } from '../../api/axiosInstance.ts';

// ── Types (match backend schemas.rosters) ───────────────────────────────────

export type Direction = 'in' | 'out' | 'both';

export interface DocSourceMini {
    id: number;
    name: string;
    has_owner?: boolean;
}

export interface DocTypeMini {
    id: number;
    name: string;
    description: string | null;
}

// DocTypesBySourceRead
export interface DocTypeBySource {
    id: number;
    external_code: string | null;
    external_name: string | null;
    external_status: string | null;
    direction: string | null;
    activated: boolean | null;
    doc_source_id: number;
    doc_type_id: number;
    doc_source?: DocSourceMini | null;
    doc_type?: DocTypeMini | null;
}

// DocTypeLargeRead
export interface DocTypeLarge {
    id: number;
    name: string;
    description: string | null;
    doc_types_by_source: DocTypeBySource[] | null;
}

// DocTypeCreate
export interface CreateDocTypePayload {
    name: string;
    description?: string | null;
}

// DocTypeUpdatePartial — both fields optional; name stays required at the DB
// level but the PATCH schema allows sending description alone.
export interface UpdateDocTypePayload {
    name?: string;
    description?: string | null;
}

// DocTypesBySourceCreate
export interface CreateDocTypeBySourcePayload {
    doc_type_id: number;
    doc_source_id: number;
    direction: Direction;
    external_code?: string | null;
    external_name?: string | null;
    external_status?: string | null;
    activated?: boolean;
}

// DocTypesBySourceUpdatePartial — the ONLY fields the PATCH route accepts.
export interface UpdateDocTypeBySourcePayload {
    external_code?: string | null;
    external_status?: string | null;
    direction?: Direction | null;
    activated?: boolean | null;
}

// Shared query key so every modal / delete mutation can invalidate the list the
// management component reads.
export const DOC_TYPES_QUERY_KEY = ['rosters', 'doc_types', 'large'] as const;

// ── Calls: DocType (parent) ──────────────────────────────────────────────────

export const fetchDocTypesLarge = async (): Promise<DocTypeLarge[]> => {
    const res = await axiosInstance.get('/rosters/doc_types');
    return res.data ?? [];
};

export const createDocType = async (
    payload: CreateDocTypePayload,
): Promise<DocTypeMini> => {
    const res = await axiosInstance.post('/rosters/doc_types', payload);
    return res.data;
};

// PATCH /rosters/doc_types (NO trailing slash). id goes in the query param the
// get_doc_type_by_id dependency expects (doc_type_id).
export const updateDocType = async (
    id: number,
    payload: UpdateDocTypePayload,
): Promise<DocTypeMini> => {
    const res = await axiosInstance.patch('/rosters/doc_types', payload, {
        params: { doc_type_id: id },
    });
    return res.data;
};

// DELETE /rosters/doc_types (NO trailing slash — unlike doc_types_by_sources/).
// The doc_types route is registered without a trailing slash, so adding one here
// would cause the 307 redirect that drops the query param. id -> doc_type_id.
export const deleteDocType = async (id: number): Promise<void> => {
    await axiosInstance.delete('/rosters/doc_types', {
        params: { doc_type_id: id },
    });
};

// ── Calls: DocTypesBySource (child link) ─────────────────────────────────────

export const createDocTypeBySource = async (
    payload: CreateDocTypeBySourcePayload,
): Promise<DocTypeBySource> => {
    const res = await axiosInstance.post('/rosters/doc_types_by_sources', payload);
    return res.data;
};

// PATCH route is /doc_types_by_sources (NO trailing slash, unlike DELETE). Only
// external_code / external_status / direction / activated are accepted
// (DocTypesBySourceUpdatePartial). id goes in the query param the
// get_doc_types_by_source_by_id dependency expects.
export const updateDocTypeBySource = async (
    id: number,
    payload: UpdateDocTypeBySourcePayload,
): Promise<DocTypeBySource> => {
    const res = await axiosInstance.patch('/rosters/doc_types_by_sources', payload, {
        params: { doc_types_by_source_id: id },
    });
    return res.data;
};

// Matches the backend route DELETE /rosters/doc_types_by_sources/ (note the
// trailing slash — omitting it triggers a 307 redirect that drops the query
// param). The id is sent as `doc_types_by_source_id`, the name the
// get_doc_types_by_source_by_id dependency expects.
export const deleteDocTypeBySource = async (id: number): Promise<void> => {
    await axiosInstance.delete('/rosters/doc_types_by_sources/', {
        params: { doc_types_by_source_id: id },
    });
};

// Pulls the most useful human-readable message out of an axios/FastAPI error.
// FastAPI returns { detail: string } for HTTPException and
// { detail: [{ msg, loc, ... }] } for validation errors.
export const extractApiError = (error: unknown): string => {
    const e = error as {
        response?: { data?: { detail?: unknown } };
        message?: string;
    };
    const detail = e?.response?.data?.detail;
    if (typeof detail === 'string') return detail;
    if (Array.isArray(detail)) {
        return detail
            .map((d) =>
                d && typeof d === 'object' && 'msg' in d
                    ? String((d as { msg: unknown }).msg)
                    : String(d),
            )
            .join('; ');
    }
    return e?.message ?? 'Unknown error';
};