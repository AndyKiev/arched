import {Checkbox, ListItemText, MenuItem, OutlinedInput, Select} from "@mui/material";
import type {GetStringFn} from "../../types/getStringFn.ts";
import {getSubLabel, type PeriodType, SUB_PERIODS} from "./periodTypes.ts";


interface SubPeriodSelectProps {
    periodType: PeriodType;
    isMulti: boolean;
    value: string[];
    onChange: (v: string[]) => void;
    periodLabel: string;
    getString: GetStringFn;
}

export function SubPeriodSelect({
                                    periodType, isMulti, value, onChange, periodLabel, getString,
                                }: SubPeriodSelectProps) {
    const subs = SUB_PERIODS[periodType]!;

    if (isMulti) {
        return (
            <Select
                multiple
                value={value}
                onChange={(e) => onChange(e.target.value as string[])}
                input={<OutlinedInput label={periodLabel} />}
                variant={"outlined"}
                sx={{ minWidth: 200, maxWidth: 200 }}
                renderValue={(selected) =>
                    (selected as string[])
                        .map((v) => getSubLabel(periodType, v, getString))
                        .join(", ")
                }
                MenuProps={{ PaperProps: { style: { maxHeight: 220 } } }}
            >
                {subs.map((s) => (
                    <MenuItem key={s.value} value={s.value} dense>
                        <Checkbox checked={value.includes(s.value)} size="small" sx={{ py: 0 }} />
                        <ListItemText primary={getString(s.labelKey)} />
                    </MenuItem>
                ))}
            </Select>
        );
    }

    return (
        <Select
            value={value[0] ?? ""}
            onChange={(e) => onChange([e.target.value as string])}
            label={periodLabel}
            variant={"outlined"}
            MenuProps={{ PaperProps: { style: { maxHeight: 260 } } }}
        >
            {subs.map((s) => (
                <MenuItem key={s.value} value={s.value}>
                    {getString(s.labelKey)}
                </MenuItem>
            ))}
        </Select>
    );
}