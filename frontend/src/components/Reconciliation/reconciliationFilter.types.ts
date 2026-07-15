// reconciliationFilter.types.ts
//
// Shared RHF form shape + Zod schema for the reconciliation filter. The whole
// filter (selects, period dates, file) lives in ONE react-hook-form instance
// owned by ReconciliationManagement. Messages are translation KEYS (resolved
// via getString), matching the project convention.
//
// Required to run: source + discrepancy type. Period and file are OPTIONAL.
// Only constraint on the period: if both dates are set, end must not precede
// start.

import { z } from 'zod';

export interface ReconciliationFormValues {
    doc_source_id: number | null;
    discrepancy_type_id: number | null;
    from_date: string | null;
    to_date: string | null;
    file: File | null;
}

export const reconciliationFilterSchema = z
    .object({
        doc_source_id: z.number({ message: 'sourceRequired' }).int().nullable(),
        discrepancy_type_id: z
            .number({ message: 'discrepancyTypeRequired' })
            .int()
            .nullable(),
        from_date: z.string().nullable(),
        to_date: z.string().nullable(),
        file: z.instanceof(File).nullable(),
    })
    .superRefine((val, ctx) => {
        if (val.doc_source_id == null) {
            ctx.addIssue({ code: 'custom', path: ['doc_source_id'], message: 'sourceRequired' });
        }
        if (val.discrepancy_type_id == null) {
            ctx.addIssue({ code: 'custom', path: ['discrepancy_type_id'], message: 'discrepancyTypeRequired' });
        }
        // Period optional; only validate ordering when both are present.
        if (val.from_date && val.to_date) {
            const parse = (s: string): number => {
                const [d, m, y] = s.split('.').map(Number);
                return new Date(y, (m ?? 1) - 1, d ?? 1).getTime();
            };
            if (parse(val.to_date) < parse(val.from_date)) {
                ctx.addIssue({ code: 'custom', path: ['to_date'], message: 'periodEndBeforeStart' });
            }
        }
    });