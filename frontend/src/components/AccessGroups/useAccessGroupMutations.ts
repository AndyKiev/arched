import { useMutation, useQueryClient } from '@tanstack/react-query';
import { updateAccessGroup, deleteAccessGroup } from './accessGroupApi.ts';
import useString from '../../hooks/useString.ts';
import str from '../../strings/str.ts';

interface UseAccessGroupMutationsProps {
    onUpdateSuccess?: () => void;
    onDeleteSuccess?: () => void;
    onDeleteError?: () => void;
    setSnackbar: (s: { open: boolean; message: string; severity: 'success' | 'error' }) => void;
}

export function useAccessGroupMutations({
                                            onUpdateSuccess,
                                            onDeleteSuccess,
                                            onDeleteError,
                                            setSnackbar,
                                        }: UseAccessGroupMutationsProps) {
    const queryClient = useQueryClient();
    const getString = useString({ str });

    const updateGroupMutation = useMutation({
        mutationFn: updateAccessGroup,
        onSuccess: async () => {
            await queryClient.invalidateQueries({ queryKey: ['access_groups'] });
            setSnackbar({ open: true, message: getString('groupUpdatedSuccessfully'), severity: 'success' });
            onUpdateSuccess?.();
        },
        onError: (error: Error) => {
            setSnackbar({ open: true, message: getString('errorUpdatingGroup', { errorMessage: error.message }), severity: 'error' });
        },
    });

    const deleteGroupMutation = useMutation({
        mutationFn: deleteAccessGroup,
        onSuccess: async () => {
            await queryClient.invalidateQueries({ queryKey: ['access_groups'] });
            setSnackbar({ open: true, message: getString('groupDeletedSuccessfully'), severity: 'success' });
            onDeleteSuccess?.();
        },
        onError: (error: Error) => {
            setSnackbar({ open: true, message: getString('errorDeletingGroup', { errorMessage: error.message }), severity: 'error' });
            onDeleteError?.();
        },
    });

    return { updateGroupMutation, deleteGroupMutation };
}