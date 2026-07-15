// reportsApi.ts
//
// All report data fetching. The main listing endpoint is a POST that accepts
// a structured body (doc_source_id, auchan_legal_entity_id, filters, pagination).

import { axiosInstance } from '../../api/axiosInstance.ts';
import type { ReportsResponse } from './ReportsContainer.tsx';

// ─── Request body shape ───────────────────────────────────────────────────────

export interface PeriodDate {
    start: string;
    end: string;
}

export interface ReportsSorting {
    sort_by?: string;
    sort_order?: 'asc' | 'desc';
}

export interface ReportsRequestBody {
    doc_source_id: number;
    auchan_legal_entity_id: number;
    report_code_id?: number[];
    report_name_id?: number[];
    /** Captured from the sidebar selection; nullable on the API. */
    report_group_id?: number;
    /**
     * Numeric period type code.
     * 0=monthly, 10=quarterly, 20=half-year, 25=9-months, 30=yearly
     */
    // period_type?: number;
    period_type?: number[];
    period_date?: PeriodDate[];
    pagination: {
        page: number;
        size: number;
    };
    sorting?: ReportsSorting;
}

// ─── API ──────────────────────────────────────────────────────────────────────

export const reportsApi = {
    /**
     * POST /reports
     * Returns a paginated list of reports matching the filter body.
     */
    getReports: async (
        body: ReportsRequestBody,
    ): Promise<ReportsResponse> => {
        const response = await axiosInstance.post<ReportsResponse>(
            '/reports',
            body,
        );
        return response.data;
    },
    // Add to reportsApi object:

    downloadReport: async (
        body: Omit<ReportsRequestBody, 'pagination'>,
    ): Promise<Blob> => {
        const response = await axiosInstance.post<Blob>(
            '/reports/report_download/all',
            body,
            {
                responseType: 'blob',
                headers: { 'Accept': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' },
            },
        );
        return response.data;
    },

    // Add inside the reportsApi object, after downloadReport:

    downloadReportByIds: async (ids: number[]): Promise<Blob> => {
        const response = await axiosInstance.post<Blob>(
            '/reports/report_download/ids',
            { ids },
            {
                responseType: 'blob',
                headers: { 'Accept': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' },
            },
        );
        return response.data;
    },
    /**
     * Returns the direct URL used for PDF preview (url strategy).
     */
    getPreviewUrl: (reportId: number): string => {
        return `/reports/${reportId}/preview`;
    },

    /**
     * Fetches the PDF as a Blob (blob strategy).
     */
    previewReport: async (reportId: number): Promise<Blob> => {
        const response = await axiosInstance.get(`/reports/${reportId}/preview`, {
            responseType: 'blob',
        });
        return response.data;
    },
};