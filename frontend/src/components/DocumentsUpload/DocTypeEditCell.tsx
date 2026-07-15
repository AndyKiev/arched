import { type GridRenderEditCellParams, useGridApiContext } from "@mui/x-data-grid";
import { MenuItem, Select, type SelectChangeEvent } from "@mui/material";
import { useCallback } from "react";

/** Inline select cell for doc_type_id.
 *
 *  Design decisions:
 *  - Selecting "— не обрано —" clears the value and closes the cell (no forced selection).
 *  - Clicking outside the Select (onClose without a value change) also closes the cell,
 *    preserving whatever value was there before.  Validation happens only at upload-submit time.
 */
function DocTypeEditCell({
    id,
    field,
    value,
    types,
}: GridRenderEditCellParams & { types: Array<{ id: string | number; name: string }> }) {
    const apiRef = useGridApiContext();

    const commit = useCallback(
        (newValue: string) => {
            // Store empty string as undefined so the "no value" display works correctly
            apiRef.current.setEditCellValue({ id, field, value: newValue || undefined });
            // Always stop edit mode – whether user picked a value or cleared it
            apiRef.current.stopCellEditMode({ id, field });
        },
        [apiRef, id, field]
    );

    const handleChange = (e: SelectChangeEvent<string>) => {
        commit(e.target.value);
    };

    // Called when the dropdown closes for ANY reason (click-away, Escape, selection).
    // If nothing was committed yet (e.g. pure click-away without choosing), just close.
    const handleClose = () => {
        // stopCellEditMode is idempotent – safe to call even if commit() already did it.
        apiRef.current.stopCellEditMode({ id, field });
    };

    return (
        <Select
            value={value ?? ''}
            variant="outlined"
            onChange={handleChange}
            onClose={handleClose}
            autoFocus
            open
            size="small"
            fullWidth
            sx={{ height: '100%' }}
        >
            <MenuItem value="">
                <em>— не обрано —</em>
            </MenuItem>
            {types.map((t) => (
                <MenuItem key={t.id} value={String(t.id)}>
                    {t.name}
                </MenuItem>
            ))}
        </Select>
    );
}

export default DocTypeEditCell;
