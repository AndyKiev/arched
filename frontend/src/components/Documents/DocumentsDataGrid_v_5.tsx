// DocumentsDataGrid_v_5.tsx - Updated version
import { useCallback, useState, useMemo } from 'react';
import {
    Paper,
    Box,
    Typography,
    Alert,
    CircularProgress,
    Dialog,
    DialogTitle,
    DialogContent,
    DialogContentText,
    DialogActions,
    Button,
    Snackbar,
    Alert as MuiAlert,
    IconButton,
    Tooltip,
} from '@mui/material';
import {
    DataGrid,
    type GridColDef,
    type GridRowSelectionModel,
    type GridRenderCellParams,
    type GridLocaleText,
    type GridPaginationModel,
} from '@mui/x-data-grid';
import CheckIcon from '@mui/icons-material/Check';
import CloseIcon from '@mui/icons-material/Close';
import VisibilityIcon from '@mui/icons-material/Visibility';
import ChatBubbleOutlineIcon from '@mui/icons-material/ChatBubbleOutline';
import ChatBubbleIcon from '@mui/icons-material/ChatBubble';
import DeleteIcon from '@mui/icons-material/Delete';
import { useMutation, useQueryClient } from '@tanstack/react-query';

import cfl from '../../utils/cfl.ts';
import useString from '../../hooks/useString.ts';
import { str } from '../../strings/str.ts';
import type { DocumentItem, OptionalDocsFilterFormValues } from './documents.types_v_3.ts';
import DownloadArrow from '../DownloadArrow.tsx';
import UploadArrow from '../UploadArrow.tsx';

import { axiosInstance } from '../../api/axiosInstance.ts';
import { documentsApi } from './documentsApi.ts';
import PDFPreviewModal_v_2 from '../PDFPreviewModal.tsx';
import InternalArrow from '../InternalArrow.tsx';
import type { PaginationModel } from './DocumentsContainer.tsx';
import DocCommentsDialog from "./DocCommentsDialog.tsx";
import type { SortState } from './SortControl.tsx';
import type { GridSortModel } from '@mui/x-data-grid';
import {useDocSources} from "../../hooks/useDocSources..ts";


// ─── Remove the hardcoded constant ────────────────────────────────────────────
// const UPLOADED_DOC_SOURCE_ID = 5; // REMOVE THIS

// ─── API helpers ──────────────────────────────────────────────────────────────

const updateDocument = async (docId: number, data: { name?: string }) => {
    const response = await axiosInstance.patch('/documents', data, {
        params: { doc_id: docId },
    });
    return response.data;
};

// ─── Props ────────────────────────────────────────────────────────────────────

interface DocumentsDataGridProps_v_5 {
    documents: DocumentItem[];
    selectedRows: number[];
    onSelectRow: (ids: number[]) => void;
    isLoading: boolean;
    error: Error | null;
    /** Total record count returned by the server (for pagination footer) */
    totalCount: number;
    filters?: OptionalDocsFilterFormValues;
    /** Current pagination state (0-based page, controlled by parent) */
    paginationModel: PaginationModel;
    /** Called when the user changes page or page size */
    onPaginationModelChange: (model: PaginationModel) => void;
    onGridSortChange: (sort: SortState) => void;
}

// ─── Constants ────────────────────────────────────────────────────────────────

const PREVIEW_METHOD: 'url' | 'blob' = 'url';

// ─── Component ────────────────────────────────────────────────────────────────

export default function DocumentsDataGrid_v_5({
                                                  documents = [],
                                                  selectedRows,
                                                  onSelectRow,
                                                  isLoading,
                                                  error,
                                                  totalCount,
                                                  filters = {},
                                                  paginationModel,
                                                  onPaginationModelChange,
                                                  onGridSortChange,
                                              }: DocumentsDataGridProps_v_5) {
    const getString = useString({ str });
    const queryClient = useQueryClient();

    // ── Fetch doc sources to check has_owner ──────────────────────────────────
    const { data: docSources = [], isLoading: sourcesLoading } = useDocSources();

    // ── Local state ───────────────────────────────────────────────────────────

    const [editingId, setEditingId] = useState<number | null>(null);
    const [editingName, setEditingName] = useState<string>('');
    const [showConfirmation, setShowConfirmation] = useState(false);
    const [pendingUpdate, setPendingUpdate] = useState<{ docId: number; newName: string } | null>(null);

    const [previewModalOpen, setPreviewModalOpen] = useState(false);
    const [previewPdfUrl, setPreviewPdfUrl] = useState<string | null>(null);
    const [previewLoading, setPreviewLoading] = useState(false);
    const [previewDocId, setPreviewDocId] = useState<number | null>(null);

    // ── Comments state (row-level, no selection needed) ───────────────────────
    const [commentsDocId, setCommentsDocId] = useState<number | null>(null);
    const [commentsDocName, setCommentsDocName] = useState<string>('');

    const [snackbar, setSnackbar] = useState<{
        open: boolean;
        message: string;
        severity: 'success' | 'error';
    }>({ open: false, message: '', severity: 'success' });

    // ── Delete state ──────────────────────────────────────────────────────────
    const [deleteDocId, setDeleteDocId] = useState<number | null>(null);
    const [deleteDocName, setDeleteDocName] = useState<string>('');

    // ── Derived ───────────────────────────────────────────────────────────────

    const showAmountColumn = useMemo(
        () =>
            filters.amount !== undefined ||
            filters.amount_from !== undefined ||
            filters.amount_to !== undefined,
        [filters],
    );

    const showSiteInfoColumn = useMemo(
        () => filters.site_id !== undefined &&
            Array.isArray(filters.site_id) &&
            filters.site_id.length > 0,
        [filters],
    );

    // ── NEW: Determine if any selected doc source has has_owner=true ──────────
    const showOwnerColumns = useMemo(() => {
        const selectedSourceIds = filters.doc_source_id;
        if (!selectedSourceIds || selectedSourceIds.length === 0) return false;

        const ids = (Array.isArray(selectedSourceIds) ? selectedSourceIds : [selectedSourceIds]).map(Number);

        // Check if ANY of the selected doc sources have has_owner === true
        return docSources.some(source =>
            ids.includes(source.id) && source.has_owner === true
        );
    }, [filters.doc_source_id, docSources]);

    const GRID_FIELD_TO_SORT_FIELD: Record<string, string> = {
        name:                    'doc_name',
        date:                    'doc_date',
        doc_number:              'doc_number',
        date_created:            'date_created',
        legal_entity_reg_number: 'legal_entity_reg_number',
        legal_entities_text:     'legal_entities_text',
        doc_type:                'doc_type_name',
        doc_source:              'doc_source_name',
        'doc_addition.amount':   'doc_amount',
    };

    const selectionModel: GridRowSelectionModel = useMemo(
        () => ({ type: 'include', ids: new Set(selectedRows) }),
        [selectedRows],
    );

    // ── Mutations ─────────────────────────────────────────────────────────────

    const updateMutation = useMutation({
        mutationFn: ({ docId, data }: { docId: number; data: { name: string } }) =>
            updateDocument(docId, data),
        onSuccess: async () => {
            await queryClient.invalidateQueries({ queryKey: ['documents'] });
            setShowConfirmation(false);
            setEditingId(null);
            setPendingUpdate(null);
            setSnackbar({
                open: true,
                message: getString('documentNameUpdatedSuccessfully'),
                severity: 'success',
            });
        },
        onError: (err: Error) => {
            console.error('Error updating document:', err);
            setShowConfirmation(false);
            setEditingId(null);
            setPendingUpdate(null);
            setSnackbar({
                open: true,
                message: getString('errorUpdatingDocumentName', { errorMessage: err.message }),
                severity: 'error',
            });
        },
    });

    const deleteMutation = useMutation({
        mutationFn: (docId: number) => documentsApi.deleteDocument(docId),
        onSuccess: async (data) => {
            await queryClient.invalidateQueries({ queryKey: ['documents'] });
            setDeleteDocId(null);
            setDeleteDocName('');
            setSnackbar({
                open: true,
                message: data?.detail || getString('documentDeletedSuccessfully') || 'Запис видалено',
                severity: 'success',
            });
        },
        onError: (err: Error) => {
            setDeleteDocId(null);
            setDeleteDocName('');
            setSnackbar({
                open: true,
                message: err.message || getString('errorDeletingDocument') || 'Помилка видалення',
                severity: 'error',
            });
        },
    });

    // ── Handlers ──────────────────────────────────────────────────────────────

    const handleSelectionModelChange = useCallback(
        (model: GridRowSelectionModel) => {
            if (model.type === 'include') {
                onSelectRow(Array.from(model.ids).map(Number));
            } else {
                onSelectRow(documents.map((d) => d.id));
            }
        },
        [onSelectRow, documents],
    );

    const handlePaginationModelChange = useCallback(
        (model: GridPaginationModel) => {
            onPaginationModelChange({ page: model.page, pageSize: model.pageSize });
        },
        [onPaginationModelChange],
    );

    const handleSortModelChange = useCallback(
        (model: GridSortModel) => {
            if (model.length === 0) {
                onGridSortChange({ sortBy: '', sortOrder: 'asc' });
            } else {
                const backendField = GRID_FIELD_TO_SORT_FIELD[model[0].field];
                if (!backendField) {
                    onGridSortChange({ sortBy: '', sortOrder: 'asc' });
                    return;
                }

                onGridSortChange({
                    sortBy: backendField,
                    sortOrder: model[0].sort ?? 'asc',
                });
            }
        },
        [onGridSortChange],
    );

    const handlePreviewClick = useCallback(async (docId: number) => {
        setPreviewDocId(docId);
        setPreviewModalOpen(true);

        if (PREVIEW_METHOD === 'url') {
            setPreviewPdfUrl(documentsApi.getPreviewUrl(docId));
            setPreviewLoading(false);
        } else {
            setPreviewLoading(true);
            try {
                const blob = await documentsApi.previewDocument(docId);
                setPreviewPdfUrl(window.URL.createObjectURL(blob));
            } catch (e: unknown) {
                const errorMessage = e instanceof Error ? e.message : 'Failed to load PDF preview';
                setSnackbar({
                    open: true,
                    message: errorMessage,
                    severity: 'error',
                });
                setPreviewModalOpen(false);
            }finally {
                setPreviewLoading(false);
            }
        }
    }, []);

    const handleClosePreview = useCallback(() => {
        setPreviewModalOpen(false);
        setPreviewDocId(null);
        if (PREVIEW_METHOD === 'blob' && previewPdfUrl) window.URL.revokeObjectURL(previewPdfUrl);
        setPreviewPdfUrl(null);
    }, [previewPdfUrl]);

    const handleOpenComments = useCallback((docId: number, docName: string) => {
        setCommentsDocId(docId);
        setCommentsDocName(docName);
    }, []);

    const handleCloseComments = useCallback(async() => {
        setCommentsDocId(null);
        setCommentsDocName('');
        await queryClient.invalidateQueries({ queryKey: ['documents'] });
    }, [queryClient]);

    const handleCancelUpdate = useCallback(() => {
        setShowConfirmation(false);
        setEditingId(null);
        setPendingUpdate(null);
    }, []);

    const handleConfirmUpdate = useCallback(() => {
        if (pendingUpdate) {
            updateMutation.mutate({
                docId: pendingUpdate.docId,
                data: { name: pendingUpdate.newName },
            });
        }
    }, [pendingUpdate, updateMutation]);

    const handleCloseSnackbar = useCallback(() => {
        setSnackbar((prev) => ({ ...prev, open: false }));
    }, []);

    const handleDeleteClick = useCallback((docId: number, docName: string) => {
        setDeleteDocId(docId);
        setDeleteDocName(docName);
    }, []);

    const handleDeleteCancel = useCallback(() => {
        setDeleteDocId(null);
        setDeleteDocName('');
    }, []);

    const handleDeleteConfirm = useCallback(() => {
        if (deleteDocId !== null) {
            deleteMutation.mutate(deleteDocId);
        }
    }, [deleteDocId, deleteMutation]);

    // ── Helpers ───────────────────────────────────────────────────────────────

    const formatAmount = useCallback((amount: number | null) => {
        if (amount === null || amount === undefined) return '-';
        return new Intl.NumberFormat('uk-UA', {
            style: 'decimal',
            minimumFractionDigits: 2,
            maximumFractionDigits: 2,
        }).format(amount / 100);
    }, []);

    const renderDirectionIcon = (direction: string | null) => {
        if (direction === 'in') return <DownloadArrow />;
        if (direction === 'out') return <UploadArrow />;
        if (direction === 'internal') return <InternalArrow />;
        return '-';
    };

    // ── Columns ───────────────────────────────────────────────────────────────

    const columns: GridColDef<DocumentItem>[] = [
        {
            field: 'actions',
            headerName: cfl(getString('actions')),
            width: 120,
            sortable: false,
            filterable: false,
            disableColumnMenu: true,
            align: 'center',
            headerAlign: 'center',
            renderCell: (params: GridRenderCellParams<DocumentItem>) => (
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
                    {/* Preview */}
                    <Tooltip title={cfl(getString('previewDocument') || 'Preview document')}>
                        <IconButton
                            size="small"
                            onClick={() => handlePreviewClick(params.row.id)}
                            disabled={previewLoading && previewDocId === params.row.id}
                            sx={{ p: 0.5 }}
                        >
                            {previewLoading && previewDocId === params.row.id ? (
                                <CircularProgress size={18} />
                            ) : (
                                <VisibilityIcon fontSize="small" />
                            )}
                        </IconButton>
                    </Tooltip>

                    {/* Comments */}
                    <Tooltip title={cfl(getString('comments') || 'Comments')}>
                        <IconButton
                            size="small"
                            onClick={() =>
                                handleOpenComments(params.row.id, params.row.name || String(params.row.id))
                            }
                            sx={{ p: 0.5 }}
                            color={params.row.has_comments ? 'primary' : 'default'}
                        >
                            {params.row.has_comments
                                ? <ChatBubbleIcon fontSize="small" color="primary" />
                                : <ChatBubbleOutlineIcon fontSize="small" />
                            }
                        </IconButton>
                    </Tooltip>

                    {/* Delete — only shown when user can_delete (backend flag) */}
                    {params.row.can_delete === true && (
                        <Tooltip title={cfl(getString('deleteDocument') || 'Delete document')}>
                            <IconButton
                                size="small"
                                onClick={() =>
                                    handleDeleteClick(params.row.id, params.row.name || String(params.row.id))
                                }
                                sx={{ p: 0.5 }}
                                color="error"
                            >
                                <DeleteIcon fontSize="small" />
                            </IconButton>
                        </Tooltip>
                    )}
                </Box>
            ),
        },
        {
            field: 'name',
            headerName: cfl(getString('name')),
            flex: 1,
            minWidth: 200,
            renderCell: (params: GridRenderCellParams<DocumentItem>) => {
                if (editingId === params.row.id) {
                    return (
                        <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5, width: '100%' }}>
                            <input
                                value={editingName}
                                onChange={(e) => setEditingName(e.target.value)}
                                onKeyDown={(e) => {
                                    if (e.key === 'Enter') {
                                        setPendingUpdate({ docId: params.row.id, newName: editingName });
                                        setShowConfirmation(true);
                                    } else if (e.key === 'Escape') {
                                        setEditingId(null);
                                    }
                                }}
                                style={{
                                    flex: 1,
                                    padding: '4px 8px',
                                    border: '1px solid #ccc',
                                    borderRadius: '4px',
                                    fontSize: '0.875rem',
                                }}
                                autoFocus
                            />
                            <IconButton
                                size="small"
                                onClick={() => {
                                    setPendingUpdate({ docId: params.row.id, newName: editingName });
                                    setShowConfirmation(true);
                                }}
                                color="primary"
                                sx={{ p: 0.5 }}
                            >
                                <CheckIcon fontSize="small" />
                            </IconButton>
                            <IconButton
                                size="small"
                                onClick={() => setEditingId(null)}
                                color="error"
                                sx={{ p: 0.5 }}
                            >
                                <CloseIcon fontSize="small" />
                            </IconButton>
                        </Box>
                    );
                }
                return (
                    <Box sx={{ display: 'flex', alignItems: 'center', width: '100%' }}>
                        <Typography variant="body2" noWrap title={params.value || ''} sx={{ flex: 1 }}>
                            {params.value || '-'}
                        </Typography>
                    </Box>
                );
            },
        },
        {
            field: 'date',
            headerName: cfl(getString('documentDate')),
            width: 104,
            renderCell: (params: GridRenderCellParams<DocumentItem>) => (
                <Typography variant="body2" noWrap>
                    {params.value || '-'}
                </Typography>
            ),
        },
        {
            field: 'doc_number',
            headerName: cfl(getString('documentNumber')),
            width: 104,
            renderCell: (params: GridRenderCellParams<DocumentItem>) => (
                <Typography variant="body2" noWrap title={params.value || ''}>
                    {params.value || '-'}
                </Typography>
            ),
        },
        {
            field: 'legal_entity_reg_number',
            headerName: cfl(getString('regNumber')),
            width: 104,
            renderCell: (params: GridRenderCellParams<DocumentItem>) => (
                <Typography variant="body2" noWrap>
                    {params.value || '-'}
                </Typography>
            ),
        },
        {
            field: 'legal_entities_text',
            headerName: cfl(getString('legalEntityName')),
            flex: 1,
            minWidth: 200,
            renderCell: (params: GridRenderCellParams<DocumentItem>) => (
                <Typography variant="body2" noWrap title={params.value || ''}>
                    {params.value || '-'}
                </Typography>
            ),
        },
        {
            field: 'doc_type',
            headerName: cfl(getString('type')),
            width: 130,
            valueGetter: (_, row) => row.doc_type?.name || '',
            renderCell: (params: GridRenderCellParams<DocumentItem>) => (
                <Typography variant="body2" noWrap title={params.value || ''}>
                    {params.value || '-'}
                </Typography>
            ),
        },
        {
            field: 'date_created',
            headerName: cfl(getString('uploadToProviderDateTime')),
            width: 169,
            renderCell: (params: GridRenderCellParams<DocumentItem>) => (
                <Typography variant="body2" noWrap>
                    {params.value || '-'}
                </Typography>
            ),
        },
        {
            field: 'doc_source',
            headerName: cfl(getString('source')),
            width: 120,
            valueGetter: (_, row) => row.doc_sources?.name || '',
            renderCell: (params: GridRenderCellParams<DocumentItem>) => (
                <Typography variant="body2" noWrap title={params.value || ''}>
                    {params.value || '-'}
                </Typography>
            ),
        },
        {
            field: 'direction',
            headerName: cfl(getString('category')),
            width: 91,
            align: 'center',
            headerAlign: 'center',
            renderCell: (params: GridRenderCellParams<DocumentItem>) => (
                <Box sx={{ display: 'flex', justifyContent: 'center', width: '100%' }}>
                    {renderDirectionIcon(params.value)}
                </Box>
            ),
        },
    ];

    if (showSiteInfoColumn) {
        columns.push({
            field: 'site_info',
            headerName: cfl(getString('siteInfo') || 'Site Info'),
            width: 150,
            renderCell: (params: GridRenderCellParams<DocumentItem>) => (
                <Typography variant="body2" noWrap title={params.value || ''}>
                    {params.value || '-'}
                </Typography>
            ),
        });
    }

    if (showAmountColumn) {
        columns.push({
            field: 'doc_addition.amount',
            headerName: cfl(getString('documentAmount') || 'Amount'),
            width: 130,
            align: 'right',
            headerAlign: 'right',
            valueGetter: (_, row) => row.doc_addition?.amount || null,
            renderCell: (params: GridRenderCellParams<DocumentItem>) => (
                <Typography
                    variant="body2"
                    sx={{ fontWeight: 'medium' }}
                    title={formatAmount(params.value)}
                >
                    {formatAmount(params.value)}
                </Typography>
            ),
        });
    }

    // ── NEW: Show uploaded_by column only when has_owner === true ────────────
    if (showOwnerColumns) {
        columns.push({
            field: 'uploaded_by',
            headerName: cfl(getString('uploadedBy') || 'Uploaded by'),
            width: 160,
            sortable: false,
            valueGetter: (_, row) => row.uploaded_by?.full_name ?? null,
            renderCell: (params: GridRenderCellParams<DocumentItem>) => (
                <Typography variant="body2" noWrap title={params.value || ''}>
                    {params.value || '-'}
                </Typography>
            ),
        });
    }

    // ── Locale text ───────────────────────────────────────────────────────────

    const localeText: Partial<GridLocaleText> = useMemo(
        () => ({
            noRowsLabel: getString('noDocumentsFound') || 'No items found',
            footerRowSelected: (count: number) => (
                <span>
                    {count !== 1
                        ? `${count} ${getString('rowsSelected') || 'rows selected'}`
                        : `${count} ${getString('rowSelected') || 'row selected'}`}
                </span>
            ),
            footerTotalRows: (
                <span>
                    {getString('totalRows') || 'Total rows'}: {totalCount}
                </span>
            ),
            paginationRowsPerPage: cfl(getString('rowsPerPage')) || 'Rows per page:',
            paginationDisplayedRows: ({
                                          from,
                                          to,
                                          count,
                                      }: {
                from: number;
                to: number;
                count: number;
            }) =>
                `${from}-${to} ${getString('of') || 'of'} ${
                    count !== -1
                        ? count
                        : `${cfl(getString('moreThan')) || 'more than'} ${to}`
                }`,
        }),
        [getString, totalCount],
    );

    // ── Render ────────────────────────────────────────────────────────────────

    if (error) {
        return (
            <Paper sx={{ p: 2 }}>
                <Alert severity="error">
                    {getString('errorLoadingDocuments')}: {error.message}
                </Alert>
            </Paper>
        );
    }

    return (
        <>
            <Paper sx={{ height: '100%', display: 'flex', flexDirection: 'column' }}>
                <DataGrid
                    rows={documents}
                    columns={columns}
                    loading={isLoading || sourcesLoading}
                    checkboxSelection
                    disableRowSelectionOnClick
                    paginationMode="server"
                    sortingMode="server"
                    onSortModelChange={handleSortModelChange}
                    rowCount={totalCount}
                    paginationModel={paginationModel}
                    onPaginationModelChange={handlePaginationModelChange}
                    pageSizeOptions={[10, 25, 50, 100]}
                    rowSelectionModel={selectionModel}
                    onRowSelectionModelChange={handleSelectionModelChange}
                    localeText={localeText}
                    sx={{
                        '& .MuiDataGrid-row': {
                            '&:hover .edit-button': { visibility: 'visible !important' },
                        },
                        '& .edit-button': { transition: 'visibility 0.2s' },
                        '& .MuiDataGrid-overlay': {
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            width: '100%',
                            paddingTop: '80px',
                        },
                        '& .MuiDataGrid-overlayWrapper': {
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            width: '100%',
                        },
                        '& .MuiDataGrid-overlayWrapperInner': {
                            textAlign: 'center',
                            width: '100%',
                        },
                    }}
                />
            </Paper>

            {/* ── PDF Preview ── */}
            <PDFPreviewModal_v_2
                open={previewModalOpen}
                onClose={handleClosePreview}
                pdfUrl={previewPdfUrl}
                previewLabelText={'documentPreview'}
                queryKeyName={'doc_comments'}
                loading={previewLoading}
                name={documents.find((d) => d.id === previewDocId)?.name || ''}
                id={previewDocId ?? undefined}
                getString={getString}
            />

            {/* ── Comments dialog (row-level, no row selection needed) ── */}
            {commentsDocId !== null && (
                <DocCommentsDialog
                    open={true}
                    onClose={handleCloseComments}
                    docId={commentsDocId}
                    docData={{ id: commentsDocId, name: commentsDocName }}
                    getString={getString}
                />
            )}

            {/* ── Delete confirm dialog ── */}
            <Dialog open={deleteDocId !== null} onClose={handleDeleteCancel} maxWidth="sm" fullWidth>
                <DialogTitle>{cfl(getString('confirmDocumentDelete') || 'Delete document')}</DialogTitle>
                <DialogContent>
                    <DialogContentText>
                        {getString('areYouSureYouWantToDeleteDocument', { documentName: deleteDocName })
                            || `Delete "${deleteDocName}"? This action cannot be undone.`}
                    </DialogContentText>
                </DialogContent>
                <DialogActions>
                    <Button
                        onClick={handleDeleteCancel}
                        disabled={deleteMutation.isPending}
                        color="secondary"
                    >
                        {cfl(getString('cancel'))}
                    </Button>
                    <Button
                        onClick={handleDeleteConfirm}
                        disabled={deleteMutation.isPending}
                        color="error"
                        variant="contained"
                        autoFocus
                        startIcon={deleteMutation.isPending
                            ? <CircularProgress size={16} color="inherit" />
                            : <DeleteIcon />
                        }
                    >
                        {deleteMutation.isPending
                            ? cfl(getString('deleting') || 'Deleting…')
                            : cfl(getString('delete') || 'Delete')
                        }
                    </Button>
                </DialogActions>
            </Dialog>

            {/* ── Rename confirm dialog ── */}
            <Dialog open={showConfirmation} onClose={handleCancelUpdate} maxWidth="sm" fullWidth>
                <DialogTitle>{cfl(getString('confirmDocumentNameChange'))}</DialogTitle>
                <DialogContent>
                    <DialogContentText>
                        {getString('areYouSureYouWantToChangeDocumentName', {
                            documentId: pendingUpdate?.docId,
                            newName: pendingUpdate?.newName,
                        })}
                    </DialogContentText>
                </DialogContent>
                <DialogActions>
                    <Button
                        onClick={handleCancelUpdate}
                        disabled={updateMutation.isPending}
                        color="secondary"
                    >
                        {cfl(getString('cancel'))}
                    </Button>
                    <Button
                        onClick={handleConfirmUpdate}
                        disabled={updateMutation.isPending}
                        color="primary"
                        variant="contained"
                        autoFocus
                    >
                        {updateMutation.isPending ? (
                            <CircularProgress size={24} />
                        ) : (
                            cfl(getString('confirm'))
                        )}
                    </Button>
                </DialogActions>
            </Dialog>

            {/* ── Snackbar ── */}
            <Snackbar
                open={snackbar.open}
                autoHideDuration={6000}
                onClose={handleCloseSnackbar}
                anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
            >
                <MuiAlert
                    onClose={handleCloseSnackbar}
                    severity={snackbar.severity}
                    sx={{ width: '100%' }}
                    variant="filled"
                >
                    {snackbar.message}
                </MuiAlert>
            </Snackbar>
        </>
    );
}