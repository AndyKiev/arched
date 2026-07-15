import {useEffect, useMemo, useRef} from "react";
import {type Control, Controller, useForm, useWatch} from "react-hook-form";
import {
    Box,
    Checkbox,
    FormControl,
    InputLabel,
    ListItemText,
    MenuItem,
    OutlinedInput,
    Select,
    Stack,
    Typography,
} from "@mui/material";
import {endOfMonth, endOfYear, format, startOfMonth, startOfYear} from "date-fns";
import useString from "../../hooks/useString.ts";
import str from "../../strings/str.ts";
import {useFeaturePersistedFlagStore} from "../../stores/feature-persisted-flag-store.ts";
import {DevTool} from "@hookform/devtools";
import {DATE_FORMAT} from "../../utils/enum.ts";
import {SubPeriodSelect} from "./SubPeriodSelect.tsx";
import {ALL_PERIOD_TYPES, type PeriodType, SUB_PERIODS} from "./periodTypes.ts";
import {buildYearList} from "./buildYearList.ts";
import {mergeContiguousRanges} from "./mergeContiguousRanges.ts";
import type {
    MultiPeriodPickerFieldValue,
    MultiPeriodPickerFormValues,
    MultiPeriodPickerRHFV4Props,
    PeriodRange,
    RawPeriodRange
} from "./types.ts";

// ─── Types ────────────────────────────────────────────────────────────────────


function calcRange(
    periodType: PeriodType,
    subPeriod: string,
    year: number,
    dateFormat: string,
): RawPeriodRange {
    const fmt = (d: Date) =>
        format(d, dateFormat.replace(/DD/g, "dd").replace(/YYYY/g, "yyyy"));

    if (periodType === "year") {
        return { year, subPeriod: "year",
            start: fmt(startOfYear(new Date(year, 0, 1))),
            end:   fmt(endOfYear(new Date(year, 0, 1))),
        };
    }
    if (periodType === "9months") {
        return { year, subPeriod: "9months",
            start: fmt(new Date(year, 0, 1)),
            end:   fmt(endOfMonth(new Date(year, 8, 1))),
        };
    }

    const option = SUB_PERIODS[periodType]?.find((o) => o.value === subPeriod);
    if (!option) return { year, subPeriod, start: "", end: "" };

    return {
        year,
        subPeriod,
        start: fmt(startOfMonth(new Date(year, option.startMonth, 1))),
        end:   fmt(endOfMonth(new Date(year, option.endMonth, 1))),
    };
}

export default function MultiPeriodPickerRHF_v_4({
                                                     startYear = 2015,
                                                     show9Months = false,
                                                     multiMonth = false,
                                                     multiQuarter = false,
                                                     multiSemester = false,
                                                     multiYear = false,
                                                     defaultValues,
                                                     dateFormat =  DATE_FORMAT,
                                                     onChange,
                                                     externalControl,
                                                     externalSetValue,
                                                     showValidationHint
                                                 }: MultiPeriodPickerRHFV4Props) {
    const getString = useString({ str });
    const displayDevtoolRHF = useFeaturePersistedFlagStore(
        (state) => state.flags["displayDevtoolRHF"] ?? false,
    );

    // Ref to track if we're setting the value to prevent infinite loops
    const isSettingValueRef = useRef(false);
    const prevPeriodTypeRef = useRef<PeriodType | undefined>(undefined);

    const YEARS = buildYearList(startYear);
    const currentYear = new Date().getFullYear();

    const PERIOD_TYPES = show9Months
        ? ALL_PERIOD_TYPES
        : ALL_PERIOD_TYPES.filter((p) => p.value !== "9months");

    // Use internal form if no external control provided
    const internalForm = useForm<MultiPeriodPickerFormValues>({
        defaultValues: {
            periodType: defaultValues?.periodType ?? "quarter",
            subPeriods: defaultValues?.subPeriods ?? ["q1"],
            years:      defaultValues?.years      ?? [currentYear],
        },
    });

    const finalControl: Control<MultiPeriodPickerFormValues> =
        externalControl ?? internalForm.control;

    const finalSetValue = useMemo(
        () =>
            externalSetValue ??
            ((name: string, value: MultiPeriodPickerFieldValue) => {
                if (name === "subPeriods") internalForm.setValue("subPeriods", value as string[]);
                if (name === "periodType") internalForm.setValue("periodType", value as PeriodType);
                if (name === "years")      internalForm.setValue("years", value as number[]);
            }),
        [externalSetValue, internalForm],
    );

    const watched = useWatch({ control: finalControl });
    const { periodType, subPeriods, years } = watched as MultiPeriodPickerFormValues;

    const subs = periodType ? SUB_PERIODS[periodType] : null;
    const hasSub = subs !== null;

    const isMultiSub =
        (periodType === "month"   && multiMonth)   ||
        (periodType === "quarter" && multiQuarter) ||
        (periodType === "half"    && multiSemester);

    // Reset subPeriods when periodType changes - FIXED: prevent infinite loop
    useEffect(() => {
        if (isSettingValueRef.current) return;
        if (prevPeriodTypeRef.current === periodType) return;

        isSettingValueRef.current = true;
        finalSetValue("subPeriods", []);
        setTimeout(() => {
            isSettingValueRef.current = false;
        }, 0);

        prevPeriodTypeRef.current = periodType;
    }, [periodType, finalSetValue]);

    // Auto-set periodType to "year" when a year is picked while no period type
    // is set yet. Lets the user get a year-filtered report without explicitly
    // selecting the "year" period type. Only fires when periodType is unset, so
    // it never overrides a deliberate month/quarter/half choice.
    useEffect(() => {
        if (isSettingValueRef.current) return;
        if (!(years?.length)) return;   // no year selected yet
        if (periodType) return;         // a period type is already chosen

        isSettingValueRef.current = true;
        finalSetValue("periodType", "year");
        setTimeout(() => {
            isSettingValueRef.current = false;
        }, 0);
    }, [years, periodType, finalSetValue]);

    // ── Build raw cross-product (year × subPeriod), sorted ──────────────────
    const rawRanges: RawPeriodRange[] = (() => {
        const sortedYears = [...(years ?? [])].sort((a, b) => a - b);

        if (!hasSub) {
            return sortedYears
                .map((y) => calcRange(periodType, "", y, dateFormat))
                .filter((r) => r.start);
        }

        const activeSubs = subPeriods ?? [];
        const orderedSubs = (SUB_PERIODS[periodType] ?? [])
            .map((s) => s.value)
            .filter((v) => activeSubs.includes(v));

        const result: RawPeriodRange[] = [];
        for (const y of sortedYears) {
            for (const sp of orderedSubs) {
                const r = calcRange(periodType, sp, y, dateFormat);
                if (r.start) result.push(r);
            }
        }
        return result;
    })();

    // ── Merge contiguous periods → final output ─────────────────────────
    const mergedRanges: PeriodRange[] = mergeContiguousRanges(rawRanges, dateFormat);
    const noSelection = years?.length === 0 || (hasSub && (subPeriods ?? []).length === 0);

    // FIXED: Use ref to track previous merged ranges to prevent infinite loops
    const prevMergedRangesRef = useRef<string>("");

    useEffect(() => {
        const mergedRangesString = JSON.stringify(mergedRanges);

        // Only trigger onChange if the merged ranges actually changed
        if (prevMergedRangesRef.current !== mergedRangesString) {
            prevMergedRangesRef.current = mergedRangesString;
            onChange?.(mergedRanges);

            if (externalSetValue && !isSettingValueRef.current) {
                isSettingValueRef.current = true;
                externalSetValue("periods", mergedRanges, { shouldDirty: false });
                externalSetValue("periodType", periodType, { shouldDirty: false }); // ← add this
                setTimeout(() => {
                    isSettingValueRef.current = false;
                }, 0);
            }
        }
    }, [mergedRanges, onChange, externalSetValue, periodType]);

    return (
        <Box>
            <Stack direction="row" spacing={2} alignItems="center" flexWrap="wrap">
                <Controller
                    name="periodType"
                    control={finalControl}
                    render={({ field }) => (
                        <FormControl size="small" sx={{ minWidth: 140 }}>
                            <InputLabel shrink={!!field.value}>   {/* ← add shrink so label floats only when a value exists */}
                                {getString("periodType")}
                            </InputLabel>
                            <Select
                                {...field}
                                value={field.value ?? ""}
                                label={getString("periodType")}
                                displayEmpty
                            >
                                {PERIOD_TYPES.map((p) => (
                                    <MenuItem key={p.value} value={p.value}>
                                        {getString(p.labelKey)}
                                    </MenuItem>
                                ))}
                            </Select>
                        </FormControl>
                    )}
                />

                {/* Sub-period */}
                {hasSub && (
                    <Controller
                        name="subPeriods"
                        control={finalControl}
                        render={({ field }) => (
                            <FormControl size="small" sx={{ minWidth: 150, maxWidth: 300 }}>
                                <InputLabel>{getString("period")}</InputLabel>
                                <SubPeriodSelect
                                    periodType={periodType}
                                    isMulti={isMultiSub}
                                    value={field.value || []}
                                    onChange={field.onChange}
                                    periodLabel={getString("period")}
                                    getString={getString}
                                />
                            </FormControl>
                        )}
                    />
                )}

                {/* Years — always multi-select */}
                <Controller
                    name="years"
                    control={finalControl}
                    render={({ field }) => (
                        <FormControl size="small" sx={{ minWidth: 160, maxWidth: 320 }}>
                            <InputLabel>{getString("yearLabel")}</InputLabel>
                            {multiYear ? (
                                <Select
                                    multiple
                                    value={field.value || []}
                                    variant={"outlined"}
                                    onChange={(e) => field.onChange(e.target.value as number[])}
                                    input={<OutlinedInput label={getString("yearLabel")} />}
                                    renderValue={(selected) =>
                                        (selected as number[])
                                            .slice()
                                            .sort((a, b) => a - b)
                                            .join(", ")
                                    }
                                    MenuProps={{ PaperProps: { style: { maxHeight: 260 } } }}
                                >
                                    {YEARS.map((y) => (
                                        <MenuItem key={y} value={y} dense>
                                            <Checkbox
                                                checked={(field.value || []).includes(y)}
                                                size="small"
                                                sx={{ py: 0 }}
                                            />
                                            <ListItemText primary={y.toString()} />
                                        </MenuItem>
                                    ))}
                                </Select>
                            ) : (
                                <Select
                                    value={field.value?.[0] ?? ""}
                                    variant={"outlined"}
                                    onChange={(e) => field.onChange([e.target.value as number])}
                                    label={getString("yearLabel")}
                                    MenuProps={{ PaperProps: { style: { maxHeight: 260 } } }}
                                >
                                    {YEARS.map((y) => (
                                        <MenuItem key={y} value={y}>
                                            {y}
                                        </MenuItem>
                                    ))}
                                </Select>
                            )}
                        </FormControl>
                    )}
                />
            </Stack>

            {noSelection && showValidationHint && (
                <Typography variant="body2" color="text.error" sx={{ mt: 1, fontStyle: "italic" }}>
                    {years?.length === 0 ? getString("selectAtLeastOneYear") : getString("selectAtLeastOnePeriod")}
                </Typography>
            )}

            {displayDevtoolRHF && import.meta.env.DEV && <DevTool control={finalControl} />}
        </Box>
    );
}