import type {PeriodType} from "./periodTypes.ts";
import type {Control} from "react-hook-form";


export interface MultiPeriodPickerFormValues {
    periodType: PeriodType;
    subPeriods: string[];
    years: number[];
}

/** Internal full range — includes subPeriod for sorting/merging logic */
export interface RawPeriodRange {
    start: string;
    end: string;
    year: number;
    subPeriod: string;
}

/** Public output — no subPeriod, contiguous ranges are merged */
export interface PeriodRange {
    start: string;
    end: string;
    // year: number;
}

export type MultiPeriodPickerFieldValue = PeriodType | string[] | number[] | PeriodRange[];


export interface MultiPeriodPickerRHFV4Props {
    /** First year shown in the year list. @default 2020 */
    startYear?: number;
    /** Include "9 months" as a selectable period type. @default false */
    show9Months?: boolean;
    /** Allow selecting multiple months at once. @default false */
    multiMonth?: boolean;
    /** Allow selecting multiple quarters (Q1–Q4) at once. @default false */
    multiQuarter?: boolean;
    /** Allow selecting multiple halves / semesters (H1, H2) at once. @default false */
    multiSemester?: boolean;
    /** Allow selecting multiple years at once. @default false */
    multiYear?: boolean;
    defaultValues?: Partial<MultiPeriodPickerFormValues>;
    dateFormat?: string;
    onChange?: (ranges: PeriodRange[]) => void;
    /** External control from parent form for integration */
    externalControl?: Control<MultiPeriodPickerFormValues>;
    /** External setValue from parent form */
    externalSetValue?: (name: string, value: MultiPeriodPickerFieldValue, options?: { shouldDirty?: boolean }) => void;
    showValidationHint?: boolean; // ← add this
}