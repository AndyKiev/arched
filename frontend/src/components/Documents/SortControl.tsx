// SortControl.tsx
import { Box, FormControl, InputLabel, Select, MenuItem, ToggleButtonGroup, ToggleButton, IconButton, Tooltip } from '@mui/material';
import ArrowUpwardIcon from '@mui/icons-material/ArrowUpward';
import ArrowDownwardIcon from '@mui/icons-material/ArrowDownward';
import CloseIcon from '@mui/icons-material/Close';
import useString from '../../hooks/useString.ts';
import { str } from '../../strings/str.ts';
import React from "react";
import cfl from "../../utils/cfl.ts";

// ─── Types ────────────────────────────────────────────────────────────────────

export type SortOrder = 'asc' | 'desc';

/** Configuration for a single sortable field */
export interface SortFieldConfig {
    /** The field identifier used in API requests */
    value: string;
    /** i18n key passed to getString for the label */
    labelKey: string;
}

export interface SortState {
    sortBy: string;
    sortOrder: SortOrder;
}

// For backward compatibility with existing API types
// You can either keep this as a union type or just use string
export type SortField = string;

// ─── Props ────────────────────────────────────────────────────────────────────

interface SortControlProps {
    /** Current sort state */
    value: SortState;
    /** Callback when sort changes */
    onChange: (next: SortState) => void;
    /** Callback to reset sort (clears field, defaults to asc) */
    onReset: () => void;
    /** Available sort fields for this context (items or reports) */
    sortFields: SortFieldConfig[];
    /** Optional placeholder for the select label */
    sortByLabel?: string;
}

// ─── Component ─────────────────────────────────────────────────────────────────

export default function SortControl({
                                        value,
                                        onChange,
                                        onReset,
                                        sortFields,
                                        sortByLabel = 'sortBy'
                                    }: SortControlProps) {
    const getString = useString({ str });

    const hasField = value.sortBy !== '';

    const handleFieldChange = (field: string) => {
        onChange({ ...value, sortBy: field });
    };

    const handleOrderChange = (
        _: React.MouseEvent<HTMLElement>,
        newOrder: SortOrder | null,
    ) => {
        // ToggleButtonGroup returns null when the active button is clicked again — ignore
        if (newOrder !== null) {
            onChange({ ...value, sortOrder: newOrder });
        }
    };

    return (
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.75, width: '100%' }}>
            {/* Field selector */}
            <FormControl size="small" sx={{ flex: 1, minWidth: 0 }}>
                <InputLabel id="sort-field-label">
                    {getString(sortByLabel) || 'Sort by'}
                </InputLabel>
                <Select
                    labelId="sort-field-label"
                    variant="outlined"
                    value={value.sortBy}
                    label={getString(sortByLabel) || 'Sort by'}
                    onChange={(e) => handleFieldChange(e.target.value as string)}
                    displayEmpty
                >
                    {sortFields.map(({ value: fieldValue, labelKey }) => (
                        <MenuItem key={fieldValue} value={fieldValue}>
                            {cfl(getString(labelKey)) || fieldValue}
                        </MenuItem>
                    ))}
                </Select>
            </FormControl>

            {/* Asc / Desc toggle */}
            <ToggleButtonGroup
                value={value.sortOrder}
                exclusive
                onChange={handleOrderChange}
                disabled={!hasField}
                size="small"
                sx={{ flexShrink: 0 }}
            >
                <ToggleButton value="asc" aria-label={getString('asc') || 'Ascending'}>
                    <Tooltip title={getString('asc') || 'Ascending'}>
                        <ArrowUpwardIcon fontSize="small" />
                    </Tooltip>
                </ToggleButton>
                <ToggleButton value="desc" aria-label={getString('desc') || 'Descending'}>
                    <Tooltip title={getString('desc') || 'Descending'}>
                        <ArrowDownwardIcon fontSize="small" />
                    </Tooltip>
                </ToggleButton>
            </ToggleButtonGroup>

            {/* Reset button — only visible when a field is selected */}
            <Tooltip title={getString('resetSort') || 'Reset sort'}>
                <span> {/* span wrapper keeps Tooltip working when button is disabled */}
                    <IconButton
                        size="small"
                        onClick={onReset}
                        disabled={!hasField}
                        color="default"
                        sx={{ flexShrink: 0 }}
                    >
                        <CloseIcon fontSize="small" />
                    </IconButton>
                </span>
            </Tooltip>
        </Box>
    );
}