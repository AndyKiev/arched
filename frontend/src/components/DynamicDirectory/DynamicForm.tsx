// frontend/src/components/dynamicEssenceCrud/components/DynamicForm.tsx
import React from 'react';
import { useForm, Controller } from 'react-hook-form';
import {
    TextField,
    Select,
    MenuItem,
    TextareaAutosize,
    Button,
    Box,
    Stack,
    FormControl,
    InputLabel,
    FormHelperText,
    CircularProgress
} from '@mui/material';
import { DatePicker } from '@mui/x-date-pickers/DatePicker';
import { LocalizationProvider } from '@mui/x-date-pickers/LocalizationProvider';
import { AdapterDateFns } from '@mui/x-date-pickers/AdapterDateFns';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { entityApi } from './entityApi.ts';

import type { EntityConfig, EntityFieldConfig } from './entityConfig.ts';
import CustomSelectSimpleRHF from "./CustomSelectSimpleRHF.tsx";

interface DynamicFormProps {
    entityConfig: EntityConfig;
    onSuccess?: () => void;
    onCancel?: () => void;
}

export const DynamicForm: React.FC<DynamicFormProps> = ({
                                                            entityConfig,
                                                            onSuccess,
                                                            onCancel
                                                        }) => {
    const queryClient = useQueryClient();
    const {
        control,
        handleSubmit,
        formState: { errors },
        reset
    } = useForm<Record<string, string | number | Date | null>>({
        defaultValues: entityConfig.fields.reduce<Record<string, string | number | Date | null>>((acc, field) => {
            if (field.type === 'number') acc[field.name] = 0;
            else if (field.type === 'date') acc[field.name] = null;
            else acc[field.name] = '';
            return acc;
        }, {})
    });

    const createMutation = useMutation({
        mutationFn: (data: Record<string, string | number | Date | null>) =>
            entityApi.create(entityConfig.endpoint, data),
        onSuccess: async () => {
            await queryClient.invalidateQueries({ queryKey: [entityConfig.name] });
            reset();
            onSuccess?.();
        },
        onError: (error: unknown) => {
            console.error('Create error:', error);
        }
    });

    const onSubmit = (data: Record<string, string | number | Date | null>) => {
        createMutation.mutate(data);
    };

    const renderField = (field: EntityFieldConfig) => {
        const rules = {
            required: field.required ? `${field.label} is required` : false,
            maxLength: field.maxLength ? {
                value: field.maxLength,
                message: `Maximum ${field.maxLength} characters`
            } : undefined,
            pattern: field.validation?.pattern ? {
                value: field.validation.pattern,
                message: 'Invalid format'
            } : undefined,
            min: field.validation?.min ? {
                value: field.validation.min,
                message: `Minimum value is ${field.validation.min}`
            } : undefined,
            max: field.validation?.max ? {
                value: field.validation.max,
                message: `Maximum value is ${field.validation.max}`
            } : undefined
        };

        switch (field.type) {
            case 'textarea':
                return (
                    <Controller
                        key={field.name}
                        name={field.name}
                        control={control}
                        rules={rules}
                        render={({ field: { onChange, value } }) => {
                            const strValue = typeof value === 'string' ? value : '';
                            return (
                                <Box>
                                    <TextareaAutosize
                                        value={strValue}
                                        onChange={(e: React.ChangeEvent<HTMLTextAreaElement>) =>
                                            onChange(e.target.value)
                                        }
                                        minRows={3}
                                        maxRows={6}
                                        placeholder={field.placeholder}
                                        style={{
                                            width: '100%',
                                            padding: '8px',
                                            border: errors[field.name] ? '1px solid #d32f2f' : '1px solid #ccc',
                                            borderRadius: '4px',
                                            fontFamily: 'inherit',
                                            fontSize: '14px'
                                        }}
                                    />
                                    {errors[field.name] && (
                                        <FormHelperText error sx={{ mt: 0.5 }}>
                                            {errors[field.name]?.message as string}
                                        </FormHelperText>
                                    )}
                                </Box>
                            );
                        }}
                    />
                );

            case 'select':
                if (field.selectConfig) {
                    return (
                        <Controller
                            key={field.name}
                            name={field.name}
                            control={control}
                            rules={rules}
                            render={({ field: { onChange, value } }) => (
                                <CustomSelectSimpleRHF
                                    essenceName={field.selectConfig!.essenceName}
                                    name={`${entityConfig.name}_${field.name}`}
                                    value={value}
                                    onChange={onChange}
                                    label={field.label}
                                    required={field.required}
                                    error={!!errors[field.name]}
                                    helperText={errors[field.name]?.message as string}
                                />
                            )}
                        />
                    );
                }

                return (
                    <Controller
                        key={field.name}
                        name={field.name}
                        control={control}
                        rules={rules}
                        render={({ field: { onChange, value } }) => (
                            <FormControl fullWidth error={!!errors[field.name]}>
                                <InputLabel>{field.label}</InputLabel>
                                <Select
                                    value={value}
                                    onChange={onChange}
                                    variant={"outlined"}
                                    label={field.label}
                                >
                                    <MenuItem value="">Select...</MenuItem>
                                </Select>
                                {errors[field.name] && (
                                    <FormHelperText>{errors[field.name]?.message as string}</FormHelperText>
                                )}
                            </FormControl>
                        )}
                    />
                );

            case 'date':
                return (
                    <Controller
                        key={field.name}
                        name={field.name}
                        control={control}
                        rules={rules}
                        render={({ field: { onChange, value } }) => {
                            const dateValue: Date | null = value instanceof Date ? value : null;
                            return (
                                <LocalizationProvider dateAdapter={AdapterDateFns}>
                                    <DatePicker
                                        label={field.label}
                                        value={dateValue}
                                        onChange={(newValue) => onChange(newValue)}
                                        slotProps={{
                                            textField: {
                                                fullWidth: true,
                                                error: !!errors[field.name],
                                                helperText: errors[field.name]?.message as string
                                            }
                                        }}
                                    />
                                </LocalizationProvider>
                            );
                        }}
                    />
                );


            case 'number':
                return (
                    <Controller
                        key={field.name}
                        name={field.name}
                        control={control}
                        rules={rules}
                        render={({ field: { onChange, value } }) => (
                            <TextField
                                fullWidth
                                type="number"
                                label={field.label}
                                value={value}
                                onChange={onChange}
                                error={!!errors[field.name]}
                                helperText={errors[field.name]?.message as string}
                                placeholder={field.placeholder}
                                slotProps={{
                                    htmlInput: { // Use htmlInput instead of input
                                        min: field.validation?.min,
                                        max: field.validation?.max
                                    }
                                }}
                            />
                        )}
                    />
                );


            default: // text
                return (
                    <Controller
                        key={field.name}
                        name={field.name}
                        control={control}
                        rules={rules}
                        render={({ field: { onChange, value } }) => (
                            <TextField
                                fullWidth
                                label={field.label}
                                value={value}
                                onChange={onChange}
                                error={!!errors[field.name]}
                                helperText={errors[field.name]?.message as string}
                                placeholder={field.placeholder}
                                slotProps={{
                                    htmlInput: { // Use htmlInput instead of input
                                        maxLength: field.maxLength
                                    }
                                }}
                            />
                        )}
                    />
                );
        }
    };

    return (
        <Box component="form" onSubmit={handleSubmit(onSubmit)} sx={{ py: 2 }}>
            <Stack spacing={3}>
                {entityConfig.fields.map((field) => (
                    <Box key={field.name}>
                        {renderField(field)}
                    </Box>
                ))}

                <Box sx={{ display: 'flex', gap: 2, justifyContent: 'flex-end', pt: 2 }}>
                    {onCancel && (
                        <Button
                            variant="outlined"
                            onClick={onCancel}
                            disabled={createMutation.isPending}
                        >
                            Cancel
                        </Button>
                    )}
                    <Button
                        type="submit"
                        variant="contained"
                        disabled={createMutation.isPending}
                        startIcon={createMutation.isPending && <CircularProgress size={20} />}
                    >
                        {createMutation.isPending ? 'Creating...' : 'Create'}
                    </Button>
                </Box>
            </Stack>
        </Box>
    );
};