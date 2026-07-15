// SourceSelectSimple.tsx

import { useQuery } from '@tanstack/react-query';
import { Controller } from "react-hook-form";
import {
    CircularProgress,
    FormControl,
    InputLabel,
    MenuItem,
    Select,
    Typography
} from "@mui/material";
import {axiosInstance} from "../api/axiosInstance.ts";
import useString from "../hooks/useString.ts";
import str from "../strings/str.ts";
import cfl from "../utils/cfl.ts";

interface DocSource {
    id: number;
    name: string;
}

interface SourceSelectSimpleProps {
    control: any;
    name?: string;
    label?: string;
    width?: number | string;
    size?: 'small' | 'medium';
    disabled?: boolean;
    isRequired?: boolean;
    showError?: boolean;
    rules?: any;
}

const fetchDocSources = async (): Promise<DocSource[]> => {
    try {
        const response = await axiosInstance.get('/rosters/doc_sources', {
            validateStatus: function (status) {
                return (status >= 200 && status < 300) || status === 204;
            }
        });

        if (!Array.isArray(response.data)) {
            return [];
        }

        return response.data;
    } catch (error) {
        console.error('Error fetching doc sources:', error);
        throw error;
    }
};

export const SourceSelectSimple = ({
                                       control,
                                       name = "doc_source_id",
                                       label,
                                       width = "100%",
                                       size = 'small',
                                       disabled = false,
                                       isRequired = false,
                                       showError = true,
                                       rules = {},
                                   }: SourceSelectSimpleProps) => {

    const getString = useString({ str });

    const { data: docSources = [], isLoading, error } = useQuery<DocSource[]>({
        queryKey: ['doc_sources'],
        queryFn: fetchDocSources,
        staleTime: 5 * 60 * 1000,
    });

    return (
        <Controller
            name={name}
            control={control}
            defaultValue={''}
            rules={rules}
            render={({ field, fieldState }) => {
                const selectedValue = field.value || '';

                const handleChange = (event: any) => {
                    field.onChange(event.target.value);
                };

                return (
                    <FormControl
                        fullWidth
                        size={size}
                        error={!!fieldState.error}
                        disabled={disabled || isLoading}
                        sx={{ width }}
                    >
                        <InputLabel id="doc-source-select-label" shrink={!!selectedValue}>
                            {label || cfl(getString('source') || 'Source')}
                            {isRequired && ' *'}
                        </InputLabel>
                        <Select
                            labelId="doc-source-select-label"
                            label={label || cfl(getString('source') || 'Source')}
                            variant="outlined"
                            value={selectedValue}
                            onChange={handleChange}
                            disabled={disabled || isLoading}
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
                            ) : docSources.length === 0 ? (
                                <MenuItem disabled>
                                    <Typography variant="body2" color="text.secondary">
                                        {getString('noOptionsAvailable') || 'No options available'}
                                    </Typography>
                                </MenuItem>
                            ) : (
                                docSources.map((source) => {
                                    const isSelected = selectedValue === source.id;

                                    return (
                                        <MenuItem
                                            key={source.id}
                                            value={source.id}
                                            dense
                                        >
                                            <Typography
                                                variant="body2"
                                                fontWeight={isSelected ? 600 : 400}
                                            >
                                                {source.name}
                                            </Typography>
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
};