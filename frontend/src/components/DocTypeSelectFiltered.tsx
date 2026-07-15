// DocTypeSelectFiltered.tsx
import useString from "../hooks/useString.ts";
import { str } from "../strings/str.ts";
import { useController, useWatch, type Control } from "react-hook-form";
import { useQuery } from "@tanstack/react-query";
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
    Typography,
    type SelectChangeEvent,
} from "@mui/material";
import CloseIcon from "@mui/icons-material/Close";
import cfl from "../utils/cfl.ts";
import React, { useEffect, useRef } from "react";
import { documentsApi, type DocType } from "./Documents/documentsApi.ts";
import { useSidebarModeStore } from "../stores/sidebar-mode-store.ts";
import type { FilterFormValues_v_3 } from "./Documents/documents.types_v_3.ts";

const DocTypeSelectMode = {
    single: 'single',
    multiple: 'multiple',
} as const;

type DocTypeSelectMode = typeof DocTypeSelectMode[keyof typeof DocTypeSelectMode];

interface DocTypeSelectFilteredProps {
    control: Control<FilterFormValues_v_3>;
    mode?: DocTypeSelectMode;
    required?: boolean;
}

const extractSourceId = (raw: unknown): number | undefined => {
    const value = Array.isArray(raw) ? raw[0] : raw;
    if (value === undefined || value === null || value === '') return undefined;
    const num = Number(value);
    return Number.isFinite(num) ? num : undefined;
};

export const DocTypeSelectFiltered = ({
                                          control,
                                          mode = DocTypeSelectMode.multiple,
                                          required = true,
                                      }: DocTypeSelectFilteredProps) => {
    const getString = useString({ str });
    const selectRef = useRef<HTMLDivElement>(null);
    const isSingle = mode === DocTypeSelectMode.single;
    const isMultiple = mode === DocTypeSelectMode.multiple;

    const watchedSource = useWatch({ control, name: 'doc_source_id' });
    const docSourceId = extractSourceId(watchedSource);
    const docGroupId = useSidebarModeStore((s) => s.selectedDocGroupId) ?? undefined;

    const { field, fieldState } = useController({
        name: 'doc_type_id',
        control,
        rules: { required: required ? cfl(getString('documentTypeRequired')) : false },
    });

    const { data: types = [], isFetching, isSuccess } = useQuery({
        queryKey: ['access-doc-types', docSourceId ?? null, docGroupId ?? null],
        queryFn: () => documentsApi.getAccessDocTypes({
            doc_source_id: docSourceId,
            doc_group_id: docGroupId,
        }),
        staleTime: 5 * 60 * 1000,
    });

    const rawValue = field.value as unknown as string[] | string | undefined;
    const selectedValues: string[] = Array.isArray(rawValue)
        ? rawValue
        : rawValue
            ? [rawValue]
            : [];

    useEffect(() => {
        if (!isSuccess || isFetching) return;
        const allowed = new Set(types.map((t: DocType) => t.id.toString()));
        const next = selectedValues.filter((v: string) => allowed.has(v));
        if (next.length !== selectedValues.length) {
            field.onChange(isSingle ? (next[0] ?? '') : next);
        }
    }, [types, isSuccess, isFetching]);

    const handleRemove = (valueToRemove: string) => {
        if (isSingle) {
            field.onChange('');
        } else {
            field.onChange(selectedValues.filter((value: string) => value !== valueToRemove));
        }
    };

    const handleChange = (event: SelectChangeEvent<string[] | string>) => {
        const value = event.target.value;
        if (isSingle) {
            field.onChange(value || '');
        } else {
            field.onChange(Array.isArray(value) ? value : [value].filter(Boolean));
        }
    };

    return (
        <FormControl fullWidth size="small" error={!!fieldState.error}>
            <InputLabel id="doc-type-filtered-label" shrink={selectedValues.length > 0}>
                {cfl(getString('documentType'))}
                {required && ' *'}
            </InputLabel>
            <Select
                ref={selectRef}
                labelId="doc-type-filtered-label"
                label={cfl(getString('documentType')) + (required ? ' *' : '')}
                multiple={isMultiple}
                variant="outlined"
                value={isSingle ? (selectedValues[0] || '') : selectedValues}
                onChange={handleChange}
                renderValue={(selected) => {
                    if (isSingle) {
                        const type = types.find((t: DocType) => t.id.toString() === (selected as string));
                        return type?.name || '';
                    }
                    const selectedArray = selected as string[];
                    return (
                        <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 0.5, py: 0.5 }}>
                            {selectedArray.map((value: string) => {
                                const type = types.find((t: DocType) => t.id.toString() === value);
                                return (
                                    <Chip
                                        key={value}
                                        label={type?.name || value}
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
                                                '&:hover': { color: 'inherit' },
                                            },
                                        }}
                                    />
                                );
                            })}
                        </Box>
                    );
                }}
                disabled={isFetching}
                MenuProps={{
                    PaperProps: { style: { maxHeight: 250, width: 250 } },
                }}
            >
                {isFetching ? (
                    <MenuItem disabled>
                        <CircularProgress size={20} />
                    </MenuItem>
                ) : types.length === 0 ? (
                    <MenuItem disabled>
                        <Typography variant="body2" color="text.secondary">
                            {getString('noDocTypesAvailable')}
                        </Typography>
                    </MenuItem>
                ) : (
                    types.map((type: DocType) => {
                        const typeIdStr = type.id.toString();
                        const isSelected = isSingle
                            ? selectedValues[0] === typeIdStr
                            : selectedValues.includes(typeIdStr);
                        return (
                            <MenuItem key={type.id} value={typeIdStr} dense>
                                {isMultiple && (
                                    <Checkbox checked={isSelected} size="small" sx={{ py: 0 }} />
                                )}
                                <ListItemText
                                    primary={
                                        <Typography variant="body2" fontWeight={isSelected ? 600 : 400}>
                                            {type.name}
                                        </Typography>
                                    }
                                />
                            </MenuItem>
                        );
                    })
                )}
            </Select>
            {fieldState.error && (
                <Typography variant="caption" color="error" sx={{ mt: 0.5, display: 'block' }}>
                    {fieldState.error.message}
                </Typography>
            )}
        </FormControl>
    );
};