// ReconciliationPeriodPicker.tsx
//
// Period picker for the reconciliation filter. Unlike the earlier version, it
// does NOT hold its own state — it writes directly into the shared react-hook-
// form instance via two Controllers (from_date / to_date). This is what makes
// the dates show up in RHF DevTools and lets validation live in the resolver.
//
// Values are stored in the form as "DD.MM.YYYY" strings (or null). The pickers
// convert between that string form and dayjs for display. Field-level error
// messages come from RHF (translation keys resolved via getString).

import {
    Controller,
    useWatch,
    type Control,
    type FieldValues,
    type Path,
    type UseFormSetValue,
} from 'react-hook-form';
import { Box, Stack, FormHelperText, IconButton, Tooltip } from '@mui/material';
import ClearIcon from '@mui/icons-material/Clear';
import { LocalizationProvider } from '@mui/x-date-pickers/LocalizationProvider';
import { AdapterDayjs } from '@mui/x-date-pickers/AdapterDayjs';
import { DatePicker } from '@mui/x-date-pickers/DatePicker';
import dayjs, { type Dayjs } from 'dayjs';
import useString from '../../hooks/useString.ts';
import str from '../../strings/str.ts';
import cfl from '../../utils/cfl.ts';
import { DATE_FORMAT } from '../../utils/enum.ts';

interface ReconciliationPeriodPickerProps<T extends FieldValues> {
    control: Control<T>;
    setValue: UseFormSetValue<T>;
    fromName?: string;
    toName?: string;
}

// "DD.MM.YYYY" string -> Dayjs | null (strict parse).
const toDayjs = (s: string | null | undefined): Dayjs | null => {
    if (!s) return null;
    const d = dayjs(s, DATE_FORMAT, true);
    return d.isValid() ? d : null;
};

// Dayjs | null -> "DD.MM.YYYY" string | null.
const toStr = (d: Dayjs | null): string | null =>
    d && d.isValid() ? d.format(DATE_FORMAT) : null;

export default function ReconciliationPeriodPicker<T extends FieldValues>({
                                                                              control,
                                                                              setValue,
                                                                              fromName = 'from_date',
                                                                              toName = 'to_date',
                                                                          }: ReconciliationPeriodPickerProps<T>) {
    const getString = useString({ str });

    // Watched "from" value drives the "to" picker's minDate.
    const watchedFrom = useWatch({
        control,
        name: fromName as Path<T>,
    }) as string | null | undefined;
    const watchedTo = useWatch({
        control,
        name: toName as Path<T>,
    }) as string | null | undefined;
    const fromValue = toDayjs(watchedFrom ?? null);

    const hasPeriod = !!watchedFrom || !!watchedTo;

    const clearPeriod = () => {
        setValue(fromName as Path<T>, null as never, { shouldValidate: true });
        setValue(toName as Path<T>, null as never, { shouldValidate: true });
    };

    return (
        <Box>
            <LocalizationProvider dateAdapter={AdapterDayjs}>
                <Stack direction="row" spacing={2} flexWrap="wrap" useFlexGap>
                    <Controller
                        name={fromName as Path<T>}
                        control={control}
                        render={({ field, fieldState }) => {
                            const startValue = toDayjs(
                                field.value as string | null
                            );
                            return (
                                <Box>
                                    <DatePicker
                                        label={cfl(getString('periodFrom'))}
                                        value={startValue}
                                        format={DATE_FORMAT}
                                        onChange={(v) =>
                                            field.onChange(
                                                toStr(v as Dayjs | null)
                                            )
                                        }
                                        slotProps={{
                                            textField: {
                                                size: 'small',
                                                variant: 'outlined',
                                                onBlur: field.onBlur,
                                                error: !!fieldState.error,
                                            },
                                        }}
                                    />
                                    {fieldState.error && (
                                        <FormHelperText error sx={{ mt: 0.5 }}>
                                            {getString(fieldState.error.message ?? '')}
                                        </FormHelperText>
                                    )}
                                </Box>
                            );
                        }}
                    />

                    <Controller
                        name={toName as Path<T>}
                        control={control}
                        render={({ field, fieldState }) => {
                            const endValue = toDayjs(
                                field.value as string | null
                            );
                            return (
                                <Box>
                                    <DatePicker
                                        label={cfl(getString('periodTo'))}
                                        value={endValue}
                                        format={DATE_FORMAT}
                                        minDate={fromValue ?? undefined}
                                        onChange={(v) =>
                                            field.onChange(
                                                toStr(v as Dayjs | null)
                                            )
                                        }
                                        slotProps={{
                                            textField: {
                                                size: 'small',
                                                variant: 'outlined',
                                                onBlur: field.onBlur,
                                                error: !!fieldState.error,
                                            },
                                        }}
                                    />
                                    {fieldState.error && (
                                        <FormHelperText error sx={{ mt: 0.5 }}>
                                            {getString(fieldState.error.message ?? '')}
                                        </FormHelperText>
                                    )}
                                </Box>
                            );
                        }}
                    />

                    {hasPeriod && (
                        <Tooltip title={getString('clearPeriod')}>
                            <IconButton
                                size="small"
                                onClick={clearPeriod}
                                aria-label={getString('clearPeriod')}
                                sx={{ alignSelf: 'center' }}
                            >
                                <ClearIcon fontSize="small" />
                            </IconButton>
                        </Tooltip>
                    )}
                </Stack>
            </LocalizationProvider>
        </Box>
    );
}