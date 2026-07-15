// AmountOrRangeInput.tsx
import { useState, type ChangeEvent, forwardRef } from 'react';
import { Controller, useFormContext } from 'react-hook-form';
import { Box, TextField, Typography, Switch, FormControlLabel } from '@mui/material';
import { NumberField } from '@base-ui/react/number-field';
import useString from "../hooks/useString.ts";
import { str } from "../strings/str.ts";
import cfl from "../utils/cfl.ts";

const NumberFieldInput = forwardRef<HTMLInputElement, React.InputHTMLAttributes<HTMLInputElement>>(
    (props, ref) => <NumberField.Input {...props} ref={ref} />
)
NumberFieldInput.displayName = 'NumberFieldInput'

interface AmountOrRangeInputProps {
    control: any;
    errors: any;
    singleAmountName?: string;
    amountFromName?: string;
    amountToName?: string;
    defaultIsRangeMode?: boolean;
    disabled?: boolean;
}

export default function AmountOrRangeInput({
                                               control,
                                               errors,
                                               singleAmountName = "amount",
                                               amountFromName = "amount_from",
                                               amountToName = "amount_to",
                                               defaultIsRangeMode = false,
                                               disabled = false
                                           }: AmountOrRangeInputProps) {
    const getString = useString({ str: str });
    const { setValue, clearErrors } = useFormContext();
    const [isRangeMode, setIsRangeMode] = useState(defaultIsRangeMode);

    const handleModeChange = (event: ChangeEvent<HTMLInputElement>) => {
        const newIsRangeMode = event.target.checked;
        setIsRangeMode(newIsRangeMode);

        if (newIsRangeMode) {
            setValue(singleAmountName, undefined, { shouldValidate: false });
            clearErrors(singleAmountName);
        } else {
            setValue(amountFromName, undefined, { shouldValidate: false });
            setValue(amountToName, undefined, { shouldValidate: false });
            clearErrors(amountFromName);
            clearErrors(amountToName);
        }
    };

    return (
        <Box>
            {/* Header and Mode Switch */}
            <Box
                sx={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    width: '100%',
                    mb: 2
                }}
            >
                <Typography variant="subtitle2">
                    {cfl(getString('filterByAmount'))}
                </Typography>

                <FormControlLabel
                    control={
                        <Switch
                            checked={isRangeMode}
                            onChange={handleModeChange}
                            size="small"
                            disabled={disabled}
                        />
                    }
                    label={
                        <Typography
                            variant="body2"
                            sx={{ color: 'text.secondary', fontSize: '0.875rem', lineHeight: 1.43 }}
                        >
                            {isRangeMode ? cfl(getString('amountRangeMode')) : cfl(getString('exactAmountMode'))}
                        </Typography>
                    }
                    sx={{ margin: 0, '& .MuiFormControlLabel-label': { ml: 1 } }}
                />
            </Box>

            {isRangeMode ? (
                /* Range Mode: Two Amount Inputs */
                <Box sx={{ display: 'flex', gap: 2, flexDirection: { xs: 'column', md: 'row' } }}>

                    {/* Amount From */}
                    <Box sx={{ flex: 1 }}>
                        <Controller
                            name={amountFromName}
                            control={control}
                            render={({ field }) => (
                                <NumberField.Root
                                    value={typeof field.value === 'number' ? field.value : null}
                                    onValueChange={(value) => {
                                        field.onChange(value);
                                        setValue(singleAmountName, undefined, { shouldValidate: false });
                                    }}
                                    onBlur={field.onBlur}
                                    min={0}
                                    step={0.01}
                                >
                                    <TextField
                                        label={cfl(getString('amountFrom'))}
                                        fullWidth
                                        size="small"
                                        disabled={disabled}
                                        error={!!errors[amountFromName]}
                                        helperText={errors[amountFromName]?.message as string}
                                        slotProps={{ input: { inputComponent: NumberFieldInput } as any }}
                                    />
                                </NumberField.Root>
                            )}
                        />
                    </Box>

                    {/* Amount To */}
                    <Box sx={{ flex: 1 }}>
                        <Controller
                            name={amountToName}
                            control={control}
                            render={({ field }) => (
                                <NumberField.Root
                                    value={typeof field.value === 'number' ? field.value : null}
                                    onValueChange={(value) => {
                                        field.onChange(value);
                                        setValue(singleAmountName, undefined, { shouldValidate: false });
                                    }}
                                    onBlur={field.onBlur}
                                    min={0}
                                    step={0.01}
                                >
                                    <TextField
                                        label={cfl(getString('amountTo'))}
                                        fullWidth
                                        size="small"
                                        disabled={disabled}
                                        error={!!errors[amountToName]}
                                        helperText={errors[amountToName]?.message as string}
                                        slotProps={{ input: { inputComponent: NumberFieldInput } as any }}
                                    />
                                </NumberField.Root>
                            )}
                        />
                    </Box>
                </Box>
            ) : (
                /* Single Amount Mode */
                <Controller
                    name={singleAmountName}
                    control={control}
                    render={({ field }) => (
                        <NumberField.Root
                            value={typeof field.value === 'number' ? field.value : null}
                            onValueChange={(value) => {
                                field.onChange(value);
                                setValue(amountFromName, undefined, { shouldValidate: false });
                                setValue(amountToName, undefined, { shouldValidate: false });
                            }}
                            onBlur={field.onBlur}
                            min={0}
                            step={0.01}
                        >
                            <TextField
                                label={cfl(getString('enterAmount'))}
                                fullWidth
                                size="small"
                                disabled={disabled}
                                error={!!errors[singleAmountName]}
                                helperText={errors[singleAmountName]?.message as string}
                                slotProps={{ input: { inputComponent: NumberFieldInput } as any }}
                            />
                        </NumberField.Root>
                    )}
                />
            )}
        </Box>
    );
}