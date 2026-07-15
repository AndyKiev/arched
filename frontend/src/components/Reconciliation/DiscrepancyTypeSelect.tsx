// DiscrepancyTypeSelect.tsx
//
// Single-select for discrepancy_type_id, built to match the SourceSelect
// call-site ergonomics (control + essenceName-style usage), but self-contained:
// it fetches /rosters/reconciliations/discrepancy-types itself via TanStack
// Query rather than going through entityConfig/CustomSelectWithWrapper, because
// that endpoint is not registered in entityConfig.
//
// The set is small and bounded, so a preloaded <Select> is preferred over a
// debounced server-search Autocomplete (consistent with the SourceSelect /
// legal-entities approach used elsewhere).
//
// Value semantics: stores the chosen id as a number, or '' when cleared.

import { useQuery } from '@tanstack/react-query';
import {
    FormControl,
    InputLabel,
    Select,
    MenuItem,
    OutlinedInput,
    FormHelperText,
    CircularProgress,
    Box,
} from '@mui/material';
import {
    Controller,
    type Control,
    type FieldValues,
    type Path,
} from 'react-hook-form';
import useString from '../../hooks/useString.ts';
import str from '../../strings/str.ts';
import cfl from '../../utils/cfl.ts';
import { fetchDiscrepancyTypes } from './reconciliationApi.ts';

interface DiscrepancyTypeSelectProps<T extends FieldValues> {
    control: Control<T>;
    name?: string;
    width?: number | string;
    size?: 'small' | 'medium';
    showError?: boolean;
}

export default function DiscrepancyTypeSelect<T extends FieldValues>({
                                                                         control,
                                                                         name = 'discrepancy_type_id',
                                                                         width = '100%',
                                                                         size = 'small',
                                                                         showError = false,
                                                                     }: DiscrepancyTypeSelectProps<T>) {
    const getString = useString({ str });

    const {
        data: types = [],
        isLoading,
        error,
    } = useQuery({
        queryKey: ['discrepancy_types'],
        queryFn: fetchDiscrepancyTypes,
        staleTime: 5 * 60 * 1000,
    });

    const label = cfl(getString('discrepancyType'));
    const loadingHeight = size === 'small' ? 40 : 56;

    if (isLoading) {
        return (
            <Box
                sx={{
                    display: 'flex',
                    justifyContent: 'center',
                    alignItems: 'center',
                    width,
                    height: loadingHeight,
                }}
            >
                <CircularProgress size={24} />
            </Box>
        );
    }

    return (
        <Controller
            name={name as Path<T>}
            control={control}
            render={({ field, fieldState }) => {
                const value = field.value ?? '';
                return (
                    <FormControl
                        sx={{ width }}
                        size={size}
                        error={!!fieldState.error || !!error}
                    >
                        <InputLabel id="discrepancy-type-select-label">
                            {label}
                        </InputLabel>
                        <Select
                            labelId="discrepancy-type-select-label"
                            id="discrepancy-type-select"
                            value={value}
                            variant="outlined"
                            onChange={(e) => field.onChange(e.target.value)}
                            onBlur={field.onBlur}
                            input={<OutlinedInput label={label} />}
                            disabled={!!error}
                        >
                            {types.map((t) => (
                                <MenuItem key={t.id} value={t.id}>
                                    {t.name}
                                </MenuItem>
                            ))}
                        </Select>
                        {error && (
                            <FormHelperText error>
                                {getString('errorLoadingDiscrepancyTypes', {
                                    errorMessage: (error as Error).message,
                                })}
                            </FormHelperText>
                        )}
                        {showError && fieldState.error && (
                            <FormHelperText error>
                                {getString(fieldState.error.message ?? '')}
                            </FormHelperText>
                        )}
                    </FormControl>
                );
            }}
        />
    );
}