import {addDays, parse} from "date-fns";

import type {PeriodRange, RawPeriodRange} from "./types.ts";

/**
 * Merges an array of raw (sorted) period ranges into contiguous blocks.
 */
export function mergeContiguousRanges(
    rawRanges: RawPeriodRange[],
    parseDateFormat: string,
): PeriodRange[] {
    if (rawRanges.length === 0) return [];

    // Normalise date format for date-fns parse (DD→dd, YYYY→yyyy)
    const dfnsFmt = parseDateFormat.replace(/DD/g, "dd").replace(/YYYY/g, "yyyy");
    const parseDate = (s: string) => parse(s, dfnsFmt, new Date());

    const merged: PeriodRange[] = [];
    let current: PeriodRange = {
        // year: rawRanges[0].year,  // ← Remove this line
        start: rawRanges[0].start,
        end: rawRanges[0].end,
    };

    for (let i = 1; i < rawRanges.length; i++) {
        const next = rawRanges[i];
        const currentEnd = parseDate(current.end);
        const nextStart = parseDate(next.start);

        // Contiguous if next starts exactly one day after current ends
        if (addDays(currentEnd, 1).getTime() === nextStart.getTime()) {
            // Extend current block — keep original start & end
            current = {...current, end: next.end};
        } else {
            merged.push(current);
            current = {
                // year: next.year,  // ← Remove this line
                start: next.start,
                end: next.end
            };
        }
    }

    merged.push(current);
    return merged;
}