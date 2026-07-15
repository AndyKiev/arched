import { useQuery } from '@tanstack/react-query';
import OutlinedInput from '@mui/material/OutlinedInput';
import InputLabel from '@mui/material/InputLabel';
import MenuItem from '@mui/material/MenuItem';
import FormControl from '@mui/material/FormControl';
import Select, { type SelectChangeEvent } from '@mui/material/Select';
import CircularProgress from '@mui/material/CircularProgress';
import Box from '@mui/material/Box';
import { Controller, type Control, type FieldValues, type Path, type RegisterOptions } from 'react-hook-form';
import { FormHelperText, useTheme, type SxProps, type Theme } from "@mui/material";
import { getSelectConfig } from '../config/selectConfig.ts';
import { legalEntitiesApi } from './legalEntitiesApi.ts';
import type { LegalEntity } from './legalEntitiesApi.ts';
import Checkbox from "@mui/material/Checkbox";
import ListItemText from "@mui/material/ListItemText";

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

interface UserAuchanLegalEntitySelectProps<T extends FieldValues> {
    control: Control<T>;
    essenceName: string;
    // Plain string — Path<T> inference isn't needed here since the component
    // manages its own value type internally via SelectValue.
    name: string;
    multiple?: boolean;
    label?: string;
    width?: number | string;
    size?: 'small' | 'medium';
    variant?: 'outlined' | 'filled' | 'standard';
    sx?: SxProps<Theme>;
    rules?: RegisterOptions<T, Path<T>>;
    defaultValue?: T[Path<T>];
    showError?: boolean;
    errorSx?: SxProps<Theme>;
    hasNone?: boolean;
    isAuchan?: boolean;
    isRequired?: boolean;
}

interface DisplayItem extends LegalEntity {
    display_text?: string;
}

// '' covers the MUI single-select "no value" state; number[] covers multi-select.
type SelectValue = number | number[] | '';

function getStyles(itemValue: number, selectedValue: SelectValue, multiple: boolean): { fontWeight: number } {
    const isSelected = multiple
        ? Array.isArray(selectedValue) && selectedValue.includes(itemValue)
        : selectedValue === itemValue;
    return { fontWeight: isSelected ? 600 : 400 };
}

function getItemProperty(item: DisplayItem, field: string): string {
    switch (field) {
        case 'id':
            return item.id.toString();
        case 'name':
            return item.name;
        case 'display_text':
            return item.display_text ?? `(${item.reg_number}) ${item.name}`;
        case 'reg_number':
            return item.reg_number?.toString() ?? '';
        default: {
            // Double-cast through unknown to safely index an interface that has
            // no index signature — values are all string | number | undefined.
            const val = (item as unknown as Record<string, unknown>)[field];
            return val != null ? String(val) : '';
        }
    }
}

export default function UserAuchanLegalEntitySelect<T extends FieldValues>({
                                                                     control,
                                                                     essenceName,
                                                                     name,
                                                                     multiple = false,
                                                                     label,
                                                                     width = 300,
                                                                     size = 'small',
                                                                     variant = 'outlined',
                                                                     sx = {},
                                                                     rules = {},
                                                                     defaultValue,
                                                                     showError = true,
                                                                     errorSx = {},
                                                                     hasNone = false,
                                                                     isAuchan = true,
                                                                     isRequired = false,
                                                                 }: UserAuchanLegalEntitySelectProps<T>) {
    const config = getSelectConfig(essenceName);
    const theme = useTheme();

    const { data: items = [], isLoading, error } = useQuery<DisplayItem[]>({
        queryKey: ['legal_entities_auchan', isAuchan],
        queryFn: async () => {
            const data = await legalEntitiesApi.userLeSearchByRegNumber('', isAuchan);
            return data.map((entity: LegalEntity) => ({
                ...entity,
                display_text: `(${entity.reg_number}) ${entity.name}`,
            }));
        },
        staleTime: 5 * 60 * 1000,
    });

    const renderValue = (selected: SelectValue): string => {
        if (multiple) {
            if (!Array.isArray(selected) || selected.length === 0) return '';
            return items
                .filter((item) => selected.includes(item.id))
                .map((item) => getItemProperty(item, config.textField))
                .join(', ');
        }
        if (selected === '') return '';
        const found = items.find((item) => item.id === selected);
        return found ? getItemProperty(found, config.textField) : '';
    };

    const requiredBg = {
        default: theme.palette.mode === 'dark' ? 'rgba(144,202,249,0.08)' : 'rgba(25,118,210,0.04)',
        hover:   theme.palette.mode === 'dark' ? 'rgba(144,202,249,0.12)' : 'rgba(25,118,210,0.06)',
        focused: theme.palette.mode === 'dark' ? 'rgba(144,202,249,0.15)' : 'rgba(25,118,210,0.08)',
    };

    const loadingHeight = size === 'small' ? 40 : 56;

    if (isLoading) {
        return (
            <Box sx={{ display: 'flex', justifyContent: 'center', alignItems: 'center', width, height: loadingHeight }}>
                <CircularProgress size={24} />
            </Box>
        );
    }

    if (error) {
        return (
            <FormControl sx={{ width, ...sx }} size={size}>
                <InputLabel error>{label ?? 'Select'}</InputLabel>
                <Select error value={multiple ? [] : ''} label={label ?? 'Select'} disabled variant={variant}>
                    <MenuItem value="">Error loading data</MenuItem>
                </Select>
                {showError && (
                    <FormHelperText error sx={errorSx}>
                        Failed to load {(label ?? 'data').toLowerCase()}
                    </FormHelperText>
                )}
            </FormControl>
        );
    }

    const resolvedDefaultValue = defaultValue ?? ((multiple ? [] : '') as T[Path<T>]);

    return (
        <Controller
            name={name as Path<T>}
            defaultValue={resolvedDefaultValue}
            control={control}
            rules={rules}
            render={({ field, fieldState }) => {
                const value: SelectValue = field.value ?? (multiple ? [] : '');
                return (
                    <Box>
                        <FormControl
                            sx={{
                                width,
                                ...sx,
                                '& .MuiOutlinedInput-root': {
                                    ...(isRequired && { backgroundColor: requiredBg.default }),
                                    transition: 'background-color 0.2s ease-in-out',
                                    '&:hover': isRequired ? { backgroundColor: requiredBg.hover } : {},
                                    '&.Mui-focused': isRequired ? { backgroundColor: requiredBg.focused } : {},
                                },
                            }}
                            size={size}
                            error={!!fieldState.error}
                        >
                            <InputLabel id={`${essenceName}-select-label`}>
                                {label ?? (essenceName.charAt(0).toUpperCase() + essenceName.slice(1))}
                                {isRequired && ' *'}
                            </InputLabel>
                            <Select
                                labelId={`${essenceName}-select-label`}
                                id={`${essenceName}-select`}
                                multiple={multiple}
                                value={value}
                                onChange={(event: SelectChangeEvent<SelectValue>) => {
                                    field.onChange(event.target.value);
                                }}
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
                                {items.map((item) => {
                                    const fieldVal = field.value as SelectValue;
                                    const isSelected = multiple
                                        ? Array.isArray(fieldVal) && fieldVal.includes(item.id)
                                        : fieldVal === item.id;
                                    const styleVal: SelectValue = multiple
                                        ? (Array.isArray(fieldVal) ? fieldVal : [])
                                        : (typeof fieldVal === 'number' ? fieldVal : '');
                                    return (
                                        <MenuItem
                                            key={item.id}
                                            value={item.id}
                                            style={getStyles(item.id, styleVal, multiple)}
                                        >
                                            {multiple && <Checkbox checked={isSelected} />}
                                            <ListItemText primary={getItemProperty(item, config.textField)} />
                                        </MenuItem>
                                    );
                                })}
                            </Select>
                            {showError && fieldState.error && (
                                <FormHelperText sx={{ mx: 0, mt: 0.5, mb: 0, fontSize: '0.75rem', lineHeight: 1.66, ...errorSx }}>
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