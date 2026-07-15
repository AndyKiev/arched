// ReportCodeSelect.tsx
//
// Multi-select with chips for report_code_id[].
// Watches the report_name_id[] field and fetches all codes for the selected
// name IDs. Resets only when the names list becomes fully empty.
// Auto-selects when exactly one code is returned across all selected names.

import React, {useEffect, useRef,} from 'react';
import { useWatch, useFormContext, Controller } from 'react-hook-form';
import { useQuery } from '@tanstack/react-query';
import {
    FormControl,
    InputLabel,
    Select,
    MenuItem,
    OutlinedInput,
    Checkbox,
    ListItemText,
    CircularProgress,
    Box,
    Chip,
    Typography,
} from '@mui/material';
import CloseIcon from '@mui/icons-material/Close';

import { axiosInstance } from '../../api/axiosInstance.ts';
import useString from '../../hooks/useString.ts';
import str from '../../strings/str.ts';
import cfl from '../../utils/cfl.ts';

interface ReportCode {
    id: number;
    code: string;
    report_name_id: number;
}

interface ReportCodeSelectProps {
    control: any;
}

const ITEM_HEIGHT = 48;
const ITEM_PADDING_TOP = 8;

const fetchReportCodes = async (reportNameIds: number[]): Promise<ReportCode[]> => {
    const params = new URLSearchParams();
    reportNameIds.forEach((id) => params.append('report_name_ids', String(id)));

    const response = await axiosInstance.get<ReportCode[]>('/reports/report_codes', {
        params,
        // validateStatus: (s) => (s >= 200 && s < 300) || s === 204,
    });
    return Array.isArray(response.data) ? response.data : [];
};

export const ReportCodeSelect = ({ control }: ReportCodeSelectProps) => {
    const getString = useString({ str });
    const { setValue, getValues } = useFormContext();

    // Watch the multi-select report_name_id array
    const reportNameIds: number[] = useWatch({ control, name: 'report_name_id' }) ?? [];
    const hasNames = reportNameIds.length > 0;

    const {
        data: codes = [],
        isLoading,
    } = useQuery<ReportCode[]>({
        queryKey: ['report_codes', [...reportNameIds].sort()], // sort for stable key
        queryFn: () => fetchReportCodes(reportNameIds),
        enabled: hasNames,
        staleTime: 5 * 60 * 1000,
    });

// Reset codes only when the names list becomes fully empty
    const prevHasNamesRef = useRef(hasNames);
    useEffect(() => {
        if (prevHasNamesRef.current && !hasNames) {
            setValue('report_code_id', []);
        }
        prevHasNamesRef.current = hasNames;
    }, [hasNames, setValue]);

// Auto-select when exactly one code is returned across all selected names
    useEffect(() => {
        if (codes.length === 1) {
            setValue('report_code_id', [codes[0].id]);
        }
    }, [codes, setValue]);

// Remove selected codes that no longer belong to any currently selected name
    useEffect(() => {
        if (!hasNames) return;
        const validIds = new Set(codes.map((c) => c.id));
        const current: number[] = getValues('report_code_id') ?? [];
        const filtered = current.filter((id) => validIds.has(id));
        if (filtered.length !== current.length) {
            setValue('report_code_id', filtered);
        }
    }, [codes, setValue, getValues]);

    const label = cfl(getString('reportCodes') || 'Report Codes');

    return (
        <Controller
            name="report_code_id"
            control={control}
            defaultValue={[]}
            render={({ field }) => {
                const selectedIds: number[] = Array.isArray(field.value) ? field.value : [];

                const handleChange = (event: any) => {
                    const value = event.target.value;
                    field.onChange(Array.isArray(value) ? value : []);
                };

                const handleRemove = (idToRemove: number, e: React.MouseEvent) => {
                    e.preventDefault();
                    e.stopPropagation();
                    field.onChange(selectedIds.filter((id) => id !== idToRemove));
                };

                return (
                    <FormControl fullWidth size="small" disabled={!hasNames || isLoading}>
                        <InputLabel
                            id="report-code-select-label"
                            shrink={selectedIds.length > 0}
                        >
                            {label}
                        </InputLabel>
                        <Select
                            labelId="report-code-select-label"
                            multiple
                            variant="outlined"
                            value={selectedIds}
                            onChange={handleChange}
                            onBlur={field.onBlur}
                            input={<OutlinedInput label={label} />}
                            renderValue={(selected) => {
                                const arr = selected as number[];
                                if (arr.length === 0) return '';
                                return (
                                    <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 0.5, py: 0.5 }}>
                                        {arr.map((id) => {
                                            const code = codes.find((c) => c.id === id);
                                            return (
                                                <Chip
                                                    key={id}
                                                    label={code?.code ?? id}
                                                    size="small"
                                                    deleteIcon={<CloseIcon />}
                                                    onDelete={(e: React.MouseEvent) => handleRemove(id, e)}
                                                    onMouseDown={(e) => {
                                                        e.preventDefault();
                                                        e.stopPropagation();
                                                    }}
                                                    sx={{
                                                        '& .MuiChip-deleteIcon': {
                                                            fontSize: 16,
                                                            margin: '0 4px 0 -4px',
                                                        },
                                                    }}
                                                />
                                            );
                                        })}
                                    </Box>
                                );
                            }}
                            MenuProps={{
                                PaperProps: {
                                    style: {
                                        maxHeight: ITEM_HEIGHT * 4.5 + ITEM_PADDING_TOP,
                                        width: 250,
                                    },
                                },
                            }}
                        >
                            {isLoading ? (
                                <MenuItem disabled>
                                    <CircularProgress size={20} />
                                </MenuItem>
                            ) : codes.length === 0 ? (
                                <MenuItem disabled value="">
                                    {hasNames
                                        ? getString("noReportNamesAvailable")
                                        : getString("firstlySelectReportName")}
                                </MenuItem>
                            ) : (
                                codes.map((code) => {
                                    const isSelected = selectedIds.includes(code.id);
                                    return (
                                        <MenuItem key={code.id} value={code.id} dense>
                                            <Checkbox checked={isSelected} size="small" sx={{ py: 0 }} />
                                            <ListItemText
                                                primary={
                                                    <Typography
                                                        variant="body2"
                                                        fontWeight={isSelected ? 600 : 400}
                                                    >
                                                        {code.code}
                                                    </Typography>
                                                }
                                            />
                                        </MenuItem>
                                    );
                                })
                            )}
                        </Select>
                    </FormControl>
                );
            }}
        />
    );
};