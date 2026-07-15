
import { LocalizationProvider } from '@mui/x-date-pickers/LocalizationProvider';
import { AdapterDayjs } from '@mui/x-date-pickers/AdapterDayjs';
import 'dayjs/locale/uk';
import DocumentsContainer from "./DocumentsContainer.tsx";
import ScrollTop from "../ScrollTop.tsx";

export default function Documents() {
    return (
        <LocalizationProvider dateAdapter={AdapterDayjs} adapterLocale="uk">
            <DocumentsContainer/>
            <ScrollTop
                position={{ bottom: 40, left: 40 }}
                fabProps={{
                    color: 'primary',
                    // size: 'large',
                    variant: 'extended',
                    children: 'Top'
                }}
            />
        </LocalizationProvider>
    );
}
