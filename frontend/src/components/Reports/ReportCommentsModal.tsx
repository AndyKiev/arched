// ReportCommentsModal.tsx
import { useState } from 'react';
import {
    Box,
    Typography,
    Table,
    TableBody,
    TableCell,
    TableContainer,
    TableHead,
    TableRow,
    TextField,
    Button,
    IconButton,
    CircularProgress,
    Alert,
    Dialog,
    DialogActions,
    DialogContent,
    DialogTitle,
    Snackbar,
    Chip,
    Stack,
    Grid,
    Tooltip,
} from '@mui/material';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import DeleteIcon from '@mui/icons-material/Delete';
import EditIcon from '@mui/icons-material/Edit';
import AddCommentIcon from '@mui/icons-material/AddComment';
import cfl from "../../utils/cfl.ts";
import axios from 'axios';
import { axiosInstance } from '../../api/axiosInstance.ts';
import type { AxiosError } from 'axios';
import type {GetStringFn} from "../../types/getStringFn.ts";


// ─── Types ────────────────────────────────────────────────────────────────────

type CommentOrigin = 'manual' | 'auto' | 'api';

interface ReportComment {
    id: number;
    text: string;
    created_at: string | null;
    updated_at: string | null;
    report_id: number;
    author_name: string | null;
    origin: CommentOrigin;
}

interface ReportCommentsModalProps {
    reportId: number;
    getString: GetStringFn;
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

/**
 * Extracts a human-readable error message from an Axios error.
 * Prefers `response.data.detail` (backend message), falls back to `err.message`.
 */
const extractErrorMessage = (err: unknown, fallback: string): string => {
    const axiosErr = err as AxiosError<{ detail?: string }>;
    return axiosErr?.response?.data?.detail ?? fallback;
};

//
const API_BASE = '/reports';

interface FetchCommentsResult {
    comments: ReportComment[];
    emptyMessage?: string;
}

const fetchReportComments = async (reportId: number): Promise<FetchCommentsResult> => {
    try {
        const response = await axiosInstance.get(`${API_BASE}/comments`, {
            params: { report_id: reportId },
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

const createReportComment = async ({ reportId, text }: { reportId: number; text: string }) => {
    const response = await axiosInstance.post(`${API_BASE}/comments`, {
        report_id: reportId,  // Changed from reportId to report_id
        text,
    });
    return response.data;
};

const updateReportComment = async ({ commentId, text }: { commentId: number; text: string }) => {
    const response = await axiosInstance.patch(`${API_BASE}/comments/${commentId}`, { text });
    return response.data;
};

const deleteReportComment = async (commentId: number) => {
    await axiosInstance.delete(`${API_BASE}/comments/${commentId}`);
};

// ─── Helpers ──────────────────────────────────────────────────────────────────

/** Only "manual" comments can be edited or deleted */
const isEditable = (comment: ReportComment  ) => comment.origin === 'manual';

const originChipProps = (origin: CommentOrigin, getString: GetStringFn) => {
    switch (origin) {
        case 'manual':
            return { label: getString('manual'), color: 'success' as const };
        case 'auto':
            return { label: getString('auto'), color: 'warning' as const };
        case 'api':
            return { label: getString('api'), color: 'warning' as const };
        default:
            return { label: getString('origin'), color: 'default' as const };
    }
};

// ─── Component ────────────────────────────────────────────────────────────────

export default function ReportCommentsModal({ reportId, getString }: ReportCommentsModalProps) {
    const queryClient = useQueryClient();

    const [commentText, setCommentText] = useState('');
    const [editingComment, setEditingComment] = useState<ReportComment | null>(null);
    const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
    const [commentToDelete, setCommentToDelete] = useState<number | null>(null);
    const [snackbar, setSnackbar] = useState({
        open: false,
        message: '',
        severity: 'success' as 'success' | 'error',
    });

    const queryKey = ['report_comments', reportId];

    const { data, isLoading, error } = useQuery({
        queryKey,
        queryFn: () => fetchReportComments(reportId),
        enabled: !!reportId,
    });
    const comments = data?.comments ?? [];
    const emptyMessage = data?.emptyMessage;

    const showSnackbar = (message: string, severity: 'success' | 'error') =>
        setSnackbar({ open: true, message, severity });

    const invalidate = async () => {
        await queryClient.invalidateQueries({ queryKey });
        await queryClient.invalidateQueries({ queryKey: ['reports'] });
    };
    const createMutation = useMutation({
        mutationFn: createReportComment,
        onSuccess: async () => {
            await invalidate();
            setCommentText('');
            showSnackbar(getString('commentAddedSuccessfully'), 'success');
        },
        onError: (err: unknown) =>
            showSnackbar(
                extractErrorMessage(err, getString('errorAddingComment', { errorMessage: (err as Error).message })),
                'error'
            ),
    });

    const updateMutation = useMutation({
        mutationFn: updateReportComment,
        onSuccess: async () => {
            await invalidate();
            setEditingComment(null);
            setCommentText('');
            showSnackbar(getString('commentUpdatedSuccessfully'), 'success');
        },
        onError: (err: unknown) =>
            showSnackbar(
                extractErrorMessage(err, getString('errorUpdatingComment', { errorMessage: (err as Error).message })),
                'error'
            ),
    });

    const deleteMutation = useMutation({
        mutationFn: deleteReportComment,
        onSuccess: async () => {
            await invalidate();
            setDeleteDialogOpen(false);
            setCommentToDelete(null);
            setEditingComment(null);
            setCommentText('');
            showSnackbar(getString('commentDeletedSuccessfully'), 'success');
        },
        onError: (err: unknown) =>
            showSnackbar(
                extractErrorMessage(err, getString('errorDeletingComment', { errorMessage: (err as Error).message })),
                'error'
            ),
    });

    const isBusy =
        createMutation.isPending || updateMutation.isPending || deleteMutation.isPending;

    // ── Handlers ──────────────────────────────────────────────────────────────

    const handleSubmit = () => {
        if (!commentText.trim()) return;
        if (editingComment) {
            updateMutation.mutate({ commentId: editingComment.id, text: commentText });
        } else {
            createMutation.mutate({ reportId, text: commentText });
        }
    };

    const handleStartEdit = (comment: ReportComment) => {
        setEditingComment(comment);
        setCommentText(comment.text);
    };

    const handleCancelEdit = () => {
        setEditingComment(null);
        setCommentText('');
    };

    const handleDeleteClick = (commentId: number) => {
        setCommentToDelete(commentId);
        setDeleteDialogOpen(true);
    };

    const handleConfirmDelete = () => {
        if (commentToDelete !== null) deleteMutation.mutate(commentToDelete);
    };

    const submitLabel = editingComment
        ? cfl(getString('save'))
        : cfl(getString('addComment'));

    // ── Render ────────────────────────────────────────────────────────────────

    if (isLoading) {
        return (
            <Box sx={{ display: 'flex', justifyContent: 'center', p: 3 }}>
                <CircularProgress />
            </Box>
        );
    }

    if (error) {
        return (
            <Alert severity="error" sx={{ mb: 2 }}>
                {extractErrorMessage(error, getString('errorLoadingComments', { errorMessage: (error as Error).message }))}
            </Alert>
        );
    }

    return (
        <Box sx={{ p: 0 }}>
            <Grid container spacing={1}>
                {/* ── Comments table ── */}
                <Grid size={{ xs: 12, md: 8 }}>
                    {comments.length === 0 ? (
                        <Typography color="text.secondary" align="center" sx={{ py: 3 }}>
                            {emptyMessage ?? getString('noCommentsYet')}
                        </Typography>
                    ) : (
                        <TableContainer sx={{ maxHeight: 450 }}>
                            <Table stickyHeader size="small">
                                <TableHead>
                                    <TableRow>
                                        <TableCell sx={{ width: '15%' }}>{cfl(getString('author'))}</TableCell>
                                        <TableCell sx={{ width: '60%' }}>{cfl(getString('comment'))}</TableCell>
                                        <TableCell sx={{ width: '10%' }}>{cfl(getString('date'))}</TableCell>
                                        <TableCell sx={{ width: '8%' }}>{cfl(getString('origin'))}</TableCell>
                                        <TableCell sx={{ width: '7%' }}>{cfl(getString('actions'))}</TableCell>
                                    </TableRow>
                                </TableHead>
                                <TableBody>
                                    {comments.map((comment) => (
                                        <TableRow
                                            key={comment.id}
                                            hover
                                            selected={editingComment?.id === comment.id}
                                        >
                                            <TableCell>
                                                <Typography variant="body2" fontWeight="bold">
                                                    {comment.author_name ?? '—'}
                                                </Typography>
                                            </TableCell>
                                            <TableCell>
                                                <Typography
                                                    variant="body2"
                                                    sx={{ wordBreak: 'break-word', whiteSpace: 'pre-wrap' }}
                                                >
                                                    {comment.text}
                                                </Typography>
                                            </TableCell>
                                            <TableCell>
                                                <Typography variant="caption" color="text.secondary">
                                                    {comment.updated_at ?? comment.created_at ?? '—'}
                                                </Typography>
                                            </TableCell>
                                            <TableCell>
                                                <Chip
                                                    {...originChipProps(comment.origin, getString)}
                                                    size="small"
                                                    variant="outlined"
                                                />
                                            </TableCell>
                                            <TableCell>
                                                {isEditable(comment) && (
                                                    <Stack direction="row" spacing={0.5}>
                                                        <Tooltip title={cfl(getString('edit'))}>
                                                            <span>
                                                                <IconButton
                                                                    size="small"
                                                                    color="primary"
                                                                    onClick={() => handleStartEdit(comment)}
                                                                    disabled={isBusy}
                                                                >
                                                                    <EditIcon fontSize="small" />
                                                                </IconButton>
                                                            </span>
                                                        </Tooltip>
                                                        <Tooltip title={cfl(getString('delete'))}>
                                                            <span>
                                                                <IconButton
                                                                    size="small"
                                                                    color="error"
                                                                    onClick={() => handleDeleteClick(comment.id)}
                                                                    disabled={isBusy}
                                                                >
                                                                    <DeleteIcon fontSize="small" />
                                                                </IconButton>
                                                            </span>
                                                        </Tooltip>
                                                    </Stack>
                                                )}
                                            </TableCell>
                                        </TableRow>
                                    ))}
                                </TableBody>
                            </Table>
                        </TableContainer>
                    )}
                </Grid>

                {/* ── Add / edit form ── */}
                <Grid size={{ xs: 12, md: 4 }}>
                    <Box sx={{ p: 1 }}>
                        {editingComment && (
                            <Alert severity="info" sx={{ mb: 1 }} onClose={handleCancelEdit}>
                                {getString('editingComment')}
                            </Alert>
                        )}
                        <TextField
                            fullWidth
                            multiline

                            rows={3}
                            value={commentText}
                            onChange={(e) => setCommentText(e.target.value)}
                            placeholder={getString('addAComment')}
                            variant="outlined"
                            sx={{ mb: 2 }}
                            disabled={isBusy}
                        />
                        <Stack direction="row" spacing={1} justifyContent="flex-end">
                            {editingComment && (
                                <Button onClick={handleCancelEdit} disabled={isBusy} size="small">
                                    {cfl(getString('cancel'))}
                                </Button>
                            )}
                            <Button
                                variant="contained"
                                startIcon={<AddCommentIcon />}
                                onClick={handleSubmit}
                                disabled={!commentText.trim() || isBusy}
                                size="small"
                            >
                                {submitLabel}
                            </Button>
                        </Stack>
                    </Box>
                </Grid>
            </Grid>

            {/* ── Delete confirm dialog ── */}
            <Dialog open={deleteDialogOpen} onClose={() => setDeleteDialogOpen(false)}>
                <DialogTitle>{cfl(getString('deleteComment'))}</DialogTitle>
                <DialogContent>
                    <Typography>{getString('areYouSureYouWantToDeleteThisComment')}</Typography>
                </DialogContent>
                <DialogActions>
                    <Button
                        onClick={() => setDeleteDialogOpen(false)}
                        disabled={deleteMutation.isPending}
                    >
                        {cfl(getString('cancel'))}
                    </Button>
                    <Button
                        onClick={handleConfirmDelete}
                        color="error"
                        disabled={deleteMutation.isPending}
                    >
                        {cfl(getString('delete'))}
                    </Button>
                </DialogActions>
            </Dialog>

            {/* ── Snackbar ── */}
            <Snackbar
                open={snackbar.open}
                autoHideDuration={5000}
                onClose={() => setSnackbar((s) => ({ ...s, open: false }))}
                anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }}
            >
                <Alert
                    onClose={() => setSnackbar((s) => ({ ...s, open: false }))}
                    severity={snackbar.severity}
                    variant="filled"
                >
                    {snackbar.message}
                </Alert>
            </Snackbar>
        </Box>
    );
}