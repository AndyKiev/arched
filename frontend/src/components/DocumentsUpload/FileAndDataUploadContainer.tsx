// FileAndDataUploadContainer.tsx
//
// Layout order:
//   1. FileDropZone        — drop / browse files
//   2. ApplyFormPanel      — form fields (no buttons inside)
//   3. ActionBar           — Apply | Cancel | Upload (unified button row)
//   4. FilesDataGrid       — editable file rows
//   5. UploadedDocumentsGrid — successfully uploaded docs

import { useRef, useState } from 'react';
import {
    Box,
    Button,
    CircularProgress,
    Divider,
    LinearProgress,
    Paper,
    Stack,
    Tooltip,
    Typography,
} from '@mui/material';
import CloudUploadIcon from '@mui/icons-material/CloudUpload';
import PlaylistAddCheckIcon from '@mui/icons-material/PlaylistAddCheck';
import { useQuery } from '@tanstack/react-query';
import { documentsApi } from '../Documents/documentsApi.ts';
import FileDropZone from './FileDropZone.tsx';
import ApplyFormPanel from './ApplyFormPanel.tsx';
import FilesDataGrid from './FilesDataGrid.tsx';
// import UploadBar from './UploadBar.tsx';
import { UploadedDocumentsGrid } from './UploadedDocumentsGrid.tsx';
import { useFileUploadStore } from './useFileUploadStore.ts';
import { useUploadedDocumentsStore } from './useUploadedDocumentsStore.ts';
import { validateRowsBeforeUpload } from './fileUploadValidation.ts';
import type { ValidationError } from './fileUploadValidation.ts';
import { apiUploadSingle, type UploadResponse } from './apiUploadSingle.ts';
import { UploadNotification } from './UploadNotification.tsx';
import useString from '../../hooks/useString.ts';
import str from '../../strings/str.ts';

interface FileAndDataUploadContainerProps {
    onUploadSuccess?: () => void;
    onUploadError?: (error: string) => void;
}

export default function FileAndDataUploadContainer({
                                                       onUploadSuccess,
                                                       onUploadError,
                                                   }: FileAndDataUploadContainerProps) {
    const getString = useString({ str });

    // ── Refs to form callbacks registered by ApplyFormPanel ──────────────────
    const submitFormRef = useRef<(() => Promise<boolean>) | null>(null);
    const resetFormRef  = useRef<(() => void) | null>(null);

    const registerSubmit = (fn: () => Promise<boolean>) => { submitFormRef.current = fn; };
    const registerReset  = (fn: () => void)             => { resetFormRef.current  = fn; };

    // ── Store ─────────────────────────────────────────────────────────────────
    const rows        = useFileUploadStore((s) => s.rows);
    const selectedIds = useFileUploadStore((s) => s.selectedIds);
    const setRowStatus = useFileUploadStore((s) => s.setRowStatus);
    const removeFile  = useFileUploadStore((s) => s.removeFile);
    const clearAll    = useFileUploadStore((s) => s.clearAll);
    const addUploadedDocument = useUploadedDocumentsStore((s) => s.addUploadedDocument);

    // ── Upload state ──────────────────────────────────────────────────────────
    const [isUploading, setIsUploading]         = useState(false);
    const [progress, setProgress]               = useState(0);
    const [validationErrors, setValidationErrors] = useState<ValidationError[]>([]);
    const [notification, setNotification] = useState<{
        open: boolean;
        message: string;
        severity: 'success' | 'error' | 'info' | 'warning';
    }>({ open: false, message: '', severity: 'success' });

    // ── Doc types ─────────────────────────────────────────────────────────────
    const { data: types = [], isLoading: typesLoading } = useQuery({
        queryKey: ['doc-types'],
        queryFn: () => documentsApi.getDocTypes(),
        staleTime: 5 * 60 * 1000,
    });

    // ── Derived counts ────────────────────────────────────────────────────────
    const pendingRows = rows.filter(
        (r) => selectedIds.has(r.id) && (r.status === 'pending' || r.status === 'error')
    );
    const uploadingCount = rows.filter((r) => r.status === 'uploading').length;

    const showNotification = (message: string, severity: typeof notification.severity) => {
        setNotification({ open: true, message, severity });
    };

    // ── Apply handler (calls RHF submit inside ApplyFormPanel) ────────────────
    const handleApply = async () => {
        if (!submitFormRef.current) return;
        await submitFormRef.current();
    };

    // // ── Reset handler ─────────────────────────────────────────────────────────
    // const handleReset = () => {
    //     resetFormRef.current?.();
    // };

    // ── Upload handler ────────────────────────────────────────────────────────
    const handleUpload = async () => {
        setValidationErrors([]);

        const selectedRows = rows.filter((r) => selectedIds.has(r.id));
        const { validRows, validationErrors: errors } = validateRowsBeforeUpload(selectedRows);

        if (errors.length > 0) {
            errors.forEach(({ rowId, errors: transKeys }) => {
                const msg = transKeys.map((k) => getString(k)).join('; ');
                setRowStatus(rowId, 'error', msg);
            });
            setValidationErrors(errors);
            const errorMsg = getString('pleaseFixValidationErrors');
            onUploadError?.(errorMsg);
            showNotification(errorMsg, 'error');
            return;
        }

        if (validRows.length === 0) return;

        setIsUploading(true);
        setProgress(0);

        let completed    = 0;
        let successCount = 0;
        let failureCount = 0;

        for (const row of validRows) {
            setRowStatus(row.id, 'uploading');
            try {
                const meta = {
                    auchan_legal_entity_id: row.auchan_legal_entity_id,
                    legal_entity_id:        row.legal_entity_id,
                    supplier_id:            row.supplier_id,
                    doc_name:               row.doc_name,
                    doc_type_id:            row.doc_type_id,
                    doc_number:             row.doc_number,
                    doc_date:               row.doc_date,
                    amount:                 row.amount,
                    direction:              row.direction,
                    direction_label:        row.direction_label,
                };

                const response: UploadResponse = await apiUploadSingle(row.file, row.id, meta);

                addUploadedDocument({
                    id:                     response.data.id,
                    name:                   response.data.name,
                    number:                 response.data.number,
                    date:                   response.data.date,
                    amount:                 row.amount,
                    doc_type_id:            row.doc_type_id ? Number(row.doc_type_id) : 0,
                    direction:              row.direction || '',
                    auchan_legal_entity_id: Number(row.auchan_legal_entity_id),
                    status:                 response.data.status,
                    created:                response.data.created,
                    fileName:               row.fileName,
                });

                setRowStatus(row.id, 'uploaded');
                successCount++;
                onUploadSuccess?.();
            } catch (err) {
                failureCount++;
                const msg = err instanceof Error ? err.message : getString('uploadError');
                setRowStatus(row.id, 'error', msg);
                onUploadError?.(msg);
            }
            completed++;
            setProgress(Math.round((completed / validRows.length) * 100));
        }

        setIsUploading(false);

        if (successCount > 0) {
            showNotification(
                getString('uploadSuccessSummary', { success: successCount, total: validRows.length }),
                failureCount > 0 ? 'warning' : 'success'
            );
        } else if (failureCount > 0) {
            showNotification(
                getString('uploadFailedSummary', { failure: failureCount }),
                'error'
            );
        }

        // Remove successfully uploaded rows from the pending grid
        const currentRows = useFileUploadStore.getState().rows;
        currentRows.filter((r) => r.status === 'uploaded').forEach((r) => removeFile(r.id));
    };

    return (
        <Box sx={{ p: 1 }}>
            <UploadNotification
                open={notification.open}
                message={notification.message}
                severity={notification.severity}
                onClose={() => setNotification((p) => ({ ...p, open: false }))}
            />

            <Stack spacing={1}>
                {/* ── Header ── */}
                <Stack direction="row" alignItems="center" justifyContent="space-between">
                    <Typography variant="h6" fontWeight={400}>
                        {getString('loadingDocuments')}
                    </Typography>
                    <Typography variant="body2" color="text.secondary">
                        {getString('uploadDocumentsSteps')}
                    </Typography>
                </Stack>

                {/* 1. Drop zone ── */}
                <FileDropZone />

                {/* 2. Form fields ── */}
                <ApplyFormPanel
                    registerSubmit={registerSubmit}
                    registerReset={registerReset}
                />

                {/* 3. Action bar: Apply | Cancel | Upload ── */}
                <Paper
                    variant="outlined"
                    sx={{ p: 1.5, display: 'flex', alignItems: 'center', gap: 2, flexWrap: 'wrap' }}
                >
                    {/* Progress bar (shown during upload) */}
                    {isUploading && (
                        <Box sx={{ width: '100%', mb: 0.5 }}>
                            <LinearProgress variant="determinate" value={progress} />
                            <Typography variant="caption" color="text.secondary">
                                {getString('uploadingProgress', { progress })}
                            </Typography>
                        </Box>
                    )}

                    {/* Validation errors summary */}
                    {validationErrors.length > 0 && (
                        <Box sx={{ width: '100%' }}>
                            <Typography variant="body2" color="error" fontWeight={600} gutterBottom>
                                {getString('validationErrorsTitle')}
                            </Typography>
                            {validationErrors.map(({ rowId, fileName, errors: transKeys }) => (
                                <Box key={rowId} sx={{ mb: 0.5 }}>
                                    <Typography variant="caption" color="error">
                                        • {fileName}:
                                    </Typography>
                                    {transKeys.map((key, idx) => (
                                        <Typography
                                            key={idx}
                                            variant="caption"
                                            color="error"
                                            sx={{ ml: 2, display: 'block' }}
                                        >
                                            - {getString(key)}
                                        </Typography>
                                    ))}
                                </Box>
                            ))}
                        </Box>
                    )}

                    {/* Stats */}
                    <Stack direction="row" spacing={1.5} alignItems="center" flexWrap="wrap" sx={{ flex: 1 }}>
                        <Typography variant="body2" color="text.secondary">
                            {getString('totalFiles')} <strong>{rows.length}</strong>
                        </Typography>
                        <Divider orientation="vertical" flexItem />
                        <Typography variant="body2" color="text.secondary">
                            {getString('pendingFiles')} <strong>{pendingRows.length}</strong>
                        </Typography>
                        {uploadingCount > 0 && (
                            <>
                                <Divider orientation="vertical" flexItem />
                                <Typography variant="body2" color="info.main">
                                    {getString('uploadingFiles')} <strong>{uploadingCount}</strong>
                                </Typography>
                            </>
                        )}
                    </Stack>

                    {/* Buttons */}
                    <Stack direction="row" spacing={1} alignItems="center">
                        {/* Apply — stamps form values onto selected rows */}
                        <Tooltip
                            title={
                                selectedIds.size === 0
                                    ? getString('atFirstSelectRowsInTable')
                                    : getString('applyToQtyRows', { selCount: selectedIds.size })
                            }
                        >
                            <span>
                                <Button
                                    variant="contained"
                                    size="small"
                                    startIcon={<PlaylistAddCheckIcon />}
                                    onClick={handleApply}
                                    disabled={selectedIds.size === 0 || isUploading}
                                >
                                    {getString('apply')}
                                </Button>
                            </span>
                        </Tooltip>

                        <Divider orientation="vertical" flexItem />

                        {/* Clear all files */}
                        {rows.length > 0 && (
                            <Button
                                variant="contained"
                                size="small"
                                color="error"
                                onClick={clearAll}
                                disabled={isUploading}
                            >
                                {getString('reset')}
                            </Button>
                        )}

                        {/* Upload */}
                        <Button
                            variant="contained"
                            size="small"
                            startIcon={
                                isUploading
                                    ? <CircularProgress size={16} color="inherit" />
                                    : <CloudUploadIcon />
                            }
                            onClick={handleUpload}
                            disabled={isUploading || pendingRows.length === 0}
                        >
                            {isUploading
                                ? getString('uploadingInProgress')
                                : getString('uploadDocuments', { count: pendingRows.length })}
                        </Button>
                    </Stack>
                </Paper>

                {/* 4. Files DataGrid ── */}
                {!typesLoading && <FilesDataGrid types={types} />}

                {/* 5. Successfully uploaded docs ── */}
                {!typesLoading && <UploadedDocumentsGrid types={types} />}
            </Stack>
        </Box>
    );
}