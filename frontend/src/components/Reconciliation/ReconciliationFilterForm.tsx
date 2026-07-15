// ReconciliationFilterForm.tsx
//
// Presentational filter row for the reconciliation feature. It does NOT own the
// form — the form lives in ReconciliationManagement and is passed down as
// `control`, so every field (source, discrepancy type, period dates, file) sits
// in ONE react-hook-form instance. That single instance is what RHF DevTools
// renders and what the Zod resolver validates.
//
// doc_source_id is owned directly by the existing <SourceSelect>, which writes
// the chosen id as a string[] (e.g. ["2"]) into the "doc_source_id" field.
// We do NOT mirror it into a second field (an earlier version did, which both
// caused a render loop and overwrote the selection). Validation for that field
// is surfaced here because SourceSelect itself renders with showError={false}.

import {
    Controller,
    type Control,
    type UseFormSetValue,
} from 'react-hook-form';
import { Box, Paper, FormHelperText } from '@mui/material';
import DocSourceSelect from './DocSourceSelect.tsx';
import DiscrepancyTypeSelect from './DiscrepancyTypeSelect.tsx';
import ReconciliationPeriodPicker from './ReconciliationPeriodPicker.tsx';
import ReconciliationFilePicker from './ReconciliationFilePicker.tsx';
import useString from '../../hooks/useString.ts';
import str from '../../strings/str.ts';
import type { ReconciliationFormValues } from './reconciliationFilter.types.ts';

interface ReconciliationFilterFormProps {
    control: Control<ReconciliationFormValues>;
    setValue: UseFormSetValue<ReconciliationFormValues>;
}

export default function ReconciliationFilterForm({
                                                     control,
                                                     setValue,
                                                 }: ReconciliationFilterFormProps) {
    const getString = useString({ str });

    return (
        <Paper sx={{ p: 2 }}>
            <Box
                sx={{
                    display: 'flex',
                    flexWrap: 'wrap',
                    gap: 2,
                    alignItems: 'flex-start',
                }}
            >
                <Box sx={{ minWidth: 220, flex: '1 1 220px' }}>
                    <DocSourceSelect control={control} width="100%" showError />
                </Box>

                <Box sx={{ minWidth: 220, flex: '1 1 220px' }}>
                    <DiscrepancyTypeSelect
                        control={control}
                        width="100%"
                        showError
                    />
                </Box>

                <Box sx={{ flex: '2 1 320px' }}>
                    <ReconciliationPeriodPicker
                        control={control}
                        setValue={setValue}
                    />
                </Box>
            </Box>

            <Box sx={{ mt: 2 }}>
                <Controller
                    name="file"
                    control={control}
                    render={({ field, fieldState }) => (
                        <Box>
                            <ReconciliationFilePicker
                                file={field.value}
                                onChange={(f) => field.onChange(f)}
                            />
                            {fieldState.error && (
                                <FormHelperText error sx={{ mt: 0.5 }}>
                                    {getString(fieldState.error.message ?? '')}
                                </FormHelperText>
                            )}
                        </Box>
                    )}
                />
            </Box>
        </Paper>
    );
}