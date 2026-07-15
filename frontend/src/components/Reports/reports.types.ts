// reports.types.ts

import { z } from 'zod';

// ─── Domain types ─────────────────────────────────────────────────────────────

export interface ReportItem {
    id: number;
    status: string;
    upload_method: string;
    external_id: string;
    name: string;
    period: number;
    date: string | null;
    created: string;
    doc_source_id: number | null;
    auchan_legal_entity_id: number;
    report_code_id: number;
    date_create: string | null;
    date_mod: string | null;
    date_update: string | null;
    has_comments?: boolean;
}

// ─── Filter form values ───────────────────────────────────────────────────────

/** Subset stored in ReportsContainer.filters after a successful submit */
export type OptionalReportsFilterFormValues = {
    doc_source_id?: (string | number)[] | null;
    auchan_legal_entity_id?: string | number;
    /** Captured from the sidebar (selectedReportGroupId) on Search / Export */
    report_group_id?: number | null;
};

export type ReportOptionalFilterFormValues = OptionalReportsFilterFormValues & {
    report_name_id?: number[] | null;
    report_code_id?: number[] | null;
    periods?: PeriodRange[];
    /** String period type from the picker — mapped to a numeric API code in buildRequestBody */
    periodType?: string;
};

// ─── Zod schemas ──────────────────────────────────────────────────────────────

/**
 * Base schema — doc_source_id and auchan_legal_entity_id are REQUIRED.
 * Everything else is optional.
 */
const createReportsFilterSchema = (getString: GetStringFn) =>
    z.object({
        doc_source_id: z
            .array(z.union([z.string(), z.number()]))
            .min(1, {
                message:
                    getString('selectDocSource') || 'Оберіть джерело документа',
            })
            .nullable()
            .refine((val) => val != null && val.length > 0, {
                message:
                    getString('selectDocSource') || 'Оберіть джерело документа',
            }),
    });

export const createReportFilterSchema = (getString: GetStringFn) =>
    createReportsFilterSchema(getString).and(
        z.object({
            report_name_id: z.array(z.number()).nullable().optional(),
            report_code_id: z.array(z.number()).nullable().optional(),
            periods: z.array(z.any()).optional(),
            /** Written by MultiPeriodPickerRHF_v_4 via externalSetValue */
            periodType: z.string().optional(),
            auchan_legal_entity_id: z
                .union([z.string(), z.number()])
                .refine(
                    (val) => val !== undefined && val !== null && val !== '',
                    {
                        message:
                            getString('selectAuchanLegalEntity') ||
                            'Оберіть юридичну особу Ашан',
                    },
                ),
        }),
    );

export type ReportFilterSchemaType = ReturnType<typeof createReportFilterSchema>;
export type ReportFilterFormValues = z.infer<ReportFilterSchemaType>;

// ─── Legacy API params type (kept for any remaining GET usage) ────────────────


import type {PeriodRange} from "../MultiPeriod/types.ts";
import type {GetStringFn} from "../../types/getStringFn.ts";
