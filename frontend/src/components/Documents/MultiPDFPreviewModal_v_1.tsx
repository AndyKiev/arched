// MultiPDFPreviewModal_v_1.tsx
// Carousel-style multi-document PDF preview with TanStack Query caching.
// Each document is fetched lazily (on demand) and cached for the session.
import { useCallback, useEffect, useState } from 'react';
import {
    Dialog,
    DialogTitle,
    DialogContent,
    DialogActions,
    Button,
    CircularProgress,
    Box,
    IconButton,
    Typography,
    Chip,
    LinearProgress,
    Tooltip,
} from '@mui/material';
import CloseIcon from '@mui/icons-material/Close';
import ArrowBackIosNewIcon from '@mui/icons-material/ArrowBackIosNew';
import ArrowForwardIosIcon from '@mui/icons-material/ArrowForwardIos';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { documentsApi } from './documentsApi.ts';
import type { DocumentItem } from './documents.types_v_3.ts';
import useString from '../../hooks/useString.ts';
import { str } from '../../strings/str.ts';
import cfl from '../../utils/cfl.ts';
import CommentsReadOnly from './CommentsReadOnly.tsx';
import type {ReportItem} from "../Reports/reports.types.ts";

// ─── Constants ────────────────────────────────────────────────────────────────

/** Switch between direct-URL (no blob round-trip) and blob methods */
const PREVIEW_METHOD: 'url' | 'blob' = 'url';

/** How many adjacent items to prefetch ahead/behind the current index */
const PREFETCH_RADIUS = 1;

// ─── Query helpers ────────────────────────────────────────────────────────────

const buildQueryKey = (docId: number) => ['document-preview', docId] as const;

/** Returns a stable URL for an in-progress or completed preview.
 *  For 'url' mode it resolves immediately; for 'blob' it fetches. */
const fetchPreviewUrl = async (docId: number): Promise<string> => {
    if (PREVIEW_METHOD === 'url') {
        return documentsApi.getPreviewUrl(docId);
    }
    const blob = await documentsApi.previewDocument(docId);
    return window.URL.createObjectURL(blob);
};

// ─── Props ────────────────────────────────────────────────────────────────────

export interface MultiPDFPreviewModalProps {
    open: boolean;
    onClose: () => void;
    /** Ordered list of document ids to preview */
    Ids: number[];
    essenceName:string;
    queryKeyName:string;
    /** Full document objects (for displaying names) */
    items: DocumentItem[] | ReportItem[];
    /** Index of the document to show first (default: 0) */
    initialIndex?: number;
}

// ─── Component ────────────────────────────────────────────────────────────────

export default function MultiPDFPreviewModal_v_1({
                                                     open,
                                                     onClose,
                                                     Ids,
                                                     queryKeyName,
                                                     essenceName,
                                                     items,
                                                     initialIndex = 0,
                                                 }: MultiPDFPreviewModalProps) {
    const getString = useString({ str: str });
    const queryClient = useQueryClient();

    const [currentIndex, setCurrentIndex] = useState(initialIndex);

    // Reset to initialIndex every time the modal opens / Ids change
    useEffect(() => {
        if (open) setCurrentIndex(initialIndex);
    }, [open, initialIndex, Ids]);

    const currentId = Ids[currentIndex];
    const total = Ids.length;

    // ── Active document query ─────────────────────────────────────────────────

    const {
        data: pdfUrl,
        isLoading,
        isError,
        error,
    } = useQuery({
        queryKey: buildQueryKey(currentId),
        queryFn: () => fetchPreviewUrl(currentId),
        enabled: open && currentId !== undefined,
        staleTime: 10 * 60 * 1000, // 10 min – keep blob URLs alive during the session
        gcTime: 15 * 60 * 1000,
    });

    // ── Prefetch neighbours ───────────────────────────────────────────────────

    useEffect(() => {
        if (!open) return;
        for (let offset = -PREFETCH_RADIUS; offset <= PREFETCH_RADIUS; offset++) {
            if (offset === 0) continue;
            const idx = currentIndex + offset;
            if (idx < 0 || idx >= total) continue;
            const id = Ids[idx];
            queryClient.prefetchQuery({
                queryKey: buildQueryKey(id),
                queryFn: () => fetchPreviewUrl(id),
                staleTime: 10 * 60 * 1000,
            });
        }
    }, [open, currentIndex, Ids, total, queryClient]);

    // ── Navigation handlers ───────────────────────────────────────────────────

    const handlePrev = useCallback(() =>
        setCurrentIndex(i => Math.max(0, i - 1)), []);

    const handleNext = useCallback(() =>
        setCurrentIndex(i => Math.min(total - 1, i + 1)), [total]);

    // Keyboard navigation
    useEffect(() => {
        if (!open) return;
        const handler = (e: KeyboardEvent) => {
            if (e.key === 'ArrowLeft')  handlePrev();
            if (e.key === 'ArrowRight') handleNext();
        };
        window.addEventListener('keydown', handler);
        return () => window.removeEventListener('keydown', handler);
    }, [open, handlePrev, handleNext]);

    // ── Document metadata ─────────────────────────────────────────────────────

    const currentDoc = items.find(d => d.id === currentId);
    const docName = currentDoc?.name ?? `${cfl(essenceName)} #${currentId}`;

    // ── Render ────────────────────────────────────────────────────────────────

    return (
        <Dialog
            open={open}
            onClose={onClose}
            maxWidth="xl"
            fullWidth
            slotProps={{
                paper: { sx: { height: '92vh', maxHeight: '92vh', display: 'flex', flexDirection: 'column' } }
            }}
        >
            {/* ── Title bar ── */}
            <DialogTitle
                sx={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 1,
                    pb: 1,
                    flexShrink: 0,
                }}
            >
                {/* Left: nav + counter */}
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, flexShrink: 0 }}>
                    <Tooltip title={getString(`previous${cfl(essenceName)}`) || 'Previous (←)'}>
                        <span>
                            <IconButton
                                onClick={handlePrev}
                                disabled={currentIndex === 0}
                                size="small"
                                color="primary"
                            >
                                <ArrowBackIosNewIcon fontSize="small" />
                            </IconButton>
                        </span>
                    </Tooltip>

                    <Chip
                        label={`${currentIndex + 1} / ${total}`}
                        size="small"
                        color="primary"
                        variant="outlined"
                        sx={{ fontWeight: 600, minWidth: 60, textAlign: 'center' }}
                    />


                    <Tooltip title={getString(`next${cfl(essenceName)}`) || 'Next (→)'}>
                        <span>
                            <IconButton
                                onClick={handleNext}
                                disabled={currentIndex === total - 1}
                                size="small"
                                color="primary"
                            >
                                <ArrowForwardIosIcon fontSize="small" />
                            </IconButton>
                        </span>
                    </Tooltip>
                </Box>

                {/* Centre: document name */}
                <Typography
                    variant="h6"
                    noWrap
                    sx={{ flex: 1, px: 1, textAlign: 'center' }}
                    title={docName}
                >
                    {docName}
                </Typography>

                {/* Right: close */}
                <IconButton edge="end" color="inherit" onClick={onClose} aria-label="close" sx={{ flexShrink: 0 }}>
                    <CloseIcon />
                </IconButton>
            </DialogTitle>

            {/* ── Comments for the current document (read-only) ── */}
            {currentId !== undefined && (
                <Box sx={{ flexShrink: 0, bgcolor: 'background.paper' }}>
                    <CommentsReadOnly
                        id={currentId}

                        queryKeyName={queryKeyName}
                        getString={getString}
                    />
                </Box>
            )}

            {/* Thin progress bar while loading */}
            {isLoading && <LinearProgress sx={{ flexShrink: 0 }} />}

            {/* ── Content ── */}
            <DialogContent
                sx={{ p: 0, flex: 1, overflow: 'hidden', display: 'flex', flexDirection: 'column' }}
            >
                {isLoading ? (
                    <Box
                        sx={{
                            flex: 1,
                            display: 'flex',
                            flexDirection: 'column',
                            alignItems: 'center',
                            justifyContent: 'center',
                            gap: 2,
                        }}
                    >
                        <CircularProgress size={48} />
                        <Typography variant="body2" color="text.secondary">
                            {cfl(getString('loadingPdfPreview') || 'Loading PDF preview…')}
                        </Typography>
                    </Box>
                ) : isError ? (
                    <Box
                        sx={{
                            flex: 1,
                            display: 'flex',
                            flexDirection: 'column',
                            alignItems: 'center',
                            justifyContent: 'center',
                            gap: 1,
                        }}
                    >
                        <Typography variant="body1" color="error">
                            {cfl(getString('errorLoadingPdf') || 'Failed to load PDF')}
                        </Typography>
                        <Typography variant="caption" color="text.secondary">
                            {(error as Error)?.message}
                        </Typography>
                    </Box>
                ) : pdfUrl ? (
                    <iframe
                        key={currentId} // force remount when switching docs
                        src={pdfUrl}
                        title={docName}
                        style={{ width: '100%', height: '100%', border: 'none', flex: 1 }}
                    />
                ) : (
                    <Box
                        sx={{
                            flex: 1,
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                        }}
                    >
                        <Typography variant="body1" color="text.secondary">
                            {cfl(getString('noPdfToDisplay') || 'No PDF to display')}
                        </Typography>
                    </Box>
                )}
            </DialogContent>

            {/* ── Footer ── */}
            <DialogActions
                sx={{
                    px: 3,
                    py: 1.5,
                    flexShrink: 0,
                    justifyContent: 'space-between',
                    borderTop: 1,
                    borderColor: 'divider',
                }}
            >
                {/* Mini dot-pager for quick orientation */}
                <Box sx={{ display: 'flex', gap: 0.5, alignItems: 'center', flexWrap: 'wrap', maxWidth: '70%' }}>
                    {Ids.map((id, idx) => (
                        <Tooltip key={id} title={items.find(d => d.id === id)?.name ?? `#${id}`}>
                            <Box
                                onClick={() => setCurrentIndex(idx)}
                                sx={{
                                    width: 10,
                                    height: 10,
                                    borderRadius: '50%',
                                    cursor: 'pointer',
                                    backgroundColor: idx === currentIndex ? 'primary.main' : 'action.disabled',
                                    transition: 'background-color 0.2s',
                                    '&:hover': { backgroundColor: 'primary.light' },
                                }}
                            />
                        </Tooltip>
                    ))}
                </Box>

                <Button onClick={onClose} variant="contained">
                    {cfl(getString('close') || 'Close')}
                </Button>
            </DialogActions>
        </Dialog>
    );
}