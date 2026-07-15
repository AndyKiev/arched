
import React from 'react';
import {
    Paper,
    Alert,
    Chip,
    Card,
    CardContent,
    Table,
    TableBody,
    TableCell,
    TableContainer,
    TableHead,
    TableRow,
    Typography,
    Box,
} from '@mui/material';
import { useDynamicExcelImport } from '../hooks/useDynamicExcelImport';
import { ExcelUploadButton } from './ExcelUploadButton';

const DynamicExcelImportDemo: React.FC = () => {
    const {
        importedData,
        headers,
        error,
        isLoading,
        processExcelFile,
        resetImport,
    } = useDynamicExcelImport({
        headerRow: 1, // Optional: specify which row contains headers
        skipEmptyRows: true, // Optional: skip empty rows
    });

    const handleFileSelect = async (file: File) => {
        try {
            await processExcelFile(file);
        } catch (err) {
            console.error('Import failed:', err);
        }
    };

    return (
        <div className="p-6 max-w-6xl mx-auto">
            <Typography variant="h4" className="mb-6 text-gray-800">
                Dynamic Excel Import
            </Typography>

            <Card variant="outlined" className="mb-6 shadow-sm">
                <CardContent className="p-6">
                    <div className="flex items-center gap-4 mb-4">
                        <ExcelUploadButton
                            onFileSelect={handleFileSelect}
                            isLoading={isLoading}
                        />

                        {importedData.length > 0 && (
                            <Chip
                                label={`${importedData.length} records, ${headers.length} columns`}
                                color="success"
                                variant="outlined"
                                className="border-green-500 text-green-700"
                            />
                        )}
                    </div>

                    {error && (
                        <Alert severity="error" className="mt-4 bg-red-50 border border-red-200">
                            {error}
                        </Alert>
                    )}
                </CardContent>
            </Card>

            {/* Display imported data */}
            {importedData.length > 0 && (
                <div className="space-y-6">
                    <Box className="flex justify-between items-center">
                        <Typography variant="h6" className="text-gray-700">
                            Imported Data ({importedData.length} rows × {headers.length} columns)
                        </Typography>
                        <button
                            onClick={resetImport}
                            className="text-blue-600 hover:text-blue-800 text-sm font-medium underline"
                        >
                            Clear Data
                        </button>
                    </Box>

                    <TableContainer
                        component={Paper}
                        className="shadow-md border border-gray-200 rounded-lg overflow-auto max-h-96"
                    >
                        <Table className="min-w-full" stickyHeader>
                            <TableHead className="bg-gray-50">
                                <TableRow>
                                    {headers.map((header, index) => (
                                        <TableCell
                                            key={index}
                                            className="font-semibold text-gray-700 py-3 px-4 border-b whitespace-nowrap"
                                        >
                                            {header}
                                        </TableCell>
                                    ))}
                                </TableRow>
                            </TableHead>
                            <TableBody>
                                {importedData.map((row, rowIndex) => (
                                    <TableRow
                                        key={rowIndex}
                                        className="hover:bg-gray-50 transition-colors even:bg-gray-50/50"
                                    >
                                        {headers.map((header, colIndex) => (
                                            <TableCell
                                                key={colIndex}
                                                className="py-3 px-4 border-b text-gray-800 whitespace-nowrap"
                                            >
                                                {row[header] || '-'}
                                            </TableCell>
                                        ))}
                                    </TableRow>
                                ))}
                            </TableBody>
                        </Table>
                    </TableContainer>

                    {/* Data Preview */}
                    <Card className="bg-blue-50 border border-blue-200">
                        <CardContent className="p-4">
                            <Typography variant="body2" className="text-blue-800 mb-2">
                                Data Structure Preview:
                            </Typography>
                            <pre className="text-xs bg-white p-2 rounded border overflow-auto max-h-32">
                {JSON.stringify({
                    headers,
                    rowCount: importedData.length,
                    sampleRow: importedData[0] || {}
                }, null, 2)}
              </pre>
                        </CardContent>
                    </Card>
                </div>
            )}
        </div>
    );
};

export default DynamicExcelImportDemo;