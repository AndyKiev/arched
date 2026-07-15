import { Controller, useFormContext } from 'react-hook-form';
import {
    FormControl,
    FormLabel,
    FormGroup,
    FormControlLabel,
    Checkbox,
    FormHelperText,
    Typography
} from '@mui/material';
import { type FileType, ALL_FILE_TYPES } from './Documents/documents.types_v_3.ts';
import {str} from "../strings/str.ts";
import useString from "../hooks/useString.ts";

interface FileTypeSelectorProps {
    disabled?: boolean;
}

export default function FileTypeSelector_v_1({ disabled = false }: FileTypeSelectorProps) {
    const { control, formState: { errors } } = useFormContext();
    const getString = useString({ str: str });
    return (
        <Controller
            name="file_types"
            control={control}
            rules={{
                validate: (value) => {
                    if (!value || value.length === 0) {
                        return 'Select at least one file type';
                    }
                    return true;
                }
            }}
            render={({ field }) => (
                <FormControl
                    component="fieldset"
                    error={!!errors.file_types}
                    disabled={disabled}
                    sx={{ mt: 2, width: '100%' }}
                >
                    <FormLabel component="legend" sx={{ mb: 1 }}>
                        <Typography variant="subtitle2">
                            {getString("selectFileTypes")}
                        </Typography>
                    </FormLabel>
                    <FormGroup row>
                        {ALL_FILE_TYPES.map((type) => (
                            <FormControlLabel
                                key={type}
                                control={
                                    <Checkbox
                                        checked={field.value?.includes(type) || false}
                                        onChange={(e) => {
                                            const newValue = e.target.checked
                                                ? [...(field.value || []), type]
                                                : (field.value || []).filter((t: FileType) => t !== type);
                                            field.onChange(newValue);
                                        }}
                                        disabled={disabled}
                                        size="small"
                                    />
                                }
                                label={
                                    <Typography variant="body2">
                                        {type.toUpperCase()}
                                    </Typography>
                                }
                                sx={{ mr: 3 }}
                            />
                        ))}
                    </FormGroup>
                    {errors.file_types && (
                        <FormHelperText error>
                            {errors.file_types.message as string}
                        </FormHelperText>
                    )}
                </FormControl>
            )}
        />
    );
}