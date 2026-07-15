// AccessGroupsGrid.tsx
import React, { useState, useRef, useCallback } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
    Box, CircularProgress, Alert, Snackbar, Dialog,
    DialogTitle, DialogContent, DialogActions,
    Button, Typography, Paper,
} from '@mui/material';
import { DataGrid } from '@mui/x-data-grid';

import { useAccessGroupColumns, type AccessGroup } from './useAccessGroupColumns.tsx';
import useString from '../../hooks/useString.ts';
import str from '../../strings/str.ts';

import { fetchAccessGroups, fetchDocGroups, linkDocGroup, unlinkDocGroup  } from './accessGroupApi.ts';
import { useAccessGroupMutations } from './useAccessGroupMutations.ts';
import { useDataGridLocale } from '../Users/useDataGridLocale.ts';
import { fetchReportGroups } from '../ReportGroups/reportGroupApi.ts';
import { linkReportGroup, unlinkReportGroup } from '../ReportGroups/reportAccessGroupApi.ts';



// ── Component ──────────────────────────────────────────────────────────────────

export default function AccessGroupsGrid() {
    const queryClient = useQueryClient();
    const getString = useString({ str });

    // ── Name / description inline editing ──
    const [editingGroupId, setEditingGroupId] = useState<number | null>(null);
    const [editingField, setEditingField] = useState<string | null>(null);
    const editingNameRef = useRef<string>('');
    const editingDescriptionRef = useRef<string>('');

    // ── Report-group linking row ──
    const [editingReportGroupId, setEditingReportGroupId] = useState<number | null>(null);

    // ── Doc-group linking row ──
    const [editingDocGroupId, setEditingDocGroupId] = useState<number | null>(null);

    // ── Delete dialog ──
    const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
    const [groupToDelete, setGroupToDelete] = useState<AccessGroup | null>(null);

    // ── Snackbar ──
    const [snackbar, setSnackbar] = useState({
        open: false, message: '', severity: 'success' as 'success' | 'error',
    });

    // ── Pagination ──
    const [paginationModel, setPaginationModel] = useState({ page: 0, pageSize: 10 });

    // ── Queries ──
    const { data: groups = [], isLoading, error } = useQuery({
        queryKey: ['access_groups'],
        queryFn: fetchAccessGroups,
        staleTime: 2 * 60 * 1000,
    });

    const { data: allReportGroups = [] } = useQuery({
        queryKey: ['report_groups'],
        queryFn: fetchReportGroups,
        staleTime: 5 * 60 * 1000,
    });

    const { data: allDocGroups = [] } = useQuery({
        queryKey: ['doc_groups'],
        queryFn: fetchDocGroups,
        staleTime: 5 * 60 * 1000,
    });

    // ── Access group mutations (update name/desc, delete) ──
    const { updateGroupMutation, deleteGroupMutation } = useAccessGroupMutations({
        setSnackbar,
        onUpdateSuccess: () => { setEditingGroupId(null); setEditingField(null); },
        onDeleteSuccess: () => { setDeleteDialogOpen(false); setGroupToDelete(null); },
        onDeleteError:   () => { setDeleteDialogOpen(false); },
    });

    // ── Report-group link / unlink mutations ──
    const linkReportGroupMutation = useMutation({
        mutationFn: linkReportGroup,
        onSuccess: async () => {
            await queryClient.invalidateQueries({ queryKey: ['access_groups'] });
            setSnackbar({ open: true, message: getString('reportGroupLinked'), severity: 'success' });
            setEditingReportGroupId(null);
        },
        onError: (error: Error) => {
            setSnackbar({ open: true, message: getString('errorLinkingReportGroup', { errorMessage: error.message }), severity: 'error' });
        },
    });

    const unlinkReportGroupMutation = useMutation({
        mutationFn: unlinkReportGroup,
        onSuccess: async () => {
            await queryClient.invalidateQueries({ queryKey: ['access_groups'] });
            setSnackbar({ open: true, message: getString('reportGroupUnlinked'), severity: 'success' });
        },
        onError: (error: Error) => {
            setSnackbar({ open: true, message: getString('errorUnlinkingReportGroup', { errorMessage: error.message }), severity: 'error' });
        },
    });

    // ── Doc-group link / unlink mutations ──
    const linkDocGroupMutation = useMutation({
        mutationFn: linkDocGroup,
        onSuccess: async () => {
            await queryClient.invalidateQueries({ queryKey: ['access_groups'] });
            setSnackbar({ open: true, message: getString('docGroupLinked'), severity: 'success' });
            setEditingDocGroupId(null);
        },
        onError: (error: Error) => {
            setSnackbar({ open: true, message: getString('errorLinkingDocGroup', { errorMessage: error.message }), severity: 'error' });
        },
    });

    const unlinkDocGroupMutation = useMutation({
        mutationFn: unlinkDocGroup,
        onSuccess: async () => {
            await queryClient.invalidateQueries({ queryKey: ['access_groups'] });
            setSnackbar({ open: true, message: getString('docGroupUnlinked'), severity: 'success' });
        },
        onError: (error: Error) => {
            setSnackbar({ open: true, message: getString('errorUnlinkingDocGroup', { errorMessage: error.message }), severity: 'error' });
        },
    });

    // ── Handlers ──
    const handleEditFieldClick = useCallback((group: AccessGroup, field: string, event: React.MouseEvent) => {
        event.stopPropagation();
        setEditingReportGroupId(null);
        setEditingDocGroupId(null);
        setEditingGroupId(group.id);
        setEditingField(field);
        if (field === 'name')        editingNameRef.current = group.name;
        if (field === 'description') editingDescriptionRef.current = group.description ?? '';
    }, []);

    const handleSaveEdit = useCallback((field: string) => {
        if (!editingGroupId) return;
        const value = field === 'name' ? editingNameRef.current : editingDescriptionRef.current;
        if (field === 'name' && !value.trim()) {
            setSnackbar({ open: true, message: getString('groupNameRequired'), severity: 'error' });
            return;
        }
        updateGroupMutation.mutate({ id: editingGroupId, data: { [field]: value } });
    }, [editingGroupId, updateGroupMutation, getString]);

    const handleCancelEdit = useCallback(() => {
        setEditingGroupId(null);
        setEditingField(null);
    }, []);

    const handleDeleteGroup = useCallback((group: AccessGroup, event: React.MouseEvent) => {
        event.stopPropagation();
        setGroupToDelete(group);
        setDeleteDialogOpen(true);
    }, []);

    const handleConfirmDelete = () => {
        if (groupToDelete) deleteGroupMutation.mutate(groupToDelete.id);
    };

    const handleEditReportGroupClick = useCallback((group: AccessGroup, event: React.MouseEvent) => {
        event.stopPropagation();
        setEditingGroupId(null);
        setEditingField(null);
        setEditingDocGroupId(null);
        setEditingReportGroupId(group.id);
    }, []);

    const handleCancelReportGroup = useCallback(() => {
        setEditingReportGroupId(null);
    }, []);

    const handleEditDocGroupClick = useCallback((group: AccessGroup, event: React.MouseEvent) => {
        event.stopPropagation();
        setEditingGroupId(null);
        setEditingField(null);
        setEditingReportGroupId(null);
        setEditingDocGroupId(group.id);
    }, []);

    const handleCancelDocGroup = useCallback(() => {
        setEditingDocGroupId(null);
    }, []);

    // ── Columns ──
    const columns = useAccessGroupColumns({
        getString,
        editingGroupId,
        editingField,
        editingNameRef,
        editingDescriptionRef,
        setEditingName:        (v) => { editingNameRef.current = v; },
        setEditingDescription: (v) => { editingDescriptionRef.current = v; },
        onEditFieldClick: handleEditFieldClick,
        onSaveEdit:       handleSaveEdit,
        onCancelEdit:     handleCancelEdit,
        updateGroupMutation,
        onDeleteGroup:    handleDeleteGroup,
        deleteGroupMutation,
        editingReportGroupId,
        onEditReportGroupClick: handleEditReportGroupClick,
        onCancelReportGroup:    handleCancelReportGroup,
        allReportGroups,
        linkReportGroupMutation,
        unlinkReportGroupMutation,
        editingDocGroupId,
        onEditDocGroupClick:    handleEditDocGroupClick,
        onCancelDocGroup:       handleCancelDocGroup,
        allDocGroups,
        linkDocGroupMutation,
        unlinkDocGroupMutation,
        setSnackbar,
    });

    const localeText = useDataGridLocale();

    // ── Render ──
    if (isLoading) return (
        <Box sx={{ display: 'flex', justifyContent: 'center', p: 3 }}><CircularProgress /></Box>
    );
    if (error) return (
        <Alert severity="error" sx={{ m: 2 }}>
            {getString('errorLoadingGroups', { errorMessage: (error as Error).message })}
        </Alert>
    );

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
                    sx={{ '& .MuiDataGrid-cell': { alignItems: 'center', py: 1 } }}
                />
            </Paper>

            {/* Delete Confirmation Dialog */}
            <Dialog open={deleteDialogOpen} onClose={() => setDeleteDialogOpen(false)}>
                <DialogTitle>{getString('deleteAccessGroup')}</DialogTitle>
                <DialogContent>
                    <Typography>
                        {getString('areYouSureYouWantToDeleteThisGroup', {
                            groupName: groupToDelete?.name ?? '',
                        })}
                    </Typography>
                </DialogContent>
                <DialogActions>
                    <Button variant="outlined" onClick={() => setDeleteDialogOpen(false)}
                        disabled={deleteGroupMutation.isPending}>
                        {getString('cancel')}
                    </Button>
                    <Button onClick={handleConfirmDelete} color="error" variant="contained"
                        disabled={deleteGroupMutation.isPending}
                        startIcon={deleteGroupMutation.isPending
                            ? <CircularProgress size={16} color="inherit" /> : undefined}>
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
                <Alert severity={snackbar.severity}
                    onClose={() => setSnackbar((prev) => ({ ...prev, open: false }))}
                    sx={{ width: '100%' }}>
                    {snackbar.message}
                </Alert>
            </Snackbar>
        </Box>
    );
}
