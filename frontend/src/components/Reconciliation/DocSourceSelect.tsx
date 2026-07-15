// DocSourceSelect.tsx
//
// Dedicated single-select for doc_source_id, built to mirror
// DiscrepancyTypeSelect. Unlike the shared <SourceSelect> (which stores the id
// wrapped in a string array, e.g. ["2"]), this one stores a plain number | null
// directly in the form — which keeps the schema, payload, and validation simple.
//
// The set is small and bounded, so a preloaded <Select> is used (consistent
// with the project's preference for preloaded selects over server-search for
// small lookups). Fetches /rosters/doc_sources via TanStack Query.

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
import { fetchDocSources } from './reconciliationApi.ts';

interface DocSourceSelectProps<T extends FieldValues> {
    control: Control<T>;
    name?: string;
    width?: number | string;
    size?: 'small' | 'medium';
    showError?: boolean;
}

export default function DocSourceSelect<T extends FieldValues>({
                                                                   control,
                                                                   name = 'doc_source_id',
                                                                   width = '100%',
                                                                   size = 'small',
                                                                   showError = false,
                                                               }: DocSourceSelectProps<T>) {
    const getString = useString({ str });

    const {
        data: sources = [],
        isLoading,
        error,
    } = useQuery({
        queryKey: ['doc_sources'],
        queryFn: fetchDocSources,
        staleTime: 5 * 60 * 1000,
    });

    const label = cfl(getString('source'));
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
                        <InputLabel id="doc-source-select-label">
                            {label}
                        </InputLabel>
                        <Select
                            labelId="doc-source-select-label"
                            id="doc-source-select"
                            value={value}
                            variant="outlined"
                            onChange={(e) => field.onChange(e.target.value)}
                            onBlur={field.onBlur}
                            input={<OutlinedInput label={label} />}
                            disabled={!!error}
                        >
                            {sources.map((s) => (
                                <MenuItem key={s.id} value={s.id}>
                                    {s.name}
                                </MenuItem>
                            ))}
                        </Select>
                        {error && (
                            <FormHelperText error>
                                {getString('errorLoadingDocSources', {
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