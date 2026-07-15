// SitesSelect.tsx (Updated)
import React from "react";
import { useQuery } from '@tanstack/react-query';
import { Controller, useWatch } from "react-hook-form";
import {
    Box,
    Chip,
    CircularProgress,
    FormControl,
    InputLabel,
    MenuItem,
    Select,
    Checkbox,
    ListItemText,
    Typography
} from "@mui/material";
import CloseIcon from "@mui/icons-material/Close";
import {axiosInstance} from "../../api/axiosInstance.ts";
import useString from "../../hooks/useString.ts";
import str from "../../strings/str.ts";
import cfl from "../../utils/cfl.ts";

interface Site {
    id: number;
    name: string;
    gln: string;
}

interface SitesSelectProps {
    control: any;
    name?: string;
    label?: string;
    multiple?: boolean;
    width?: number | string;
    size?: 'small' | 'medium';
    disabled?: boolean;
    isRequired?: boolean;
    showError?: boolean;
    rules?: any;
    watchDocSource?: boolean;
    watchAuchan?: boolean;
}

const fetchSites = async (): Promise<Site[]> => {
    try {
        const response = await axiosInstance.get('/rosters/sites', {
            validateStatus: function (status) {
                return (status >= 200 && status < 300) || status === 204;
            }
        });

        if (!Array.isArray(response.data)) {
            return [];
        }

        return response.data;
    } catch (error) {
        console.error('Error fetching sites:', error);
        throw error;
    }
};

export default function SitesSelect({
                                        control,
                                        name = "site_id",
                                        label,
                                        multiple = false,
                                        width = "100%",
                                        size = 'small',
                                        disabled = false,
                                        isRequired = false,
                                        showError = true,
                                        rules = {},
                                        watchDocSource = false,
                                        watchAuchan = false
                                    }: SitesSelectProps) {
    const getString = useString({ str });

    const docSourceId = useWatch({ control, name: 'doc_source_id' });
    const auchanLegalEntityId = useWatch({ control, name: 'auchan_legal_entity_id' });

    const hasDocSource = Array.isArray(docSourceId) ? docSourceId.length > 0 : !!docSourceId;
    const hasAuchan = auchanLegalEntityId !== undefined
        && auchanLegalEntityId !== null
        && auchanLegalEntityId !== '';

    const isDisabledByWatch = watchDocSource && watchAuchan && !(hasDocSource && hasAuchan);
    const finalDisabled = disabled || isDisabledByWatch;

    const { data: sites = [], isLoading, error } = useQuery<Site[]>({
        queryKey: ['sites'],
        queryFn: fetchSites,
        staleTime: 5 * 60 * 1000,
    });

    return (
        <Controller
            name={name}
            control={control}
            defaultValue={multiple ? [] : ''}
            rules={rules}
            render={({ field, fieldState }) => {
                const selectedValues = multiple
                    ? (Array.isArray(field.value) ? field.value : (field.value ? [field.value] : []))
                    : field.value || '';

                if (finalDisabled && multiple && Array.isArray(selectedValues) && selectedValues.length > 0) {
                    setTimeout(() => {
                        field.onChange([]);
                    }, 0);
                }

                const handleRemove = (valueToRemove: number) => {
                    if (!multiple) return;
                    const newValues = (selectedValues as number[]).filter((value: number) => value !== valueToRemove);
                    field.onChange(newValues);
                };

                const handleChange = (event: any) => {
                    if (multiple) {
                        const value = event.target.value;
                        field.onChange(Array.isArray(value) ? value : [value].filter(Boolean));
                    } else {
                        field.onChange(event.target.value);
                    }
                };

                return (
                    <FormControl
                        fullWidth
                        size={size}
                        error={!!fieldState.error}
                        disabled={finalDisabled || isLoading}
                        sx={{ width }}
                    >
                        <InputLabel id="sites-select-label" shrink={multiple ? (selectedValues as number[]).length > 0 : !!selectedValues}>
                            {label || cfl(getString('sites') || 'Sites')}
                            {isRequired && ' *'}
                        </InputLabel>
                        <Select
                            labelId="sites-select-label"
                            label={label || cfl(getString('sites') || 'Sites')}
                            multiple={multiple}
                            variant="outlined"
                            value={selectedValues}
                            onChange={handleChange}
                            disabled={finalDisabled || isLoading}
                            renderValue={multiple ? (selected) => {
                                const selectedArray = selected as number[];
                                if (selectedArray.length === 0) return '';

                                return (
                                    <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 0.5, py: 0.5 }}>
                                        {selectedArray.map((value: number) => {
                                            const site = sites.find(s => s.id === value);
                                            return (
                                                <Chip
                                                    key={value}
                                                    label={site?.name || String(value)}
                                                    size="small"
                                                    deleteIcon={<CloseIcon />}
                                                    onDelete={(e: React.MouseEvent) => {
                                                        e.preventDefault();
                                                        e.stopPropagation();
                                                        handleRemove(value);
                                                    }}
                                                    onMouseDown={(e) => {
                                                        e.preventDefault();
                                                        e.stopPropagation();
                                                    }}
                                                    onClick={(e) => {
                                                        if (!(e.target as HTMLElement).closest('.MuiChip-deleteIcon')) {
                                                            e.stopPropagation();
                                                        }
                                                    }}
                                                    sx={{
                                                        '& .MuiChip-deleteIcon': {
                                                            fontSize: 16,
                                                            margin: '0 4px 0 -4px',
                                                            '&:hover': {
                                                                color: 'inherit'
                                                            }
                                                        }
                                                    }}
                                                />
                                            );
                                        })}
                                    </Box>
                                );
                            } : undefined}
                            MenuProps={{
                                PaperProps: {
                                    style: {
                                        maxHeight: 250,
                                        width: 250,
                                    },
                                },
                            }}
                        >
                            {isLoading ? (
                                <MenuItem disabled>
                                    <CircularProgress size={20} />
                                </MenuItem>
                            ) : error ? (
                                <MenuItem disabled>
                                    <Typography variant="body2" color="error">
                                        {getString('errorLoadingData') || 'Error loading data'}
                                    </Typography>
                                </MenuItem>
                            ) : sites.length === 0 ? (
                                <MenuItem disabled>
                                    <Typography variant="body2" color="text.secondary">
                                        {getString('noOptionsAvailable') || 'No options available'}
                                    </Typography>
                                </MenuItem>
                            ) : (
                                sites.map((site) => {
                                    const isSelected = multiple
                                        ? (selectedValues as number[]).includes(site.id)
                                        : selectedValues === site.id;

                                    return (
                                        <MenuItem
                                            key={site.id}
                                            value={site.id}
                                            dense
                                        >
                                            {multiple && (
                                                <Checkbox
                                                    checked={isSelected}
                                                    size="small"
                                                    sx={{ py: 0 }}
                                                />
                                            )}
                                            <ListItemText
                                                primary={
                                                    <Typography
                                                        variant="body2"
                                                        fontWeight={isSelected ? 600 : 400}
                                                    >
                                                        {site.name}
                                                    </Typography>
                                                }
                                            />
                                        </MenuItem>
                                    );
                                })
                            )}
                        </Select>
                        {showError && fieldState.error && (
                            <Typography variant="caption" color="error" sx={{ mt: 0.5, display: 'block' }}>
                                {fieldState.error.message}
                            </Typography>
                        )}
                    </FormControl>
                );
            }}
        />
    );
}