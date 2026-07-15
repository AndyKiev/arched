import str from "../../strings/str.ts";
import type {GetStringFn} from "../../types/getStringFn.ts";

export type PeriodType = "month" | "quarter" | "half" | "9months" | "year";

interface SubPeriodOption {
    value: string;
    labelKey: keyof typeof str;
    startMonth: number;
    endMonth: number;
}

export const ALL_PERIOD_TYPES: { value: PeriodType; labelKey: keyof typeof str }[] = [
    {value: "month", labelKey: "month"},
    {value: "quarter", labelKey: "quarter"},
    {value: "half", labelKey: "half"},
    {value: "9months", labelKey: "nineMonths"},
    {value: "year", labelKey: "year"},
];
export const PERIOD_TYPE_TO_API_CODE: Record<PeriodType, number> = {
    "month": 0,
    "quarter": 10,
    "half": 20,
    "9months": 25,
    "year": 30,
};
export const SUB_PERIODS: Record<PeriodType, SubPeriodOption[] | null> = {
    "month": [
        {value: "1", labelKey: "january", startMonth: 0, endMonth: 0},
        {value: "2", labelKey: "february", startMonth: 1, endMonth: 1},
        {value: "3", labelKey: "march", startMonth: 2, endMonth: 2},
        {value: "4", labelKey: "april", startMonth: 3, endMonth: 3},
        {value: "5", labelKey: "may", startMonth: 4, endMonth: 4},
        {value: "6", labelKey: "june", startMonth: 5, endMonth: 5},
        {value: "7", labelKey: "july", startMonth: 6, endMonth: 6},
        {value: "8", labelKey: "august", startMonth: 7, endMonth: 7},
        {value: "9", labelKey: "september", startMonth: 8, endMonth: 8},
        {value: "10", labelKey: "october", startMonth: 9, endMonth: 9},
        {value: "11", labelKey: "november", startMonth: 10, endMonth: 10},
        {value: "12", labelKey: "december", startMonth: 11, endMonth: 11},
    ],
    "quarter": [
        {value: "q1", labelKey: "q1", startMonth: 0, endMonth: 2},
        {value: "q2", labelKey: "q2", startMonth: 3, endMonth: 5},
        {value: "q3", labelKey: "q3", startMonth: 6, endMonth: 8},
        {value: "q4", labelKey: "q4", startMonth: 9, endMonth: 11},
    ],
    "half": [
        {value: "first", labelKey: "firstHalf", startMonth: 0, endMonth: 5},
        {value: "second", labelKey: "secondHalf", startMonth: 6, endMonth: 11},
    ],
    "9months": null,
    year: null,
};

export function getSubLabel(
    periodType: PeriodType,
    subPeriod: string,
    getString: GetStringFn,
): string {
    const opt = SUB_PERIODS[periodType]?.find((o) => o.value === subPeriod);
    return opt ? getString(opt.labelKey) : subPeriod;
}