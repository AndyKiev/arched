// supplierValidationUtils.ts
import type { Control } from "react-hook-form";
import type {GetStringFn} from "../types/getStringFn.ts";

export interface SupplierCodeValidationResult {
    isValid: boolean;
    errors: string[];
    validCodes: string[];
}

export interface SupplierCodeValidationConfig {
    minCodeLen: number;
    maxCodeLen: number;
    getString: GetStringFn;
}

export const validateSupplierCodes = (
    searchText: string,
    config: SupplierCodeValidationConfig
): SupplierCodeValidationResult => {
    const errors: string[] = [];
    const validCodes: string[] = [];
    const { minCodeLen, maxCodeLen, getString } = config;

    if (!searchText.trim()) {
        errors.push(getString('enterAtLeastOneCode'));
        return { isValid: false, errors, validCodes };
    }

    const lines = searchText
        .split('\n')
        .map((line: string) => line.trim())
        .filter((line: string) => line.length > 0);

    if (lines.length === 0) {
        errors.push(getString('enterAtLeastOneCode'));
        return { isValid: false, errors, validCodes };
    }

    // Check each line for validity
    lines.forEach((line) => {
        // Check if line is a valid number (can be positive integer)
        if (!/^\d+$/.test(line)) {
            errors.push(getString('invalidSupplierCode', {
                code: line
            }));
            return;
        }

        // Check if number is positive
        const numValue = parseInt(line, 10);
        if (numValue <= 0) {
            errors.push(getString('supplierCodeTooSmall', {
                code: line
            }));
            return;
        }

        // Check if line length is within bounds
        if (line.length < minCodeLen) {
            errors.push(getString('supplierCodeTooShort', {
                code: line
            }));
            return;
        }

        if (line.length > maxCodeLen) {
            errors.push(getString('supplierCodeTooLong', {
                code: line
            }));
            return;
        }

        validCodes.push(line);
    });

    // Check for duplicates
    const uniqueCodes = new Set(validCodes);
    if (uniqueCodes.size !== validCodes.length) {
        errors.push(getString('duplicateCodesFound'));
        return {
            isValid: false,
            errors,
            validCodes: []
        };
    }

    // Sort and return unique codes
    const sortedUniqueCodes = [...uniqueCodes].sort((a, b) => parseInt(a, 10) - parseInt(b, 10));

    return {
        isValid: errors.length === 0,
        errors,
        validCodes: sortedUniqueCodes
    };
};

export const getSupplierCodeTextAreaConfig = (
    name: string,
    control: Control,
    getString: GetStringFn,
    validateSupplierCodes: (text: string, config: SupplierCodeValidationConfig) => SupplierCodeValidationResult,
    validationConfig: SupplierCodeValidationConfig
) => ({
    name: `${name}_search_text`,
    label: getString("enterSupplierCodes"),
    control,
    placeholder: getString("supplierCodesPlaceholder"),
    minRows: 3,
    width: "100%",
    rules: {
        required: getString('enterAtLeastOneCode'),
        validate: (value: string) => {
            if (!value?.trim()) return getString('enterAtLeastOneCode');

            const validation = validateSupplierCodes(value, validationConfig);
            if (!validation.isValid) {
                return getString('invalidSupplierCodes');
            }

            return true;
        }
    }
});

export const getSupplierNameTextAreaConfig = (
    name: string,
    control: Control,
    getString: GetStringFn,
) => ({
    name: `${name}_search_text`,
    label: getString("enterSupplierName"),
    control,
    placeholder: getString("supplierNamePlaceholder"),
    minRows: 3,
    width: "100%",
    rules: {
        required: getString('enterSupplierNameForSearch'),
        validate: (value: string) => {
            if (!value?.trim()) return getString('enterSupplierNameForSearch');
            return true;
        }
    }
});