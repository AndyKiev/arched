// fileUploadValidation.ts
import type { FileRow } from './useFileUploadStore.ts';

export interface ValidationError {
    rowId: string;
    fileName: string;
    errors: string[];  // These will now be translation keys
}

/**
 * Validates a single row before upload.
 * Returns array of error message translation keys, empty if valid.
 */
function validateRow(row: FileRow): string[] {
    const errors: string[] = [];

    // Check doc_name is not nullish/empty
    if (!row.doc_name || row.doc_name.trim() === '') {
        errors.push('documentNameRequired');
    }

    if (!row.doc_date || row.doc_date.trim() === '') {
        errors.push('documentDateRequired');
    }

    if (!row.doc_type_id || row.doc_type_id === "0") {
        errors.push('documentTypeRequired');
    }


    if (!row.direction) {
        errors.push('directionRequired');
    }
    // Check auchan_legal_entity_id has a numeric value
    if (
        row.auchan_legal_entity_id === undefined ||
        row.auchan_legal_entity_id === null ||
        row.auchan_legal_entity_id === '' ||
        (typeof row.auchan_legal_entity_id === 'string' && isNaN(Number(row.auchan_legal_entity_id)))
    ) {
        errors.push('auchanLegalEntityRequired');
    }

    // Check legal_entity_id is an array with at least one element
    if (!Array.isArray(row.legal_entity_id) || row.legal_entity_id.length === 0) {
        errors.push('legalEntityRequired');
    }

    return errors;
}

/**
 * Validates all rows that are pending or in error state.
 * Returns:
 *   - validRows: rows that pass validation (can be uploaded)
 *   - validationErrors: rows with validation errors + specific message keys
 */
export function validateRowsBeforeUpload(rows: FileRow[]): {
    validRows: FileRow[];
    validationErrors: ValidationError[];
} {
    const validRows: FileRow[] = [];
    const validationErrors: ValidationError[] = [];

    // Only validate rows that are pending or in error state
    const rowsToValidate = rows.filter(r => r.status === 'pending' || r.status === 'error');

    for (const row of rowsToValidate) {
        const errors = validateRow(row);

        if (errors.length > 0) {
            validationErrors.push({
                rowId: row.id,
                fileName: row.fileName,
                errors,
            });
        } else {
            validRows.push(row);
        }
    }

    return { validRows, validationErrors };
}