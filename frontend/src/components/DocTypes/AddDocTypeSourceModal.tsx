// components/DocTypes/AddDocTypeSourceModal.tsx
//
// Dual-mode modal (create / edit) with a single React Hook Form + Zod form used
// to attach or edit a source link (doc_types_by_source) on a doc type.
//
//   create -> POST /rosters/doc_types_by_sources
//             all fields editable; doc_type_id comes from the clicked row.
//   edit   -> PATCH /rosters/doc_types_by_sources
//             the backend only accepts external_code / external_status /
//             direction / activated, so doc_source and external_name are shown
//             for context but disabled, and only those four fields are sent.
//
// Backend `detail` is surfaced inline on error; a localized message bubbles up
// via onSaved on success, and the doc types query is invalidated.

import { useEffect } from 'react';
import { useForm, Controller } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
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
    FormControl,
    InputLabel,
    Select,
    MenuItem,
    FormHelperText,
    FormControlLabel,
    Switch,
} from '@mui/material';

import cfl from '../../utils/cfl.ts';
import str from '../../strings/str.ts';
import useString from '../../hooks/useString.ts';
import { axiosInstance } from '../../api/axiosInstance.ts';
import {
    createDocTypeBySource,
    updateDocTypeBySource,
    extractApiError,
    DOC_TYPES_QUERY_KEY,
    type CreateDocTypeBySourcePayload,
    type Direction,
    type DocTypeBySource,
} from './docTypesApi.ts';

// ── Local source fetch (small bounded lookup -> preloaded select) ────────────

interface DocSourceOption {
    id: number;
    name: string;
}

const fetchDocSources = async (): Promise<DocSourceOption[]> => {
    const res = await axiosInstance.get('/rosters/doc_sources');
    return res.data ?? [];
};

// ── Schema ───────────────────────────────────────────────────────────────────
// Form values are strings (native <Select> values). Kept as strings for robust
// required-validation, then coerced to the payload shape on submit.

const schema = z.object({
    doc_source_id: z.string().min(1, 'sourceRequired'),
    direction: z.string().min(1, 'directionRequired'),
    external_code: z.string().optional(),
    external_name: z.string().optional(),
    external_status: z.string().optional(),
    activated: z.boolean(),
});

type FormValues = z.infer<typeof schema>;

const DEFAULTS: FormValues = {
    doc_source_id: '',
    direction: 'both',
    external_code: '',
    external_name: '',
    external_status: '',
    activated: true,
};

// ── Props ─────────────────────────────────────────────────────────────────────

type Mode = 'create' | 'edit';

interface AddDocTypeSourceModalProps {
    open: boolean;
    mode: Mode;
    docTypeId: number | null;
    docTypeName: string;
    /** The row being edited — required in edit mode (provides id + prefill). */
    detail?: DocTypeBySource | null;
    onClose: () => void;
    onSaved: (message: string) => void;
}

// ── Component ──────────────────────────────────────────────────────────────────

export default function AddDocTypeSourceModal({
                                                  open,
                                                  mode,
                                                  docTypeId,
                                                  docTypeName,
                                                  detail,
                                                  onClose,
                                                  onSaved,
                                              }: AddDocTypeSourceModalProps) {
    const getString = useString({ str });
    const queryClient = useQueryClient();
    const isEdit = mode === 'edit';

    const {
        register,
        handleSubmit,
        control,
        reset,
    } = useForm<FormValues>({
        resolver: zodResolver(schema),
        defaultValues: DEFAULTS,
    });

    // Prefill on open: defaults for create, row values for edit.
    useEffect(() => {
        if (!open) return;
        if (isEdit && detail) {
            reset({
                doc_source_id: String(detail.doc_source_id),
                direction: detail.direction ?? 'both',
                external_code: detail.external_code ?? '',
                external_name: detail.external_name ?? '',
                external_status: detail.external_status ?? '',
                activated: detail.activated ?? true,
            });
        } else {
            reset(DEFAULTS);
        }
    }, [open, isEdit, detail, reset]);

    const {
        data: sources = [],
        isLoading: sourcesLoading,
        error: sourcesError,
    } = useQuery({
        queryKey: ['doc_sources'],
        queryFn: fetchDocSources,
        staleTime: 5 * 60 * 1000,
        enabled: open,
    });

    const saveMutation = useMutation({
        mutationFn: (values: FormValues) => {
            if (isEdit && detail) {
                // Only the four PATCH-able fields.
                return updateDocTypeBySource(detail.id, {
                    external_code: values.external_code?.trim() || null,
                    external_status: values.external_status?.trim() || null,
                    direction: values.direction as Direction,
                    activated: values.activated,
                });
            }
            if (docTypeId == null) {
                return Promise.reject(new Error('Missing doc_type_id'));
            }
            const payload: CreateDocTypeBySourcePayload = {
                doc_type_id: docTypeId,
                doc_source_id: Number(values.doc_source_id),
                direction: values.direction as Direction,
                external_code: values.external_code?.trim() || null,
                external_name: values.external_name?.trim() || null,
                external_status: values.external_status?.trim() || null,
                activated: values.activated,
            };
            return createDocTypeBySource(payload);
        },
        onSuccess: async () => {
            await queryClient.invalidateQueries({ queryKey: DOC_TYPES_QUERY_KEY });
            onSaved(getString(isEdit ? 'docTypeSourceUpdated' : 'docTypeSourceAdded'));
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
                {getString(
                    isEdit ? 'editDocTypeSourceTitle' : 'addDocTypeSourceTitle',
                    { docType: docTypeName },
                )}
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

                    {/* doc_type — read only in both modes */}
                    <TextField
                        label={cfl(getString('documentType'))}
                        value={docTypeName}
                        fullWidth
                        size="small"
                        disabled
                    />

                    {/* doc_source_id — disabled in edit (PATCH can't change it) */}
                    <Controller
                        name="doc_source_id"
                        control={control}
                        render={({ field, fieldState }) => (
                            <FormControl
                                fullWidth
                                size="small"
                                error={!!fieldState.error || !!sourcesError}
                            >
                                <InputLabel id="dts-source-label">
                                    {cfl(getString('source'))}
                                </InputLabel>
                                <Select
                                    labelId="dts-source-label"
                                    label={cfl(getString('source'))}
                                    variant="outlined"
                                    value={field.value}
                                    onChange={(e) => field.onChange(e.target.value)}
                                    onBlur={field.onBlur}
                                    disabled={sourcesLoading || isPending || isEdit}
                                >
                                    {sources.map((s) => (
                                        <MenuItem key={s.id} value={String(s.id)}>
                                            {s.name}
                                        </MenuItem>
                                    ))}
                                </Select>
                                {fieldState.error && (
                                    <FormHelperText>
                                        {getString(fieldState.error.message ?? '')}
                                    </FormHelperText>
                                )}
                            </FormControl>
                        )}
                    />

                    {/* direction — editable in both modes */}
                    <Controller
                        name="direction"
                        control={control}
                        render={({ field, fieldState }) => (
                            <FormControl
                                fullWidth
                                size="small"
                                error={!!fieldState.error}
                            >
                                <InputLabel id="dts-direction-label">
                                    {cfl(getString('direction'))}
                                </InputLabel>
                                <Select
                                    labelId="dts-direction-label"
                                    label={cfl(getString('direction'))}
                                    variant="outlined"
                                    value={field.value}
                                    onChange={(e) => field.onChange(e.target.value)}
                                    onBlur={field.onBlur}
                                    disabled={isPending}
                                >
                                    <MenuItem value="in">{cfl(getString('directionIn'))}</MenuItem>
                                    <MenuItem value="out">{cfl(getString('directionOut'))}</MenuItem>
                                    <MenuItem value="both">{cfl(getString('directionBoth'))}</MenuItem>
                                </Select>
                                {fieldState.error && (
                                    <FormHelperText>
                                        {getString(fieldState.error.message ?? '')}
                                    </FormHelperText>
                                )}
                            </FormControl>
                        )}
                    />

                    {/* external_code — editable in both modes */}
                    <TextField
                        label={cfl(getString('externalCode'))}
                        fullWidth
                        size="small"
                        disabled={isPending}
                        {...register('external_code')}
                    />

                    {/* external_name — disabled in edit (not part of PATCH) */}
                    <TextField
                        label={cfl(getString('externalName'))}
                        fullWidth
                        size="small"
                        disabled={isPending || isEdit}
                        {...register('external_name')}
                    />

                    {/* external_status — editable in both modes */}
                    <TextField
                        label={cfl(getString('externalStatus'))}
                        fullWidth
                        size="small"
                        disabled={isPending}
                        {...register('external_status')}
                    />

                    {/* activated — editable in both modes */}
                    <Controller
                        name="activated"
                        control={control}
                        render={({ field }) => (
                            <FormControlLabel
                                control={
                                    <Switch
                                        checked={field.value}
                                        onChange={(e) => field.onChange(e.target.checked)}
                                        disabled={isPending}
                                    />
                                }
                                label={cfl(getString('activatedField'))}
                            />
                        )}
                    />

                    <DialogActions sx={{ px: 0 }}>
                        <Button variant="outlined" onClick={handleClose} disabled={isPending}>
                            {getString('cancel')}
                        </Button>
                        <Button
                            type="submit"
                            variant="contained"
                            disabled={isPending || (!isEdit && docTypeId == null)}
                        >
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