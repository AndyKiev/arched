// frontend/src/components/dynamicEssenceCrud/components/EditableTable.tsx
import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
    Box,
    Typography,
    Alert,
    Snackbar,
    CircularProgress,
    Tooltip,
    IconButton,
    Chip,
    Button,
    Dialog,
    DialogTitle,
    DialogContent,
} from '@mui/material';
import {
    DataGrid,
    type GridColDef,
    type GridRenderCellParams,
} from '@mui/x-data-grid';
import AddIcon from '@mui/icons-material/Add';
import CloseIcon from '@mui/icons-material/Close';
import DeleteIcon from '@mui/icons-material/Delete';
import RefreshIcon from '@mui/icons-material/Refresh';
import { entityApi } from './entityApi.ts';
import { InlineEditField } from './InlineEditField.tsx';
import { DynamicForm } from './DynamicForm.tsx';
import type { EntityConfig } from './entityConfig.ts';
import { DeleteConfirmationDialog } from './DeleteConfirmationDialog.tsx';
import useString from '../../hooks/useString.ts';
import str from '../../strings/str.ts';
import snakeToCamel from "../../utils/camelToSnakeCase.ts";
import cfl from "../../utils/cfl.ts";
import { useCanCreate } from '../../hooks/usePermissions.ts';

interface EditableTableProps {
    entityConfig: EntityConfig;
}

const GridLoadingOverlay = () => (
    <Box sx={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: '100%' }}>
        <CircularProgress />
    </Box>
);

const GridNoRowsOverlay = () => (
    <Box sx={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: '100%', py: 4 }}>
        <Typography color="text.secondary">No items found</Typography>
    </Box>
);

export const EditableTable: React.FC<EditableTableProps> = ({ entityConfig }) => {
    const getString = useString({ str });
    const [addModalOpen, setAddModalOpen] = useState(false);

    // create permission for this essence within the active top-level tab.
    // Missing scope / `create: false` => button disabled.
    const canCreate = useCanCreate(entityConfig.name, entityConfig.scopeKey);

    const [notification, setNotification] = useState<{
        open: boolean;
        message: string;
        severity: 'success' | 'error';
    }>({ open: false, message: '', severity: 'success' });

    const [deleteDialog, setDeleteDialog] = useState<{
        open: boolean;
        itemId: number | null;
        itemName: string;
    }>({ open: false, itemId: null, itemName: '' });

    const queryClient = useQueryClient();

    const { data: items = [], isLoading, error, refetch } = useQuery({
        queryKey: [entityConfig.name],
        queryFn: () => entityApi.getAll<Record<string, unknown>>(entityConfig.endpoint),
    });

    const deleteMutation = useMutation({
        mutationFn: (id: number) =>
            entityApi.delete(entityConfig.endpoint, entityConfig.id_name, id),
        onSuccess: async () => {
            await queryClient.invalidateQueries({ queryKey: [entityConfig.name] });
            showNotification('Item deleted successfully', 'success');
            closeDeleteDialog();
        },
        onError: (error: unknown) => {
            const message =
                error instanceof Error
                    ? (error as { response?: { data?: { message?: string } } }).response?.data?.message ?? error.message
                    : 'Failed to delete item';
            showNotification(message, 'error');
            closeDeleteDialog();
        },
    });

    const showNotification = (message: string, severity: 'success' | 'error') => {
        setNotification({ open: true, message, severity });
    };

    const openDeleteDialog = (itemId: number, itemName: string) => {
        setDeleteDialog({ open: true, itemId, itemName });
    };

    const closeDeleteDialog = () => {
        setDeleteDialog({ open: false, itemId: null, itemName: '' });
    };

    const handleDeleteConfirm = () => {
        if (deleteDialog.itemId) {
            deleteMutation.mutate(deleteDialog.itemId);
        }
    };

    const handleEditSuccess = () => {
        showNotification('Item updated successfully', 'success');
    };

    const handleEditError = (error: unknown) => {
        const message =
            error instanceof Error
                ? (error as { response?: { data?: { message?: string } } }).response?.data?.message ?? error.message
                : 'Failed to update';
        showNotification(message, 'error');
    };

    const handleAddSuccess = () => {
        setAddModalOpen(false);
        showNotification('Item created successfully', 'success');
    };

    const getItemDisplayName = (item: Record<string, unknown>): string => {
        const nameField = entityConfig.fields.find(
            (field) =>
                field.name.toLowerCase().includes('name') ||
                field.name.toLowerCase().includes('title')
        );
        const nameValue = nameField ? item[nameField.name] : undefined;
        if (typeof nameValue === 'string' && nameValue) {
            return nameValue;
        }
        return `Item #${String(item[entityConfig.keyField])}`;
    };

    // ── Build DataGrid columns ─────────────────────────────────────────────────
    const columns: GridColDef[] = [
        {
            field: entityConfig.keyField,
            headerName: 'ID',
            width: 80,
            sortable: true,
            renderCell: (params: GridRenderCellParams) => (
                <Chip label={params.value} size="small" variant="outlined" />
            ),
        },

        ...entityConfig.fields.map((field): GridColDef => {
            const isNestedSelect = !!(field.selectConfig?.nestedObject && field.selectConfig?.displayField);

            return {
                field: field.name,
                // headerName: field.label,
                headerName: cfl(getString(snakeToCamel(field.label))),
                type: field.type === 'select' ? 'string' : undefined,
                flex: typeof field.columnWidth === 'number'
                    ? field.columnWidth / 100
                    : field.type === 'textarea' ? 2 : 1,
                minWidth: field.type === 'select' ? 220
                    : field.type === 'textarea' ? 250
                        : field.type === 'number' ? 120
                            : 180,
                sortable: true,
                cellClassName: 'no-clip-cell',

                // FIXED: Replaced 'any' with 'unknown' to satisfy @typescript-eslint/no-explicit-any
                valueGetter: isNestedSelect
                    ? (_value: unknown, row: Record<string, unknown>) => {
                        // Cast the accessed property to Record<string, unknown> to safely index it again
                        const nested = row[field.selectConfig!.nestedObject!] as Record<string, unknown> | undefined;
                        return nested ? String(nested[field.selectConfig!.displayField!] ?? '') : '';
                    }
                    : undefined,

                renderCell: (params: GridRenderCellParams) => (
                    <InlineEditField
                        entityName={entityConfig.name}
                        getString={getString}
                        itemId={params.row[entityConfig.keyField] as number}
                        fieldConfig={field}
                        //  In v7+, params.value reflects valueGetter. Use params.row[field.name] for raw ID.
                        value={params.row[field.name]}
                        item={params.row}
                        onSuccess={handleEditSuccess}
                        onError={handleEditError}
                    />
                ),
            };
        }),

        {
            field: '__actions__',
            headerName: 'Actions',
            width: 80,
            sortable: false,
            filterable: false,
            align: 'center',
            headerAlign: 'center',
            renderCell: (params: GridRenderCellParams) => (
                <Tooltip title="Delete">
                    <IconButton
                        size="small"
                        color="error"
                        onClick={() =>
                            openDeleteDialog(
                                params.row[entityConfig.keyField] as number,
                                getItemDisplayName(params.row)
                            )
                        }
                        disabled={deleteMutation.isPending}
                    >
                        <DeleteIcon fontSize="small" />
                    </IconButton>
                </Tooltip>
            ),
        },
    ];

    // ── Render ──────────────────────────────────────────────────────────────────
    if (error) {
        return (
            <Alert severity="error" sx={{ m: 2 }}>
                Failed to load {getString(entityConfig.pluralTitle).toLowerCase()}
            </Alert>
        );
    }

    return (
        <>
            {/* Header */}
            <Box
                sx={{
                    mb: 2,
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                }}
            >
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                    <Button
                        variant="contained"
                        size="small"
                        startIcon={<AddIcon />}
                        onClick={() => setAddModalOpen(true)}
                        disabled={!canCreate}
                    >
                        {getString('add') + ' ' + getString(entityConfig.pluralTitle)}
                    </Button>
                    <Tooltip title="Refresh">
                        <IconButton onClick={() => refetch()} size="small">
                            <RefreshIcon />
                        </IconButton>
                    </Tooltip>
                </Box>
                <Typography variant="h6">
                    {getString(entityConfig.pluralTitle)} ({items.length})
                </Typography>
            </Box>

            {/* DataGrid */}
            <DataGrid
                rows={items}
                columns={columns}
                getRowId={(row) => row[entityConfig.keyField] as number}
                loading={isLoading}
                autoHeight
                disableRowSelectionOnClick
                pageSizeOptions={[10, 25, 50, 100]}
                initialState={{
                    pagination: { paginationModel: { pageSize: 25 } },
                }}
                getRowHeight={() => 'auto'}
                sx={{
                    //Force the cell container to vertically center its content
                    '& .MuiDataGrid-cell': {
                        display: 'flex',
                        alignItems: 'center',
                    },
                    //Ensure the inner content wrapper also stretches & centers
                    '& .MuiDataGrid-cellContent': {
                        alignItems: 'center',
                        height: '100%',
                    },
                    //(Optional) Fix inconsistent row heights that can break centering
                    '& .MuiDataGrid-row': {
                        minHeight: '42px !important',
                    }
                }}
                slots={{
                    loadingOverlay: GridLoadingOverlay,
                    noRowsOverlay: GridNoRowsOverlay,
                }}
            />

            {/* Add modal */}
            <Dialog
                open={addModalOpen}
                onClose={() => setAddModalOpen(false)}
                maxWidth="sm"
                fullWidth
            >
                <DialogTitle sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                    {getString('add') + ' ' + getString(entityConfig.title)}
                    <IconButton size="small" onClick={() => setAddModalOpen(false)}>
                        <CloseIcon fontSize="small" />
                    </IconButton>
                </DialogTitle>
                <DialogContent>
                    <DynamicForm
                        entityConfig={entityConfig}
                        onSuccess={handleAddSuccess}
                        onCancel={() => setAddModalOpen(false)}
                    />
                </DialogContent>
            </Dialog>

            {/* Delete confirmation */}
            <DeleteConfirmationDialog
                open={deleteDialog.open}
                itemName={deleteDialog.itemName}
                entityName={entityConfig.title}
                isDeleting={deleteMutation.isPending}
                onClose={closeDeleteDialog}
                onConfirm={handleDeleteConfirm}
            />

            {/* Snackbar */}
            <Snackbar
                open={notification.open}
                autoHideDuration={4000}
                onClose={() => setNotification((prev) => ({ ...prev, open: false }))}
                anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
            >
                <Alert
                    severity={notification.severity}
                    onClose={() => setNotification((prev) => ({ ...prev, open: false }))}
                >
                    {notification.message}
                </Alert>
            </Snackbar>
        </>
    );
};