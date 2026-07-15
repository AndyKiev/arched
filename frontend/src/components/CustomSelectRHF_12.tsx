// CustomSelectRHF_12.tsx
import { useQuery } from '@tanstack/react-query';
import OutlinedInput from '@mui/material/OutlinedInput';
import InputLabel from '@mui/material/InputLabel';
import MenuItem from '@mui/material/MenuItem';
import FormControl from '@mui/material/FormControl';
import Select from '@mui/material/Select';
import type { SelectChangeEvent } from '@mui/material/Select';
import CircularProgress from '@mui/material/CircularProgress';
import Box from '@mui/material/Box';
import { Controller, useFormContext, type RegisterOptions } from 'react-hook-form';
import { FormHelperText } from "@mui/material";
import { getSelectConfig } from '../config/selectConfig.ts';
import Checkbox from "@mui/material/Checkbox";
import ListItemText from "@mui/material/ListItemText";
import React from "react";

const ITEM_HEIGHT = 48;
const ITEM_PADDING_TOP = 8;
const MenuProps = {
    PaperProps: {
        style: {
            maxHeight: ITEM_HEIGHT * 4.5 + ITEM_PADDING_TOP,
            width: 250,
        },
    },
};

// ── Types ────────────────────────────────────────────────────────────────────

/** Any plain object that can be used as a select item. */
type SelectItem = Record<string, unknown>;

/** The scalar types MUI Select can hold as a single value. */
type ScalarValue = string | number;

/** Field value: scalar for single-select, array of scalars for multiple. */
type FieldValue = ScalarValue | ScalarValue[];

interface CustomSelectRHF_12Props {
    essenceName: string;
    name: string;
    multiple?: boolean;
    label?: string;
    width?: number | string;
    height?: number | string;
    size?: 'small' | 'medium';
    variant?: 'outlined' | 'filled' | 'standard';
    sx?: React.CSSProperties | Record<string, unknown>;
    rules?: RegisterOptions;
    defaultValue?: FieldValue;
    showError?: boolean;
    errorSx?: React.CSSProperties | Record<string, unknown>;
    hasNone?: boolean;
    // External data props
    externalData?: SelectItem[];
    isLoading?: boolean;
    error?: Error | null;
    // Custom display field name
    displayField?: string;
}

// ── Helpers ──────────────────────────────────────────────────────────────────

function getStyles(
    itemValue: ScalarValue,
    selectedValues: ScalarValue[],
    multiple: boolean,
): React.CSSProperties {
    const isSelected = multiple
        ? selectedValues.includes(itemValue)
        : selectedValues[0] === itemValue;

    return {
        fontWeight: isSelected ? 600 : 400,
        backgroundColor: isSelected ? 'rgba(25, 118, 210, 0.08)' : 'transparent',
    };
}

function toScalar(v: unknown): ScalarValue | null {
    if (typeof v === 'number') return v;
    if (typeof v === 'string') {
        if (v.trim() === '') return null;
        const asNum = Number(v);
        return !isNaN(asNum) ? asNum : v;
    }
    return null;
}

// ── Component ────────────────────────────────────────────────────────────────

export default function CustomSelectRHF_12({
                                               essenceName,
                                               name,
                                               multiple = false,
                                               label,
                                               width = 300,
                                               height = 'auto',
                                               size = 'medium',
                                               variant = 'outlined',
                                               sx = {},
                                               rules = {},
                                               defaultValue,
                                               showError = true,
                                               errorSx = {},
                                               hasNone = false,
                                               externalData,
                                               isLoading: externalLoading,
                                               error: externalError,
                                               displayField,
                                           }: CustomSelectRHF_12Props) {
    const config = getSelectConfig(essenceName);
    const { control } = useFormContext();

    // Default value is always an array internally
    const resolvedDefault: FieldValue =
        defaultValue !== undefined ? defaultValue : [];

    const {
        data: queryData = [],
        isLoading: queryLoading,
        error: queryError,
    } = useQuery<SelectItem[]>({
        queryKey: [essenceName],
        queryFn: () => [],
        enabled: false,
    });

    const items: SelectItem[] = externalData ?? queryData;
    const isLoading = externalLoading !== undefined ? externalLoading : queryLoading;
    const error: Error | null =
        externalError !== undefined ? externalError : (queryError as Error | null);

    const textFieldName = displayField ?? config.textField;

    // ── Value helpers ────────────────────────────────────────────────────────

    // const isValidValue = (value: FieldValue): boolean => {
    //     if (!Array.isArray(value)) return false;
    //     if (value.length === 0) return true;
    //     return value.every((v) =>
    //         items.some((item) => item[config.valueField] === v)
    //     );
    // };

    const getSafeValue = (current: FieldValue): ScalarValue[] => {
        // Always return an array for internal processing
        if (Array.isArray(current)) {
            return current.filter(v => v !== '' && v !== null && v !== undefined) as ScalarValue[];
        }
        // If it's a scalar, wrap it in array
        if (typeof current === 'string' || typeof current === 'number') {
            return current !== '' ? [current as ScalarValue] : [];
        }
        return [];
    };

    // ── renderValue ──────────────────────────────────────────────────────────

    const renderValue = (selected: unknown): string => {
        // selected is what MUI passes - could be array or scalar
        const valueArray = Array.isArray(selected) ? selected : [selected];
        if (valueArray.length === 0) return '';

        const selectedItems = items.filter((item) =>
            valueArray.includes(item[config.valueField] as ScalarValue)
        );
        return selectedItems.map((item) => item[textFieldName] as string).join(', ');
    };

    // ── Loading / error states ───────────────────────────────────────────────

    if (isLoading) {
        return (
            <Box
                sx={{
                    display: 'flex',
                    justifyContent: 'center',
                    alignItems: 'center',
                    width,
                    height: height === 'auto' ? 56 : height,
                }}
            >
                <CircularProgress size={24} />
            </Box>
        );
    }

    if (error) {
        return (
            <FormControl sx={{ width, height, ...sx }} size={size}>
                <InputLabel error>{label ?? 'Select'}</InputLabel>
                <Select
                    error
                    value={multiple ? [] : ''}
                    label={label ?? 'Select'}
                    disabled
                    variant={variant}
                >
                    <MenuItem value="">Error loading data</MenuItem>
                </Select>
            </FormControl>
        );
    }

    // ── Main render ──────────────────────────────────────────────────────────

    return (
        <Controller
            name={name}
            control={control}
            defaultValue={resolvedDefault}
            rules={rules}
            render={({ field, fieldState }) => {
                const safeArray = getSafeValue(field.value as FieldValue);

                // For MUI Select: pass scalar for single, array for multiple
                const muiValue = multiple ? safeArray : (safeArray[0] ?? '');

                const handleChange = (event: SelectChangeEvent<FieldValue>): void => {
                    const raw = event.target.value;
                    let processed: ScalarValue[];

                    if (multiple) {
                        const arr = Array.isArray(raw)
                            ? (raw as unknown[])
                            : typeof raw === 'string'
                                ? raw.split(',')
                                : [];
                        processed = arr
                            .map(toScalar)
                            .filter((v): v is ScalarValue => v !== null);
                    } else {
                        // For single select, MUI returns a scalar value
                        const scalar = toScalar(raw);
                        processed = scalar !== null ? [scalar] : [];
                    }

                    field.onChange(processed);
                };

                return (
                    <Box>
                        <FormControl
                            sx={{ width, height, ...sx }}
                            size={size}
                            error={!!fieldState.error}
                        >
                            <InputLabel id={`${essenceName}-select-label`}>
                                {label ?? essenceName.charAt(0).toUpperCase() + essenceName.slice(1)}
                            </InputLabel>
                            <Select
                                labelId={`${essenceName}-select-label`}
                                id={`${essenceName}-select`}
                                multiple={multiple}
                                value={muiValue}
                                onChange={handleChange}
                                onBlur={field.onBlur}
                                input={<OutlinedInput label={label ?? essenceName} />}
                                MenuProps={MenuProps}
                                variant={variant}
                                size={size}
                                renderValue={renderValue}
                            >
                                {hasNone && (
                                    <MenuItem value="">
                                        <em>clear</em>
                                    </MenuItem>
                                )}

                                {items.length === 0 ? (
                                    <MenuItem value="" disabled>
                                        No options available
                                    </MenuItem>
                                ) : (
                                    items.map((item) => {
                                        const itemValue = item[config.valueField] as ScalarValue;
                                        const isSelected = safeArray.includes(itemValue);

                                        return (
                                            <MenuItem
                                                key={item[config.keyField] as string | number}
                                                value={itemValue}
                                                style={getStyles(itemValue, safeArray, multiple)}
                                            >
                                                {multiple && (
                                                    <Checkbox
                                                        checked={isSelected}
                                                        sx={{
                                                            '&.Mui-checked': {
                                                                color: 'primary.main',
                                                            },
                                                        }}
                                                    />
                                                )}
                                                <ListItemText
                                                    primary={item[textFieldName] as string}
                                                    sx={{
                                                        color: isSelected ? 'primary.main' : 'inherit',
                                                        fontWeight: isSelected ? 600 : 400,
                                                    }}
                                                />
                                            </MenuItem>
                                        );
                                    })
                                )}
                            </Select>

                            {showError && fieldState.error && (
                                <FormHelperText
                                    sx={{
                                        mx: 0,
                                        mt: 0.5,
                                        mb: 0,
                                        fontSize: '0.75rem',
                                        lineHeight: 1.66,
                                        ...errorSx,
                                    }}
                                >
                                    {fieldState.error.message}
                                </FormHelperText>
                            )}
                        </FormControl>
                    </Box>
                );
            }}
        />
    );
}