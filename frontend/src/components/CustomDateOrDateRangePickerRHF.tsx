// CustomDateOrDateRangePickerRHF.tsx
import {type ChangeEvent, type CSSProperties, useState, useEffect} from 'react';
import dayjs, { Dayjs } from 'dayjs';
import { DatePicker } from '@mui/x-date-pickers/DatePicker';
import { Controller, useFormContext } from 'react-hook-form';
import Box from '@mui/material/Box';
import Switch from '@mui/material/Switch';
import FormControlLabel from '@mui/material/FormControlLabel';
import Typography from '@mui/material/Typography';
import {DATE_FORMAT} from "../utils/enum.ts";
import {str} from "../strings/str.ts";
import useString from "../hooks/useString.ts";


interface CustomDateOrDateRangePickerRHFProps {
    startName: string;
    endName: string;
    startLabel?: string;
    endLabel?: string;
    singleDateLabel?: string;
    startRules?: any;
    endRules?: any;
    defaultStartValue?: Dayjs | null;
    defaultEndValue?: Dayjs | null;
    defaultIsRangeMode?: boolean;
    disabled?: boolean;
    minDate?: Dayjs;
    maxDate?: Dayjs;
    sx?: CSSProperties | { [key: string]: any };
    width?: number | string;
    height?: number | string;
    size?: 'small' | 'medium';
    gap?: number | string;
    showValidation?: boolean;
    showSwitch?: boolean;
    className?: string;
    header?: string;
}

export default function CustomDateOrDateRangePickerRHF({
                                                               startName,
                                                               endName,
                                                               startLabel,
                                                               endLabel,
                                                               singleDateLabel,
                                                               startRules = {},
                                                               endRules = {},
                                                               defaultStartValue = null,
                                                               defaultEndValue = null,
                                                               defaultIsRangeMode = false,
                                                               disabled = false,
                                                               minDate,
                                                               maxDate,
                                                               sx = {},
                                                               width = 'auto',
                                                               height = 'auto',
                                                               size = 'medium',
                                                               gap = 1,
                                                               showValidation = true,
                                                               showSwitch = true,
                                                               className = '',
                                                               header = ''
                                                           }: CustomDateOrDateRangePickerRHFProps) {
    const { control, getValues, clearErrors, setValue } = useFormContext();
    const getString = useString({ str: str });

    const [isRangeMode, setLocalRangeMode] = useState(defaultIsRangeMode);
    const [previousRangeEndValue, setPreviousRangeEndValue] = useState<string | null>(null);

    // Watch form values to detect reset
    const startValue = getValues(startName);
    const endValue = getValues(endName);

    // Reset only the previousRangeEndValue when form is reset, but keep the user's mode selection
    useEffect(() => {
        // Check if both date fields are cleared (form reset scenario)
        if (!startValue && !endValue) {
            setPreviousRangeEndValue(null);
        }
    }, [startValue, endValue]);

    // Get translations
    const translations = {
        startLabel: startLabel || getString('dateFrom'),
        endLabel: endLabel || getString('dateTo'),
        singleDateLabel: singleDateLabel || getString('exactDate'),
        rangeModeText: getString('dateRangeMode'),
        exactDateModeText: getString('exactDateMode'),
        toSeparator: getString('to')
    };

    // Helper to safely parse date value
    const parseDateValue = (value: any): Dayjs | null => {
        if (!value || value === '' || value === null || value === undefined) {
            return null;
        }
        const parsed = dayjs(value, DATE_FORMAT);
        return parsed.isValid() ? parsed : null;
    };

    // Handle clearing in single date mode - clears both start and end
    const handleSingleDateClear = () => {
        setValue(startName, undefined, { shouldValidate: true });
        setValue(endName, undefined, { shouldValidate: true });
        clearErrors(startName);
        clearErrors(endName);
    };

    // Handle clearing start date in range mode
    const handleRangeStartClear = () => {
        setValue(startName, undefined, { shouldValidate: true });
        clearErrors(startName);
    };

    // Handle clearing end date in range mode
    const handleRangeEndClear = () => {
        const currentEndValue = getValues(endName);
        // Save the current end value to previousRangeEndValue before clearing
        if (currentEndValue) {
            setPreviousRangeEndValue(currentEndValue);
        }
        setValue(endName, undefined, { shouldValidate: true });
        clearErrors(endName);
    };

    // Toggle between range and exact date mode
    const handleModeChange = (event: ChangeEvent<HTMLInputElement>) => {
        const newIsRangeMode = event.target.checked;
        const currentStartValue = getValues(startName);
        const currentEndValue = getValues(endName);

        if (newIsRangeMode) {
            // Switching TO range mode
            setLocalRangeMode(true);

            if (previousRangeEndValue !== null && !currentEndValue) {
                setValue(endName, previousRangeEndValue, { shouldValidate: true });
            }
        } else {
            // Switching FROM range mode TO single date mode
            if (currentEndValue && currentEndValue !== currentStartValue) {
                setPreviousRangeEndValue(currentEndValue);
            }

            setValue(endName, currentStartValue, { shouldValidate: true });
            setLocalRangeMode(false);
        }

        clearErrors(startName);
        clearErrors(endName);
    };

    return (
        <Box
            className={`${className} w-full`}
            sx={{
                display: 'flex',
                flexDirection: 'column',
                gap: gap,
                ...sx
            }}
        >
            {/* Header and Mode Switch - Inline */}
            <Box
                sx={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    width: '100%',
                    mb: 0.5
                }}
            >
                {/* Header */}
                {header && (
                    <Typography
                        variant="subtitle2"
                        sx={{
                            fontWeight: 500,
                            color: 'text.primary',
                            fontSize: '0.875rem',
                            lineHeight: 1.5
                        }}
                    >
                        {header}
                    </Typography>
                )}

                {/* Mode Switch - aligned to the right */}
                {showSwitch && (
                    <FormControlLabel
                        control={
                            <Switch
                                checked={isRangeMode}
                                onChange={handleModeChange}
                                size="small"
                                disabled={disabled}
                            />
                        }
                        label={
                            <Typography
                                variant="caption"
                                sx={{
                                    color: 'text.secondary',
                                    fontSize: '0.75rem'
                                }}
                            >
                                {isRangeMode ? translations.rangeModeText : translations.exactDateModeText}
                            </Typography>
                        }
                        labelPlacement="start"
                        sx={{
                            m: 0,
                            gap: 0.5,
                            '& .MuiFormControlLabel-label': {
                                fontSize: '0.75rem'
                            }
                        }}
                    />
                )}
            </Box>

            {/* Date Picker(s) */}
            <Box
                sx={{
                    display: 'flex',
                    flexDirection: 'column',
                    '@media (min-width: 900px)': {
                        flexDirection: 'row'
                    },
                    gap: 2,
                    width: '100%'
                }}
            >
                {isRangeMode ? (
                    // Range Mode: Two Date Pickers
                    <>
                        {/* Start Date Picker */}
                        <Box sx={{
                            width: '100%',
                            '@media (min-width: 900px)': {
                                width: '50%'
                            }
                        }}>
                            <Controller
                                name={startName}
                                control={control}
                                defaultValue={defaultStartValue}
                                rules={startRules}
                                render={({ field, fieldState }) => (
                                    <DatePicker
                                        label={translations.startLabel}
                                        value={parseDateValue(field.value)}
                                        onChange={(newValue) => {
                                            if (newValue && dayjs.isDayjs(newValue) && newValue.isValid()) {
                                                const formattedValue = newValue.format(DATE_FORMAT);
                                                field.onChange(formattedValue);

                                                const currentEndValue = getValues(endName);
                                                if (!currentEndValue) {
                                                    setValue(endName, formattedValue, { shouldValidate: true });
                                                }
                                            } else {
                                                field.onChange(undefined);
                                            }
                                        }}
                                        format={DATE_FORMAT}
                                        disabled={disabled}
                                        minDate={minDate}
                                        maxDate={maxDate}
                                        slotProps={{
                                            textField: {
                                                error: !!fieldState.error && showValidation,
                                                helperText: showValidation ? fieldState.error?.message : '',
                                                fullWidth: true,
                                                size: 'small',
                                                sx: {
                                                    '& .MuiInputBase-root': {
                                                        height: 40,
                                                        width: '100%',
                                                    },
                                                },
                                            },
                                            field: {
                                                clearable: true,
                                                onClear: handleRangeStartClear
                                            }
                                        }}
                                    />
                                )}
                            />
                        </Box>

                        {/* End Date Picker */}
                        <Box sx={{
                            width: '100%',
                            '@media (min-width: 900px)': {
                                width: '50%'
                            }
                        }}>
                            <Controller
                                name={endName}
                                control={control}
                                defaultValue={defaultEndValue}
                                rules={endRules}
                                render={({ field, fieldState }) => (
                                    <DatePicker
                                        label={translations.endLabel}
                                        value={parseDateValue(field.value)}
                                        onChange={(newValue) => {
                                            if (newValue && dayjs.isDayjs(newValue) && newValue.isValid()) {
                                                const formattedValue = newValue.format(DATE_FORMAT);
                                                field.onChange(formattedValue);
                                            } else {
                                                field.onChange(undefined);
                                            }
                                        }}
                                        format={DATE_FORMAT}
                                        disabled={disabled}
                                        minDate={minDate}
                                        maxDate={maxDate}
                                        slotProps={{
                                            textField: {
                                                error: !!fieldState.error && showValidation,
                                                helperText: showValidation ? fieldState.error?.message : '',
                                                fullWidth: true,
                                                size: 'small',
                                                sx: {
                                                    '& .MuiInputBase-root': {
                                                        height: 40,
                                                        width: '100%',
                                                    },
                                                },
                                            },
                                            field: {
                                                clearable: true,
                                                onClear: handleRangeEndClear
                                            }
                                        }}
                                    />
                                )}
                            />
                        </Box>
                    </>
                ) : (
                    // Exact Date Mode: Single Date Picker
                    <Box sx={{
                        width: '100%',
                        '@media (min-width: 900px)': {
                            width: '50%'
                        }
                    }}>
                        <Controller
                            name={startName}
                            control={control}
                            defaultValue={defaultStartValue}
                            rules={startRules}
                            render={({ field, fieldState }) => (
                                <DatePicker
                                    label={translations.singleDateLabel}
                                    value={parseDateValue(field.value)}
                                    onChange={(newValue) => {
                                        if (newValue && dayjs.isDayjs(newValue) && newValue.isValid()) {
                                            const formattedValue = newValue.format(DATE_FORMAT);
                                            field.onChange(formattedValue);
                                            setValue(endName, formattedValue, { shouldValidate: true });
                                        } else {
                                            field.onChange(undefined);
                                            setValue(endName, undefined, { shouldValidate: true });
                                        }
                                    }}
                                    format={DATE_FORMAT}
                                    disabled={disabled}
                                    minDate={minDate}
                                    maxDate={maxDate}
                                    slotProps={{
                                        textField: {
                                            error: !!fieldState.error && showValidation,
                                            helperText: showValidation ? fieldState.error?.message : '',
                                            fullWidth: true,
                                            size: 'small',
                                            sx: {
                                                '& .MuiInputBase-root': {
                                                    height: 40,
                                                    width: '100%',
                                                },
                                            },
                                        },
                                        field: {
                                            clearable: true,
                                            onClear: handleSingleDateClear
                                        }
                                    }}
                                />
                            )}
                        />
                    </Box>
                )}
            </Box>
        </Box>
    );
}