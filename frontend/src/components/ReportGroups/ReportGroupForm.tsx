// ReportGroupForm.tsx
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import {
    Dialog,
    DialogTitle,
    DialogContent,
    DialogActions,
    TextField,
    Button,
    Box,
    Alert,
    CircularProgress,
    Snackbar,
} from '@mui/material';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import cfl from '../../utils/cfl.ts';
import { axiosInstance } from '../../api/axiosInstance.ts';
import useString from '../../hooks/useString.ts';
import { reportGroupStr } from './reportGroupStr.ts';
import str from '../../strings/str.ts';

// ── Types ──────────────────────────────────────────────────────────────────────

interface ReportGroupFormData {
    name: string;
    key: string;
}

interface ReportGroupFormProps {
    open: boolean;
    onClose: () => void;
}

interface SnackbarState {
    open: boolean;
    message: string;
    severity: 'success' | 'error';
}

// ── Schema ─────────────────────────────────────────────────────────────────────

const reportGroupSchema = z.object({
    name: z.string().min(1, 'reportGroupNameRequired'),
    key: z.string().min(1, 'reportGroupKeyRequired'),
});

// ── API ────────────────────────────────────────────────────────────────────────

const createReportGroup = async (data: ReportGroupFormData) => {
    const response = await axiosInstance.post('/reports/report_groups', data);
    return response.data;
};

// ── Component ──────────────────────────────────────────────────────────────────

function ReportGroupForm({ open, onClose }: ReportGroupFormProps) {
    const queryClient = useQueryClient();
    const getString = useString({ str: { ...str, ...reportGroupStr } });

    const [snackbar, setSnackbar] = useState<SnackbarState>({
        open: false,
        message: '',
        severity: 'success',
    });

    const {
        register,
        handleSubmit,
        formState: { errors },
        reset,
    } = useForm<ReportGroupFormData>({
        resolver: zodResolver(reportGroupSchema),
        defaultValues: { name: '', key: '' },
    });

    const createMutation = useMutation({
        mutationFn: createReportGroup,
        onSuccess: async () => {
            await queryClient.invalidateQueries({ queryKey: ['report_groups'] });
            setSnackbar({
                open: true,
                message: getString('reportGroupCreatedSuccessfully'),
                severity: 'success',
            });
            reset();
            onClose();
        },
        onError: (error: Error) => {
            setSnackbar({
                open: true,
                message: getString('errorCreatingReportGroup', { message: error.message }),
                severity: 'error',
            });
        },
    });

    const handleFormSubmit = (data: ReportGroupFormData) => {
        createMutation.mutate(data);
    };

    const handleClose = () => {
        reset();
        onClose();
    };

    return (
        <>
            <Dialog open={open} onClose={handleClose} maxWidth="sm" fullWidth>
                <DialogTitle>{getString('createNewReportGroup')}</DialogTitle>
                <DialogContent>
                    <Box
                        component="form"
                        onSubmit={handleSubmit(handleFormSubmit)}
                        sx={{ display: 'flex', flexDirection: 'column', gap: 2, mt: 1 }}
                    >
                        {createMutation.isError && (
                            <Alert severity="error">
                                {getString('errorCreatingReportGroup', {
                                    message: (createMutation.error as Error).message,
                                })}
                            </Alert>
                        )}

                        <TextField
                            label={cfl(getString('reportGroupName'))}
                            fullWidth
                            error={!!errors.name}
                            helperText={
                                errors.name?.message &&
                                getString(errors.name.message as keyof typeof getString)
                            }
                            {...register('name')}
                        />

                        <TextField
                            label={cfl(getString('reportGroupKey'))}
                            fullWidth
                            error={!!errors.key}
                            helperText={
                                errors.key?.message &&
                                getString(errors.key.message as keyof typeof getString)
                            }
                            {...register('key')}
                        />

                        <DialogActions sx={{ px: 0 }}>
                            <Button
                                variant="outlined"
                                onClick={handleClose}
                                disabled={createMutation.isPending}
                            >
                                {getString('cancel')}
                            </Button>
                            <Button
                                type="submit"
                                variant="contained"
                                disabled={createMutation.isPending}
                            >
                                {createMutation.isPending ? (
                                    <CircularProgress size={24} />
                                ) : (
                                    getString('create')
                                )}
                            </Button>
                        </DialogActions>
                    </Box>
                </DialogContent>
            </Dialog>

            <Snackbar
                open={snackbar.open}
                autoHideDuration={6000}
                onClose={() => setSnackbar((prev) => ({ ...prev, open: false }))}
                anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
            >
                <Alert
                    onClose={() => setSnackbar((prev) => ({ ...prev, open: false }))}
                    severity={snackbar.severity}
                    sx={{ width: '100%' }}
                >
                    {snackbar.message}
                </Alert>
            </Snackbar>
        </>
    );
}

export default ReportGroupForm