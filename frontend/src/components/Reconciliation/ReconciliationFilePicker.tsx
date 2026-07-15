// ReconciliationFilePicker.tsx
//
// Single-file picker for the reconciliation run. Only ONE file may be selected
// and only .xlsx / .xls extensions are accepted. Reuses the existing
// FileTypeIcon for the uploaded-file chip but is otherwise self-contained (the
// existing FileDropZone / useFileUploadStore are multi-file and tied to the
// document-upload workflow, so they are not reused here).
//
// Reports the selected File (or null) up to the parent via onChange.

import React, { useCallback, useRef, useState } from 'react';
import {
    Box,
    Button,
    Typography,
    IconButton,
    Alert,
    Paper,
} from '@mui/material';
import CloudUploadIcon from '@mui/icons-material/CloudUpload';
import CloseIcon from '@mui/icons-material/Close';
import { styled } from '@mui/material/styles';
import useString from '../../hooks/useString.ts';
import str from '../../strings/str.ts';
import cfl from '../../utils/cfl.ts';
import { FileTypeIcon } from '../DocumentsUpload/FileTypeIcon.tsx';

const ACCEPTED_EXTENSIONS = new Set(['.xlsx', '.xls']);
const MAX_FILE_SIZE = 10 * 1024 * 1024; // 10 MB

function getExtension(fileName: string): string {
    const idx = fileName.lastIndexOf('.');
    return idx >= 0 ? fileName.slice(idx).toLowerCase() : '';
}

function isAccepted(file: File): boolean {
    return ACCEPTED_EXTENSIONS.has(getExtension(file.name));
}

const VisuallyHiddenInput = styled('input')({
    clip: 'rect(0 0 0 0)',
    clipPath: 'inset(50%)',
    height: 1,
    overflow: 'hidden',
    position: 'absolute',
    bottom: 0,
    left: 0,
    whiteSpace: 'nowrap',
    width: 1,
});

interface ReconciliationFilePickerProps {
    file: File | null;
    onChange: (file: File | null) => void;
}

export default function ReconciliationFilePicker({
                                                     file,
                                                     onChange,
                                                 }: ReconciliationFilePickerProps) {
    const getString = useString({ str });
    const inputRef = useRef<HTMLInputElement>(null);
    const [error, setError] = useState<string | null>(null);
    const [dragOver, setDragOver] = useState(false);

    const validateAndSet = useCallback(
        (rawFiles: FileList | File[]) => {
            const files = Array.from(rawFiles);
            if (files.length === 0) return;

            // Only one file allowed — take the first.
            const candidate = files[0];

            if (!isAccepted(candidate)) {
                setError(getString('onlyExcelAllowed'));
                return;
            }
            if (candidate.size > MAX_FILE_SIZE) {
                setError(getString('fileTooLarge'));
                return;
            }
            setError(null);
            onChange(candidate);
        },
        [getString, onChange]
    );

    const onDrop = useCallback(
        (e: React.DragEvent) => {
            e.preventDefault();
            setDragOver(false);
            validateAndSet(e.dataTransfer.files);
        },
        [validateAndSet]
    );

    const handleRemove = () => {
        onChange(null);
        setError(null);
        if (inputRef.current) inputRef.current.value = '';
    };

    return (
        <Box>
            {/* Single, always-mounted input. Kept outside the conditional
                branches so it is never unmounted mid-change (which previously
                dropped the first selection). */}
            <VisuallyHiddenInput
                ref={inputRef}
                type="file"
                accept=".xlsx,.xls"
                onChange={(e) => {
                    const files = e.target.files;
                    if (files && files.length > 0) validateAndSet(files);
                    // Reset so picking the same file again still fires onChange.
                    e.target.value = '';
                }}
            />

            {file ? (
                <Paper
                    variant="outlined"
                    sx={{
                        p: 1.5,
                        display: 'flex',
                        alignItems: 'center',
                        gap: 1.5,
                    }}
                >
                    <FileTypeIcon fileName={file.name} />
                    <Box sx={{ minWidth: 0, flex: 1 }}>
                        <Typography variant="body2" noWrap title={file.name}>
                            {file.name}
                        </Typography>
                        <Typography variant="caption" color="text.secondary">
                            {(file.size / 1024).toFixed(0)} KB
                        </Typography>
                    </Box>
                    <IconButton
                        size="small"
                        onClick={handleRemove}
                        aria-label={getString('removeFile')}
                    >
                        <CloseIcon fontSize="small" />
                    </IconButton>
                </Paper>
            ) : (
                <Box
                    onDragOver={(e) => {
                        e.preventDefault();
                        setDragOver(true);
                    }}
                    onDragLeave={() => setDragOver(false)}
                    onDrop={onDrop}
                    onClick={() => inputRef.current?.click()}
                    sx={{
                        border: '2px dashed',
                        borderColor: dragOver ? 'primary.main' : 'divider',
                        borderRadius: 2,
                        p: 2,
                        textAlign: 'center',
                        cursor: 'pointer',
                        bgcolor: dragOver ? 'action.hover' : 'background.paper',
                        transition: 'all 0.2s ease',
                        '&:hover': {
                            borderColor: 'primary.light',
                            bgcolor: 'action.hover',
                        },
                    }}
                >
                    <Box
                        sx={{
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            gap: 2,
                            flexWrap: 'wrap',
                        }}
                    >
                        <Typography variant="body2" color="text.secondary">
                            {getString('dragExcelHere')}
                        </Typography>
                        <Typography variant="caption" color="text.disabled">
                            XLSX · XLS
                        </Typography>
                        <Button
                            variant="contained"
                            startIcon={<CloudUploadIcon />}
                            onClick={(e) => {
                                // Stop bubbling to the dropzone's onClick, which
                                // would call .click() a second time and flash
                                // the dialog open/closed.
                                e.stopPropagation();
                                inputRef.current?.click();
                            }}
                        >
                            {cfl(getString('selectFile'))}
                        </Button>
                    </Box>
                </Box>
            )}

            {error && (
                <Alert
                    severity="warning"
                    sx={{ mt: 1 }}
                    onClose={() => setError(null)}
                >
                    {error}
                </Alert>
            )}
        </Box>
    );
}