// GlnSelect.tsx (Updated version for form usage)
import { useQuery } from '@tanstack/react-query';
import { Controller } from "react-hook-form";
import {
    FormControl,
    InputLabel,
    Select,
    MenuItem,
    CircularProgress,
    FormHelperText,
    Typography,
    useTheme
} from "@mui/material";

import useString from "../hooks/useString.ts";
import str from "../strings/str.ts";
import cfl from "../utils/cfl.ts";
import {type Gln, glnApi} from "./SiteSourceLegalEntityGln/glnApi.ts";

interface GlnSelectProps {
    control: any;
    name?: string;
    label?: string;
    width?: number | string;
    size?: 'small' | 'medium';
    disabled?: boolean;
    isRequired?: boolean;
    showError?: boolean;
    rules?: any;
    defaultValue?: any;
}

export default function GlnSelect({
                                      control,
                                      name = "gln_id",
                                      label,
                                      width = "100%",
                                      size = 'small',
                                      disabled = false,
                                      isRequired = false,
                                      showError = true,
                                      rules = {},
                                      defaultValue = '',
                                  }: GlnSelectProps) {
    const getString = useString({ str });
    const theme = useTheme();

    const { data: glns = [], isLoading, error } = useQuery<Gln[]>({
        queryKey: ['glns'],
        queryFn: glnApi.getAll,
        staleTime: 5 * 60 * 1000,
    });

    const requiredBackgroundColor = isRequired
        ? theme.palette.mode === 'dark'
            ? 'rgba(144, 202, 249, 0.08)'
            : 'rgba(25, 118, 210, 0.04)'
        : 'transparent';

    return (
        <Controller
            name={name}
            control={control}
            defaultValue={defaultValue}
            rules={rules}
            render={({ field, fieldState }) => (
                <FormControl
                    fullWidth
                    size={size}
                    error={!!fieldState.error}
                    disabled={disabled || isLoading}
                    sx={{
                        width,
                        '& .MuiOutlinedInput-root': {
                            backgroundColor: requiredBackgroundColor,
                        }
                    }}
                >
                    <InputLabel id="gln-select-label">
                        {label || cfl(getString('gln') || 'GLN')}
                        {isRequired && ' *'}
                    </InputLabel>
                    <Select
                        labelId="gln-select-label"
                        label={label || cfl(getString('gln') || 'GLN')}
                        variant={"outlined"}
                        value={field.value || ''}
                        onChange={field.onChange}
                        onBlur={field.onBlur}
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
                        ) : glns.length === 0 ? (
                            <MenuItem disabled>
                                <Typography variant="body2" color="text.secondary">
                                    {getString('noOptionsAvailable') || 'No options available'}
                                </Typography>
                            </MenuItem>
                        ) : (
                            glns.map((gln) => (
                                <MenuItem key={gln.id} value={gln.id}>
                                    <Typography fontFamily="monospace">
                                        {gln.gln}
                                    </Typography>
                                </MenuItem>
                            ))
                        )}
                    </Select>
                    {showError && fieldState.error && (
                        <FormHelperText>
                            {fieldState.error.message}
                        </FormHelperText>
                    )}
                </FormControl>
            )}
        />
    );
}