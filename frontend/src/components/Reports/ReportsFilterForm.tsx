// ReportsFilterForm.tsx

import { Box, Paper, Typography, Divider } from '@mui/material';
import { FormProvider } from 'react-hook-form';
import 'dayjs/locale/uk';
import useString from '../../hooks/useString.ts';
import { str } from '../../strings/str.ts';
import cfl from '../../utils/cfl.ts';
// import GetLegalEntitiesNew from '../GetLegalEntitiesNew.tsx';
import { useAuthStore } from '../../stores/auth-store.ts';
// import DocumentNameField from '../DocumentNameField.tsx';
// import DocumentNumberField from '../DocumentNumberField.tsx';
// import DirectionSelect from '../DirectionSelect.tsx';
// import UploadToProviderDatePicker from '../UploadToProviderDatePicker.tsx';
// import DocumentDateRange from '../DocumentDateRange.tsx';
// import AuchanLegalEntitySelect from '../AuchanLegalEntity.tsx';
// import { DocTypeSelect } from '../DocTypeSelect.tsx';
import { SourceSelect } from '../SourceSelect.tsx';
import { ReportNameSelect } from "./ReportNameSelect.tsx";

import type { ReportFilterFormValues, ReportOptionalFilterFormValues } from "./reports.types.ts";
import { ReportCodeSelect } from "./ReportCodeSelect.tsx";
import MultiPeriodPickerRHF_v_4 from "../MultiPeriod/MultiPeriodPickerRHF_v_4.tsx";
import SortControl, {type SortFieldConfig, type SortState} from "../Documents/SortControl.tsx";
import type {PeriodRange} from "../MultiPeriod/types.ts";
import AuchanLegalEntityUserSelect from "../AuchanLegalEntityUser.tsx";



const reportSortFields: SortFieldConfig[] = [
    { value: 'report_name', labelKey: 'name' },
    { value: 'report_code', labelKey: 'reportCode' },
    { value: 'legal_entity_reg_number', labelKey: 'legalEntityRegNumber' },
    { value: 'date_created', labelKey: 'uploadToProviderDateTime' },
    { value: 'report_date', labelKey: 'dateAccept' },
    { value: 'report_year', labelKey: 'reportYear' },
    { value: 'period_type', labelKey: 'periodType' },
];

interface ReportsFilterFormProps {
    methods: any;
    onSubmit: (data: ReportFilterFormValues) => void;
    setPeriods: (periods: PeriodRange[]) => void;
    filters: ReportOptionalFilterFormValues;
    sort: SortState;
    onSortChange: (next: SortState) => void;
    onSortReset: () => void;
}
export default function ReportsFilterForm({
                                              methods,
                                              onSubmit,
                                              setPeriods,
                                              filters,
                                              sort,
                                              onSortChange,
                                              onSortReset,
                                          }: ReportsFilterFormProps) {
    const getString = useString({ str: str });
    // const { handleSubmit, control, setValue, formState: { values, isSubmitted } } = methods;
    const { handleSubmit, control, setValue, formState: {  isSubmitted } } = methods;
    const { user } = useAuthStore();
    const isAdmin = user?.group.includes('admin');

    // console.log("formState", values)

    return (
        <Paper elevation={2} sx={{ p: 1.5, mb: 1 }} className="w-full">
            <FormProvider {...methods}>
                <Box component="form" onSubmit={handleSubmit(onSubmit)} noValidate id="reports-filter-form">

                    {/* First Row - Responsive layout */}
                    <div className="grid grid-cols-1 md:grid-cols-12 gap-3 mb-3">
                        <div className="md:col-span-4">
                            {/*<AuchanLegalEntitySelect control={control} width="100%"/>*/}
                            <AuchanLegalEntityUserSelect control={control} width="100%"/>
                        </div>

                        <div className="md:col-span-3">
                            <SortControl
                                value={sort}
                                onChange={onSortChange}
                                onReset={onSortReset}
                                sortFields={reportSortFields}
                            />
                        </div>
                        <div className="md:col-span-4">
                            <SourceSelect
                                control={control}
                                essenceName={"report_sources"}
                                width="100%"
                                filterByIds={[3]}
                            />
                        </div>
                        {/*<Box sx={{ flex: 1, minWidth: 0 }}>*/}

                        {/*</Box>*/}
                        <div className="md:col-span-5">
                            <MultiPeriodPickerRHF_v_4
                                multiSemester
                                multiQuarter
                                multiMonth
                                show9Months
                                startYear={2015}
                                onChange={setPeriods}
                                externalControl={control}
                                externalSetValue={setValue}
                                showValidationHint={isSubmitted}  // ← add this
                            />
                        </div>
                    </div>

                    {/* Second Row - Responsive layout */}
                    <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
                        <div className="md:col-span-7">
                            <ReportNameSelect control={control}/>
                        </div>
                        <div className="md:col-span-5">
                            <ReportCodeSelect control={control}/>
                        </div>
                    </div>

                </Box>
            </FormProvider>

            {Object.keys(filters).length > 0 && isAdmin && (
                <>
                    <Divider sx={{my: 2}}/>
                    <Typography variant="body2" color="text.secondary">
                        {cfl(getString('activeFilters'))}: {JSON.stringify(filters, null, 2)}
                    </Typography>
                </>
            )}
        </Paper>
    );
}