import { Dialog, DialogTitle, DialogContent, DialogActions, Button, CircularProgress, Box, IconButton, Typography } from '@mui/material';
import CloseIcon from '@mui/icons-material/Close';
import cfl from "../utils/cfl.ts";
import CommentsReadOnly from "./Documents/CommentsReadOnly.tsx";
import type {GetStringFn} from "../types/getStringFn.ts";

interface PDFPreviewModalProps {
    open: boolean;
    onClose: () => void;
    pdfUrl: string | null;
    loading: boolean;
    queryKeyName: string;
    name: string;
    previewLabelText: string;
    isDirectUrl?: boolean; // New prop to indicate if URL is direct (no blob)
    id?: number;           // ← NEW: optional, drives the comments strip
    getString: GetStringFn;
}

export default function PDFPreviewModal({
                                            open,
                                            onClose,
                                            pdfUrl,
                                            loading,
                                            queryKeyName,
                                            previewLabelText,
                                            name,
                                            id,
                                            getString = (key) => key,   // ← fallback: returns the key as-is, safe no-op
                                        }: PDFPreviewModalProps) {
    // const getString = useString({ str: str });

    return (
        <Dialog
            open={open}
            onClose={onClose}
            maxWidth="lg"
            fullWidth
            slotProps={{
                paper: {
                    sx: {
                        height: '90vh',
                        maxHeight: '90vh',
                    }
                }
            }}
        >

            <DialogTitle sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', pb: 1 }}>
                <Typography variant="h6" component="div" noWrap sx={{ flex: 1, pr: 2 }}>
                    {name || cfl(getString(previewLabelText) || 'Preview')}
                </Typography>
                <IconButton
                    edge="end"
                    color="inherit"
                    onClick={onClose}
                    aria-label="close"
                >
                    <CloseIcon />
                </IconButton>
            </DialogTitle>
            {id !== undefined && (
                <Box sx={{ flexShrink: 0, bgcolor: 'background.paper' }}>
                    <CommentsReadOnly id={id} queryKeyName={queryKeyName} getString={getString} />
                </Box>
            )}
            <DialogContent sx={{ p: 0, display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
                {loading ? (
                    <Box
                        sx={{
                            display: 'flex',
                            justifyContent: 'center',
                            alignItems: 'center',
                            height: '100%',
                            flexDirection: 'column',
                            gap: 2
                        }}
                    >
                        <CircularProgress size={48} />
                        <Typography variant="body2" color="text.secondary">
                            {cfl(getString('loadingPdfPreview') || 'Loading PDF preview...')}
                        </Typography>
                    </Box>
                ) : pdfUrl ? (
                    <iframe
                        src={pdfUrl}
                        title={name || "PDF Preview"}
                        style={{
                            width: '100%',
                            height: '100%',
                            border: 'none'
                        }}
                        // For direct URLs, we can add error handling
                        onError={(e) => {
                            console.error('Error loading PDF in iframe:', e);
                        }}
                    />
                ) : (
                    <Box
                        sx={{
                            display: 'flex',
                            justifyContent: 'center',
                            alignItems: 'center',
                            height: '100%'
                        }}
                    >
                        <Typography variant="body1" color="text.secondary">
                            {cfl(getString('noPdfToDisplay') || 'No PDF to display')}
                        </Typography>
                    </Box>
                )}
            </DialogContent>
            <DialogActions sx={{ px: 3, py: 2 }}>
                <Button onClick={onClose} variant="contained">
                    {cfl(getString('close') || 'Close')}
                </Button>
            </DialogActions>
        </Dialog>
    );
}