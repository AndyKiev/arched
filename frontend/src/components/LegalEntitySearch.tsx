import React, { useState, useRef, useCallback } from 'react';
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
    InputAdornment,
    IconButton,
    Chip,
    Alert,
    CircularProgress,
    Paper,
    Switch,
    Snackbar,
    Alert as MuiAlert,
    MenuItem,
    Tooltip,
} from '@mui/material';
import SearchIcon from '@mui/icons-material/Search';
import AddIcon from '@mui/icons-material/Add';
import BusinessIcon from '@mui/icons-material/Business';
import CloseIcon from '@mui/icons-material/Close';
import DeleteIcon from '@mui/icons-material/Delete';
import EditIcon from '@mui/icons-material/Edit';
import CheckIcon from '@mui/icons-material/Check';
import UndoIcon from '@mui/icons-material/Undo';
import {
    DataGrid,
    type GridColDef,
    type GridRenderCellParams,
    type GridRowModel,
} from '@mui/x-data-grid';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';

import useString from '../hooks/useString.ts';
import str from '../strings/str.ts';
import {
    legalEntitiesApi,
    type LegalEntity,
    type LegalEntityCreate,
    type LegalEntityPartialUpdate,
} from './legalEntitiesApi.ts';
import cfl from '../utils/cfl.ts';
import { useCanCreate } from '../hooks/usePermissions.ts';

import type {GetStringFn} from "../types/getStringFn.ts";

const LEGAL_ENTITIES_SCOPE_KEY = 'legal_entities';

// ── Types ─────────────────────────────────────────────────────────────────────

interface SnackbarState {
    open: boolean;
    message: string;
    severity: 'success' | 'error';
}

/** Tracks which row is in edit mode and its current draft values. */
interface EditingState {
    id: number;
    draft: Pick<LegalEntity, 'name' | 'reg_number'>;
}

/** Payload carried to the confirm-update dialog. */
interface PendingUpdate {
    id: number;
    update: LegalEntityPartialUpdate;
    /** The full updated row to feed back to the DataGrid on confirmation. */
    newRow: LegalEntity;
    oldRow: LegalEntity;
}

// ── Create dialog ─────────────────────────────────────────────────────────────

interface CreateDialogProps {
    open: boolean;
    onClose: () => void;
    prefillRegNumber?: string;
    getString: GetStringFn;
    onCreated: (entity: LegalEntity) => void;
}

type CreateForm = {
    name: string;
    reg_number: string;
    is_auchan: 'true' | 'false';
    activated: 'true' | 'false';
    // method: 'auto' | 'custom';
};

function CreateLegalEntityDialog({
                                     open,
                                     onClose,
                                     prefillRegNumber,
                                     getString,
                                     onCreated,
                                 }: CreateDialogProps) {
    const makeEmpty = (): CreateForm => ({
        name: '',
        reg_number: prefillRegNumber ?? '',
        is_auchan: 'false',        // ← Changed default to false
        activated: 'true',
        // method removed
    });

    const [form, setForm] = useState<CreateForm>(makeEmpty);
    const [fieldErrors, setFieldErrors] = useState<Partial<Record<keyof CreateForm, string>>>({});

    const prevOpen = useRef(false);
    if (open && !prevOpen.current) {
        prevOpen.current = true;
        setForm(makeEmpty());
    }
    if (!open && prevOpen.current) {
        prevOpen.current = false;
    }

    const { mutate, isPending, error, reset } = useMutation<LegalEntity, Error, LegalEntityCreate>({
        mutationFn: legalEntitiesApi.create,
        onSuccess: (created) => {
            onCreated(created);
            handleClose();
        },
    });

    function handleClose() {
        setForm(makeEmpty());
        setFieldErrors({});
        reset();
        onClose();
    }

    function validate() {
        const errs: typeof fieldErrors = {};
        if (!form.name.trim()) errs.name = getString('nameIsRequired');
        if (!form.reg_number.trim()) errs.reg_number = getString('edrpouIsRequired');
        setFieldErrors(errs);
        return Object.keys(errs).length === 0;
    }

    function handleSubmit() {
        if (!validate()) return;

        mutate({
            name: form.name.trim(),
            reg_number: Number(form.reg_number),
            is_auchan: form.is_auchan === 'true',
            activated: form.activated === 'true',
            // method is no longer passed
        });
    }

    const set =
        (field: keyof CreateForm) =>
            (e: React.ChangeEvent<HTMLInputElement>) =>
                setForm((f) => ({ ...f, [field]: e.target.value }));

    return (
        <Dialog open={open} onClose={handleClose} maxWidth="xs" fullWidth>
            <DialogTitle
                sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}
            >
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                    <BusinessIcon fontSize="small" color="primary" />
                    {getString('newLegalEntity')}
                </Box>
                <IconButton size="small" onClick={handleClose}>
                    <CloseIcon fontSize="small" />
                </IconButton>
            </DialogTitle>

            <DialogContent dividers sx={{ display: 'flex', flexDirection: 'column', gap: 2, pt: 2 }}>
                {error && (
                    <Alert severity="error" onClose={reset}>
                        {getString('errorCreatingLegalEntity', { errorMessage: error.message })}
                    </Alert>
                )}

                <TextField
                    label={getString('name')}
                    required
                    fullWidth
                    size="small"
                    value={form.name}
                    onChange={set('name')}
                    error={!!fieldErrors.name}
                    helperText={fieldErrors.name}
                    slotProps={{ htmlInput: { maxLength: 200 } }}
                />

                <TextField
                    label={getString('edrpou')}
                    required
                    fullWidth
                    size="small"
                    value={form.reg_number}
                    onChange={(e) =>
                        setForm((f) => ({ ...f, reg_number: e.target.value.replace(/\D/g, '') }))
                    }
                    error={!!fieldErrors.reg_number}
                    helperText={fieldErrors.reg_number}
                    slotProps={{ htmlInput: { inputMode: 'numeric', maxLength: 10 } }}
                />

                <TextField
                    select
                    label={getString('auchan')}
                    required
                    fullWidth
                    size="small"
                    value={form.is_auchan}
                    onChange={set('is_auchan')}
                >
                    <MenuItem value="true">{getString('yes')}</MenuItem>
                    <MenuItem value="false">{getString('no')}</MenuItem>
                </TextField>

                <TextField
                    select
                    label={getString('activated')}
                    required
                    fullWidth
                    size="small"
                    value={form.activated}
                    onChange={set('activated')}
                >
                    <MenuItem value="true">{getString('yes')}</MenuItem>
                    <MenuItem value="false">{getString('no')}</MenuItem>
                </TextField>

                {/* Method field completely removed */}
            </DialogContent>

            <DialogActions sx={{ px: 3, py: 2 }}>
                <Button onClick={handleClose} disabled={isPending}>
                    {getString('cancel')}
                </Button>
                <Button
                    variant="contained"
                    onClick={handleSubmit}
                    disabled={isPending}
                    startIcon={isPending ? <CircularProgress size={14} /> : <AddIcon />}
                >
                    {getString('create')}
                </Button>
            </DialogActions>
        </Dialog>
    );
}

// ── Boolean Switch cell (is_auchan / activated) ───────────────────────────────

interface BoolSwitchCellProps {
    row: LegalEntity;
    field: 'is_auchan' | 'activated';
    onToggle: (id: number, field: 'is_auchan' | 'activated', value: boolean) => void;
    isSaving: boolean;
    isRowInEditMode: boolean;
    getString: GetStringFn;
}

function BoolSwitchCell({
                            row,
                            field,
                            onToggle,
                            isSaving,
                            isRowInEditMode,
                            getString,
                        }: BoolSwitchCellProps) {
    const value = row[field] ?? false;
    const [pendingToggle, setPendingToggle] = useState<{ value: boolean } | null>(null);

    const handleToggleClick = (newValue: boolean) => {
        setPendingToggle({ value: newValue });
    };

    const handleConfirmToggle = () => {
        if (pendingToggle) {
            onToggle(row.id, field, pendingToggle.value);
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
                    onChange={(e) => handleToggleClick(e.target.checked)}
                />
                <Chip
                    label={value ? getString('yes') : getString('no')}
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
                        {getString('confirmUpdateLegalEntity', {
                            field: field === 'is_auchan' ? getString('auchan') : getString('activated'),
                            value: pendingToggle?.value ? getString('yes') : getString('no'),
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

// ── Inline text field used inside the DataGrid while a row is being edited ────

interface InlineEditFieldProps {
    value: string | number | null;
    onChange: (val: string) => void;
    numeric?: boolean;
}

function InlineEditField({ value, onChange, numeric }: InlineEditFieldProps) {
    return (
        <TextField
            size="small"
            variant="standard"
            value={value ?? ''}
            onChange={(e) =>
                onChange(numeric ? e.target.value.replace(/\D/g, '') : e.target.value)
            }
            slotProps={{
                htmlInput: numeric ? { inputMode: 'numeric' as const, maxLength: 10 } : { maxLength: 200 },
            }}
            sx={{ width: '100%' }}
        />
    );
}

// ── Main component ────────────────────────────────────────────────────────────


export default function LegalEntitySearch() {
    const getString = useString({ str });
    const queryClient = useQueryClient();

    // create permission for legal entities within the active top-level tab.
    // Missing scope / `create: false` => Add button disabled.

    const canCreate = useCanCreate(LEGAL_ENTITIES_SCOPE_KEY);


    const [inputValue, setInputValue] = useState('');
    const [searchTerm, setSearchTerm] = useState('');
    const [dialogOpen, setDialogOpen] = useState(false);

    // ── Edit-mode state ───────────────────────────────────────────────────────
    /** null = no row is being edited */
    const [editing, setEditing] = useState<EditingState | null>(null);
    /** Queued update waiting for the confirmation dialog */
    const [pendingUpdate, setPendingUpdate] = useState<PendingUpdate | null>(null);

    // ── Delete confirmation ───────────────────────────────────────────────────
    const [confirmDeleteId, setConfirmDeleteId] = useState<number | null>(null);

    const [snackbar, setSnackbar] = useState<SnackbarState>({
        open: false,
        message: '',
        severity: 'success',
    });

    const enabled = searchTerm.trim().length > 0;

    // ── Query ─────────────────────────────────────────────────────────────────

    const { data, isFetching, isError, error } = useQuery<LegalEntity[], Error>({
        queryKey: ['legal_entity', searchTerm],
        queryFn: () => legalEntitiesApi.searchByRegNumber(searchTerm.trim()),
        enabled,
        retry: false,
        staleTime: 30_000,
    });

    // ── Shared patch mutation ─────────────────────────────────────────────────

    const patchMutation = useMutation<
        LegalEntity,
        Error,
        { id: number; update: LegalEntityPartialUpdate }
    >({
        mutationFn: ({ id, update }) => legalEntitiesApi.partialUpdate(id, update),
        onSuccess: (updated) => {
            queryClient.setQueryData<LegalEntity[]>(
                ['legal_entity', searchTerm],
                (old) => old?.map((e) => (e.id === updated.id ? updated : e)) ?? [],
            );
            showSnackbar(getString('legalEntityUpdatedSuccessfully'), 'success');
            setEditing(null);
            setPendingUpdate(null);
        },
        onError: (err) => {
            showSnackbar(
                getString('errorUpdatingLegalEntity', { errorMessage: err.message }),
                'error',
            );
            setPendingUpdate(null);
        },
    });

    // Bool-toggle handler — only fires when row is in edit mode (Switch is
    // disabled otherwise, but guard here too for safety)
    const handleToggleBool = useCallback(
        (id: number, field: 'is_auchan' | 'activated', value: boolean) => {
            if (editing?.id !== id) return;
            patchMutation.mutate({ id, update: { [field]: value } });
        },
        [patchMutation, editing],
    );

    // ── Delete mutation ───────────────────────────────────────────────────────

    const deleteMutation = useMutation<void, Error, number>({
        mutationFn: legalEntitiesApi.remove,
        onSuccess: (_, id) => {
            queryClient.setQueryData<LegalEntity[]>(
                ['legal_entity', searchTerm],
                (old) => old?.filter((e) => e.id !== id) ?? [],
            );
            showSnackbar(getString('legalEntityDeletedSuccessfully'), 'success');
        },
        onError: (err) => {
            showSnackbar(
                getString('errorDeletingLegalEntity', { errorMessage: err.message }),
                'error',
            );
        },
    });

    // ── Create handler ────────────────────────────────────────────────────────

    function handleCreated(entity: LegalEntity) {
        // if (!entity || typeof entity.id !== 'number') return;
        if (!entity ) return;
        queryClient.setQueryData<LegalEntityCreate[]>(
            ['legal_entity', searchTerm],
            (old) => (old ? [...old, entity] : [entity]),
        );
        const regKey = entity.reg_number?.toString() ?? '';
        if (regKey && regKey !== searchTerm) {
            queryClient.setQueryData<LegalEntityCreate[]>(
                ['legal_entity', regKey],
                (old) => (old ? [...old, entity] : [entity]),
            );
        }
        showSnackbar(getString('legalEntityCreatedSuccessfully'), 'success');
    }

    // ── Edit-mode helpers ─────────────────────────────────────────────────────

    function handleStartEdit(row: LegalEntity) {
        setEditing({
            id: row.id,
            draft: { name: row.name, reg_number: row.reg_number },
        });
    }

    function handleDiscardEdit() {
        setEditing(null);
    }

    /** Called when the user clicks Save (✓). Diffs and opens confirm dialog. */
    function handleRequestSave(row: LegalEntity) {
        if (!editing || editing.id !== row.id) return;

        const update: LegalEntityPartialUpdate = {};
        if (editing.draft.name !== row.name) update.name = editing.draft.name ?? undefined;
        if (editing.draft.reg_number !== row.reg_number)
            update.reg_number = editing.draft.reg_number;

        // Nothing changed — just exit edit mode silently
        if (Object.keys(update).length === 0) {
            setEditing(null);
            return;
        }

        const newRow: LegalEntity = { ...row, ...editing.draft };
        setPendingUpdate({ id: row.id, update, newRow, oldRow: row });
    }

    /** Confirmed — fire the PATCH */
    function handleConfirmUpdate() {
        if (!pendingUpdate) return;
        patchMutation.mutate({ id: pendingUpdate.id, update: pendingUpdate.update });
    }

    // ── processRowUpdate — required by DataGrid, but we bypass cell editing ────
    // We drive edits ourselves via InlineEditField; DataGrid won't call this
    // in practice because no column has `editable: true`. Kept as
    // safety net.
    async function processRowUpdate(newRow: GridRowModel): Promise<GridRowModel> {
        return newRow;
    }

    // ── Search handlers ───────────────────────────────────────────────────────

    function handleKeyDown(e: React.KeyboardEvent<HTMLInputElement>) {
        if (e.key === 'Enter') setSearchTerm(inputValue);
    }

    function handleSearchClick() {
        setSearchTerm(inputValue);
    }

    function handleClear() {
        setInputValue('');
        setSearchTerm('');
    }

    // ── Snackbar ──────────────────────────────────────────────────────────────

    function showSnackbar(message: string, severity: SnackbarState['severity']) {
        setSnackbar({ open: true, message, severity });
    }

    function handleCloseSnackbar() {
        setSnackbar((s) => ({ ...s, open: false }));
    }

    // ── Derived ───────────────────────────────────────────────────────────────

    const notFound = enabled && !isFetching && !isError && data?.length === 0;
    const showGrid = !!data && data.length > 0;
    const isSaving = patchMutation.isPending;

    // ── Columns ───────────────────────────────────────────────────────────────

    const columns: GridColDef<LegalEntity>[] = [
        { field: 'id', headerName: 'ID', width: 70 },
        {
            field: 'name',
            headerName: getString('name'),
            flex: 1,
            minWidth: 200,
            // editable: false — we handle editing ourselves
            renderCell: (params: GridRenderCellParams<LegalEntity>) => {
                const isEditing = editing?.id === params.row.id;
                if (isEditing) {
                    return (
                        <InlineEditField
                            value={editing!.draft.name}
                            onChange={(val) =>
                                setEditing((prev) =>
                                    prev ? { ...prev, draft: { ...prev.draft, name: val } } : prev,
                                )
                            }
                        />
                    );
                }
                return (
                    <Typography variant="body2" noWrap title={params.value ?? ''}>
                        {params.value || '—'}
                    </Typography>
                );
            },
        },
        {
            field: 'reg_number',
            headerName: getString('edrpou'),
            width: 140,
            renderCell: (params: GridRenderCellParams<LegalEntity>) => {
                const isEditing = editing?.id === params.row.id;
                if (isEditing) {
                    return (
                        <InlineEditField
                            value={editing!.draft.reg_number}
                            onChange={(val) =>
                                setEditing((prev) =>
                                    prev
                                        ? {
                                            ...prev,
                                            draft: {
                                                ...prev.draft,
                                                reg_number: val === '' ? null : Number(val),
                                            },
                                        }
                                        : prev,
                                )
                            }
                            numeric
                        />
                    );
                }
                return <Typography variant="body2">{params.value ?? '—'}</Typography>;
            },
        },
        {
            field: 'is_auchan',
            headerName: getString('auchan'),
            width: 140,
            renderCell: (params: GridRenderCellParams<LegalEntity>) => (
                <BoolSwitchCell
                    row={params.row}
                    field="is_auchan"
                    onToggle={handleToggleBool}
                    isSaving={isSaving}
                    isRowInEditMode={editing?.id === params.row.id}
                    getString={getString}
                />
            ),
        },
        {
            field: 'activated',
            headerName: getString('activated'),
            width: 140,
            renderCell: (params: GridRenderCellParams<LegalEntity>) => (
                <BoolSwitchCell
                    row={params.row}
                    field="activated"
                    onToggle={handleToggleBool}
                    isSaving={isSaving}
                    isRowInEditMode={editing?.id === params.row.id}
                    getString={getString}
                />
            ),
        },
        {
            // method is read-only — never editable
            field: 'method',
            headerName: getString('method'),
            width: 140,
            renderCell: (params: GridRenderCellParams<LegalEntity>) => (
                <Typography variant="body2">{params.value ?? '—'}</Typography>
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
            renderCell: (params: GridRenderCellParams<LegalEntity>) => {
                const isEditing = editing?.id === params.row.id;
                const isCustomer = params.row.method === 'custom';

                if (isEditing) {
                    // Save (✓) and Discard (↩) buttons replace Edit/Delete while editing
                    return (
                        <Box sx={{ display: 'flex', gap: 0.5 }}>
                            <Tooltip title={getString('save')}>
                                <span>
                                    <IconButton
                                        size="small"
                                        color="success"
                                        onClick={() => handleRequestSave(params.row)}
                                        disabled={isSaving}
                                        sx={{ p: 0.5 }}
                                    >
                                        {isSaving ? (
                                            <CircularProgress size={14} />
                                        ) : (
                                            <CheckIcon sx={{ fontSize: 18 }} />
                                        )}
                                    </IconButton>
                                </span>
                            </Tooltip>
                            <Tooltip title={getString('discardChanges')}>
                                <span>
                                    <IconButton
                                        size="small"
                                        onClick={handleDiscardEdit}
                                        disabled={isSaving}
                                        sx={{ p: 0.5 }}
                                    >
                                        <UndoIcon sx={{ fontSize: 18 }} />
                                    </IconButton>
                                </span>
                            </Tooltip>
                        </Box>
                    );
                }

                return (
                    <Box sx={{ display: 'flex', gap: 0.5 }}>
                        <Tooltip
                            title={
                                isCustomer
                                    ? getString('edit')
                                    : getString('autoMethodLocked')
                            }
                        >
                            <span>
                                <IconButton
                                    size="small"
                                    color="primary"
                                    onClick={() => handleStartEdit(params.row)}
                                    disabled={!isCustomer || isSaving || deleteMutation.isPending}
                                    sx={{ p: 0.5, opacity: !isCustomer ? 0.5 : 1 }}
                                >
                                    <EditIcon sx={{ fontSize: 18 }} />
                                </IconButton>
                            </span>
                        </Tooltip>
                        <Tooltip
                            title={
                                isCustomer
                                    ? getString('delete')
                                    : getString('autoMethodLocked')
                            }
                        >
                            <span>
                                <IconButton
                                    size="small"
                                    color="error"
                                    onClick={() => setConfirmDeleteId(params.row.id)}
                                    disabled={!isCustomer || deleteMutation.isPending || isSaving}
                                    sx={{ p: 0.5, opacity: !isCustomer ? 0.5 : 1 }}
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
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
                <TextField
                    label={getString('searchByEdrpou')}
                    placeholder={getString('enterNumberAndPressEnter')}
                    size="small"
                    value={inputValue}
                    onChange={(e) => setInputValue(e.target.value.replace(/\D/g, ''))}
                    onKeyDown={handleKeyDown}
                    slotProps={{
                        htmlInput: { inputMode: 'numeric', maxLength: 10 },
                        input: {
                            endAdornment: inputValue ? (
                                <InputAdornment position="end">
                                    <IconButton size="small" onClick={handleClear} edge="end">
                                        <CloseIcon fontSize="small" />
                                    </IconButton>
                                </InputAdornment>
                            ) : null,
                        },
                    }}
                    sx={{ width: 280 }}
                />

                <Button
                    variant="outlined"
                    onClick={handleSearchClick}
                    disabled={isFetching || !inputValue}
                    startIcon={isFetching ? <CircularProgress size={14} /> : <SearchIcon />}
                >
                    {getString('find')}
                </Button>

                <Box sx={{ flexGrow: 1 }} />

                <Button
                    variant="contained"
                    startIcon={<AddIcon />}
                    onClick={() => setDialogOpen(true)}
                    disabled={!canCreate}
                >
                    {getString('addLegalEntity')}
                </Button>
            </Box>

            {isError && (
                <Alert severity="error">
                    {getString('errorFetchingLegalEntity', { errorMessage: error?.message ?? '' })}
                </Alert>
            )}

            {notFound && (
                <Alert severity="info">
                    {getString('legalEntityNotFound', { regNumber: searchTerm })}
                </Alert>
            )}

            {showGrid && (
                <Paper variant="outlined" sx={{ borderRadius: 1 }}>
                    <DataGrid
                        rows={data}
                        columns={columns as GridColDef[]}
                        autoHeight
                        disableRowSelectionOnClick
                        pageSizeOptions={[5, 10, 25]}
                        initialState={{ pagination: { paginationModel: { pageSize: 10 } } }}
                        rowHeight={42}
                        processRowUpdate={processRowUpdate}
                        sx={{
                            border: 0,
                            '& .MuiDataGrid-columnHeaders': { backgroundColor: 'grey.50' },
                            '& .MuiDataGrid-cell': { display: 'flex', alignItems: 'center' },
                        }}
                    />
                </Paper>
            )}

            {/* ── Create dialog ─────────────────────────────────────────────── */}
            <CreateLegalEntityDialog
                open={dialogOpen}
                onClose={() => setDialogOpen(false)}
                prefillRegNumber={notFound ? searchTerm : undefined}
                getString={getString}
                onCreated={handleCreated}
            />

            {/* ── Confirm update dialog ─────────────────────────────────────── */}
            <Dialog
                open={pendingUpdate !== null}
                onClose={() => setPendingUpdate(null)}
                maxWidth="xs"
                fullWidth
            >
                <DialogTitle>{getString('confirmUpdate')}</DialogTitle>
                <DialogContent>
                    <DialogContentText>
                        {getString('confirmUpdateLegalEntity')}
                    </DialogContentText>
                </DialogContent>
                <DialogActions sx={{ px: 3, py: 2 }}>
                    <Button
                        onClick={() => setPendingUpdate(null)}
                        disabled={isSaving}
                    >
                        {getString('cancel')}
                    </Button>
                    <Button
                        variant="contained"
                        color="primary"
                        disabled={isSaving}
                        startIcon={
                            isSaving ? <CircularProgress size={14} /> : <CheckIcon />
                        }
                        onClick={handleConfirmUpdate}
                    >
                        {getString('saveChanges')}
                    </Button>
                </DialogActions>
            </Dialog>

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
                        {getString('confirmDeleteLegalEntity')}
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