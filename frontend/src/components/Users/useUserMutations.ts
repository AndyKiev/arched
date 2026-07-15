import { useMutation, useQueryClient } from '@tanstack/react-query';
import {
    updateUser,
    deleteUser,
    addGroupToUser,
    removeGroupFromUser,
    addLegalEntityToUser,
    removeLegalEntityFromUser,
} from './userApi';
import useString from '../../hooks/useString';
import str from '../../strings/str';

type Snackbar = { open: boolean; message: string; severity: 'success' | 'error' };

interface UseUserMutationsProps {
    setSnackbar: (s: Snackbar) => void;
    onUpdateSuccess?: () => void;
    onUpdateGroupSuccess?: () => void;
    onUpdateLegalEntitySuccess?: () => void;
    onDeleteSuccess?: () => void;
    onDeleteError?: () => void;
}

export function useUserMutations({
                                     setSnackbar,
                                     onUpdateSuccess,
                                     onUpdateGroupSuccess,
                                     onUpdateLegalEntitySuccess,
                                     onDeleteSuccess,
                                     onDeleteError,
                                 }: UseUserMutationsProps) {
    const queryClient = useQueryClient();
    const getString = useString({ str });

    const updateUserMutation = useMutation({
        mutationFn: updateUser,
        onSuccess: async () => {
            await queryClient.invalidateQueries({ queryKey: ['auth_users'] });
            setSnackbar({ open: true, message: getString('userUpdatedSuccessfully'), severity: 'success' });
            onUpdateSuccess?.();
        },
        onError: (error: Error) => {
            setSnackbar({ open: true, message: getString('errorUpdatingUser', { errorMessage: error.message }), severity: 'error' });
        },
    });

    // ── Access groups ──
    const addGroupMutation = useMutation({
        mutationFn: addGroupToUser,
        onSuccess: async (data) => {
            await queryClient.invalidateQueries({ queryKey: ['auth_users'] });
            setSnackbar({
                open: true,
                message: data.details || getString('groupAddedSuccessfully'),
                severity: 'success'
            });
            onUpdateGroupSuccess?.();
        },
        onError: (error: Error) => {
            setSnackbar({ open: true, message: getString('errorAddingGroup', { errorMessage: error.message }), severity: 'error' });
        },
    });

    const removeGroupMutation = useMutation({
        mutationFn: removeGroupFromUser,
        onSuccess: async (data) => {
            await queryClient.invalidateQueries({ queryKey: ['auth_users'] });
            setSnackbar({
                open: true,
                message: data.detail || getString('groupRemovedSuccessfully'),
                severity: 'success'
            });
            onUpdateGroupSuccess?.();
        },
        onError: (error: Error) => {
            setSnackbar({ open: true, message: getString('errorRemovingGroup', { errorMessage: error.message }), severity: 'error' });
        },
    });

    // ── Legal entities ──
    const addLegalEntityMutation = useMutation({
        mutationFn: addLegalEntityToUser,
        onSuccess: async (data) => {
            await queryClient.invalidateQueries({ queryKey: ['auth_users'] });
            setSnackbar({
                open: true,
                message: data?.detail || data?.details || getString('legalEntityAddedSuccessfully'),
                severity: 'success'
            });
            onUpdateLegalEntitySuccess?.();
        },
        onError: (error: Error) => {
            setSnackbar({ open: true, message: getString('errorAddingLegalEntity', { errorMessage: error.message }), severity: 'error' });
        },
    });

    const removeLegalEntityMutation = useMutation({
        mutationFn: removeLegalEntityFromUser,
        onSuccess: async (data) => {
            await queryClient.invalidateQueries({ queryKey: ['auth_users'] });
            setSnackbar({
                open: true,
                message: data?.detail || data?.details || getString('legalEntityRemovedSuccessfully'),
                severity: 'success'
            });
            onUpdateLegalEntitySuccess?.();
        },
        onError: (error: Error) => {
            setSnackbar({ open: true, message: getString('errorRemovingLegalEntity', { errorMessage: error.message }), severity: 'error' });
        },
    });

    const deleteUserMutation = useMutation({
        mutationFn: deleteUser,
        onSuccess: async () => {
            await queryClient.invalidateQueries({ queryKey: ['auth_users'] });
            setSnackbar({ open: true, message: getString('userDeletedSuccessfully'), severity: 'success' });
            onDeleteSuccess?.();
        },
        onError: (error: Error) => {
            setSnackbar({ open: true, message: getString('errorDeletingUser', { errorMessage: error.message }), severity: 'error' });
            onDeleteError?.();
        },
    });

    return {
        updateUserMutation,
        addGroupMutation,
        removeGroupMutation,
        addLegalEntityMutation,
        removeLegalEntityMutation,
        deleteUserMutation
    };
}