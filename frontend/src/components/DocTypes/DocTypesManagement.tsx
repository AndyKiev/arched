// components/DocTypes/DocTypesManagement.tsx
//
// Standalone doc-types manager, meant to be dropped into DynamicEssenceCRUD's
// `extraTabs`. The base doc-type records are shown as accordion headers with
// full CRUD (create via the toolbar, edit/delete per header); expanding one
// reveals its source links (doc_types_by_source) in a DataGrid, which have
// their own add / edit / delete.
//
// The community DataGrid has no master/detail row expansion, so the parent
// level uses MUI Accordions instead (child details mount lazily on expand).

import { useMemo, useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
    Box,
    Paper,
    Typography,
    TextField,
    IconButton,
    Tooltip,
    Chip,
    Accordion,
    AccordionSummary,
    AccordionDetails,
    Alert,
    CircularProgress,
    Snackbar,
    Dialog,
    DialogTitle,
    DialogContent,
    DialogContentText,
    DialogActions,
    Button,
    InputAdornment,
} from '@mui/material';
import {
    DataGrid,
    type GridColDef,
    type GridRenderCellParams,
} from '@mui/x-data-grid';
import ExpandMoreIcon from '@mui/icons-material/ExpandMore';
import AddIcon from '@mui/icons-material/Add';
import DeleteIcon from '@mui/icons-material/Delete';
import EditIcon from '@mui/icons-material/Edit';
import RefreshIcon from '@mui/icons-material/Refresh';
import SearchIcon from '@mui/icons-material/Search';

import useString from '../../hooks/useString.ts';
import str from '../../strings/str.ts';
import cfl from '../../utils/cfl.ts';
import { useCanCreate } from '../../hooks/usePermissions.ts';

import {
    fetchDocTypesLarge,
    deleteDocType,
    deleteDocTypeBySource,
    extractApiError,
    DOC_TYPES_QUERY_KEY,
    type DocTypeLarge,
    type DocTypeBySource,
} from "./docTypesApi.ts";
import AddDocTypeSourceModal from "./AddDocTypeSourceModal.tsx";
import DocTypeModal from "./DocTypeModal.tsx";

// Scope key for the doc-types create permission, resolved against the active
// tab: ui_permissions.scopes[activeTab].docTypes.create. Change this string if
// the backend uses a different essence key for doc types under "directories".
const DOC_TYPES_SCOPE_KEY = 'doc_types';

interface SnackbarState {
    open: boolean;
    message: string;
    severity: 'success' | 'error';
}

interface AddModalState {
    open: boolean;
    mode: 'create' | 'edit';
    docTypeId: number | null;
    docTypeName: string;
    detail: DocTypeBySource | null;
}

interface DeleteState {
    open: boolean;
    id: number | null;
    label: string;
}

// Parent doc_type create / edit modal state.
interface DocTypeModalState {
    open: boolean;
    mode: 'create' | 'edit';
    docType: DocTypeLarge | null;
}

// Parent doc_type delete confirmation state.
interface DocTypeDeleteState {
    open: boolean;
    id: number | null;
    label: string;
    childCount: number;
}

export default function DocTypesManagement() {
    const getString = useString({ str });
    const queryClient = useQueryClient();

    // create permission for doc types within the active top-level tab.
    // Missing scope / `create: false` => the create / "+" buttons are disabled.
    const canCreate = useCanCreate(DOC_TYPES_SCOPE_KEY);

    const [search, setSearch] = useState('');
    const [snackbar, setSnackbar] = useState<SnackbarState>({
        open: false,
        message: '',
        severity: 'success',
    });

    // ── child (doc_types_by_source) modal + delete state ─────────────────────
    const [addModal, setAddModal] = useState<AddModalState>({
        open: false,
        mode: 'create',
        docTypeId: null,
        docTypeName: '',
        detail: null,
    });
    const [deleteState, setDeleteState] = useState<DeleteState>({
        open: false,
        id: null,
        label: '',
    });

    // ── parent (doc_type) modal + delete state ───────────────────────────────
    const [docTypeModal, setDocTypeModal] = useState<DocTypeModalState>({
        open: false,
        mode: 'create',
        docType: null,
    });
    const [docTypeDeleteState, setDocTypeDeleteState] = useState<DocTypeDeleteState>({
        open: false,
        id: null,
        label: '',
        childCount: 0,
    });

    const {
        data: docTypes = [],
        isLoading,
        error,
        refetch,
    } = useQuery({
        queryKey: DOC_TYPES_QUERY_KEY,
        queryFn: fetchDocTypesLarge,
        staleTime: 5 * 60 * 1000,
    });

    // ── mutations ─────────────────────────────────────────────────────────────

    const deleteMutation = useMutation({
        mutationFn: deleteDocTypeBySource,
        onSuccess: async () => {
            await queryClient.invalidateQueries({ queryKey: DOC_TYPES_QUERY_KEY });
            setSnackbar({
                open: true,
                message: getString('docTypeSourceDeleted'),
                severity: 'success',
            });
            setDeleteState({ open: false, id: null, label: '' });
        },
        onError: (err: unknown) => {
            setSnackbar({
                open: true,
                message: extractApiError(err),
                severity: 'error',
            });
            setDeleteState({ open: false, id: null, label: '' });
        },
    });

    const deleteDocTypeMutation = useMutation({
        mutationFn: deleteDocType,
        onSuccess: async () => {
            await queryClient.invalidateQueries({ queryKey: DOC_TYPES_QUERY_KEY });
            setSnackbar({
                open: true,
                message: getString('docTypeDeleted'),
                severity: 'success',
            });
            setDocTypeDeleteState({ open: false, id: null, label: '', childCount: 0 });
        },
        onError: (err: unknown) => {
            setSnackbar({
                open: true,
                message: extractApiError(err),
                severity: 'error',
            });
            setDocTypeDeleteState({ open: false, id: null, label: '', childCount: 0 });
        },
    });

    // ── helpers ───────────────────────────────────────────────────────────────

    const directionLabel = (dir: string | null): string => {
        if (dir === 'in') return cfl(getString('directionIn'));
        if (dir === 'out') return cfl(getString('directionOut'));
        if (dir === 'both') return cfl(getString('directionBoth'));
        return dir ?? '-';
    };

    const askDelete = (row: DocTypeBySource) => {
        const label = [row.doc_source?.name, row.external_code]
            .filter(Boolean)
            .join(' — ');
        setDeleteState({ open: true, id: row.id, label });
    };

    const askEdit = (row: DocTypeBySource) => {
        setAddModal({
            open: true,
            mode: 'edit',
            docTypeId: row.doc_type_id,
            docTypeName: row.doc_type?.name ?? '',
            detail: row,
        });
    };

    const closeModal = () =>
        setAddModal({
            open: false,
            mode: 'create',
            docTypeId: null,
            docTypeName: '',
            detail: null,
        });

    // parent (doc_type) actions
    const askCreateDocType = () => {
        if (!canCreate) return;
        setDocTypeModal({ open: true, mode: 'create', docType: null });
    };

    const askEditDocType = (docType: DocTypeLarge) =>
        setDocTypeModal({ open: true, mode: 'edit', docType });

    const askDeleteDocType = (docType: DocTypeLarge) =>
        setDocTypeDeleteState({
            open: true,
            id: docType.id,
            label: docType.name,
            childCount: docType.doc_types_by_source?.length ?? 0,
        });

    const closeDocTypeModal = () =>
        setDocTypeModal({ open: false, mode: 'create', docType: null });

    // Child grid columns — one set reused by every accordion.
    const childColumns: GridColDef<DocTypeBySource>[] = useMemo(
        () => [
            {
                field: 'source',
                headerName: cfl(getString('source')),
                flex: 1.4,
                minWidth: 160,
                sortable: true,
                valueGetter: (_value, row) => row.doc_source?.name ?? '',
            },
            {
                field: 'external_code',
                headerName: cfl(getString('externalCode')),
                flex: 1,
                minWidth: 120,
                valueGetter: (_value, row) => row.external_code ?? '-',
            },
            {
                field: 'external_status',
                headerName: cfl(getString('externalStatus')),
                flex: 1,
                minWidth: 120,
                valueGetter: (_value, row) => row.external_status ?? '-',
            },
            {
                field: 'direction',
                headerName: cfl(getString('direction')),
                flex: 0.8,
                minWidth: 110,
                valueGetter: (_value, row) => directionLabel(row.direction),
            },
            {
                field: 'activated',
                headerName: cfl(getString('activatedField')),
                flex: 0.7,
                minWidth: 110,
                sortable: true,
                renderCell: (params: GridRenderCellParams<DocTypeBySource>) => (
                    <Chip
                        size="small"
                        color={params.row.activated ? 'success' : 'default'}
                        variant={params.row.activated ? 'filled' : 'outlined'}
                        label={getString(params.row.activated ? 'activeYes' : 'activeNo')}
                    />
                ),
            },
            {
                field: '__actions__',
                headerName: cfl(getString('actions')),
                width: 104,
                sortable: false,
                filterable: false,
                align: 'center',
                headerAlign: 'center',
                renderCell: (params: GridRenderCellParams<DocTypeBySource>) => (
                    <Box sx={{ display: 'flex' }}>
                        <Tooltip title={cfl(getString('edit'))}>
                            <span>
                                <IconButton
                                    size="small"
                                    color="primary"
                                    onClick={() => askEdit(params.row)}
                                    disabled={deleteMutation.isPending}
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
                                    onClick={() => askDelete(params.row)}
                                    disabled={deleteMutation.isPending}
                                >
                                    <DeleteIcon fontSize="small" />
                                </IconButton>
                            </span>
                        </Tooltip>
                    </Box>
                ),
            },
        ],
        // getString identity changes with language; deleteMutation.isPending
        // toggles the disabled state.
        // eslint-disable-next-line react-hooks/exhaustive-deps
        [getString, deleteMutation.isPending],
    );

    const filtered: DocTypeLarge[] = useMemo(() => {
        const q = search.trim().toLowerCase();
        if (!q) return docTypes;
        return docTypes.filter(
            (d) =>
                d.name.toLowerCase().includes(q) ||
                (d.description?.toLowerCase().includes(q) ?? false),
        );
    }, [docTypes, search]);

    if (error) {
        return (
            <Alert severity="error" sx={{ m: 2 }}>
                {getString('errorLoadingDocTypes', {
                    message: extractApiError(error),
                })}
            </Alert>
        );
    }

    return (
        <Box sx={{ width: '100%' }}>
            {/* Header: search + count + create + refresh */}
            <Box
                sx={{
                    mb: 2,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 2,
                    flexWrap: 'wrap',
                }}
            >
                <TextField
                    size="small"
                    placeholder={cfl(getString('searchDocType'))}
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    sx={{ minWidth: 260 }}
                    slotProps={{
                        input: {
                            startAdornment: (
                                <InputAdornment position="start">
                                    <SearchIcon fontSize="small" />
                                </InputAdornment>
                            ),
                        },
                    }}
                />
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                    <Typography variant="h6">
                        {cfl(getString('docTypesTitle'))} ({filtered.length})
                    </Typography>
                    <Tooltip title={cfl(getString('addDocType'))}>
                        <span>
                            <Button
                                variant="contained"
                                size="small"
                                startIcon={<AddIcon />}
                                onClick={askCreateDocType}
                                disabled={!canCreate}
                            >
                                {cfl(getString('addDocType'))}
                            </Button>
                        </span>
                    </Tooltip>
                    <Tooltip title={cfl(getString('refresh'))}>
                        <IconButton onClick={() => refetch()} size="small">
                            <RefreshIcon />
                        </IconButton>
                    </Tooltip>
                </Box>
            </Box>

            {isLoading ? (
                <Box sx={{ display: 'flex', justifyContent: 'center', p: 4 }}>
                    <CircularProgress />
                </Box>
            ) : filtered.length === 0 ? (
                <Paper variant="outlined" sx={{ p: 4, textAlign: 'center' }}>
                    <Typography color="text.secondary">
                        {getString('noDocTypesAvailable')}
                    </Typography>
                </Paper>
            ) : (
                filtered.map((docType) => {
                    const children = docType.doc_types_by_source ?? [];
                    return (
                        <Accordion
                            key={docType.id}
                            disableGutters
                            slotProps={{ transition: { unmountOnExit: true } }}
                        >
                            <AccordionSummary expandIcon={<ExpandMoreIcon />}>
                                <Box
                                    sx={{
                                        display: 'flex',
                                        alignItems: 'center',
                                        justifyContent: 'space-between',
                                        width: '100%',
                                        pr: 1,
                                        gap: 1,
                                    }}
                                >
                                    <Box
                                        sx={{
                                            display: 'flex',
                                            flexDirection: 'column',
                                            minWidth: 0,
                                            flex: 1,
                                        }}
                                    >
                                        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
                                            <Typography sx={{ fontWeight: 600 }}>
                                                {docType.name}
                                            </Typography>
                                            <Chip size="small" variant="outlined" label={children.length} />
                                        </Box>
                                        {docType.description && (
                                            <Typography
                                                variant="caption"
                                                color="text.secondary"
                                                sx={{
                                                    mt: 0.25,
                                                    overflow: 'hidden',
                                                    textOverflow: 'ellipsis',
                                                    whiteSpace: 'nowrap',
                                                }}
                                            >
                                                {docType.description}
                                            </Typography>
                                        )}
                                    </Box>
                                    <Box sx={{ display: 'flex', alignItems: 'center' }}>
                                        {/* edit doc_type */}
                                        <Tooltip title={cfl(getString('editDocType'))}>
                                            <span>
                                                <IconButton
                                                    size="small"
                                                    color="primary"
                                                    component="div"
                                                    onClick={(e) => {
                                                        e.stopPropagation();
                                                        askEditDocType(docType);
                                                    }}
                                                >
                                                    <EditIcon fontSize="small" />
                                                </IconButton>
                                            </span>
                                        </Tooltip>
                                        {/* delete doc_type */}
                                        <Tooltip title={cfl(getString('deleteDocType'))}>
                                            <span>
                                                <IconButton
                                                    size="small"
                                                    color="error"
                                                    component="div"
                                                    onClick={(e) => {
                                                        e.stopPropagation();
                                                        askDeleteDocType(docType);
                                                    }}
                                                >
                                                    <DeleteIcon fontSize="small" />
                                                </IconButton>
                                            </span>
                                        </Tooltip>
                                        {/* add source link */}
                                        <Tooltip title={cfl(getString('addDocTypeSource'))}>
                                            <span>
                                                <IconButton
                                                    size="small"
                                                    color="primary"
                                                    component="div"
                                                    disabled={!canCreate}
                                                    onClick={(e) => {
                                                        e.stopPropagation();
                                                        if (!canCreate) return;
                                                        setAddModal({
                                                            open: true,
                                                            mode: 'create',
                                                            docTypeId: docType.id,
                                                            docTypeName: docType.name,
                                                            detail: null,
                                                        });
                                                    }}
                                                >
                                                    <AddIcon fontSize="small" />
                                                </IconButton>
                                            </span>
                                        </Tooltip>
                                    </Box>
                                </Box>
                            </AccordionSummary>
                            <AccordionDetails sx={{ pt: 0 }}>
                                {children.length === 0 ? (
                                    <Typography variant="body2" color="text.secondary" sx={{ py: 2 }}>
                                        {getString('noSourcesForType')}
                                    </Typography>
                                ) : (
                                    <DataGrid
                                        rows={children}
                                        columns={childColumns}
                                        getRowId={(row) => row.id}
                                        density="compact"
                                        autoHeight
                                        hideFooter={children.length <= 100}
                                        disableRowSelectionOnClick
                                        pageSizeOptions={[25, 50, 100]}
                                        initialState={{
                                            pagination: { paginationModel: { pageSize: 100 } },
                                        }}
                                    />
                                )}
                            </AccordionDetails>
                        </Accordion>
                    );
                })
            )}

            {/* Parent doc_type create / edit modal */}
            <DocTypeModal
                open={docTypeModal.open}
                mode={docTypeModal.mode}
                docType={docTypeModal.docType}
                onClose={closeDocTypeModal}
                onSaved={(message) =>
                    setSnackbar({ open: true, message, severity: 'success' })
                }
            />

            {/* Add / edit source modal */}
            <AddDocTypeSourceModal
                open={addModal.open}
                mode={addModal.mode}
                docTypeId={addModal.docTypeId}
                docTypeName={addModal.docTypeName}
                detail={addModal.detail}
                onClose={closeModal}
                onSaved={(message) =>
                    setSnackbar({ open: true, message, severity: 'success' })
                }
            />

            {/* Parent doc_type delete confirmation */}
            <Dialog
                open={docTypeDeleteState.open}
                onClose={() =>
                    setDocTypeDeleteState({ open: false, id: null, label: '', childCount: 0 })
                }
                maxWidth="xs"
                fullWidth
            >
                <DialogTitle>{getString('deleteDocTypeTitle')}</DialogTitle>
                <DialogContent>
                    <DialogContentText>
                        {getString('deleteDocTypeText', { name: docTypeDeleteState.label })}
                    </DialogContentText>
                    {docTypeDeleteState.childCount > 0 && (
                        <Alert severity="warning" sx={{ mt: 2 }}>
                            {getString('deleteDocTypeHasSources', {
                                count: String(docTypeDeleteState.childCount),
                            })}
                        </Alert>
                    )}
                </DialogContent>
                <DialogActions>
                    <Button
                        onClick={() =>
                            setDocTypeDeleteState({
                                open: false,
                                id: null,
                                label: '',
                                childCount: 0,
                            })
                        }
                        disabled={deleteDocTypeMutation.isPending}
                    >
                        {getString('cancel')}
                    </Button>
                    <Button
                        color="error"
                        variant="contained"
                        onClick={() =>
                            docTypeDeleteState.id != null &&
                            deleteDocTypeMutation.mutate(docTypeDeleteState.id)
                        }
                        disabled={deleteDocTypeMutation.isPending}
                        startIcon={
                            deleteDocTypeMutation.isPending ? (
                                <CircularProgress size={18} color="inherit" />
                            ) : (
                                <DeleteIcon />
                            )
                        }
                    >
                        {getString('delete')}
                    </Button>
                </DialogActions>
            </Dialog>

            {/* Child source delete confirmation */}
            <Dialog
                open={deleteState.open}
                onClose={() => setDeleteState({ open: false, id: null, label: '' })}
                maxWidth="xs"
                fullWidth
            >
                <DialogTitle>{getString('deleteSourceTitle')}</DialogTitle>
                <DialogContent>
                    <DialogContentText>
                        {getString('deleteSourceText', { name: deleteState.label })}
                    </DialogContentText>
                </DialogContent>
                <DialogActions>
                    <Button
                        onClick={() => setDeleteState({ open: false, id: null, label: '' })}
                        disabled={deleteMutation.isPending}
                    >
                        {getString('cancel')}
                    </Button>
                    <Button
                        color="error"
                        variant="contained"
                        onClick={() =>
                            deleteState.id != null && deleteMutation.mutate(deleteState.id)
                        }
                        disabled={deleteMutation.isPending}
                        startIcon={
                            deleteMutation.isPending ? (
                                <CircularProgress size={18} color="inherit" />
                            ) : (
                                <DeleteIcon />
                            )
                        }
                    >
                        {getString('delete')}
                    </Button>
                </DialogActions>
            </Dialog>

            <Snackbar
                open={snackbar.open}
                autoHideDuration={5000}
                onClose={() => setSnackbar((prev) => ({ ...prev, open: false }))}
                anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
            >
                <Alert
                    severity={snackbar.severity}
                    onClose={() => setSnackbar((prev) => ({ ...prev, open: false }))}
                    sx={{ width: '100%' }}
                >
                    {snackbar.message}
                </Alert>
            </Snackbar>
        </Box>
    );
}