// documentsFilterUtils.ts
import type { OptionalDocsFilterFormValues } from "./documents.types_v_3.ts";

// Define filter groups
interface FilterGroup {
    fields: string[];
    countAs: number;
    displayKey?: string;
}

const FILTER_GROUPS: Record<string, FilterGroup> = {
    date: {
        fields: ['date_from', 'date_to'],
        countAs: 1,
        displayKey: 'date'
    },
    date_created: {
        fields: ['date_created_from', 'date_created_to'],
        countAs: 1,
        displayKey: 'uploadDate'
    },
    amount: {
        fields: ['amount', 'amount_from', 'amount_to'],
        countAs: 1,
        displayKey: 'amount'
    }
};

/**
 * Count active filters, grouping related fields together
 */
export const countActiveFilters = (filters: OptionalDocsFilterFormValues): number => {
    const filterCopy = { ...filters };
    let count = 0;

    // Handle grouped filters first
    Object.keys(FILTER_GROUPS).forEach(groupKey => {
        const group = FILTER_GROUPS[groupKey];
        let hasGroupValue = false;

        group.fields.forEach(field => {
            const value = filterCopy[field as keyof OptionalDocsFilterFormValues];
            if (value !== undefined && value !== null && value !== '') {
                hasGroupValue = true;
            }
            // Mark as processed
            delete filterCopy[field as keyof OptionalDocsFilterFormValues];
        });

        if (hasGroupValue) {
            count += group.countAs;
        }
    });

    // Handle remaining individual filters
    Object.keys(filterCopy).forEach(key => {
        const value = filterCopy[key as keyof OptionalDocsFilterFormValues];

        if (value === undefined || value === null || value === '') {
            return;
        }

        if (Array.isArray(value)) {
            if (value.length > 0) {
                count += 1;
            }
        } else {
            count += 1;
        }
    });

    return count;
};
