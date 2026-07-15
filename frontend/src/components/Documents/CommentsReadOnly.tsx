// CommentsReadOnly.tsx
// Read-only comments table used inside the carousel preview.
// Intentionally has NO mutations, NO form, NO snackbar.
// Uses the same query key as DocCommentsModal so TanStack Query
// deduplicates / caches requests automatically.
import {
    Box,
    Chip,
    CircularProgress,
    Table,
    TableBody,
    TableCell,
    TableContainer,
    TableHead,
    TableRow,
    Typography,
} from '@mui/material';
import { useQuery } from '@tanstack/react-query';
import axios from 'axios';
import { axiosInstance } from '../../api/axiosInstance.ts';
import type { CommentOrigin, DocComment } from './DocCommentsModal.tsx';
import cfl from '../../utils/cfl.ts';

import type {GetStringFn} from "../../types/getStringFn.ts";

// ─── API (mirrors DocCommentsModal, same query key shape) ─────────────────────

interface FetchCommentsResult {
    comments: DocComment[];
    emptyMessage?: string;
}

const fetchDocComments = async (docId: number): Promise<FetchCommentsResult> => {
    try {
        const response = await axiosInstance.get('/documents/comments', {
            params: { doc_id: docId },
        });
        return { comments: response.data ?? [] };
    } catch (err) {
        if (axios.isAxiosError(err) && err.response?.status === 404) {
            const backendMsg: string | undefined = err.response.data?.detail;
            return { comments: [], emptyMessage: backendMsg };
        }
        throw err;
    }
};

// ─── Helpers ──────────────────────────────────────────────────────────────────

const originChipProps = (origin: CommentOrigin, getString: GetStringFn) => {
    switch (origin) {
        case 'manual': return { label: getString('manual'), color: 'success' as const };
        case 'auto':   return { label: getString('auto'),   color: 'warning' as const };
        case 'api':   return { label: getString('api'),   color: 'warning' as const };
        default:       return { label: getString('origin'), color: 'default' as const };
    }
};

// ─── Props ────────────────────────────────────────────────────────────────────

interface CommentsReadOnlyProps {
    id: number;
    queryKeyName:string;
    getString: GetStringFn;
}

// ─── Component ────────────────────────────────────────────────────────────────

export default function CommentsReadOnly({ id, queryKeyName, getString }: CommentsReadOnlyProps) {
    const { data, isLoading, isError } = useQuery({
        // Same key shape as DocCommentsModal → shared cache, zero extra requests
        queryKey: [queryKeyName, id],
        queryFn: () => fetchDocComments(id),
        enabled: !!id,
        staleTime: 2 * 60 * 1000,
    });

    const comments = data?.comments ?? [];
    const emptyMessage = data?.emptyMessage;

    // ── Loading ───────────────────────────────────────────────────────────────

    if (isLoading) {
        return (
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, px: 2, py: 1 }}>
                <CircularProgress size={14} />
                <Typography variant="caption" color="text.secondary">
                    {getString('loadingComments') || 'Loading comments…'}
                </Typography>
            </Box>
        );
    }

    // ── Error — fail silently with a small note ───────────────────────────────

    if (isError) {
        return (
            <Typography variant="caption" color="error" sx={{ px: 2, py: 0.5, display: 'block' }}>
                {getString('errorLoadingComments') || 'Could not load comments.'}
            </Typography>
        );
    }

    // ── No comments — quiet single line, no empty table ──────────────────────

    if (comments.length === 0) {
        return (
            <Typography
                variant="caption"
                color="text.disabled"
                sx={{ px: 2, py: 0.75, display: 'block', fontStyle: 'italic' }}
            >
                {emptyMessage ?? getString('noCommentsYet') ?? 'No comments'}
            </Typography>
        );
    }

    // ── Table ─────────────────────────────────────────────────────────────────

    return (
        <TableContainer
            sx={{
                maxHeight: 160,          // ~4 rows before scroll kicks in
                borderBottom: 1,
                borderColor: 'divider',
                flexShrink: 0,
            }}
        >
            <Table stickyHeader size="small">
                <TableHead>
                    <TableRow>
                        <TableCell sx={{ width: '15%', py: 0.5 }}>
                            {cfl(getString('author'))}
                        </TableCell>
                        <TableCell sx={{ py: 0.5 }}>
                            {cfl(getString('comment'))}
                        </TableCell>
                        <TableCell sx={{ width: '14%', py: 0.5 }}>
                            {cfl(getString('date'))}
                        </TableCell>
                        <TableCell sx={{ width: '10%', py: 0.5 }}>
                            {cfl(getString('origin'))}
                        </TableCell>
                    </TableRow>
                </TableHead>

                <TableBody>
                    {comments.map((comment) => (
                        <TableRow key={comment.id} hover>
                            <TableCell sx={{ py: 0.5 }}>
                                <Typography variant="body2" fontWeight="bold">
                                    {comment.author_name ?? '—'}
                                </Typography>
                            </TableCell>

                            <TableCell sx={{ py: 0.5 }}>
                                <Typography
                                    variant="body2"
                                    sx={{ wordBreak: 'break-word', whiteSpace: 'pre-wrap' }}
                                >
                                    {comment.text}
                                </Typography>
                            </TableCell>

                            <TableCell sx={{ py: 0.5 }}>
                                <Typography variant="caption" color="text.secondary">
                                    {comment.updated_at ?? comment.created_at ?? '—'}
                                </Typography>
                            </TableCell>

                            <TableCell sx={{ py: 0.5 }}>
                                <Chip
                                    {...originChipProps(comment.origin, getString)}
                                    size="small"
                                    variant="outlined"
                                />
                            </TableCell>
                        </TableRow>
                    ))}
                </TableBody>
            </Table>
        </TableContainer>
    );
}
