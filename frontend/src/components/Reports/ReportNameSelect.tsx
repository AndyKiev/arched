// ReportNameSelect.tsx
//
// Multi-select with chips for report_name_id[].
// Reads selectedReportGroupId from the sidebar store and fetches
// /reports/report_names?report_group_id=<id> only when a group is chosen.
// Resets both report_name_id and report_code_id whenever the group changes.

import { useEffect } from 'react';
import { useFormContext, Controller } from 'react-hook-form';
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
import { useSidebarModeStore } from '../../stores/sidebar-mode-store.ts';

interface ReportName {
    id: number;
    name: string;
    report_group_id: number;
}

interface ReportNameSelectProps {
    control: any;
}

const ITEM_HEIGHT = 48;
const ITEM_PADDING_TOP = 8;

const fetchReportNames = async (reportGroupId: number): Promise<ReportName[]> => {
    const response = await axiosInstance.get<ReportName[]>('/reports/report_names', {
        params: { report_group_id: reportGroupId },
        validateStatus: (s) => (s >= 200 && s < 300) || s === 204,
    });
    return Array.isArray(response.data) ? response.data : [];
};

export const ReportNameSelect = ({ control }: ReportNameSelectProps) => {
    const getString = useString({ str });
    const { setValue } = useFormContext();
    const selectedReportGroupId = useSidebarModeStore((s) => s.selectedReportGroupId);

    const {
        data: names = [],
        isLoading,
    } = useQuery<ReportName[]>({
        queryKey: ['report_names', selectedReportGroupId],
        queryFn: () => fetchReportNames(selectedReportGroupId!),
        enabled: !!selectedReportGroupId,
        staleTime: 5 * 60 * 1000,
    });

    // Reset both cascaded fields whenever the group changes
    useEffect(() => {
        setValue('report_name_id', []);
        setValue('report_code_id', []);
    }, [selectedReportGroupId, setValue]);

    const label = cfl(getString('reportName') || 'Report Name');
    const isDisabled = !selectedReportGroupId || isLoading;

    return (
        <Controller
            name="report_name_id"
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
                    <FormControl fullWidth size="small" disabled={isDisabled}>
                        <InputLabel
                            id="report-name-select-label"
                            shrink={selectedIds.length > 0}
                        >
                            {label}
                        </InputLabel>
                        <Select
                            labelId="report-name-select-label"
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
                                            const name = names.find((n) => n.id === id);
                                            return (
                                                <Chip
                                                    key={id}
                                                    label={name?.name ?? id}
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
                            ) : names.length === 0 ? (
                                <MenuItem disabled value="">
                                    {selectedReportGroupId
                                        ? 'No names available'
                                        : 'Select a report group first'}
                                </MenuItem>
                            ) : (
                                names.map((name) => {
                                    const isSelected = selectedIds.includes(name.id);
                                    return (
                                        <MenuItem key={name.id} value={name.id} dense>
                                            <Checkbox checked={isSelected} size="small" sx={{ py: 0 }} />
                                            <ListItemText
                                                primary={
                                                    <Typography
                                                        variant="body2"
                                                        fontWeight={isSelected ? 600 : 400}
                                                    >
                                                        {name.name}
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