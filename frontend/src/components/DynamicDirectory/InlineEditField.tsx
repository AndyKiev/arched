// frontend/src/components/dynamicEssenceCrud/components/InlineEditField.tsx
import React, { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import {
    TextField,
    Select,
    MenuItem,
    TextareaAutosize,
    IconButton,
    Box,
    Typography,
    FormControl,
    Tooltip,
} from '@mui/material';
import type { SelectChangeEvent } from '@mui/material';
import EditIcon from '@mui/icons-material/Edit';
import CheckIcon from '@mui/icons-material/Check';
import CloseIcon from '@mui/icons-material/Close';
import { DatePicker } from '@mui/x-date-pickers/DatePicker';
import { LocalizationProvider } from '@mui/x-date-pickers/LocalizationProvider';
import { AdapterDateFns } from '@mui/x-date-pickers/AdapterDateFns';
import { entityApi } from './entityApi.ts';
import { entityConfigs, type EntityFieldConfig } from './entityConfig.ts';
import CustomSelectSimpleRHF from './CustomSelectSimpleRHF.tsx';
import type {GetStringFn} from "../../types/getStringFn.ts";
import cfl from "../../utils/cfl.ts";

// ── Types ──────────────────────────────────────────────────────────────────────

interface AxiosLikeError {
    response?: { data?: { message?: string } };
    message?: string;
}

/** All possible values an editable field can hold during editing. */
type EditValue = string | number | Date | null;

interface InlineEditFieldProps {
    entityName: string;
    itemId: number;
    fieldConfig: EntityFieldConfig;
    value: unknown;
    /** Full item object — needed to read nested display values (e.g. item.report_group.name) */
    item?: Record<string, unknown>;
    onSuccess?: () => void;
    onError?: (error: unknown) => void;
    getString: GetStringFn;
}

// ── Component ──────────────────────────────────────────────────────────────────

export const InlineEditField: React.FC<InlineEditFieldProps> = ({
                                                                    entityName,
                                                                    getString,
                                                                    itemId,
                                                                    fieldConfig,
                                                                    value,
                                                                    item,
                                                                    onSuccess,
                                                                    onError,
                                                                }) => {
    const [isEditing, setIsEditing] = useState(false);
    const [editValue, setEditValue] = useState<EditValue>(toEditValue(value));
    const [error, setError] = useState<string | null>(null);
    const queryClient = useQueryClient();
    const entityConfig = entityConfigs[entityName];

    // Coerce incoming unknown → EditValue once, on mount / when value changes
    function toEditValue(v: unknown): EditValue {
        if (v === null || v === undefined) return null;
        if (v instanceof Date) return v;
        if (typeof v === 'number') return v;
        return String(v);
    }

    // ── Mutation ───────────────────────────────────────────────────────────────

    const updateMutation = useMutation({
        mutationFn: (newValue: EditValue) => {
            const data = { [fieldConfig.name]: newValue };
            return entityApi.update(entityConfig.endpoint, entityConfig.id_name, itemId, data);
        },
        onSuccess: async () => {
            await queryClient.invalidateQueries({ queryKey: [entityName] });
            setIsEditing(false);
            setError(null);
            onSuccess?.();
        },
        onError: (err: unknown) => {
            const axiosErr = err as AxiosLikeError;
            setError(axiosErr.response?.data?.message ?? axiosErr.message ?? 'Failed to update');
            onError?.(err);
        },
    });

    // ── Validation & save ──────────────────────────────────────────────────────

    const handleSave = () => {
        if (fieldConfig.required && (editValue === null || editValue === '')) {
            setError('This field is required');
            return;
        }
        const strValue = typeof editValue === 'string' ? editValue : null;
        if (strValue !== null && fieldConfig.maxLength && strValue.length > fieldConfig.maxLength) {
            setError(`Maximum length is ${fieldConfig.maxLength} characters`);
            return;
        }
        if (strValue !== null && fieldConfig.validation?.pattern) {
            if (!fieldConfig.validation.pattern.test(strValue)) {
                setError('Invalid format');
                return;
            }
        }
        updateMutation.mutate(editValue);
    };

    const handleCancel = () => {
        setIsEditing(false);
        setEditValue(toEditValue(value));
        setError(null);
    };

    // ── Display value (read mode) ──────────────────────────────────────────────

    const resolveDisplayValue = (): string => {
        const sc = fieldConfig.selectConfig;
        if (sc?.nestedObject && sc?.displayField && item) {
            const nested = item[sc.nestedObject];
            if (nested !== null && nested !== undefined) {
                const nestedObj = nested as Record<string, unknown>;
                if (nestedObj[sc.displayField] != null) {
                    return String(nestedObj[sc.displayField]);
                }
            }
        }
        return value != null && value !== '' ? String(value) : '-';
    };
    const renderEditControls = () => (
        <Box sx={{ display: 'flex', gap: 0.5, flexShrink: 0 }}>
            <Tooltip title={cfl(getString("save"))}>
                <IconButton
                    size="small"
                    onClick={handleSave}
                    color="primary"
                    disabled={updateMutation.isPending}
                >
                    <CheckIcon fontSize="small" />
                </IconButton>
            </Tooltip>
            <Tooltip title={cfl(getString("cancel"))}>
                <IconButton
                    size="small"
                    onClick={handleCancel}
                    color="error"
                    disabled={updateMutation.isPending}
                >
                    <CloseIcon fontSize="small" />
                </IconButton>
            </Tooltip>
        </Box>
    );

    const renderEditMode = () => {
        const strValue = typeof editValue === 'string' ? editValue : '';
        const numValue = typeof editValue === 'number' ? editValue : '';
        const dateValue = editValue instanceof Date ? editValue : null;

        const containerSx = { display: 'flex', alignItems: 'center', width: '100%', gap: 0.5 };
        const inputWrapperSx = { flex: 1, minWidth: 0 }; // Prevents inputs from shrinking

        switch (fieldConfig.type) {
            case 'textarea':
                return (
                    <Box sx={{ display: 'flex', alignItems: 'flex-start', width: '100%', gap: 0.5 }}>
                        <Box sx={inputWrapperSx}>
                            <TextareaAutosize
                                value={strValue}
                                onChange={(e: React.ChangeEvent<HTMLTextAreaElement>) => setEditValue(e.target.value)}
                                minRows={2}
                                maxRows={4}
                                disabled={updateMutation.isPending}
                                style={{ width: '100%', padding: '8px', boxSizing: 'border-box' }}
                            />
                        </Box>
                        {renderEditControls()}
                    </Box>
                );

            case 'select':
                if (fieldConfig.selectConfig) {
                    return (
                        <Box sx={containerSx}>
                            <Box sx={inputWrapperSx}>
                                <CustomSelectSimpleRHF
                                    essenceName={fieldConfig.selectConfig.essenceName}
                                    name={`${entityName}_${fieldConfig.name}_${itemId}`}
                                    value={strValue}
                                    onChange={(e: SelectChangeEvent) => setEditValue(e.target.value)}
                                    size="small"
                                    sx={{ width: '100%' }}
                                />
                            </Box>
                            {renderEditControls()}
                        </Box>
                    );
                }
                return (
                    <Box sx={containerSx}>
                        <FormControl size="small" fullWidth error={!!error}>
                            <Select
                                value={strValue}
                                onChange={(e: SelectChangeEvent) => setEditValue(e.target.value)}
                                size="small"
                                variant="outlined"
                                disabled={updateMutation.isPending}
                            >
                                <MenuItem value="">Select...</MenuItem>
                            </Select>
                        </FormControl>
                        {renderEditControls()}
                    </Box>
                );

            case 'date':
                return (
                    <Box sx={containerSx}>
                        <LocalizationProvider dateAdapter={AdapterDateFns}>
                            <DatePicker
                                value={dateValue}
                                onChange={(newValue) => setEditValue(newValue instanceof Date ? newValue : null)}
                                slotProps={{
                                    textField: {
                                        size: 'small',
                                        error: !!error,
                                        helperText: error,
                                        fullWidth: true,
                                        sx: { flex: 1 }, // Pushes to take available space
                                    },
                                }}
                            />
                        </LocalizationProvider>
                        {renderEditControls()}
                    </Box>
                );

            case 'number':
                return (
                    <Box sx={containerSx}>
                        <TextField
                            value={numValue}
                            onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
                                setEditValue(e.target.value === '' ? null : Number(e.target.value))
                            }
                            type="number"
                            size="small"
                            error={!!error}
                            helperText={error}
                            disabled={updateMutation.isPending}
                            fullWidth
                            sx={{ flex: 1 }}
                            slotProps={{
                                htmlInput: {
                                    min: fieldConfig.validation?.min,
                                    max: fieldConfig.validation?.max,
                                },
                            }}
                        />
                        {renderEditControls()}
                    </Box>
                );

            default: // text
                return (
                    <Box sx={containerSx}>
                        <TextField
                            value={strValue}
                            onChange={(e: React.ChangeEvent<HTMLInputElement>) => setEditValue(e.target.value)}
                            size="small"
                            error={!!error}
                            helperText={error}
                            disabled={updateMutation.isPending}
                            fullWidth
                            sx={{ flex: 1 }}
                        />
                        {renderEditControls()}
                    </Box>
                );
        }
    };

    // ── Read mode ──────────────────────────────────────────────────────────────

    const renderReadMode = () => (
        <Box
            sx={{
                display: 'flex',
                alignItems: 'center',
                minHeight: 40,
                position: 'relative',
                '&:hover .edit-button': { visibility: 'visible', opacity: 1 },
            }}
        >
            <Typography
                variant="body2"
                sx={{
                    flex: 1,
                    whiteSpace: 'normal',
                    wordBreak: 'break-word',
                    pr: '36px',
                }}
            >
                {resolveDisplayValue()}
            </Typography>
            {fieldConfig.editableInTable && (
                <Tooltip title={cfl(getString("edit"))}>
                    <IconButton
                        size="small"
                        onClick={() => setIsEditing(true)}
                        className="edit-button"
                        sx={{
                            ml: 1,
                            visibility: 'hidden',
                            opacity: 0,
                            transition: 'opacity 0.2s, visibility 0.2s',
                            position: 'absolute',
                            right: 0,
                            bgcolor: 'background.paper',
                            zIndex: 1,
                        }}
                    >
                        <EditIcon fontSize="small" />
                    </IconButton>
                </Tooltip>
            )}
        </Box>
    );



    // ── Render ─────────────────────────────────────────────────────────────────

    return (
        <Box sx={{ width: '100%', py: 1 }}>
            {isEditing ? renderEditMode() : renderReadMode()}
        </Box>
    );
};