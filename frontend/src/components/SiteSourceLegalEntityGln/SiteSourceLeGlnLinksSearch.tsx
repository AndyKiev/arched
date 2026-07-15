// SiteSourceLeGlnLinksSearch.tsx
import { useState, useCallback } from 'react';
import {
    Box,
    Button,
    Dialog,
    DialogTitle,
    DialogContent,
    DialogContentText,
    DialogActions,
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
    FormControlLabel,
    Checkbox,
    FormControl,
    Select,
    MenuItem,
} from '@mui/material';
import EditIcon from '@mui/icons-material/Edit';
import AddIcon from '@mui/icons-material/Add';
import LinkIcon from '@mui/icons-material/Link';
import CloseIcon from '@mui/icons-material/Close';
import { useForm } from 'react-hook-form';
import {
    DataGrid,
    type GridColDef,
    type GridRenderCellParams,
} from '@mui/x-data-grid';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';

import { siteSourceLeLinksApi, type SiteSourceLeLink, type SiteSourceLeLinkCreate } from './siteSourceLeLinksApi.ts';
import useString from "../../hooks/useString.ts";
import SitesSelect from "../Documents/SitesSelect.tsx";
import cfl from "../../utils/cfl.ts";
import GlnSelect from "../GlnSelect.tsx";
import AuchanLegalEntitySelect from "../AuchanLegalEntity.tsx";
import str from "../../strings/str.ts";
import {SourceSelectSimple} from "../SourceSelectSimple.tsx";
import { useCanCreate } from "../../hooks/usePermissions.ts";

const GLN_LINK_SCOPE_KEY = 'site_source_le_gln_link';
// ── Types ─────────────────────────────────────────────────────────────────────

interface SnackbarState {
    open: boolean;
    message: string;
    severity: 'success' | 'error';
}

interface CreateFormData {
    site_id: number | '';
    gln_id: number | '';
    auchan_legal_entity_id: number | '';
    doc_source_id: number | '';
}

// ── Create Link Dialog ────────────────────────────────────────────────────────

interface CreateLinkDialogProps {
    open: boolean;
    onClose: () => void;
    getString: ReturnType<typeof useString>;
    onCreated: (link: SiteSourceLeLink) => void;
}

function CreateLinkDialog({ open, onClose, getString, onCreated }: CreateLinkDialogProps) {
    const { control, handleSubmit, reset } = useForm<CreateFormData>({
        defaultValues: {
            site_id: '',
            gln_id: '',
            auchan_legal_entity_id: '',
            doc_source_id: '',
        }
    });

    const { mutate, isPending, error, reset: resetMutation } = useMutation<
        SiteSourceLeLink,
        Error,
        SiteSourceLeLinkCreate
    >({
        mutationFn: siteSourceLeLinksApi.create,
        onSuccess: (created) => {
            onCreated(created);
            handleClose();
        },
    });

    function handleClose() {
        reset();
        resetMutation();
        onClose();
    }

    const onSubmit = (data: CreateFormData) => {
        mutate({
            site_id: Number(data.site_id),
            gln_id: Number(data.gln_id),
            auchan_legal_entity_id: Number(data.auchan_legal_entity_id),
            doc_source_id: Number(data.doc_source_id),
        });
    };

    return (
        <Dialog open={open} onClose={handleClose} maxWidth="sm" fullWidth>
            <DialogTitle
                sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}
            >
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                    <LinkIcon fontSize="small" color="primary" />
                    {getString('newSiteSourceLeLink')}
                </Box>
                <IconButton size="small" onClick={handleClose}>
                    <CloseIcon fontSize="small" />
                </IconButton>
            </DialogTitle>

            <DialogContent dividers sx={{ display: 'flex', flexDirection: 'column', gap: 2.5, pt: 2 }}>
                {error && (
                    <Alert severity="error" onClose={resetMutation}>
                        {getString('errorCreatingLink', { errorMessage: error.message })}
                    </Alert>
                )}

                <SitesSelect
                    control={control}
                    name="site_id"
                    multiple={false}
                    label={cfl(getString('site'))}
                    width="100%"
                    size="small"
                    isRequired={true}
                    showError={true}
                    rules={{ required: cfl(getString('siteIsRequired')) }}
                />

                <GlnSelect
                    control={control}
                    name="gln_id"
                    label={cfl(getString('gln'))}
                    width="100%"
                    size="small"
                    isRequired={true}
                    showError={true}
                    rules={{ required: cfl(getString('glnIsRequired')) }}
                />

                <AuchanLegalEntitySelect
                    control={control}
                    width="100%"
                />

                <SourceSelectSimple
                    control={control}
                    name="doc_source_id"
                    label={cfl(getString('source'))}
                    width="100%"
                    size="small"
                    isRequired={true}
                    showError={true}
                    rules={{ required: cfl(getString('sourceIsRequired')) }}
                />
            </DialogContent>

            <DialogActions sx={{ px: 3, py: 2 }}>
                <Button onClick={handleClose} disabled={isPending}>
                    {getString('cancel')}
                </Button>
                <Button
                    variant="contained"
                    onClick={handleSubmit(onSubmit)}
                    disabled={isPending}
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
    row: SiteSourceLeLink;
    onToggle: (id: number) => void;
    isSaving: boolean;
    isRowInEditMode: boolean;
    getString: ReturnType<typeof useString>;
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
                        {getString('confirmToggleActiveStatus', {
                            value: pendingToggle ? getString('yes') : getString('no'),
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
                        startIcon={isSaving ? <CircularProgress size={14} /> : null}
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

export default function SiteSourceLeGlnLinksSearch() {
    const getString = useString({ str });
    const queryClient = useQueryClient();

    // create permission for site/source/LE links within the active top-level tab.
    // Missing scope / `create: false` => Add button disabled.
    const canCreate = useCanCreate(GLN_LINK_SCOPE_KEY);

    const [dialogOpen, setDialogOpen] = useState(false);
    const [editingId, setEditingId] = useState<number | null>(null);
    const [snackbar, setSnackbar] = useState<SnackbarState>({
        open: false,
        message: '',
        severity: 'success',
    });

    // Filter state
    const [applyFilter, setApplyFilter] = useState(false);
    const [activeFilter, setActiveFilter] = useState<'true' | 'false'>('true');

    // ── Query ─────────────────────────────────────────────────────────────────

    const isActiveParam = applyFilter ? (activeFilter === 'true') : undefined;

    const { data, isFetching, isError, error } = useQuery<SiteSourceLeLink[], Error>({
        queryKey: ['site_source_le_links', isActiveParam],
        queryFn: () => siteSourceLeLinksApi.search(isActiveParam),
        staleTime: 30_000,
    });

    // ── Toggle active mutation ────────────────────────────────────────────────

    const toggleMutation = useMutation<SiteSourceLeLink, Error, number>({
        mutationFn: siteSourceLeLinksApi.toggleActive,
        onSuccess: (updated) => {
            // Fix: Properly update the cache by replacing the updated link
            queryClient.setQueryData<SiteSourceLeLink[]>(
                ['site_source_le_links', isActiveParam],
                (old) => old?.map((link) => (link.id === updated.id ? updated : link)),
            );
            // Also invalidate queries to ensure fresh data
            queryClient.invalidateQueries({ queryKey: ['site_source_le_links'] });
            showSnackbar(getString('linkUpdatedSuccessfully'), 'success');
            setEditingId(null);
        },
        onError: (err) => {
            showSnackbar(
                getString('errorUpdatingLink', { errorMessage: err.message }),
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

    // ── Create handler ────────────────────────────────────────────────────────

    function handleCreated(link: SiteSourceLeLink) {
        // Invalidate queries to refetch fresh data
        queryClient.invalidateQueries({ queryKey: ['site_source_le_links'] });
        showSnackbar(getString('linkCreatedSuccessfully'), 'success');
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
    const isSaving = toggleMutation.isPending;

    // ── Columns ───────────────────────────────────────────────────────────────

    const columns: GridColDef<SiteSourceLeLink>[] = [
        { field: 'id', headerName: 'ID', width: 70 },
        {
            field: 'site_name',
            headerName: getString('site'),
            flex: 1,
            minWidth: 200,
            renderCell: (params: GridRenderCellParams<SiteSourceLeLink>) => (
                <Typography variant="body2" noWrap title={params.value ?? ''}>
                    {params.value || '—'}
                </Typography>
            ),
        },
        {
            field: 'doc_source_name',
            headerName: getString('source'),
            width: 120,
            renderCell: (params: GridRenderCellParams<SiteSourceLeLink>) => (
                <Typography variant="body2">{params.value ?? '—'}</Typography>
            ),
        },
        {
            field: 'auchan_legal_entity_name',
            headerName: getString('auchanLegalEntity'),
            flex: 1,
            minWidth: 250,
            renderCell: (params: GridRenderCellParams<SiteSourceLeLink>) => (
                <Typography variant="body2" noWrap title={params.value ?? ''}>
                    {params.value || '—'}
                </Typography>
            ),
        },
        {
            field: 'gln_value',
            headerName: getString('gln'),
            width: 160,
            renderCell: (params: GridRenderCellParams<SiteSourceLeLink>) => (
                <Typography variant="body2">{params.value ?? '—'}</Typography>
            ),
        },
        {
            field: 'is_active',
            headerName: getString('active'),
            width: 140,
            renderCell: (params: GridRenderCellParams<SiteSourceLeLink>) => (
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
            width: 80,
            sortable: false,
            filterable: false,
            disableColumnMenu: true,
            align: 'center',
            headerAlign: 'center',
            renderCell: (params: GridRenderCellParams<SiteSourceLeLink>) => {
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
                    <Tooltip title={getString('toggleActiveStatus')}>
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
                );
            },
        },
    ];

    // ── Render ────────────────────────────────────────────────────────────────

    return (
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
            {/* Toolbar */}
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 2, flexWrap: 'wrap' }}>
                {/* Active filter */}
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                    <FormControlLabel
                        control={
                            <Checkbox
                                checked={applyFilter}
                                onChange={(e) => setApplyFilter(e.target.checked)}
                                size="small"
                            />
                        }
                        label={getString('filterByActiveStatus')}
                    />
                    {applyFilter && (
                        <FormControl size="small" sx={{ minWidth: 100 }}>
                            <Select
                                value={activeFilter}
                                variant={"outlined"}
                                onChange={(e) => setActiveFilter(e.target.value as 'true' | 'false')}
                            >
                                <MenuItem value="true">{getString('active')}</MenuItem>
                                <MenuItem value="false">{getString('inactive')}</MenuItem>
                            </Select>
                        </FormControl>
                    )}
                </Box>

                <Box sx={{ flexGrow: 1 }} />

                <Button
                    variant="contained"
                    startIcon={<AddIcon />}
                    onClick={() => setDialogOpen(true)}
                    disabled={!canCreate}
                >
                    {getString('addLink')}
                </Button>
            </Box>

            {isError && (
                <Alert severity="error">
                    {getString('errorFetchingLinks', { errorMessage: error?.message ?? '' })}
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
                    {getString('noLinksFound')}
                </Alert>
            )}

            {/* ── Create dialog ─────────────────────────────────────────────── */}
            <CreateLinkDialog
                open={dialogOpen}
                onClose={() => setDialogOpen(false)}
                getString={getString}
                onCreated={handleCreated}
            />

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