// DocumentNameField.tsx

import { Controller } from 'react-hook-form';
import { TextField } from '@mui/material';
import useString from "../hooks/useString.ts";
import { str } from "../strings/str.ts";
import cfl from "../utils/cfl.ts";

interface DocumentNameFieldProps {
    control: any;
    errors: any;
    name?: string;
}

export default function DocumentNameField({
                                                  control,
                                                  errors,
                                                  name = "name"
                                              }: DocumentNameFieldProps) {
    const getString = useString({ str: str });

    return (
        <Controller
            name={name}
            control={control}
            render={({ field, fieldState }) => (
                <TextField
                    {...field}
                    label={cfl(getString('documentName'))}
                    fullWidth
                    size="small"
                    placeholder="b001-badf, b002-badf"
                    error={!!fieldState.error}
                    helperText={fieldState.error?.message}
                    className="w-full"
                />
            )}
        />
    );
}