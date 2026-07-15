// AmountEditCell.tsx
import { type GridRenderEditCellParams, useGridApiContext } from "@mui/x-data-grid";
import { InputBase } from "@mui/material";

/**
 * Inline number input cell for the optional "amount" column.
 * - Enter / Tab  → commit and exit
 * - Escape       → discard and exit
 * - Blur         → commit and exit
 */
function AmountEditCell({ id, field, value }: GridRenderEditCellParams) {
    const apiRef = useGridApiContext();

    const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const raw = e.target.value;
        const parsed = raw === '' ? undefined : Number(raw);
        apiRef.current.setEditCellValue({ id, field, value: parsed });
    };

    const handleBlur = () => {
        apiRef.current.stopCellEditMode({ id, field });
    };

    const handleKeyDown = (e: React.KeyboardEvent) => {
        if (e.key === 'Enter' || e.key === 'Tab') {
            e.preventDefault();
            apiRef.current.stopCellEditMode({ id, field });
        }
        if (e.key === 'Escape') {
            apiRef.current.stopCellEditMode({ id, field, ignoreModifications: true });
        }
    };

    return (
        <InputBase
            autoFocus
            type="number"
            defaultValue={value !== undefined ? String(value) : ''}
            inputProps={{ min: 0, step: 0.01 }}
            sx={{ px: 1, width: '100%', height: '100%', fontSize: 'inherit' }}
            onChange={handleChange}
            onBlur={handleBlur}
            onKeyDown={handleKeyDown}
        />
    );
}

export default AmountEditCell;
