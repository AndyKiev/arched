// import CustomDateOrDateRangePickerRHF_v_2 from "./CustomDateOrDateRangePickerRHF_v_2.tsx";
import cfl from "../utils/cfl.ts";
import useString from "../hooks/useString.ts";
import {str} from "../strings/str.ts";
import CustomDateOrDateRangePickerRHF from "./CustomDateOrDateRangePickerRHF.tsx";

export default function UploadToProviderDatePicker() {
    const getString = useString({ str });
    return (
        <CustomDateOrDateRangePickerRHF
            header={cfl(getString('uploadToProviderDateTime'))}
            startName="date_created_from"
            endName="date_created_to"
            startLabel={cfl(getString('dateFrom'))}
            endLabel={cfl(getString('dateTo'))}
            singleDateLabel={cfl(getString('uploadToProviderDateTime'))}
            width="100%"
            size="small"
            gap={0}
            defaultIsRangeMode={true}
            showSwitch={true}
            showValidation={true}
            className="w-full"
            sx={{
                '& .MuiInputBase-root': {
                    borderRadius: '8px',
                }
            }}
        />
    )
}