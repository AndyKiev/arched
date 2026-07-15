// CustomSelect.tsx
import { useQuery } from '@tanstack/react-query';
import { useEffect } from 'react';
import OutlinedInput from '@mui/material/OutlinedInput';
import InputLabel from '@mui/material/InputLabel';
import MenuItem from '@mui/material/MenuItem';
import FormControl from '@mui/material/FormControl';
import Select, { type SelectChangeEvent } from '@mui/material/Select';
import CircularProgress from '@mui/material/CircularProgress';
import Box from '@mui/material/Box';
import { Controller } from 'react-hook-form';
import { FormHelperText, useTheme } from "@mui/material";
import Checkbox from "@mui/material/Checkbox";
import ListItemText from "@mui/material/ListItemText";

import { getSelectConfig, type SelectConfig } from '../config/selectConfig.ts';
import {axiosInstance} from "../api/axiosInstance.ts";

import {type EntityConfig, getEntityConfig} from "./DynamicDirectory/entityConfig.ts";
import useString from "../hooks/useString.ts";
import str from "../strings/str.ts";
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

interface CustomSelectProps {
    control: any;
    essenceName: string;
    name: string;
    multiple?: boolean;
    label?: string;
    width?: number | string;
    height?: number | string;
    size?: 'small' | 'medium';
    variant?: 'outlined' | 'filled' | 'standard';
    sx?: React.CSSProperties | { [key: string]: any };
    rules?: any;
    defaultValue?: any;
    showError?: boolean;
    errorSx?: React.CSSProperties | { [key: string]: any };
    hasNone?: boolean;
    isRequired?: boolean;
    fetchParams?: Record<string, any>;
    transformItem?: (item: any) => any;
    filterByIds?: number[];
    wrapValueAsArray?: boolean;
    autoSelectIfOnlyItem?: boolean;
    disabled?: boolean;
    resetOnDisable?: boolean;
}

interface DisplayItem {
    id: number | string;
    value: any;
    text: string;
    [key: string]: any;
}

function getStyles(itemValue: any, selectedValue: any[], multiple: boolean) {
    const isSelected = multiple
        ? selectedValue.includes(itemValue)
        : selectedValue === itemValue;
    return {
        fontWeight: isSelected ? 600 : 400,
    };
}

const fetchEssenceItems = async (
    entityConfig: EntityConfig,
    selectConfig: SelectConfig,
    fetchParams?: Record<string, any>
): Promise<DisplayItem[]> => {
    try {
        const response = await axiosInstance.get(entityConfig.endpoint, {
            params: fetchParams,
            validateStatus: function (status) {
                return (status >= 200 && status < 300) || status === 204;
            }
        });

        let items = response.data || [];

        if (!Array.isArray(items)) {
            items = [];
        }

        return items.map((item: any) => ({
            id: item[selectConfig.keyField || 'id'],
            value: item[selectConfig.valueField],
            text: item[selectConfig.textField] || item.name || item.id,
            ...item
        }));
    } catch (error) {
        console.error(`Error fetching ${entityConfig.name}:`, error);
        throw error;
    }
};

export default function CustomSelectWithWrapper({
                                                    control,
                                                    essenceName,
                                                    name,
                                                    multiple = false,
                                                    label,
                                                    width = "100%",
                                                    height = 'auto',
                                                    size = 'medium',
                                                    variant = 'outlined',
                                                    sx = {},
                                                    rules = {},
                                                    defaultValue,
                                                    showError = true,
                                                    errorSx = {},
                                                    hasNone = false,
                                                    isRequired = false,
                                                    fetchParams = {},
                                                    transformItem,
                                                    wrapValueAsArray = false,
                                                    filterByIds = [],
                                                    autoSelectIfOnlyItem = false,
                                                    disabled = false,
                                                    resetOnDisable = false,
                                                }: CustomSelectProps) {
    const theme = useTheme();
    const getString = useString({ str });
    const entityConfig = getEntityConfig(essenceName);
    const selectConfig = getSelectConfig(essenceName);

    const isMultiple = wrapValueAsArray ? false : multiple;
    const defaultFormValue = defaultValue !== undefined ? defaultValue : (isMultiple ? [] : '');

    const { data: items = [], isLoading, error } = useQuery<DisplayItem[]>({
        queryKey: [essenceName, fetchParams, filterByIds],
        queryFn: async () => {
            const fetchedItems = await fetchEssenceItems(entityConfig, selectConfig, fetchParams);

            let filteredItems = fetchedItems;
            if (Array.isArray(filterByIds) && filterByIds.length > 0) {
                filteredItems = fetchedItems.filter((item: DisplayItem) => {
                    const itemId = typeof item.id === 'string' ? parseInt(item.id, 10) : item.id;
                    return filterByIds.includes(itemId);
                });
            }

            if (transformItem) {
                return filteredItems.map(transformItem);
            }

            return filteredItems;
        },
        staleTime: 5 * 60 * 1000,
    });

    const renderValue = (selected: any) => {
        if (isMultiple) {
            if (!Array.isArray(selected) || selected.length === 0) {
                return '';
            }
            const selectedItems = items.filter((item: DisplayItem) =>
                selected.includes(item.id)
            );
            return selectedItems
                .map((item: DisplayItem) => item.text)
                .join(', ');
        }

        const selectedItem = items.find((item: DisplayItem) =>
            item.id === selected
        );
        return selectedItem ? selectedItem.text : '';
    };

    const getFieldValue = (fieldValue: any) => {
        if (wrapValueAsArray) {
            if (Array.isArray(fieldValue) && fieldValue.length > 0) {
                return fieldValue[0];
            }
            return '';
        }
        if (isMultiple) {
            return Array.isArray(fieldValue) ? fieldValue : [];
        }
        return fieldValue || '';
    };

    const requiredBackgroundColor = isRequired
        ? theme.palette.mode === 'dark'
            ? 'rgba(144, 202, 249, 0.08)'
            : 'rgba(25, 118, 210, 0.04)'
        : 'transparent';

    if (isLoading) {
        return (
            <Box sx={{
                display: 'flex',
                justifyContent: 'center',
                alignItems: 'center',
                width,
                height: height === 'auto' ? 56 : height
            }}>
                <CircularProgress size={24} />
            </Box>
        );
    }

    if (error) {
        return (
            <FormControl sx={{ width, height, ...sx }} size={size}>
                <InputLabel error>{label || entityConfig.title}</InputLabel>
                <Select
                    error
                    value={isMultiple ? [] : ''}
                    label={label || entityConfig.title}
                    disabled
                    variant={variant}
                >
                    <MenuItem value="">Error loading data</MenuItem>
                </Select>
                {showError && (
                    <FormHelperText error sx={errorSx}>
                        Failed to load {(label || entityConfig.title).toLowerCase()}
                    </FormHelperText>
                )}
            </FormControl>
        );
    }

    return (
        <Controller
            name={name}
            control={control}
            defaultValue={defaultFormValue}
            rules={rules}
            render={({ field, fieldState }) => {
                // ── Reset on disable ──────────────────────────────────────────────
                useEffect(() => {
                    if (resetOnDisable && disabled) {
                        if (wrapValueAsArray) {
                            field.onChange(null);
                        } else if (isMultiple) {
                            field.onChange([]);
                        } else {
                            field.onChange('');
                        }
                    }
                }, [disabled, resetOnDisable, isMultiple, wrapValueAsArray, field]);
                // ──────────────────────────────────────────────────────────────────

                let fieldValue = getFieldValue(field.value);

                if (autoSelectIfOnlyItem && items.length === 1 && !isLoading) {
                    const singleItemId = items[0].id;
                    const hasValue = wrapValueAsArray
                        ? (Array.isArray(field.value) && field.value.length > 0)
                        : (field.value !== undefined && field.value !== null && field.value !== '');

                    if (!hasValue) {
                        let autoValue;
                        if (wrapValueAsArray) {
                            autoValue = [singleItemId];
                        } else if (isMultiple) {
                            autoValue = [singleItemId];
                        } else {
                            autoValue = singleItemId;
                        }

                        field.onChange(autoValue);
                        fieldValue = getFieldValue(autoValue);
                    }
                }

                const handleChange = (event: SelectChangeEvent<any>) => {
                    const raw = event.target.value;
                    if (wrapValueAsArray) {
                        field.onChange(raw === '' ? null : [raw]);
                    } else {
                        field.onChange(raw);
                    }
                };

                return (
                    <Box>
                        <FormControl
                            sx={{
                                width,
                                height,
                                ...sx,
                                '& .MuiOutlinedInput-root': {
                                    backgroundColor: requiredBackgroundColor,
                                    transition: 'background-color 0.2s ease-in-out',
                                    '&:hover': {
                                        backgroundColor: isRequired
                                            ? theme.palette.mode === 'dark'
                                                ? 'rgba(144, 202, 249, 0.12)'
                                                : 'rgba(25, 118, 210, 0.06)'
                                            : undefined,
                                    },
                                    '&.Mui-focused': {
                                        backgroundColor: isRequired
                                            ? theme.palette.mode === 'dark'
                                                ? 'rgba(144, 202, 249, 0.15)'
                                                : 'rgba(25, 118, 210, 0.08)'
                                            : undefined,
                                    }
                                }
                            }}
                            size={size}
                            error={!!fieldState.error}
                        >
                            <InputLabel id={`${essenceName}-select-label`}>
                                {label || entityConfig.pluralTitle || entityConfig.title}
                                {isRequired && ' *'}
                            </InputLabel>
                            <Select
                                labelId={`${essenceName}-select-label`}
                                id={`${essenceName}-select`}
                                multiple={isMultiple}
                                value={fieldValue}
                                onChange={handleChange}
                                onBlur={field.onBlur}
                                input={<OutlinedInput label={label || entityConfig.title} />}
                                MenuProps={MenuProps}
                                variant={variant}
                                disabled={disabled}
                                size={size}
                                renderValue={renderValue}
                            >
                                {hasNone && (
                                    <MenuItem value="">
                                        <em>clear</em>
                                    </MenuItem>
                                )}

                                {items.length === 0 ? (
                                    <MenuItem disabled value="">
                                        {getString("noOptionsAvailable")}
                                    </MenuItem>
                                ) : (
                                    items.map((item: DisplayItem) => {
                                        const itemId = item.id;
                                        const isSelected = isMultiple
                                            ? (fieldValue || []).includes(itemId)
                                            : fieldValue === itemId;

                                        return (
                                            <MenuItem
                                                key={itemId}
                                                value={itemId}
                                                style={getStyles(itemId, isMultiple ? (fieldValue || []) : [fieldValue], isMultiple)}
                                            >
                                                {isMultiple && (
                                                    <Checkbox checked={isSelected} />
                                                )}
                                                <ListItemText primary={item.text} />
                                            </MenuItem>
                                        );
                                    })
                                )}
                            </Select>

                            {showError && fieldState.error && (
                                <FormHelperText sx={{
                                    mx: 0,
                                    mt: 0.5,
                                    mb: 0,
                                    fontSize: '0.75rem',
                                    lineHeight: 1.66,
                                    ...errorSx
                                }}>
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