// useReportGroupMutations.ts
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { updateReportGroup, deleteReportGroup } from './reportGroupApi.ts';
import useString from '../../hooks/useString.ts';
import { reportGroupStr } from './reportGroupStr.ts';

interface UseReportGroupMutationsProps {
    onUpdateSuccess?: () => void;
    onDeleteSuccess?: () => void;
    onDeleteError?: () => void;
    setSnackbar: (s: { open: boolean; message: string; severity: 'success' | 'error' }) => void;
}

function useReportGroupMutations({
    onUpdateSuccess,
    onDeleteSuccess,
    onDeleteError,
    setSnackbar,
}: UseReportGroupMutationsProps) {
    const queryClient = useQueryClient();
    const getString = useString({ str: reportGroupStr });

    const updateGroupMutation = useMutation({
        mutationFn: updateReportGroup,
        onSuccess: async () => {
            await queryClient.invalidateQueries({ queryKey: ['report_groups'] });
            setSnackbar({
                open: true,
                message: getString('reportGroupUpdatedSuccessfully'),
                severity: 'success',
            });
            onUpdateSuccess?.();
        },
        onError: (error: Error) => {
            setSnackbar({
                open: true,
                message: getString('errorUpdatingReportGroup', { errorMessage: error.message }),
                severity: 'error',
            });
        },
    });

    const deleteGroupMutation = useMutation({
        mutationFn: deleteReportGroup,
        onSuccess: async () => {
            await queryClient.invalidateQueries({ queryKey: ['report_groups'] });
            setSnackbar({
                open: true,
                message: getString('reportGroupDeletedSuccessfully'),
                severity: 'success',
            });
            onDeleteSuccess?.();
        },
        onError: (error: Error) => {
            setSnackbar({
                open: true,
                message: getString('errorDeletingReportGroup', { errorMessage: error.message }),
                severity: 'error',
            });
            onDeleteError?.();
        },
    });

    return { updateGroupMutation, deleteGroupMutation };
}

export default useReportGroupMutations