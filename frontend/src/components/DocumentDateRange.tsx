// DocumentDateRange.tsx
import { Controller } from 'react-hook-form';
import { DatePicker } from '@mui/x-date-pickers/DatePicker';
import { Typography, Box } from '@mui/material';
import dayjs from 'dayjs';
import useString from "../hooks/useString.ts";
import { str } from "../strings/str.ts";
import { DATE_FORMAT } from "../utils/enum.ts";
import cfl from "../utils/cfl.ts";

interface DocumentDateRangeProps {
    control: any;
    errors: any;
    startName: string;
    endName: string;
}

export default function DocumentDateRange({
                                                  control,
                                                  errors,
                                                  startName = "date_from",
                                                  endName = "date_to"
                                              }: DocumentDateRangeProps) {
    const getString = useString({ str: str });

    return (
        <Box>
            <Typography variant="subtitle2" gutterBottom>
                {cfl(getString('documentDate'))}
            </Typography>
            <div className="flex flex-col md:flex-row gap-3">
                <div className="w-full md:w-1/2">
                    <Controller
                        name={startName}
                        control={control}
                        render={({ field, fieldState }) => (
                            <DatePicker
                                label={cfl(getString('dateFrom'))}
                                value={field.value ? dayjs(field.value, DATE_FORMAT) : null}
                                onChange={(newValue) => {
                                    if (!newValue) {
                                        field.onChange(undefined);
                                        return;
                                    }
                                    const dayjsValue = dayjs(newValue);
                                    const formatted = dayjsValue.isValid()
                                        ? dayjsValue.format(DATE_FORMAT)
                                        : undefined;
                                    field.onChange(formatted);
                                }}
                                format={DATE_FORMAT}
                                // DocumentDateRange.tsx
                                slotProps={{
                                    textField: {
                                        size: 'small',
                                        fullWidth: true,
                                        error: !!fieldState.error,
                                        helperText: fieldState.error?.message,
                                        sx: {
                                            '& .MuiOutlinedInput-notchedOutline': {
                                                borderColor: '#676363',
                                            },
                                            // '&:hover .MuiOutlinedInput-notchedOutline': {
                                            //     borderColor: '#100f0f',
                                            // },
                                            // '&:hover': {
                                            //     borderColor: 'inherit'
                                            // }
                                        },
                                    },
                                    field: {
                                        clearable: true,
                                        onClear: () => field.onChange(undefined)
                                    }
                                }}
                            />
                        )}
                    />
                </div>
                <div className="w-full md:w-1/2">
                    <Controller
                        name={endName}
                        control={control}
                        render={({ field, fieldState }) => (
                            <DatePicker
                                label={cfl(getString('dateTo'))}
                                value={field.value ? dayjs(field.value, DATE_FORMAT) : null}
                                onChange={(newValue) => {
                                    if (!newValue) {
                                        field.onChange(undefined);
                                        return;
                                    }
                                    const dayjsValue = dayjs(newValue);
                                    const formatted = dayjsValue.isValid()
                                        ? dayjsValue.format(DATE_FORMAT)
                                        : undefined;
                                    field.onChange(formatted);
                                }}
                                format={DATE_FORMAT}
                                slotProps={{
                                    textField: {
                                        size: 'small',
                                        fullWidth: true,
                                        error: !!fieldState.error,
                                        helperText: fieldState.error?.message,
                                        sx: {
                                            '& .MuiOutlinedInput-notchedOutline': {
                                                borderColor: '#423f3f',
                                            },
                                            '&:hover .MuiOutlinedInput-notchedOutline': {
                                                borderColor: '#100f0f',
                                            },
                                        },
                                    },
                                    field: {
                                        clearable: true,
                                        onClear: () => field.onChange(undefined)
                                    }
                                }}
                            />
                        )}
                    />
                </div>
            </div>
        </Box>
    );
}