
// ─────────────────────────────────────────────────────────────────────────────
// Status chip helper
// ─────────────────────────────────────────────────────────────────────────────

import type {FileRow} from "./useFileUploadStore.ts";
import {Chip, CircularProgress, Tooltip} from "@mui/material";
import CheckCircleOutlineIcon from "@mui/icons-material/CheckCircleOutline";
import ErrorOutlineIcon from "@mui/icons-material/ErrorOutline";

function StatusChip({
                        status,
                        errorMessage,
                    }: {
    status: FileRow['status'];
    errorMessage?: string;
}) {
    if (status === 'uploaded')
        return (
            <Chip
                size="small"
                icon={<CheckCircleOutlineIcon />}
                label="Завантажено"
                color="success"
                variant="outlined"
            />
        );
    if (status === 'uploading')
        return (
            <Chip
                size="small"
                icon={<CircularProgress size={12} />}
                label="Завантаження..."
                color="info"
                variant="outlined"
            />
        );
    if (status === 'error')
        return (
            <Tooltip title={errorMessage ?? 'Помилка'}>
                <Chip
                    size="small"
                    icon={<ErrorOutlineIcon />}
                    label="Помилка"
                    color="error"
                    variant="outlined"
                />
            </Tooltip>
        );
    return <Chip size="small" label="Очікує" variant="outlined" color="default" />;
}

export default StatusChip