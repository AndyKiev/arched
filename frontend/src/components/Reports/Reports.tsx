
import { LocalizationProvider } from '@mui/x-date-pickers/LocalizationProvider';
import { AdapterDayjs } from '@mui/x-date-pickers/AdapterDayjs';
import 'dayjs/locale/uk';
import ScrollTop from "../ScrollTop.tsx";
import ReportsContainer from "./ReportsContainer.tsx";


export default function Reports() {
    return (
        <LocalizationProvider dateAdapter={AdapterDayjs} adapterLocale="uk">

            <ReportsContainer/>

            <ScrollTop
                position={{ bottom: 40, left: 40 }}
                fabProps={{
                    color: 'secondary',
                    size: 'large',
                    variant: 'extended',
                    children: 'Top'
                }}
            />
        </LocalizationProvider>
    );
}
