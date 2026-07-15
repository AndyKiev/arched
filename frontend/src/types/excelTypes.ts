// types/excelTypes.ts

export interface ExcelImportConfig {
    headerRow?: number; // Which row contains headers (default: 1)
    skipEmptyRows?: boolean; // Whether to skip empty rows
}





export type ExcelData = Record<string, string | number>[];
export type ExcelHeaders = string[];