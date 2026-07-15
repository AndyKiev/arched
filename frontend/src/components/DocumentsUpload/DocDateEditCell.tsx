import {type GridRenderEditCellParams, useGridApiContext} from "@mui/x-data-grid";
import dayjs from "dayjs";
import {LocalizationProvider} from "@mui/x-date-pickers/LocalizationProvider";
import {AdapterDayjs} from "@mui/x-date-pickers/AdapterDayjs";
import {DatePicker} from "@mui/x-date-pickers/DatePicker";
import {DATE_FORMAT} from "../../utils/enum.ts";

/** Inline date picker cell for doc_date */
function DocDateEditCell({ id, field, value }: GridRenderEditCellParams) {
    const apiRef = useGridApiContext();

    // doc_date is stored as "DD.MM.YYYY" ISO string; parse with dayjs
    // const dateValue = value ? dayjs(value as string, DATE_FORMAT) : null;
    const dateValue = value ? dayjs(value as string, DATE_FORMAT, true) : null;
//                                                              ^^^^ strict mode
    return (
        <LocalizationProvider dateAdapter={AdapterDayjs}>
            <DatePicker
                value={dateValue}
                onChange={(newValue) => {
                    if (!newValue) {
                        apiRef.current.setEditCellValue({ id, field, value: undefined });
                        return;
                    }
                    const d = dayjs(newValue);
                    if (!d.isValid()) return;

                    const formatted = d.format(DATE_FORMAT);
                    apiRef.current.setEditCellValue({ id, field, value: formatted });
                    // ← no stopCellEditMode here
                }}
                format={DATE_FORMAT}
                slotProps={{
                    textField: {
                        size: 'small',
                        autoFocus: true,
                        sx: { width: '100%', height: '100%' },
                    },
                    popper: { placement: 'bottom-start' },
                }}
            />
        </LocalizationProvider>
    );
}
export default DocDateEditCell