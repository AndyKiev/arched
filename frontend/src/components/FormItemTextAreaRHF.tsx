// FormItemTextAreaRHF.tsx
import { Box, TextField } from '@mui/material';
import { Controller } from 'react-hook-form';

interface FormItemTextAreaRHF_1Props {
    name: string;
    label: string;
    control: any;
    rules?: object;
    placeholder?: string;
    minRows?: number;
    maxRows?: number;
    width?: number | string;
    disabled?: boolean;
}

const FormItemTextAreaRHF = ({
                                          name,
                                          label,
                                          control,
                                          rules = {},
                                          placeholder = "Enter values, one per line",
                                          minRows = 3,
                                          maxRows = 5,
                                          width = "100%",
                                          disabled = false
                                      }: FormItemTextAreaRHF_1Props) => {

    return (
        <Box sx={{ mb: 2, width }}>
            <Controller
                name={name}
                control={control}
                rules={rules}
                render={({ field, fieldState }) => {
                    const textValue = typeof field.value === 'string' ? field.value : '';
                    return (
                        <TextField
                            multiline
                            minRows={minRows}
                            maxRows={maxRows}
                            fullWidth
                            label={label}
                            placeholder={placeholder}
                            value={textValue}
                            onChange={(e) => {
                                field.onChange(e.target.value);
                            }}
                            onBlur={field.onBlur}
                            error={!!fieldState.error}
                            helperText={fieldState.error?.message}
                            disabled={disabled}
                        />
                    );
                }}
            />
        </Box>
    );
};

export default FormItemTextAreaRHF;