// validationUtils.ts
import type {GetStringFn} from "../types/getStringFn.ts";
import type { Control } from "react-hook-form";
export interface ValidationResult {
    isValid: boolean;
    errors: string[];
    validNumbers: string[];
}

export interface ValidationConfig {
    minRegNumberLen: number;
    maxRegNumberLen: number;
    getString: GetStringFn;
}

export const validateRegistryNumbers = (
    searchText: string,
    config: ValidationConfig
): ValidationResult => {
    const errors: string[] = [];
    const validNumbers: string[] = [];
    const { minRegNumberLen, maxRegNumberLen, getString } = config;

    if (!searchText.trim()) {
        errors.push(getString('enterAtLeastOneCode'));
        return { isValid: false, errors, validNumbers };
    }

    const lines = searchText
        .split('\n')
        .map((line: string) => line.trim())
        .filter((line: string) => line.length > 0);

    if (lines.length === 0) {
        errors.push(getString('enterAtLeastOneCode'));
        return { isValid: false, errors, validNumbers };
    }

    // Check each line for validity
    lines.forEach((line, index) => {
        // Check if line contains only numbers
        if (!/^\d+$/.test(line)) {
            errors.push(getString('lineContainsNonNumeric', {
                index: (index + 1).toString(),
                line
            }));
            return;
        }

        // Check if line length is within bounds
        if (line.length < minRegNumberLen || line.length > maxRegNumberLen) {
            errors.push(getString('lineMustBeBetweenDigits', {
                index: (index + 1).toString(),
                line,
                min: minRegNumberLen.toString(),
                max: maxRegNumberLen.toString(),
                found: line.length.toString()
            }));
            return;
        }

        validNumbers.push(line);
    });

    // Remove duplicates and sort
    const uniqueSortedNumbers = [...new Set(validNumbers)].sort();

    return {
        isValid: errors.length === 0,
        errors,
        validNumbers: uniqueSortedNumbers
    };
};

export const getTextAreaConfig = (
    name: string,
    control: Control,
    getString: GetStringFn,
    validateRegistryNumbers: (text: string, config: ValidationConfig) => ValidationResult,
    validationConfig: ValidationConfig
) => ({
    name: `${name}_search_text`,
    label: getString("inputRegistryCodes"),
    control,
    placeholder: "21461001\n34568233\n36141111", // Fixed: actual newlines instead of &#10;
    minRows: 3,
    width: "100%",
    rules: {
        required: getString('enterAtLeastOneCode'),
        validate: (value: string) => {
            if (!value?.trim()) return getString('enterAtLeastOneCode');

            const validation = validateRegistryNumbers(value, validationConfig);
            if (!validation.isValid) {
                return getString('invalidRegistryCode');
            }

            return true;
        }
    }
});