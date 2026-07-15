import React, { useCallback, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
    Alert, Box, CircularProgress, Dialog,
    DialogContent, DialogTitle, Paper, Snackbar, Typography,
} from '@mui/material';
import { DataGrid } from '@mui/x-data-grid';
import { type User, useUserColumns } from './useUserColumns.tsx';
import { useUserMutations } from './useUserMutations.ts';
import useString from '../../hooks/useString.ts';
import str from '../../strings/str.ts';
import { useDataGridLocale } from './useDataGridLocale.ts';
import { fetchAccessGroups } from '../AccessGroups/accessGroupApi.ts';
import { fetchUsers, fetchAuchanLegalEntities } from './userApi.ts';

export default function UsersGrid() {
    const getString = useString({ str });

    // ── Inline text field editing ──
    const [editingUserId, setEditingUserId] = useState<number | null>(null);
    const [editingField, setEditingField] = useState<string | null>(null);
    const [editingValue, setEditingValue] = useState('');

    // ── Inline group editing ──
    const [editingGroupUserId, setEditingGroupUserId] = useState<number | null>(null);
    const [pendingGroupActions, setPendingGroupActions] = useState<Set<string>>(new Set());

    // ── Inline legal entity editing ──
    const [editingLegalEntityUserId, setEditingLegalEntityUserId] = useState<number | null>(null);
    const [pendingLegalEntityActions, setPendingLegalEntityActions] = useState<Set<string>>(new Set());

    // ── Delete dialog ──
    const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
    const [userToDelete, setUserToDelete] = useState<User | null>(null);

    // ── Snackbar ──
    const [snackbar, setSnackbar] = useState({
        open: false, message: '', severity: 'success' as 'success' | 'error',
    });

    // ── Pagination ──
    const [paginationModel, setPaginationModel] = useState({ page: 0, pageSize: 10 });

    // ── Queries ──
    const { data: users = [], isLoading, error } = useQuery({
        queryKey: ['auth_users'],
        queryFn: fetchUsers,
        staleTime: 2 * 60 * 1000,
    });
    const { data: allAccessGroups = [] } = useQuery({
        queryKey: ['access_groups'],
        queryFn: fetchAccessGroups,
        staleTime: 5 * 60 * 1000,
    });
    const { data: allLegalEntities = [] } = useQuery({
        queryKey: ['auchan_legal_entities'],
        queryFn: fetchAuchanLegalEntities,
        staleTime: 5 * 60 * 1000,
    });

    // ── Mutations ──
    const {
        updateUserMutation,
        addGroupMutation,
        removeGroupMutation,
        addLegalEntityMutation,
        removeLegalEntityMutation,
    } = useUserMutations({
        setSnackbar,
        onUpdateSuccess: () => {
            setEditingUserId(null);
            setEditingField(null);
            setEditingValue('');
        },
        onUpdateGroupSuccess: () => {
            setEditingGroupUserId(null);
            setPendingGroupActions(new Set());
        },
        onUpdateLegalEntitySuccess: () => {
            setEditingLegalEntityUserId(null);
            setPendingLegalEntityActions(new Set());
        },
        onDeleteSuccess: () => {
            setDeleteDialogOpen(false);
            setUserToDelete(null);
        },
        onDeleteError: () => {
            setDeleteDialogOpen(false);
        },
    });

    const localeText = useDataGridLocale();

    // ── Handlers ──
    const handleEditFieldClick = useCallback((user: User, field: string, event: React.MouseEvent) => {
        event.stopPropagation();
        setEditingGroupUserId(null);
        setEditingLegalEntityUserId(null);
        setEditingUserId(user.id);
        setEditingField(field);
        setEditingValue(field in user ? String(user[field as keyof User] ?? '') : '');
    }, []);

    const handleSaveEdit = useCallback((value: string) => {
        if (!editingUserId || !editingField) return;
        if (editingField !== 'email' && !value.trim()) {
            setSnackbar({ open: true, message: getString('fieldRequired'), severity: 'error' });
            return;
        }
        updateUserMutation.mutate({ id: editingUserId, data: { [editingField]: value } });
    }, [editingUserId, editingField, updateUserMutation, getString]);

    const handleCancelEdit = useCallback(() => {
        setEditingUserId(null);
        setEditingField(null);
        setEditingValue('');
    }, []);

    const handleEditGroupClick = useCallback((user: User, event: React.MouseEvent) => {
        event.stopPropagation();
        setEditingUserId(null);
        setEditingField(null);
        setEditingValue('');
        setEditingLegalEntityUserId(null);
        setEditingGroupUserId(user.id);
    }, []);

    const handleCancelGroup = useCallback(() => {
        setEditingGroupUserId(null);
        setPendingGroupActions(new Set());
    }, []);

    const handleEditLegalEntityClick = useCallback((user: User, event: React.MouseEvent) => {
        event.stopPropagation();
        setEditingUserId(null);
        setEditingField(null);
        setEditingValue('');
        setEditingGroupUserId(null);
        setEditingLegalEntityUserId(user.id);
    }, []);

    const handleCancelLegalEntity = useCallback(() => {
        setEditingLegalEntityUserId(null);
        setPendingLegalEntityActions(new Set());
    }, []);

    // ── Columns ──
    const columns = useUserColumns({
        getString,
        editingUserId,
        editingField,
        editingValue,
        setEditingValue,
        onEditFieldClick: handleEditFieldClick,
        onSaveEdit: handleSaveEdit,
        onCancelEdit: handleCancelEdit,
        updateUserMutation,
        editingGroupUserId,
        onEditGroupClick: handleEditGroupClick,
        onCancelGroup: handleCancelGroup,
        addGroupMutation,
        removeGroupMutation,
        allAccessGroups,
        pendingGroupActions,
        editingLegalEntityUserId,
        onEditLegalEntityClick: handleEditLegalEntityClick,
        onCancelLegalEntity: handleCancelLegalEntity,
        addLegalEntityMutation,
        removeLegalEntityMutation,
        allLegalEntities,
        pendingLegalEntityActions,
    });

    // ── Render ──
    if (isLoading) return <Box sx={{ display: 'flex', justifyContent: 'center', p: 3 }}><CircularProgress /></Box>;
    if (error) return <Alert severity="error" sx={{ m: 2 }}>{getString('errorLoadingUsers', { errorMessage: (error as Error).message })}</Alert>;

    return (
        <Box>
            <Paper sx={{ width: '100%' }}>
                <DataGrid
                    rows={users}
                    columns={columns}
                    paginationModel={paginationModel}
                    onPaginationModelChange={setPaginationModel}
                    pageSizeOptions={[5, 10, 25, 50]}
                    disableRowSelectionOnClick
                    getRowId={(row) => row.id}
                    getRowHeight={() => 'auto'}
                    localeText={localeText}
                    hideFooterSelectedRowCount
                    sx={{ '& .MuiDataGrid-cell': { alignItems: 'center', py: 1 } }}
                />
            </Paper>

            <Dialog open={deleteDialogOpen} onClose={() => setDeleteDialogOpen(false)}>
                <DialogTitle>{getString('deleteUser')}</DialogTitle>
                <DialogContent>
                    <Typography>
                        {getString('areYouSureYouWantToDeleteThisUser', {
                            userName: userToDelete?.full_name ?? userToDelete?.username ?? '',
                        })}
                    </Typography>
                </DialogContent>
            </Dialog>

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