// items.types_v_3.ts (updated)
import { z } from 'zod';
import dayjs from 'dayjs';
import isSameOrAfter from 'dayjs/plugin/isSameOrAfter';
import { DATE_FORMAT } from "../../utils/enum.ts";
import type {GetStringFn} from "../../types/getStringFn.ts";

// Extend dayjs with the plugin
dayjs.extend(isSameOrAfter);

// ===== NEW FILE TYPE RELATED TYPES =====
export type FileType = 'pdf' | 'zip';

// File type enum values as const array
const FileTypeEnum = {
    PDF: 'pdf' as const,
    ZIP: 'zip' as const,
} as const;

export const ALL_FILE_TYPES: FileType[] = [FileTypeEnum.PDF, FileTypeEnum.ZIP];

// Download request body interface with file_type
export interface DocIdsRequest {
    id: number[];
    file_type: FileType[];  // NEW: Added file_type array
}

// ===== EXISTING TYPES =====
// Rename the interface to avoid conflict with global Document type
export interface DocumentItem {
    id: number;
    name: string;
    number: string;
    status: string;
    upload_method: string;
    direction: string;
    external_id: string;
    doc_number: string | null;
    date: string | null;
    date_created: string | null;
    file_path: string | null;
    created: string;
    auchan_legal_entity: {
        id: number;
        name: string;
        reg_number: string;
    } | null;
    doc_legal_entities: Array<{
        legal_entity: {
            id: number;
            name: string;
            reg_number: string;
        };
    }>;
    doc_addition: {
        status: string | null;
        type: string | null;
        amount: number | null;
        date_delivered: string | null;
        date_finished: string | null;
    } | null;
    doc_sources: {
        id: number;
        name: string;
    } | null;
    doc_type: {
        id: number;
        name: string;
    } | null;
    legal_entities_text: string;
    legal_entity_reg_number: string;
    site_info?: string;
    has_comments?: boolean;
    /** Present only when doc_source_id === 5 (Завантажені). TODO: replace with a feature-flag check once the flag is available. */
    uploaded_by?: {
        username: string;
        full_name: string;
        email: string;
    } | null;
    /** Present only when doc_source_id === 5. True = current user may delete this document. */
    can_delete?: boolean;
}
export type OptionalDocsFilterFormValues = {
    name?: string;
    number?: string;
    doc_number?: string;
    direction?: '' | 'in' | 'out' | 'internal';
    date_from?: string;
    date_to?: string;
    date_created_from?: string;
    date_created_to?: string;
    doc_source_id?: (string | number)[] | null;
    doc_type_id?: string[];
    auchan_legal_entity_id?: string | number;
    legal_entity_id?: number[];
    supplier_id?: number[];  // CHANGED: renamed from suppliers to supplier_id
    amount?: number;
    amount_from?: number;
    amount_to?: number;
    site_id?: number[];
    /** Captured from the sidebar (selectedDocGroupId) on Search / Export */
    doc_group_id?: number | null;
};

// Factory function to create FilterSchema with localized messages
export const createDocsFilterSchema = (getString: GetStringFn) => {
    return z.object({
        name: z.string().optional(),
        number: z.string().optional(),
        doc_number: z.string().optional(),
        direction: z.enum(['in', 'out', 'internal', '']).optional(),
        date_from: z.string()
            .optional()
            .nullable()
            .refine((val) => !val || val === '' || dayjs(val, DATE_FORMAT).isValid(), {
                message: getString('invalidDateFormat') || "Невірний формат дати, використовуйте формат: " + DATE_FORMAT.toString()
            }),
        date_to: z.string()
            .optional()
            .nullable()
            .refine((val) => !val || val === '' || dayjs(val, DATE_FORMAT).isValid(), {
                message: getString('invalidDateFormat') || "Невірний формат дати, використовуйте формат: " + DATE_FORMAT.toString()
            }),
        date_created_from: z.string()
            .optional()
            .nullable()
            .refine((val) => !val || val === '' || dayjs(val, DATE_FORMAT).isValid(), {
                message: getString('invalidDateFormat') || "Невірний формат дати, використовуйте формат: " + DATE_FORMAT.toString()
            }),
        date_created_to: z.string()
            .optional()
            .nullable()
            .refine((val) => !val || val === '' || dayjs(val, DATE_FORMAT).isValid(), {
                message: getString('invalidDateFormat') || "Невірний формат дати, використовуйте формат: " + DATE_FORMAT.toString()
            }),
        doc_source_id: z.array(z.union([z.string(), z.number()])).optional().nullable(),
        doc_type_id: z.array(z.string()).optional(),
        auchan_legal_entity_id: z.union([
            z.string(),
            z.number()
        ]).refine((val) => val !== undefined && val !== null && val !== '', {
            message: getString('selectAuchanLegalEntity') || "потрібно обрати юридичну особу Ашан"
        }),
        legal_entity_id: z.array(z.number()).optional(),
        supplier_id: z.array(z.number()).optional(),
        site_id: z.array(z.number()).optional(),
        amount: z.number().optional().nullable(),
        amount_from: z.number().optional().nullable(),
        amount_to: z.number().optional().nullable(),
    }).refine((data) => {
        if (data.date_from && data.date_to) {
            const from = dayjs(data.date_from, DATE_FORMAT);
            const to = dayjs(data.date_to, DATE_FORMAT);
            if (from.isValid() && to.isValid()) {
                return to.isSame(from) || to.isAfter(from);
            }
        }
        return true;
    }, {
        message: getString('endDateMustBeAfterStart') || "Кінцева дата має дорівнювати або бути після дати початку",
        path: ["date_to"]
    }).refine((data) => {
        if (data.date_created_from && data.date_created_to) {
            const from = dayjs(data.date_created_from, DATE_FORMAT);
            const to = dayjs(data.date_created_to, DATE_FORMAT);
            if (from.isValid() && to.isValid()) {
                return to.isSame(from) || to.isAfter(from);
            }
        }
        return true;
    }, {
        message: getString('endDateMustBeAfterStart') || "Кінцева дата має дорівнювати або бути після дати початку",
        path: ["date_created_to"]
    }).refine((data) => {
        // Validate that amount_to >= amount_from when both are provided
        if (data.amount_from !== undefined && data.amount_from !== null &&
            data.amount_to !== undefined && data.amount_to !== null) {
            return data.amount_to >= data.amount_from;
        }
        return true;
    }, {
        message: getString('endAmountMustBeGreaterOrEqual') || "Кінцева сума має бути більшою або дорівнювати початковій сумі",
        path: ["amount_to"]
    }).refine((data) => {
        // Validate that if amount_from is provided, amount_to must also be provided
        if ((data.amount_from !== undefined && data.amount_from !== null) &&
            (data.amount_to === undefined || data.amount_to === null)) {
            return false;
        }
        return true;
    }, {
        message: getString('provideEndAmount') || "Потрібно вказати кінцеву суму діапазону",
        path: ["amount_to"]
    }).refine((data) => {
        // Validate that if amount_to is provided, amount_from must also be provided
        if ((data.amount_to !== undefined && data.amount_to !== null) &&
            (data.amount_from === undefined || data.amount_from === null)) {
            return false;
        }
        return true;
    }, {
        message: getString('provideStartAmount') || "Потрібно вказати початкову суму діапазону",
        path: ["amount_from"]
    });
};

// Export the type for the schema
export type FilterSchemaType_v_3 = ReturnType<typeof createDocsFilterSchema>;

export type FilterFormValues_v_3 = z.infer<FilterSchemaType_v_3>;
//
// export interface DocumentsTableProps {
//     items: DocumentItem[];
//     selectedRows: number[];
//     onSelectRow: (id: number) => void;
//     onSelectAll: () => void;
//     isLoading: boolean;
//     error: Error | null;
//     page: number;
//     rowsPerPage: number;
//     totalCount: number;
//     onPageChange: (event: unknown, newPage: number) => void;
//     onRowsPerPageChange: (event: React.ChangeEvent<HTMLInputElement>) => void;
// }


export interface SelectionActionsProps {
    selectedRows: number[];
    documents: DocumentItem[];
    onClearSelection: () => void;
    filters?: OptionalDocsFilterFormValues; // Add this line
}