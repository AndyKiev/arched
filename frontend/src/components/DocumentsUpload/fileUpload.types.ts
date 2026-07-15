// fileUpload.types.ts
import { z } from 'zod';
import type { FileRowFormData } from "./useFileUploadStore.ts";

export const applyFormSchema = z.object({
    auchan_legal_entity_id: z
        .union([z.string(), z.number()])
        .refine((v) => v !== undefined && v !== null && v !== '', {
            message: 'Потрібно обрати юридичну особу Ашан',
        }),
    legal_entity_id: z
        .array(z.number())
        .min(1, 'Потрібно обрати як мінімум одну юридичну особу'),
    supplier_id: z.array(z.number()).optional(),
    amount: z.number().min(0, 'Сума має бути позитивною').optional(),
    direction: z
        .string({ error: 'Потрібно обрати напрямок' })
        .min(1, 'Потрібно обрати напрямок'),
});

export type ApplyFormData = z.infer<typeof applyFormSchema>;

const MANDATORY_FIELDS: Array<keyof FileRowFormData> = [
    'doc_name',
    'doc_date',
    'doc_type_id',
    'direction',
    'auchan_legal_entity_id',
    'legal_entity_id',
];

export function isMandatoryField(field: string): boolean {
    return MANDATORY_FIELDS.includes(field as keyof FileRowFormData);
}