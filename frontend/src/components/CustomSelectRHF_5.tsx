// CustomSelectRHF_5.tsx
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
import { type CSSProperties } from 'react';
import useString from "../hooks/useString.ts";
import { str } from "../strings/str.ts";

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

interface CustomSelectRHF_5Props<T extends SelectItem = SelectItem> {
    essenceName: string;
    name: string;
    multiple?: boolean;
    label?: string;
    width?: number | string;
    height?: number | string;
    size?: 'small' | 'medium';
    variant?: 'outlined' | 'filled' | 'standard';
    sx?: CSSProperties | Record<string, unknown>;
    rules?: RegisterOptions;
    defaultValue?: FieldValue;
    showError?: boolean;
    errorSx?: CSSProperties | Record<string, unknown>;
    hasNone?: boolean;
    // External data props
    externalData?: T[];
    isLoading?: boolean;
    error?: Error | null;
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

export default function CustomSelectRHF_5<T extends SelectItem = SelectItem>({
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
                                                                                 defaultValue = [],  // always an array; single-select stores [id], multiple stores [id, ...]
                                                                                 showError = true,
                                                                                 errorSx = {},
                                                                                 hasNone = false,
                                                                                 externalData,
                                                                                 isLoading: externalLoading,
                                                                                 error: externalError,
                                                                             }: CustomSelectRHF_5Props<T>) {
    const config = getSelectConfig(essenceName);
    const { control, trigger } = useFormContext();
    const getString = useString({ str });

    // Dummy query — data always comes from externalData or stays empty.
    const {
        data: queryData = [],
        isLoading: queryLoading,
        error: queryError,
    } = useQuery<T[]>({
        queryKey: [essenceName],
        queryFn: () => [],
        enabled: false,
    });

    const items: T[] = externalData ?? queryData;
    const isLoading = externalLoading !== undefined ? externalLoading : queryLoading;
    const error: Error | null =
        externalError !== undefined ? externalError : (queryError as Error | null);

    // ── Value helpers ────────────────────────────────────────────────────────

    const isValidValue = (value: FieldValue): boolean => {
        // Value is always an array (single-select stores [id], multiple stores [id, ...]).
        if (!Array.isArray(value)) return false;
        if (value.length === 0) return true; // empty selection is valid
        return value.every((v) =>
            items.some((item) => item[config.valueField] === v),
        );
    };

    const getSafeValue = (current: FieldValue): FieldValue =>
        isValidValue(current) ? current : [];

    // ── renderValue ──────────────────────────────────────────────────────────

    const renderValue = (selected: unknown): string => {
        // Value is always an array: [id] for single-select, [id, ...] for multiple.
        if (!Array.isArray(selected) || selected.length === 0) return '';
        const selectedItems = items.filter((item) =>
            (selected as ScalarValue[]).includes(item[config.valueField] as ScalarValue),
        );
        return selectedItems
            .map((item) => item[config.textField] as string)
            .join(', ');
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
                    value={[]}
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
            defaultValue={defaultValue}
            rules={rules}
            render={({ field, fieldState }) => {
                const safeValue = getSafeValue(field.value as FieldValue);

                const handleChange = (
                    event: SelectChangeEvent<FieldValue>,
                ): void => {
                    const raw = event.target.value;
                    let processed: FieldValue;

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
                        // Always store as a single-element array so Zod
                        // validation (which expects an array) never sees a bare scalar.
                        const scalar = toScalar(raw);
                        processed = scalar !== null ? [scalar] : [];
                    }

                    field.onChange(processed);
                    setTimeout(() => { void trigger(name); }, 0);
                };

                return (
                    <Box>
                        <FormControl
                            sx={{ width, height, ...sx }}
                            size={size}
                            error={!!fieldState.error}
                        >
                            <InputLabel id={`${essenceName}-select-label`}>
                                {label ??
                                    essenceName.charAt(0).toUpperCase() +
                                    essenceName.slice(1)}
                            </InputLabel>

                            <Select
                                labelId={`${essenceName}-select-label`}
                                id={`${essenceName}-select`}
                                multiple={multiple}
                                value={safeValue}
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
                                        {getString
                                            ? getString('noOptionsAvailable')
                                            : 'No options available'}
                                    </MenuItem>
                                ) : (
                                    items.map((item) => {
                                        const itemValue = item[config.valueField] as ScalarValue;
                                        // safeValue is always ScalarValue[] regardless of multiple
                                        const safeArray = safeValue as ScalarValue[];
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
                                                    primary={item[config.textField] as string}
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