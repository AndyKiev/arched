// UserForm.tsx
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import {
    Dialog, DialogTitle, DialogContent, DialogActions,
    TextField, Button, Box, Alert, CircularProgress, Snackbar,
} from '@mui/material';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import useString from '../../hooks/useString.ts';
import { axiosInstance } from '../../api/axiosInstance.ts';
import cfl from '../../utils/cfl.ts';
import str from "../../strings/str.ts";

interface UserFormProps {
    open: boolean;
    onClose: () => void;
}

interface SnackbarState {
    open: boolean;
    message: string;
    severity: 'success' | 'error';
}

const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const userSchema = z.object({
    username: z.string().min(1, 'userCodeRequired'),
    full_name: z.string().min(1, 'nameRequired'),
    email: z.string().refine(
        (val) => val === '' || emailRegex.test(val),
        { message: 'invalidEmailFormat' }
    ),
});

// User creation payload - only username, full_name, email (no groups)
type UserFormData = z.infer<typeof userSchema>;

const createUser = async (data: UserFormData) => {
    const response = await axiosInstance.post('/auth/user', data);
    return response.data;
};

export default function UserForm({ open, onClose }: UserFormProps) {
    const queryClient = useQueryClient();
    const getString = useString({str});
    const [snackbar, setSnackbar] = useState<SnackbarState>({
        open: false,
        message: '',
        severity: 'success'
    });

    const { register, handleSubmit, formState: { errors }, reset } = useForm<UserFormData>({
        resolver: zodResolver(userSchema),
        defaultValues: {
            username: '',
            full_name: '',
            email: ''
        },
    });

    const createMutation = useMutation({
        mutationFn: createUser,
        onSuccess: async () => {
            await queryClient.invalidateQueries({ queryKey: ['auth_users'] });
            setSnackbar({
                open: true,
                message: getString('userCreatedSuccessfully'),
                severity: 'success'
            });
            reset();
            onClose();
        },
        onError: (error: Error) => {
            setSnackbar({
                open: true,
                message: getString('errorCreatingUser', { message: error.message }),
                severity: 'error'
            });
        },
    });

    const handleClose = () => {
        reset();
        onClose();
    };

    return (
        <>
            <Dialog open={open} onClose={handleClose} maxWidth="sm" fullWidth>
                <DialogTitle>{getString('createNewUser')}</DialogTitle>
                <DialogContent>
                    <Box
                        component="form"
                        onSubmit={handleSubmit((data) => createMutation.mutate(data))}
                        sx={{ display: 'flex', flexDirection: 'column', gap: 2, mt: 1 }}
                    >
                        {createMutation.isError && (
                            <Alert severity="error">
                                {getString('errorCreatingUser', { message: (createMutation.error as Error).message })}
                            </Alert>
                        )}

                        <TextField
                            label={cfl(getString('userCode'))}
                            fullWidth
                            error={!!errors.username}
                            helperText={errors.username?.message && getString(errors.username.message)}
                            {...register('username')}
                        />

                        <TextField
                            label={cfl(getString('fullName'))}
                            fullWidth
                            error={!!errors.full_name}
                            helperText={errors.full_name?.message && getString(errors.full_name.message)}
                            {...register('full_name')}
                        />

                        <TextField
                            label={cfl(getString('email'))}
                            fullWidth
                            type="email"
                            error={!!errors.email}
                            helperText={errors.email?.message && getString(errors.email.message)}
                            {...register('email')}
                        />

                        <DialogActions sx={{ px: 0, pt: 2 }}>
                            <Button variant="outlined" onClick={handleClose} disabled={createMutation.isPending}>
                                {getString('cancel')}
                            </Button>
                            <Button type="submit" variant="contained" disabled={createMutation.isPending}>
                                {createMutation.isPending ? <CircularProgress size={24} /> : getString('create')}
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