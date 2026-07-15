// components/DocTypes/DocTypeModal.tsx
//
// Dual-mode modal (create / edit) for the parent doc_type record itself — the
// accordion header, as opposed to its source links handled by
// AddDocTypeSourceModal.
//
//   create -> POST  /rosters/doc_types
//   edit   -> PATCH /rosters/doc_types?doc_type_id=<id>
//
// Only name (required) + description (optional) exist on a doc_type. Backend
// `detail` is surfaced inline on error; a localized message bubbles up via
// onSaved on success, and the doc types query is invalidated.

import { useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useMutation, useQueryClient } from '@tanstack/react-query';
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
} from '@mui/material';

import cfl from '../../utils/cfl.ts';
import str from '../../strings/str.ts';
import useString from '../../hooks/useString.ts';
import {
    createDocType,
    updateDocType,
    extractApiError,
    DOC_TYPES_QUERY_KEY,
    type CreateDocTypePayload,
    type DocTypeLarge,
} from './docTypesApi.ts';

// ── Schema ───────────────────────────────────────────────────────────────────

const schema = z.object({
    name: z.string().min(1, 'nameRequired').max(128, 'nameTooLong'),
    description: z.string().max(256, 'descriptionTooLong').optional(),
});

type FormValues = z.infer<typeof schema>;

const DEFAULTS: FormValues = {
    name: '',
    description: '',
};

// ── Props ─────────────────────────────────────────────────────────────────────

type Mode = 'create' | 'edit';

interface DocTypeModalProps {
    open: boolean;
    mode: Mode;
    /** The row being edited — required in edit mode (provides id + prefill). */
    docType?: DocTypeLarge | null;
    onClose: () => void;
    onSaved: (message: string) => void;
}

// ── Component ──────────────────────────────────────────────────────────────────

export default function DocTypeModal({
                                         open,
                                         mode,
                                         docType,
                                         onClose,
                                         onSaved,
                                     }: DocTypeModalProps) {
    const getString = useString({ str });
    const queryClient = useQueryClient();
    const isEdit = mode === 'edit';

    const {
        register,
        handleSubmit,
        reset,
        formState: { errors },
    } = useForm<FormValues>({
        resolver: zodResolver(schema),
        defaultValues: DEFAULTS,
    });

    // Prefill on open: defaults for create, row values for edit.
    useEffect(() => {
        if (!open) return;
        if (isEdit && docType) {
            reset({
                name: docType.name ?? '',
                description: docType.description ?? '',
            });
        } else {
            reset(DEFAULTS);
        }
    }, [open, isEdit, docType, reset]);

    const saveMutation = useMutation({
        mutationFn: (values: FormValues) => {
            const payload: CreateDocTypePayload = {
                name: values.name.trim(),
                description: values.description?.trim() || null,
            };
            if (isEdit && docType) {
                return updateDocType(docType.id, payload);
            }
            return createDocType(payload);
        },
        onSuccess: async () => {
            await queryClient.invalidateQueries({ queryKey: DOC_TYPES_QUERY_KEY });
            onSaved(getString(isEdit ? 'docTypeUpdated' : 'docTypeCreated'));
            reset(DEFAULTS);
            onClose();
        },
    });

    const onSubmit = (values: FormValues) => saveMutation.mutate(values);

    const handleClose = () => {
        reset(DEFAULTS);
        onClose();
    };

    const isPending = saveMutation.isPending;

    return (
        <Dialog open={open} onClose={handleClose} maxWidth="sm" fullWidth>
            <DialogTitle>
                {getString(isEdit ? 'editDocTypeTitle' : 'addDocTypeTitle')}
            </DialogTitle>

            <DialogContent>
                <Box
                    component="form"
                    onSubmit={handleSubmit(onSubmit)}
                    sx={{ display: 'flex', flexDirection: 'column', gap: 2, mt: 1 }}
                >
                    {saveMutation.isError && (
                        <Alert severity="error">
                            {extractApiError(saveMutation.error)}
                        </Alert>
                    )}

                    {/* name — required in both modes */}
                    <TextField
                        label={cfl(getString('name'))}
                        fullWidth
                        size="small"
                        required
                        disabled={isPending}
                        error={!!errors.name}
                        helperText={
                            errors.name ? getString(errors.name.message ?? '') : undefined
                        }
                        {...register('name')}
                    />

                    {/* description — optional in both modes */}
                    <TextField
                        label={cfl(getString('description'))}
                        fullWidth
                        size="small"
                        multiline
                        minRows={2}
                        disabled={isPending}
                        error={!!errors.description}
                        helperText={
                            errors.description
                                ? getString(errors.description.message ?? '')
                                : undefined
                        }
                        {...register('description')}
                    />

                    <DialogActions sx={{ px: 0 }}>
                        <Button variant="outlined" onClick={handleClose} disabled={isPending}>
                            {getString('cancel')}
                        </Button>
                        <Button type="submit" variant="contained" disabled={isPending}>
                            {isPending ? (
                                <CircularProgress size={24} />
                            ) : (
                                getString(isEdit ? 'save' : 'add')
                            )}
                        </Button>
                    </DialogActions>
                </Box>
            </DialogContent>
        </Dialog>
    );
}