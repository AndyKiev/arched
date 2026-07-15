// hooks/useDynamicExcelImport.ts
import { useState, useCallback } from 'react';
import ExcelJS from 'exceljs';
import type { ExcelData, ExcelHeaders, ExcelImportConfig } from '../types/excelTypes';

// Helper function to convert Excel cell value to a displayable string
const convertCellValue = (value: unknown): string => {
    if (value instanceof Date) {
        return value.toISOString().split('T')[0]; // Format as YYYY-MM-DD
    }
    if (value === null || value === undefined) {
        return '';
    }
    if (typeof value === 'boolean') {
        return value ? 'Yes' : 'No';
    }
    if (typeof value === 'number') {
        return value.toString();
    }
    if (typeof value === 'object') {
        return JSON.stringify(value);
    }
    return String(value);
};

export const useDynamicExcelImport = (config?: ExcelImportConfig) => {
    const [importedData, setImportedData] = useState<ExcelData>([]);
    const [headers, setHeaders] = useState<ExcelHeaders>([]);
    const [error, setError] = useState<string | null>(null);
    const [isLoading, setIsLoading] = useState<boolean>(false);

    const processExcelFile = useCallback(async (file: File): Promise<void> => {
        // Reset states
        setError(null);
        setImportedData([]);
        setHeaders([]);
        setIsLoading(true);

        return new Promise((resolve, reject) => {
            const reader = new FileReader();

            reader.onload = async (e) => {
                try {
                    const buffer = e.target?.result as ArrayBuffer;
                    const workbook = new ExcelJS.Workbook();

                    await workbook.xlsx.load(buffer);

                    const worksheet = workbook.worksheets[0];
                    if (!worksheet) {
                        throw new Error('No worksheets found in the file');
                    }

                    const headerRowIndex = config?.headerRow ?? 1;
                    const skipEmptyRows = config?.skipEmptyRows ?? true;

                    // Extract headers from the specified row
                    const headerRow = worksheet.getRow(headerRowIndex);
                    const extractedHeaders: ExcelHeaders = [];

                    headerRow.eachCell({ includeEmpty: true }, (cell, colNumber) => {
                        const headerValue = convertCellValue(cell.value);
                        // Use column letter (A, B, C) if header is empty
                        const header = headerValue || `Column_${colNumber}`;
                        extractedHeaders.push(header);
                    });

                    setHeaders(extractedHeaders);

                    // Extract data rows
                    const data: ExcelData = [];
                    // const startDataRow = headerRowIndex + 1;

                    worksheet.eachRow({ includeEmpty: !skipEmptyRows }, (row, rowNumber) => {
                        // Skip header row and any rows before start data row
                        if (rowNumber <= headerRowIndex) return;

                        const rowData: Record<string, string> = {};
                        let isEmptyRow = true;

                        row.eachCell({ includeEmpty: true }, (cell, colNumber) => {
                            const header = extractedHeaders[colNumber - 1]; // colNumber is 1-based
                            if (header) {
                                const value = convertCellValue(cell.value);
                                rowData[header] = value;
                                if (value) isEmptyRow = false;
                            }
                        });

                        // Only add non-empty rows if skipEmptyRows is true
                        if (!skipEmptyRows || !isEmptyRow) {
                            data.push(rowData);
                        }
                    });

                    setImportedData(data);
                    resolve();
                } catch (err) {
                    console.error('Error parsing Excel file:', err);
                    setError('Failed to parse the Excel file. Please check its format.');
                    reject(err);
                } finally {
                    setIsLoading(false);
                }
            };

            reader.onerror = () => {
                setError('Failed to read the file.');
                setIsLoading(false);
                reject(new Error('File reading error'));
            };

            reader.readAsArrayBuffer(file);
        });
    }, [config]);

    const resetImport = useCallback(() => {
        setImportedData([]);
        setHeaders([]);
        setError(null);
        setIsLoading(false);
    }, []);

    return {
        importedData,
        headers,
        error,
        isLoading,
        processExcelFile,
        resetImport,
    };
};