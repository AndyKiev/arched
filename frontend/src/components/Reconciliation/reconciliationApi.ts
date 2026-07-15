// reconciliationApi.ts
//
// API layer for the reconciliation feature. Mirrors the project pattern:
// a dedicated *Api.ts file that owns endpoint paths, request/response types,
// and the thin axios calls used by TanStack Query hooks.
//
// Endpoints (all under the rosters router):
//   GET  /rosters/reconciliations                         -> list (sorted desc on backend)
//   GET  /rosters/reconciliations/discrepancy-types       -> select options
//   GET  /rosters/reconciliations/{id}/details            -> detail rows for the modal
//   POST /rosters/reconciliations/run                     -> run; currently returns a list,
//                                                            later a success text message.
//                                                            We ignore the body and just
//                                                            invalidate the list query.

import { axiosInstance } from '../../api/axiosInstance.ts';

// ── Types ──────────────────────────────────────────────────────────────────

export interface ReconciliationUser {
    username: string;
    full_name: string;
    email: string;
}

export interface Reconciliation {
    id: number;
    doc_source_id: number;
    discrepancy_type_id: number;
    period_start: string; // "DD.MM.YYYY"
    period_end: string; // "DD.MM.YYYY"
    discrepancies_count: number;
    check_date: string; // "DD.MM.YYYY"
    user: ReconciliationUser;
    doc_source: { name: string };
    discrepancy_type: { name: string };
}

export interface ReconciliationDetailSource {
    name: string;
}

export interface ReconciliationDetail {
    id: number;
    reconciliation_id: number;
    doc_source_id: number;
    external_id: string;
    item_name: string;
    legal_entity_reg_number: string | null;
    legal_entity_name: string | null;
    provider_upload_date: string | null;
    doc_source: ReconciliationDetailSource;
}

export interface DiscrepancyType {
    id: number;
    name: string;
}

export interface DocSourceOption {
    id: number;
    name: string;
}

// ── Global summary ───────────────────────────────────────────────────────────
// GET /rosters/global-summary. Each section has a total plus per-provider rows;
// values are pre-formatted strings from the backend (e.g. "1267/98%").
export interface GlobalSummaryProvider {
    name: string;
    value: string;
}

export interface GlobalSummarySection {
    total_value: string;
    providers: GlobalSummaryProvider[];
}

export interface GlobalSummary {
    total_requests: GlobalSummarySection;
    matches: GlobalSummarySection;
    discrepancies: GlobalSummarySection;
}

// Payload for POST /rosters/reconciliations/run.
// Sent as multipart/form-data with two parts:
//   - request_data: a JSON string of this object
//   - file:         a single .xlsx/.xls file
// Note the date keys are from_date / to_date (backend contract), not
// period_start / period_end.
export interface RunReconciliationRequestData {
    doc_source_id: number;
    discrepancy_type_id: number;
    from_date?: string | null;
    to_date?: string | null;
}

// ── Calls ──────────────────────────────────────────────────────────────────

export const fetchReconciliations = async (): Promise<Reconciliation[]> => {
    const response = await axiosInstance.get('/rosters/reconciliations');
    return response.data ?? [];
};

export const fetchDiscrepancyTypes = async (): Promise<DiscrepancyType[]> => {
    const response = await axiosInstance.get(
        '/rosters/reconciliations/discrepancy-types'
    );
    return response.data ?? [];
};

// Doc sources for the reconciliation filter select. Uses the rosters
// doc_sources endpoint (same data the rest of the app uses); shape is
// { id, name }.
export const fetchDocSources = async (): Promise<DocSourceOption[]> => {
    const response = await axiosInstance.get('/rosters/doc_sources');
    return response.data ?? [];
};

export const fetchGlobalSummary = async (): Promise<GlobalSummary> => {
    const response = await axiosInstance.get('/rosters/global-summary');
    return response.data;
};

export const fetchReconciliationDetails = async (
    reconciliationId: number
): Promise<ReconciliationDetail[]> => {
    const response = await axiosInstance.get(
        `/rosters/reconciliations/${reconciliationId}/details`
    );
    return response.data ?? [];
};

// Sends multipart/form-data: request_data (JSON string) + file. Returns the
// created Reconciliation. Callers ignore the body and invalidate the list query.
export const runReconciliation = async (
    requestData: RunReconciliationRequestData,
    file: File | null
): Promise<Reconciliation> => {
    const formData = new FormData();
    formData.append('request_data', JSON.stringify(requestData));
    if (file) {
        formData.append('file', file);
    }

    const response = await axiosInstance.post(
        '/rosters/reconciliations/run',
        formData,
        { headers: { 'Content-Type': 'multipart/form-data' } }
    );
    return response.data;
};