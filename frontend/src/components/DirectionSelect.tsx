// DirectionSelect.tsx
import { Controller, type Control, type FieldErrors, type FieldValues, type Path } from 'react-hook-form';
import {
    FormControl,
    InputLabel,
    Select,
    MenuItem,
    FormHelperText,
    Box,
} from '@mui/material';
import useString from "../hooks/useString.ts";
import { str } from "../strings/str.ts";
import cfl from "../utils/cfl.ts";
import DownloadArrow from "./DownloadArrow.tsx";
import UploadArrow from "./UploadArrow.tsx";
import InternalArrow from "./InternalArrow.tsx";

interface DirectionSelectProps<T extends FieldValues> {
    control: Control<T>;
    /**
     * Pass formState.errors here to surface validation messages from the
     * parent form — e.g. Zod schema errors that set a localised message key.
     */
    errors: FieldErrors<T>;
    /** Field name in the RHF form — defaults to "direction" */
    name?: Path<T>;
    /** Hide the "All" empty option (use in upload form where a value is required) */
    hideAllOption?: boolean;
    size?: 'small' | 'medium';
}

export default function DirectionSelect<T extends FieldValues>({
                                                                   control,
                                                                   errors,
                                                                   name = 'direction' as Path<T>,
                                                                   hideAllOption = false,
                                                                   size = 'small',
                                                               }: DirectionSelectProps<T>) {
    const getString = useString({ str });

    // Resolve the error for this field from the passed errors object.
    // fieldState.error inside Controller is the same source, but errors prop
    // is kept so callers that already pass it don't break and so the localised
    // message key lookup works consistently.
    const fieldError = errors[name];
    const rawMessage = fieldError && 'message' in fieldError
        ? (fieldError.message as string | undefined)
        : undefined;
    // Try to resolve as a localised key first; fall back to the raw message.
    const errorText = rawMessage
        ? (getString(rawMessage) || rawMessage)
        : undefined;

    return (
        <Controller
            name={name}
            control={control}
            render={({ field, fieldState }) => {
                // Prefer fieldState.error (most up-to-date), fall back to errors prop
                const activeError = fieldState.error ?? (fieldError as typeof fieldState.error);
                const activeMessage = fieldState.error
                    ? (getString(fieldState.error.message ?? '') || fieldState.error.message)
                    : errorText;

                return (
                    <FormControl fullWidth size={size} error={!!activeError}>
                        <InputLabel id="direction-label">
                            {cfl(getString('category'))}
                        </InputLabel>
                        <Select
                            {...field}
                            labelId="direction-label"
                            label={cfl(getString('category'))}
                        >
                            {!hideAllOption && (
                                <MenuItem value="">
                                    <em>{cfl(getString('all'))}</em>
                                </MenuItem>
                            )}
                            <MenuItem value="in">
                                <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', width: '100%' }}>
                                    <span>{cfl(getString('incoming'))}</span>
                                    <DownloadArrow />
                                </Box>
                            </MenuItem>
                            <MenuItem value="out">
                                <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', width: '100%' }}>
                                    <span>{cfl(getString('outgoing'))}</span>
                                    <UploadArrow />
                                </Box>
                            </MenuItem>
                            <MenuItem value="internal">
                                <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', width: '100%' }}>
                                    <span>{cfl(getString('internal'))}</span>
                                    <InternalArrow />
                                </Box>
                            </MenuItem>
                        </Select>
                        {activeMessage && (
                            <FormHelperText>{activeMessage}</FormHelperText>
                        )}
                    </FormControl>
                );
            }}
        />
    );
}