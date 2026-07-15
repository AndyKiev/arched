// ReconciliationManagement.tsx
//
// Top-level layout + form owner for the reconciliation feature:
//   Row 1: "Run reconciliation" button (with a tooltip listing what is still
//          missing while it is disabled)
//   Row 2: filter (doc source + discrepancy type + period [+ file when needed])
//   Row 3: reconciliations DataGrid
//
// This component owns the single react-hook-form instance (zodResolver) that all
// filter fields write into — so RHF DevTools shows every field (including the
// period dates and the file) and validation is centralised.
//
// Requirements are discrepancy-type dependent (mirrors the backend strategies):
//   DOCUMENT (1) / REPORT (21)                 -> period required, no file
//   DOC_TYPES_SYNC (2) / REPORT_NAMES (3) /
//   REPORT_CODES (4)                           -> file required, period optional
//
// On submit we POST multipart/form-data: request_data (JSON with from_date /
// to_date) + optional file. On success we invalidate the list query so the
// newly created reconciliation (sorted to the top server-side) appears on top.

import { useMemo, useState, lazy, Suspense } from 'react';
import { useForm, useWatch, type Control } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import {
    Box,
    Button,
    Snackbar,
    Alert,
    CircularProgress,
    Tooltip,
    Backdrop,
    Typography,
} from '@mui/material';
import PlayArrowIcon from '@mui/icons-material/PlayArrow';
import AssessmentIcon from '@mui/icons-material/Assessment';
import useString from '../../hooks/useString.ts';
import str from '../../strings/str.ts';
import cfl from '../../utils/cfl.ts';
import { useFeaturePersistedFlagStore } from '../../stores/feature-persisted-flag-store.ts';
import ReconciliationFilterForm from './ReconciliationFilterForm.tsx';
import GlobalSummaryModal from './GlobalSummaryModal.tsx';
import ReconciliationGrid, {
    RECONCILIATIONS_QUERY_KEY,
} from './ReconciliationGrid.tsx';
import {
    runReconciliation,
    type RunReconciliationRequestData,
} from './reconciliationApi.ts';
import {
    reconciliationFilterSchema,
    type ReconciliationFormValues,
} from './reconciliationFilter.types.ts';

// RHF DevTool is a dev-only tool and (in this project) a devDependency, so it
// must NOT be in the production import graph — a static top-level import would
// break `vite build` when devDependencies aren't installed. We load it lazily
// and only in DEV, so production builds never resolve the package.
const DevTool = import.meta.env.DEV
    ? lazy(() =>
        import('@hookform/devtools').then((m) => ({ default: m.DevTool }))
    )
    : null;

// Defaults. doc_source_id is owned by SourceSelect and holds a string[] (e.g.
// ["2"]); it starts null. No auxiliary mirror field is needed.
const DEFAULT_VALUES: ReconciliationFormValues = {
    doc_source_id: null,
    discrepancy_type_id: null,
    from_date: null,
    to_date: null,
    file: null,
};

interface RunArgs {
    requestData: RunReconciliationRequestData;
    file: File | null;
}

export default function ReconciliationManagement() {
    const getString = useString({ str });
    const queryClient = useQueryClient();

    const displayDevtoolRHF = useFeaturePersistedFlagStore(
        (state) => state.flags['displayDevtoolRHF'] ?? false
    );

    const [summaryOpen, setSummaryOpen] = useState(false);

    const {
        control,
        handleSubmit,
        setValue,
        formState: { isValid },
    } = useForm<ReconciliationFormValues>({
        resolver: zodResolver(reconciliationFilterSchema),
        defaultValues: DEFAULT_VALUES,
        mode: 'onChange',
    });

    const [snackbar, setSnackbar] = useState({
        open: false,
        message: '',
        severity: 'success' as 'success' | 'error',
    });

    // Watch the fields needed to compute the "what is still missing" tooltip.
    // Only source + discrepancy type are required; period and file are optional.
    const docSourceId = useWatch({ control, name: 'doc_source_id' });
    const typeId = useWatch({ control, name: 'discrepancy_type_id' });

    const missing = useMemo(() => {
        const items: string[] = [];
        if (docSourceId == null) items.push(getString('source'));
        if (typeId == null) items.push(getString('discrepancyType'));
        return items;
    }, [docSourceId, typeId, getString]);

    const runMutation = useMutation({
        mutationFn: ({ requestData, file }: RunArgs) =>
            runReconciliation(requestData, file),
        onSuccess: async () => {
            await queryClient.invalidateQueries({
                queryKey: RECONCILIATIONS_QUERY_KEY,
            });
            setSnackbar({
                open: true,
                message: getString('reconciliationCompleted'),
                severity: 'success',
            });
        },
        onError: (err: Error) => {
            setSnackbar({
                open: true,
                message: getString('reconciliationRunError', {
                    errorMessage: err.message,
                }),
                severity: 'error',
            });
        },
    });

    const onSubmit = (data: ReconciliationFormValues) => {
        if (data.doc_source_id == null || data.discrepancy_type_id == null) {
            // Should not happen (button is gated by isValid), but guard anyway.
            return;
        }
        runMutation.mutate({
            requestData: {
                doc_source_id: data.doc_source_id,
                discrepancy_type_id: data.discrepancy_type_id,
                from_date: data.from_date,
                to_date: data.to_date,
            },
            file: data.file,
        });
    };

    const disabled = runMutation.isPending || !isValid;

    // Tooltip content: while disabled, list what is missing; otherwise nothing.
    const tooltipTitle =
        disabled && missing.length > 0
            ? `${getString('runRequiresSelecting')}: ${missing.join(', ')}`
            : '';

    return (
        <Box
            sx={{
                display: 'flex',
                flexDirection: 'column',
                gap: 2,
                position: 'relative',
            }}
        >
            {/* Row 1: Run + Summary buttons */}
            <Box sx={{ display: 'flex', gap: 2, flexWrap: 'wrap' }}>
                <Tooltip title={tooltipTitle} arrow disableInteractive>
                    {/* span wrapper lets the tooltip show over a disabled button */}
                    <span>
                        <Button
                            variant="contained"
                            size="medium"
                            startIcon={
                                runMutation.isPending ? (
                                    <CircularProgress
                                        size={16}
                                        color="inherit"
                                    />
                                ) : (
                                    <PlayArrowIcon />
                                )
                            }
                            onClick={handleSubmit(onSubmit)}
                            disabled={disabled}
                        >
                            {cfl(getString('runReconciliation'))}
                        </Button>
                    </span>
                </Tooltip>

                <Button
                    variant="outlined"
                    size="medium"
                    startIcon={<AssessmentIcon />}
                    onClick={() => setSummaryOpen(true)}
                >
                    {cfl(getString('globalSummary'))}
                </Button>
            </Box>

            {/* Row 2: Filter (writes into the shared form) */}
            <ReconciliationFilterForm control={control} setValue={setValue} />

            {/* Row 3: Grid */}
            <ReconciliationGrid />

            <GlobalSummaryModal
                open={summaryOpen}
                onClose={() => setSummaryOpen(false)}
            />

            <Snackbar
                open={snackbar.open}
                autoHideDuration={6000}
                onClose={() => setSnackbar((p) => ({ ...p, open: false }))}
                anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
            >
                <Alert
                    severity={snackbar.severity}
                    onClose={() => setSnackbar((p) => ({ ...p, open: false }))}
                    sx={{ width: '100%' }}
                >
                    {snackbar.message}
                </Alert>
            </Snackbar>

            {displayDevtoolRHF && import.meta.env.DEV && DevTool && (
                <Suspense fallback={null}>
                    <DevTool control={control as unknown as Control} />
                </Suspense>
            )}

            {/* Blocks all interaction with this component while a reconciliation
                run is in progress; clears when the success/error message shows. */}
            <Backdrop
                open={runMutation.isPending}
                sx={{
                    position: 'absolute',
                    zIndex: (theme) => theme.zIndex.drawer + 1,
                    color: '#fff',
                    flexDirection: 'column',
                    gap: 2,
                    borderRadius: 1,
                }}
            >
                <CircularProgress color="inherit" />
                <Typography variant="body1">
                    {getString('reconciliationInProgress')}
                </Typography>
            </Backdrop>
        </Box>
    );
}