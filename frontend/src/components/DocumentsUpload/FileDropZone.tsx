import {MAX_UPLOAD_FILES, useFileUploadStore} from "./useFileUploadStore.ts";
import React, { useCallback, useRef } from "react";
import {Alert, Box, Button,  Typography} from "@mui/material";
// import UploadFileIcon from "@mui/icons-material/UploadFile";
import CloudUploadIcon from "@mui/icons-material/CloudUpload";
import { styled } from '@mui/material/styles';
import useString from "../../hooks/useString.ts";
import str from "../../strings/str.ts";



// ─── Accepted file types ──────────────────────────────────────────────────────
// Allowed: pdf, png, jpeg/jpg, doc, docx, xls, xlsx
const ACCEPTED_MIME_TYPES = new Set([
    'image/png',                           // .png
    'application/pdf',                     // .pdf
    'image/jpeg',                          // .jpeg / .jpg
    'application/msword',                  // .doc
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',  // .docx
    'application/vnd.ms-excel',            // .xls
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',        // .xlsx
]);

// Extension-based fallback (.doc / .xls often arrive as application/octet-stream)
const ACCEPTED_EXTENSIONS = new Set([
    '.png', '.pdf', '.jpeg', '.jpg',
    '.doc', '.docx', '.xls', '.xlsx',
]);

const MAX_FILE_SIZE = 10 * 1024 * 1024; // 10 MB

function getExtension(fileName: string): string {
    const idx = fileName.lastIndexOf('.');
    return idx >= 0 ? fileName.slice(idx).toLowerCase() : '';
}

function isAccepted(file: File): boolean {
    const ext = getExtension(file.name);
    return ACCEPTED_MIME_TYPES.has(file.type) || ACCEPTED_EXTENSIONS.has(ext);
}

function getFormattedExtensions(): string {
    return Array.from(ACCEPTED_EXTENSIONS)
        .map(ext => ext.replace('.', '').toUpperCase())
        .join(' · ');
}

function FileDropZone() {
    const addFiles = useFileUploadStore((s) => s.addFiles);
    const inputRef = useRef<HTMLInputElement>(null);
    const [dragOver, setDragOver] = React.useState(false);
    const [dropError, setDropError] = React.useState<string | null>(null);
    const getString = useString({ str });
    const rows = useFileUploadStore((s) => s.rows);
    const formattedExtensions = getFormattedExtensions();
   const validateAndAdd = useCallback(
        (rawFiles: FileList | File[]) => {
            const files = Array.from(rawFiles);
            const invalid = files.filter(
                (f) => !isAccepted(f) || f.size > MAX_FILE_SIZE
            );
            if (invalid.length > 0) {
                setDropError(
                    `${invalid.length} файл(ів) відхилено: дозволені формати PDF, PNG, JPEG, DOC, DOCX, XLS, XLSX до 10 МБ`
                );
            } else {
                setDropError(null);
            }
            const valid = files.filter(
                (f) => isAccepted(f) && f.size <= MAX_FILE_SIZE
            );
            if (valid.length > 0) addFiles(valid);
        },
        [addFiles]
    );

    const onDrop = useCallback(
        (e: React.DragEvent) => {
            e.preventDefault();
            setDragOver(false);
            validateAndAdd(e.dataTransfer.files);
        },
        [validateAndAdd]
    );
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
    return (
        <Box>
            <Box
                onDragOver={(e) => { e.preventDefault(); setDragOver(true); }}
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
                    '&:hover': { borderColor: 'primary.light', bgcolor: 'action.hover' },
                }}
            >
                <Box sx={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: 2,
                    flexWrap: 'wrap'
                }}>
                    <Typography variant="body1" color="text.secondary">
                        {getString("dragFilesHereToSelect")}
                    </Typography>

                    <Typography variant="caption" color="text.disabled">
                        {formattedExtensions}
                    </Typography>

                    <Button
                        component="label"
                        role={undefined}
                        variant="contained"
                        tabIndex={-1}
                        startIcon={<CloudUploadIcon />}
                    >
                        {getString("addFiles")}
                        <VisuallyHiddenInput
                            type="file"
                            onChange={(e) => {
                                if (e.target.files) validateAndAdd(e.target.files);
                                e.target.value = '';
                            }}
                            multiple
                        />
                    </Button>

                    <Typography variant="body2" color="text.secondary">
                        • {getString("maxFiles", {maxCount: MAX_UPLOAD_FILES})}
                        {rows.length > 0 && ` • ${rows.length} ${getString("added")}`}
                    </Typography>
                </Box>
            </Box>
            {dropError && (
                <Alert severity="warning" sx={{ mt: 1 }} onClose={() => setDropError(null)}>
                    {dropError}
                </Alert>
            )}
        </Box>
    );
}

export default FileDropZone;
