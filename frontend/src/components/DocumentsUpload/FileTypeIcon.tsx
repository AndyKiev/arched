// FileTypeIcon.tsx
import { Box } from "@mui/material";

type FileIconConfig = {
    label: string;
    bg: string;
    color: string;
};

const FILE_ICON_MAP: Record<string, FileIconConfig> = {
    pdf:  { label: "PDF",  bg: "#FDECEA", color: "#C62828" },
    png:  { label: "PNG",  bg: "#E8F5E9", color: "#2E7D32" },
    jpg:  { label: "JPG",  bg: "#E3F2FD", color: "#1565C0" },
    jpeg: { label: "JPG",  bg: "#E3F2FD", color: "#1565C0" },
    doc:  { label: "DOC",  bg: "#E8EAF6", color: "#283593" },
    docx: { label: "DOC",  bg: "#E8EAF6", color: "#283593" },
    xls:  { label: "XLS",  bg: "#E8F5E9", color: "#1B5E20" },
    xlsx: { label: "XLS",  bg: "#E8F5E9", color: "#1B5E20" },
};

const DEFAULT_ICON: FileIconConfig = { label: "FILE", bg: "#F5F5F5", color: "#616161" };

function getExtension(fileName: string): string {
    const idx = fileName.lastIndexOf(".");
    return idx >= 0 ? fileName.slice(idx + 1).toLowerCase() : "";
}

interface FileTypeIconProps {
    fileName: string;
}

export function FileTypeIcon({ fileName }: FileTypeIconProps) {
    const ext = getExtension(fileName);
    const config = FILE_ICON_MAP[ext] ?? DEFAULT_ICON;

    return (
        <Box
            component="span"
            sx={{
                display: "inline-flex",
                alignItems: "center",
                justifyContent: "center",
                width: 32,
                height: 22,
                borderRadius: "3px",
                bgcolor: config.bg,
                color: config.color,
                fontSize: "0.6rem",
                fontWeight: 700,
                letterSpacing: "0.03em",
                lineHeight: 1,
                flexShrink: 0,
                border: "1px solid",
                borderColor: config.color + "40", // 25% opacity border
                userSelect: "none",
            }}
        >
            {config.label}
        </Box>
    );
}