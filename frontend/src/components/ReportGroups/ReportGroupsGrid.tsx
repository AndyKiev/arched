// ReportGroupsGrid.tsx
import React, { useState, useRef, useCallback } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
    Box,
    CircularProgress,
    Alert,
    Snackbar,
    Dialog,
    DialogTitle,
    DialogContent,
    DialogActions,
    Button,
    Typography,
    Paper,
} from '@mui/material';
import { DataGrid } from '@mui/x-data-grid';

import { useReportGroupColumns, type ReportGroup } from './useReportGroupColumns.tsx';
import useString from '../../hooks/useString.ts';
import { reportGroupStr } from './reportGroupStr.ts';
import { fetchReportGroups } from './reportGroupApi.ts';
import useReportGroupMutations from './useReportGroupMutations.ts';
import { useDataGridLocale } from '../Users/useDataGridLocale.ts';
import str from '../../strings/str.ts';

// ── Component ──────────────────────────────────────────────────────────────────

function ReportGroupsGrid() {
    const getString = useString({ str: { ...str, ...reportGroupStr } });

    // ── Inline editing state ──
    const [editingGroupId, setEditingGroupId] = useState<number | null>(null);
    const [editingField, setEditingField] = useState<string | null>(null);

    const editingNameRef = useRef<string>('');
    const editingKeyRef = useRef<string>('');

    // ── Delete dialog state ──
    const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
    const [groupToDelete, setGroupToDelete] = useState<ReportGroup | null>(null);

    // ── Snackbar ──
    const [snackbar, setSnackbar] = useState({
        open: false,
        message: '',
        severity: 'success' as 'success' | 'error',
    });

    // ── Pagination ──
    const [paginationModel, setPaginationModel] = useState({ page: 0, pageSize: 10 });

    // ── Query ──
    const { data: groups = [], isLoading, error } = useQuery({
        queryKey: ['report_groups'],
        queryFn: fetchReportGroups,
        staleTime: 2 * 60 * 1000,
    });

    // ── Mutations ──
    const { updateGroupMutation, deleteGroupMutation } = useReportGroupMutations({
        setSnackbar,
        onUpdateSuccess: () => {
            setEditingGroupId(null);
            setEditingField(null);
        },
        onDeleteSuccess: () => {
            setDeleteDialogOpen(false);
            setGroupToDelete(null);
        },
        onDeleteError: () => {
            setDeleteDialogOpen(false);
        },
    });

    // ── Handlers ──
    const handleEditFieldClick = useCallback(
        (group: ReportGroup, field: string, event: React.MouseEvent) => {
            event.stopPropagation();
            setEditingGroupId(group.id);
            setEditingField(field);
            if (field === 'name') editingNameRef.current = group.name;
            if (field === 'key') editingKeyRef.current = group.key;
        },
        [],
    );

    const handleSaveEdit = useCallback(
        (field: string) => {
            if (!editingGroupId) return;
            const value = field === 'name' ? editingNameRef.current : editingKeyRef.current;

            if (!value.trim()) {
                setSnackbar({
                    open: true,
                    message:
                        field === 'name'
                            ? getString('reportGroupNameRequired')
                            : getString('reportGroupKeyRequired'),
                    severity: 'error',
                });
                return;
            }

            updateGroupMutation.mutate({ id: editingGroupId, data: { [field]: value } });
        },
        [editingGroupId, updateGroupMutation, getString],
    );

    const handleCancelEdit = useCallback(() => {
        setEditingGroupId(null);
        setEditingField(null);
    }, []);

    const handleDeleteGroup = useCallback((group: ReportGroup, event: React.MouseEvent) => {
        event.stopPropagation();
        setGroupToDelete(group);
        setDeleteDialogOpen(true);
    }, []);

    const handleConfirmDelete = () => {
        if (groupToDelete) deleteGroupMutation.mutate(groupToDelete.id);
    };

    // ── Columns ──
    const columns = useReportGroupColumns({
        getString,
        editingGroupId,
        editingField,
        editingNameRef,
        editingKeyRef,
        setEditingName: (v) => { editingNameRef.current = v; },
        setEditingKey: (v) => { editingKeyRef.current = v; },
        onEditFieldClick: handleEditFieldClick,
        onSaveEdit: handleSaveEdit,
        onCancelEdit: handleCancelEdit,
        onDeleteGroup: handleDeleteGroup,
        updateGroupMutation,
        deleteGroupMutation,
    });

    const localeText = useDataGridLocale();

    // ── Render ──
    if (isLoading) {
        return (
            <Box sx={{ display: 'flex', justifyContent: 'center', p: 3 }}>
                <CircularProgress />
            </Box>
        );
    }

    if (error) {
        return (
            <Alert severity="error" sx={{ m: 2 }}>
                {getString('errorLoadingReportGroups', { errorMessage: (error as Error).message })}
            </Alert>
        );
    }

    return (
        <Box>
            <Paper sx={{ width: '100%' }}>
                <DataGrid
                    rows={groups}
                    columns={columns}
                    paginationModel={paginationModel}
                    onPaginationModelChange={setPaginationModel}
                    pageSizeOptions={[5, 10, 25, 50]}
                    disableRowSelectionOnClick
                    getRowId={(row) => row.id}
                    getRowHeight={() => 'auto'}
                    hideFooterSelectedRowCount
                    localeText={localeText}
                    sx={{
                        '& .MuiDataGrid-cell': {
                            alignItems: 'center',
                            py: 1,
                        },
                    }}
                />
            </Paper>

            {/* Delete Confirmation Dialog */}
            <Dialog open={deleteDialogOpen} onClose={() => setDeleteDialogOpen(false)}>
                <DialogTitle>{getString('deleteReportGroup')}</DialogTitle>
                <DialogContent>
                    <Typography>
                        {getString('areYouSureDeleteReportGroup', {
                            groupName: groupToDelete?.name ?? '',
                        })}
                    </Typography>
                </DialogContent>
                <DialogActions>
                    <Button
                        variant="outlined"
                        onClick={() => setDeleteDialogOpen(false)}
                        disabled={deleteGroupMutation.isPending}
                    >
                        {getString('cancel')}
                    </Button>
                    <Button
                        onClick={handleConfirmDelete}
                        color="error"
                        variant="contained"
                        disabled={deleteGroupMutation.isPending}
                        startIcon={
                            deleteGroupMutation.isPending ? (
                                <CircularProgress size={16} color="inherit" />
                            ) : undefined
                        }
                    >
                        {getString('delete')}
                    </Button>
                </DialogActions>
            </Dialog>

            {/* Snackbar */}
            <Snackbar
                open={snackbar.open}
                autoHideDuration={6000}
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
export default ReportGroupsGrid