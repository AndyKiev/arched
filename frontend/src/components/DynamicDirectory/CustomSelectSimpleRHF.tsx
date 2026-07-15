// frontend/src/components/dynamicEssenceCrud/components/CustomSelectRHF_1.tsx
import React from 'react';
import { useQuery } from '@tanstack/react-query';
import {
    FormControl,
    InputLabel,
    Select,
    MenuItem,
    FormHelperText,
    CircularProgress,
    Box
} from '@mui/material';
import { entityApi } from './entityApi.ts';
import {getSelectConfig} from "../../config/selectConfig.ts";

interface CustomSelectSimpleRHF_1Props {
    essenceName: string;
    name: string;
    value: any;
    onChange: (event: any) => void;
    label?: string;
    required?: boolean;
    error?: boolean;
    helperText?: string;
    size?: 'small' | 'medium';
    sx?: any;
}

const CustomSelectSimpleRHF: React.FC<CustomSelectSimpleRHF_1Props> = ({
                                                                        essenceName,
                                                                        name,
                                                                        value,
                                                                        onChange,
                                                                        label,
                                                                        required = false,
                                                                        error = false,
                                                                        helperText,
                                                                        size = 'medium',
                                                                        sx = {}
                                                                    }) => {
    const config = getSelectConfig(essenceName);


    const getEndpoint = (essence: string): string => {
        const endpointMap: Record<string, string> = {
            'report_groups': '/reports/report_groups',
            'report_names': '/reports/report_names',
            'report_codes': '/reports/report_codes',
            'doc_sources': '/rosters/doc_sources',
            'doc_types': '/rosters/doc_types'
        };
        return endpointMap[essence] || `/rosters/${essence}`;
    };

    // Fetch data for the select
    const { data: items = [], isLoading } = useQuery({
        queryKey: [`select_${essenceName}`],
        queryFn: () => entityApi.getAll<any>(getEndpoint(essenceName)),
        staleTime: 5 * 60 * 1000
    });

    // // Fetch data for the select
    // const { data: items = [], isLoading } = useQuery({
    //     queryKey: [`select_${essenceName}`],
    //     queryFn: () => {
    //         // For predefined essences, you might need to map to endpoints
    //         // This is a simplified version - you may need to adjust based on your actual API structure
    //         return entityApi.getAll<any>(`/rosters/${essenceName}`);
    //     },
    //     staleTime: 5 * 60 * 1000
    // });
    //

    if (isLoading) {
        return (
            <Box sx={{ display: 'flex', justifyContent: 'center', p: 2 }}>
                <CircularProgress size={20} />
            </Box>
        );
    }

    return (
        <FormControl
            fullWidth
            size={size}
            error={error}
            required={required}
            sx={sx}
        >
            {label && <InputLabel>{label}</InputLabel>}
            <Select
                value={value || ''}
                onChange={onChange}
                label={label}
                variant = 'outlined'
                name={name}
            >
                <MenuItem value="">
                    <em>Select...</em>
                </MenuItem>
                {items.map((item: any) => (
                    <MenuItem key={item[config.keyField]} value={item[config.valueField]}>
                        {item[config.textField]}
                    </MenuItem>
                ))}
            </Select>
            {helperText && <FormHelperText>{helperText}</FormHelperText>}
        </FormControl>
    );
};

export default CustomSelectSimpleRHF;