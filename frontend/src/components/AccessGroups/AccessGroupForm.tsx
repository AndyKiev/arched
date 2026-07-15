// AccessGroupForm.tsx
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
import cfl from "../../utils/cfl.ts";
import {axiosInstance} from "../../api/axiosInstance.ts";
import str from "../../strings/str.ts";
import useString from "../../hooks/useString.ts";

// ── Types ──────────────────────────────────────────────────────────────────────

interface AccessGroupFormData {
    name: string;
    description?: string;
}

interface AccessGroupFormProps {
    open: boolean;
    onClose: () => void;
}

interface SnackbarState {
    open: boolean;
    message: string;
    severity: 'success' | 'error';
}

// ── Schema ─────────────────────────────────────────────────────────────────────

const accessGroupSchema = z.object({
    name: z.string().min(1, 'groupNameRequired'),
    description: z.string().optional(),
});

// ── API ────────────────────────────────────────────────────────────────────────

const createAccessGroup = async (data: AccessGroupFormData) => {
    const response = await axiosInstance.post('/auth/access_group', data);
    return response.data;
};

// ── Component ──────────────────────────────────────────────────────────────────

export default function AccessGroupForm({ open, onClose }: AccessGroupFormProps) {
    const queryClient = useQueryClient();
    const getString = useString({ str });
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
    } = useForm<AccessGroupFormData>({
        resolver: zodResolver(accessGroupSchema),
        defaultValues: { name: '', description: '' },
    });

    const createMutation = useMutation({
        mutationFn: createAccessGroup,
        onSuccess: async () => {
            await queryClient.invalidateQueries({ queryKey: ['access_groups'] });
            setSnackbar({
                open: true,
                message: getString('groupCreatedSuccessfully'),
                severity: 'success',
            });
            reset();
            onClose();
        },
        onError: (error: Error) => {
            setSnackbar({
                open: true,
                message: getString('errorCreatingGroup', { message: error.message }),
                severity: 'error',
            });
        },
    });

    const handleFormSubmit = (data: AccessGroupFormData) => {
        createMutation.mutate(data);
    };

    const handleClose = () => {
        reset();
        onClose();
    };

    return (
        <>
            <Dialog open={open} onClose={handleClose} maxWidth="sm" fullWidth>
                <DialogTitle>{getString('createNewAccessGroup')}</DialogTitle>
                <DialogContent>
                    <Box
                        component="form"
                        onSubmit={handleSubmit(handleFormSubmit)}
                        sx={{ display: 'flex', flexDirection: 'column', gap: 2, mt: 1 }}
                    >
                        {createMutation.isError && (
                            <Alert severity="error">
                                {getString('errorCreatingGroup', {
                                    message: (createMutation.error as Error).message,
                                })}
                            </Alert>
                        )}

                        <TextField
                            label={cfl(getString('groupName'))}
                            fullWidth
                            error={!!errors.name}
                            helperText={
                                errors.name?.message &&
                                getString(errors.name.message as keyof typeof getString)
                            }
                            {...register('name')}
                        />

                        <TextField
                            label={cfl(getString('description'))}
                            fullWidth
                            multiline
                            rows={3}
                            error={!!errors.description}
                            helperText={
                                errors.description?.message &&
                                getString(errors.description.message as keyof typeof getString)
                            }
                            {...register('description')}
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
