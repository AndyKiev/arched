// GlnSearch.tsx
import { useState, useCallback } from 'react';
import {
    Box,
    Button,
    Dialog,
    DialogTitle,
    DialogContent,
    DialogContentText,
    DialogActions,
    TextField,
    Typography,
    IconButton,
    Chip,
    Alert,
    CircularProgress,
    Paper,
    Switch,
    Snackbar,
    Alert as MuiAlert,
    Tooltip,
} from '@mui/material';
import AddIcon from '@mui/icons-material/Add';
import EditIcon from '@mui/icons-material/Edit';
import QrCodeIcon from '@mui/icons-material/QrCode';
import CloseIcon from '@mui/icons-material/Close';
import DeleteIcon from '@mui/icons-material/Delete';
import CheckIcon from '@mui/icons-material/Check';
import {
    DataGrid,
    type GridColDef,
    type GridRenderCellParams,
} from '@mui/x-data-grid';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import useString from "../../hooks/useString.ts";
import {type Gln, glnApi, type GlnCreate} from "./glnApi.ts";
import cfl from "../../utils/cfl.ts";
import str from "../../strings/str.ts";
import type {GetStringFn} from "../../types/getStringFn.ts";
import {useCanCreate} from "../../hooks/usePermissions.ts";

const GLN_SCOPE_KEY = 'gln';

// ── Types ─────────────────────────────────────────────────────────────────────

interface SnackbarState {
    open: boolean;
    message: string;
    severity: 'success' | 'error';
}

// ── Create GLN Dialog ─────────────────────────────────────────────────────────

interface CreateGlnDialogProps {
    open: boolean;
    onClose: () => void;
    getString: GetStringFn;
    onCreated: (gln: Gln) => void;
}

function CreateGlnDialog({ open, onClose, getString, onCreated }: CreateGlnDialogProps) {
    const [glnValue, setGlnValue] = useState('');
    const [fieldError, setFieldError] = useState('');
    const canCreate = useCanCreate(GLN_SCOPE_KEY);
    const { mutate, isPending, error, reset: resetMutation } = useMutation<Gln, Error, GlnCreate>({
        mutationFn: glnApi.create,
        onSuccess: (created) => {
            onCreated(created);
            handleClose();
        },
    });

    function handleClose() {
        setGlnValue('');
        setFieldError('');
        resetMutation();
        onClose();
    }

    function validate(): boolean {
        if (!glnValue.trim()) {
            setFieldError(getString('glnIsRequired'));
            return false;
        }
        if (glnValue.trim().length !== 13) {
            setFieldError(getString('glnMustBe13Digits'));
            return false;
        }
        if (!/^\d+$/.test(glnValue.trim())) {
            setFieldError(getString('glnMustBeNumeric'));
            return false;
        }
        setFieldError('');
        return true;
    }

    function handleSubmit() {
        if (!validate()) return;

        mutate({
            gln: glnValue.trim(),
        });
    }

    return (
        <Dialog open={open} onClose={handleClose} maxWidth="xs" fullWidth>
            <DialogTitle
                sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}
            >
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                    <QrCodeIcon fontSize="small" color="primary" />
                    {getString('newGln')}
                </Box>
                <IconButton size="small" onClick={handleClose}>
                    <CloseIcon fontSize="small" />
                </IconButton>
            </DialogTitle>

            <DialogContent dividers sx={{ display: 'flex', flexDirection: 'column', gap: 2, pt: 2 }}>
                {error && (
                    <Alert severity="error" onClose={resetMutation}>
                        {getString('errorCreatingGln', { errorMessage: error.message })}
                    </Alert>
                )}

                <TextField
                    label={getString('gln')}
                    required
                    fullWidth
                    size="small"
                    value={glnValue}
                    onChange={(e) => setGlnValue(e.target.value.replace(/\D/g, ''))}
                    error={!!fieldError}
                    helperText={fieldError || getString('glnHelperText')}
                    slotProps={{
                        htmlInput: {
                            inputMode: 'numeric',
                            maxLength: 13,
                            placeholder: '4823090199463'
                        }
                    }}
                />
            </DialogContent>

            <DialogActions sx={{ px: 3, py: 2 }}>
                <Button onClick={handleClose} disabled={isPending}>
                    {getString('cancel')}
                </Button>
                <Button
                    variant="contained"
                    onClick={handleSubmit}
                    // disabled={isPending}
                    disabled={!canCreate||isPending}
                    startIcon={isPending ? <CircularProgress size={14} /> : <AddIcon />}
                >
                    {getString('create')}
                </Button>
            </DialogActions>
        </Dialog>
    );
}

// ── Boolean Switch cell for is_active ─────────────────────────────────────────

interface BoolSwitchCellProps {
    row: Gln;
    onToggle: (id: number) => void;
    isSaving: boolean;
    isRowInEditMode: boolean;
    getString: GetStringFn;
}

function BoolSwitchCell({
                            row,
                            onToggle,
                            isSaving,
                            isRowInEditMode,
                            getString,
                        }: BoolSwitchCellProps) {
    const value = row.is_active ?? false;
    const [pendingToggle, setPendingToggle] = useState<boolean | null>(null);

    const handleToggleClick = () => {
        setPendingToggle(!value);
    };

    const handleConfirmToggle = () => {
        if (pendingToggle !== null) {
            onToggle(row.id);
            setPendingToggle(null);
        }
    };

    const handleCancelToggle = () => {
        setPendingToggle(null);
    };

    return (
        <>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.75, height: '100%' }}>
                <Switch
                    size="small"
                    checked={value}
                    disabled={isSaving || !isRowInEditMode}
                    onChange={handleToggleClick}
                />
                <Chip
                    label={value ? getString('active') : getString('inactive')}
                    size="small"
                    color={value ? 'success' : 'default'}
                    variant="outlined"
                />
            </Box>

            {/* Confirm toggle dialog */}
            <Dialog
                open={pendingToggle !== null}
                onClose={handleCancelToggle}
                maxWidth="xs"
                fullWidth
            >
                <DialogTitle>{getString('confirmUpdate')}</DialogTitle>
                <DialogContent>
                    <DialogContentText>
                        {getString('confirmToggleActiveStatus', {
                            value: pendingToggle ? getString('active') : getString('inactive'),
                        })}
                    </DialogContentText>
                </DialogContent>
                <DialogActions sx={{ px: 3, py: 2 }}>
                    <Button onClick={handleCancelToggle} disabled={isSaving}>
                        {getString('cancel')}
                    </Button>
                    <Button
                        variant="contained"
                        color="primary"
                        disabled={isSaving}
                        startIcon={isSaving ? <CircularProgress size={14} /> : <CheckIcon />}
                        onClick={handleConfirmToggle}
                    >
                        {getString('saveChanges')}
                    </Button>
                </DialogActions>
            </Dialog>
        </>
    );
}

// ── Main component ────────────────────────────────────────────────────────────

export default function GlnSearch() {
    const getString = useString({ str });
    const queryClient = useQueryClient();

    // create permission for GLNs within the active tab; missing/false => disabled.
    const canCreate = useCanCreate(GLN_SCOPE_KEY);

    const [dialogOpen, setDialogOpen] = useState(false);
    const [editingId, setEditingId] = useState<number | null>(null);
    const [confirmDeleteId, setConfirmDeleteId] = useState<number | null>(null);
    const [snackbar, setSnackbar] = useState<SnackbarState>({
        open: false,
        message: '',
        severity: 'success',
    });

    // ── Query ─────────────────────────────────────────────────────────────────

    const { data, isFetching, isError, error } = useQuery<Gln[], Error>({
        queryKey: ['glns'],
        queryFn: glnApi.getAll,
        staleTime: 30_000,
    });

    // ── Toggle active mutation ────────────────────────────────────────────────

    const toggleMutation = useMutation<Gln, Error, number>({
        mutationFn: glnApi.toggleActive,
        onSuccess: async () => {
            // Invalidate the query to refetch the data
            await queryClient.invalidateQueries({ queryKey: ['glns'] });
            showSnackbar(getString('glnUpdatedSuccessfully'), 'success');
            setEditingId(null);
        },
        onError: (err) => {
            showSnackbar(
                getString('errorUpdatingGln', { errorMessage: err.message }),
                'error',
            );
        },
    });

    const handleToggleActive = useCallback(
        (id: number) => {
            toggleMutation.mutate(id);
        },
        [toggleMutation],
    );

    // ── Delete mutation ───────────────────────────────────────────────────────

    const deleteMutation = useMutation<void, Error, number>({
        mutationFn: glnApi.remove,
        onSuccess: async () => {
            // Invalidate the query to refetch the data
            await queryClient.invalidateQueries({ queryKey: ['glns'] });
            showSnackbar(getString('glnDeletedSuccessfully'), 'success');
        },
        onError: async (err) => {
            showSnackbar(
                getString('errorDeletingGln', { errorMessage: err.message }),
                'error',
            );
        },
    });

    // ── Create handler ────────────────────────────────────────────────────────

    async function handleCreated(gln: Gln) {
        // Invalidate the query to refetch the data
        await queryClient.invalidateQueries({ queryKey: ['glns'] });
        showSnackbar(getString('glnCreatedSuccessfully'), 'success');
    }

    // ── Edit mode handlers ────────────────────────────────────────────────────

    function handleStartEdit(id: number) {
        setEditingId(id);
    }

    function handleDiscardEdit() {
        setEditingId(null);
    }

    // ── Snackbar ──────────────────────────────────────────────────────────────

    function showSnackbar(message: string, severity: SnackbarState['severity']) {
        setSnackbar({ open: true, message, severity });
    }

    function handleCloseSnackbar() {
        setSnackbar((s) => ({ ...s, open: false }));
    }

    // ── Derived ───────────────────────────────────────────────────────────────

    const showGrid = !!data && data.length > 0;
    const isSaving = toggleMutation.isPending || deleteMutation.isPending;

    // ── Columns ───────────────────────────────────────────────────────────────

    const columns: GridColDef<Gln>[] = [
        {
            field: 'id',
            headerName: 'ID',
            width: 80
        },
        {
            field: 'gln',
            headerName: getString('gln'),
            flex: 1,
            minWidth: 200,
            renderCell: (params: GridRenderCellParams<Gln>) => (
                <Typography variant="body2" fontFamily="monospace" fontSize="0.9rem">
                    {params.value || '—'}
                </Typography>
            ),
        },
        {
            field: 'is_active',
            headerName: getString('active'),
            width: 150,
            renderCell: (params: GridRenderCellParams<Gln>) => (
                <BoolSwitchCell
                    row={params.row}
                    onToggle={handleToggleActive}
                    isSaving={isSaving}
                    isRowInEditMode={editingId === params.row.id}
                    getString={getString}
                />
            ),
        },
        {
            field: 'actions',
            headerName: cfl(getString('actions')),
            width: 96,
            sortable: false,
            filterable: false,
            disableColumnMenu: true,
            align: 'center',
            headerAlign: 'center',
            renderCell: (params: GridRenderCellParams<Gln>) => {
                const isEditing = editingId === params.row.id;

                if (isEditing) {
                    return (
                        <Tooltip title={getString('discardChanges')}>
                            <span>
                                <IconButton
                                    size="small"
                                    onClick={handleDiscardEdit}
                                    disabled={isSaving}
                                    sx={{ p: 0.5 }}
                                >
                                    <CloseIcon sx={{ fontSize: 18 }} />
                                </IconButton>
                            </span>
                        </Tooltip>
                    );
                }

                return (
                    <Box sx={{ display: 'flex', gap: 0.5 }}>
                        <Tooltip title={getString('edit')}>
                            <span>
                                <IconButton
                                    size="small"
                                    color="primary"
                                    onClick={() => handleStartEdit(params.row.id)}
                                    disabled={isSaving}
                                    sx={{ p: 0.5 }}
                                >
                                    <EditIcon sx={{ fontSize: 18 }} />
                                </IconButton>
                            </span>
                        </Tooltip>
                        <Tooltip title={getString('delete')}>
                            <span>
                                <IconButton
                                    size="small"
                                    color="error"
                                    onClick={() => setConfirmDeleteId(params.row.id)}
                                    disabled={isSaving}
                                    sx={{ p: 0.5 }}
                                >
                                    <DeleteIcon sx={{ fontSize: 18 }} />
                                </IconButton>
                            </span>
                        </Tooltip>
                    </Box>
                );
            },
        },
    ];

    // ── Render ────────────────────────────────────────────────────────────────

    return (
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
            {/* Toolbar */}
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
                <Typography variant="h6" sx={{ fontWeight: 600 }}>
                    {getString('glnManagement')}
                </Typography>

                <Box sx={{ flexGrow: 1 }} />

                <Button
                    variant="contained"
                    startIcon={<AddIcon />}
                    onClick={() => setDialogOpen(true)}
                    disabled={!canCreate}
                >
                    {getString('addGln')}
                </Button>
            </Box>

            {isError && (
                <Alert severity="error">
                    {getString('errorFetchingGlns', { errorMessage: error?.message ?? '' })}
                </Alert>
            )}

            {showGrid && (
                <Paper variant="outlined" sx={{ borderRadius: 1 }}>
                    <DataGrid
                        rows={data}
                        columns={columns as GridColDef[]}
                        autoHeight
                        disableRowSelectionOnClick
                        pageSizeOptions={[5, 10, 25, 50]}
                        initialState={{ pagination: { paginationModel: { pageSize: 25 } } }}
                        rowHeight={42}
                        sx={{
                            border: 0,
                            '& .MuiDataGrid-columnHeaders': { backgroundColor: 'grey.50' },
                            '& .MuiDataGrid-cell': { display: 'flex', alignItems: 'center' },
                        }}
                        loading={isFetching}
                    />
                </Paper>
            )}

            {!showGrid && !isFetching && !isError && (
                <Alert severity="info">
                    {getString('noGlnsFound')}
                </Alert>
            )}

            {/* ── Create dialog ─────────────────────────────────────────────── */}
            <CreateGlnDialog
                open={dialogOpen}
                onClose={() => setDialogOpen(false)}
                getString={getString}
                onCreated={handleCreated}
            />

            {/* ── Confirm delete dialog ─────────────────────────────────────── */}
            <Dialog
                open={confirmDeleteId !== null}
                onClose={() => setConfirmDeleteId(null)}
                maxWidth="xs"
                fullWidth
            >
                <DialogTitle>{getString('confirmDelete')}</DialogTitle>
                <DialogContent>
                    <DialogContentText>
                        {getString('confirmDeleteGln')}
                    </DialogContentText>
                </DialogContent>
                <DialogActions sx={{ px: 3, py: 2 }}>
                    <Button
                        onClick={() => setConfirmDeleteId(null)}
                        disabled={deleteMutation.isPending}
                    >
                        {getString('cancel')}
                    </Button>
                    <Button
                        variant="contained"
                        color="error"
                        disabled={deleteMutation.isPending}
                        startIcon={
                            deleteMutation.isPending ? (
                                <CircularProgress size={14} />
                            ) : (
                                <DeleteIcon />
                            )
                        }
                        onClick={() => {
                            if (confirmDeleteId !== null) {
                                deleteMutation.mutate(confirmDeleteId);
                                setConfirmDeleteId(null);
                            }
                        }}
                    >
                        {getString('delete')}
                    </Button>
                </DialogActions>
            </Dialog>

            {/* ── Snackbar ──────────────────────────────────────────────────── */}
            <Snackbar
                open={snackbar.open}
                autoHideDuration={4000}
                onClose={handleCloseSnackbar}
                anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
            >
                <MuiAlert
                    onClose={handleCloseSnackbar}
                    severity={snackbar.severity}
                    variant="filled"
                    sx={{ width: '100%' }}
                >
                    {snackbar.message}
                </MuiAlert>
            </Snackbar>
        </Box>
    );
}