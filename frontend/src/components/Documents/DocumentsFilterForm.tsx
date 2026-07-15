// DocumentsFilterForm.tsx
import {Box, Paper, Typography, Divider, IconButton} from '@mui/material';
import { FormProvider } from 'react-hook-form';
import ArrowBackIosNewIcon from '@mui/icons-material/ArrowBackIosNew';
import ArrowForwardIosIcon from '@mui/icons-material/ArrowForwardIos';
import 'dayjs/locale/uk';
import useString from "../../hooks/useString.ts";
import { str } from "../../strings/str.ts";
import cfl from "../../utils/cfl.ts";
import GetLegalEntitiesNew from "../GetLegalEntitiesNew.tsx";
import {SourceSelect} from "../SourceSelect.tsx";
import {useAuthStore} from "../../stores/auth-store.ts";
import DocumentNameField from "../DocumentNameField.tsx";
import DocumentNumberField from "../DocumentNumberField.tsx";
import DirectionSelect from "../DirectionSelect.tsx";
import AmountOrRangeInput from "../AmountOrRangeInput.tsx";
import UploadToProviderDatePicker from "../UploadToProviderDatePicker.tsx";
import DocumentDateRange from "../DocumentDateRange.tsx";
import GetSuppliersByLegalEntities from "../GetSuppliersByLegalEntities.tsx";
import type {FilterFormValues_v_3, OptionalDocsFilterFormValues} from "./documents.types_v_3.ts";
// import AuchanLegalEntitySelect from "../AuchanLegalEntity.tsx";
import {DocTypeSelectFiltered} from "../DocTypeSelectFiltered.tsx";
import { useState } from 'react';
import type { UseFormReturn } from 'react-hook-form';
import SortControl, { type SortState, type SortFieldConfig } from './SortControl';
import SitesSelect from './SitesSelect.tsx';
import AuchanLegalEntityUserSelect from "../AuchanLegalEntityUser.tsx";

const documentSortFields: SortFieldConfig[] = [
    { value: 'doc_name', labelKey: 'docName' },
    { value: 'doc_date', labelKey: 'documentDate' },
    { value: 'doc_number', labelKey: 'documentNumber' },
    { value: 'legal_entity_reg_number', labelKey: 'regNumber' },
    { value: 'legal_entities_text', labelKey: 'legalEntityName' },
    { value: 'doc_type_name', labelKey: 'type' },
    { value: 'date_created', labelKey: 'uploadToProviderDateTime' },
    { value: 'doc_source_name', labelKey: 'source' },
    { value: 'doc_amount', labelKey: 'documentAmount' },
];

interface DocumentsFilterFormProps_v_5 {
    methods: UseFormReturn<FilterFormValues_v_3>;
    onSubmit: (data: FilterFormValues_v_3) => void;
    filters: OptionalDocsFilterFormValues;
    sort: SortState;
    onSortChange: (next: SortState) => void;
    onSortReset: () => void;
}

export default function DocumentsFilterForm({
                                                methods,
                                                onSubmit,
                                                filters,
                                                sort,
                                                onSortChange,
                                                onSortReset,
                                            }: DocumentsFilterFormProps_v_5) {
    const getString = useString({ str });
    const { handleSubmit, control, formState: { errors } } = methods;
    const { user } = useAuthStore();
    const isAdmin = user?.group.includes('admin');

    // State for carousel
    const [currentFilterIndex, setCurrentFilterIndex] = useState(0);


    // Define the two filter components
    const filterComponents = [
        {
            label: cfl(getString('legalEntitiesFull')) || 'Legal Entities',
            component: (
                <GetLegalEntitiesNew
                    name="legal_entity_id"
                    label="legalEntities"
                    multiple={true}
                    width="100%"
                    autoSelect = 'selectOne'
                />
            )
        },
        {
            label: cfl(getString('suppliers')) || 'Suppliers',
            component: (
                <GetSuppliersByLegalEntities
                    name="supplier_id"
                    label="suppliersLabel"
                    multiple={true}
                    width="100%"
                    rules={{}}
                    autoSelect = 'selectOne'
                />
            )
        }
    ];

    const totalFilters = filterComponents.length;

    const handlePrevFilter = () => {
        setCurrentFilterIndex(prev => Math.max(0, prev - 1));
    };

    const handleNextFilter = () => {
        setCurrentFilterIndex(prev => Math.min(totalFilters - 1, prev + 1));
    };

    return (
        <Paper elevation={1} sx={{ p: 1.5, mb: 0 }} className="w-full">
            <FormProvider {...methods}>
                <Box component="form" onSubmit={handleSubmit(onSubmit)} noValidate id="documents-filter-form">
                    {/* Main Two-Column Layout */}
                    <div className="grid grid-cols-1 md:grid-cols-12 gap-6 mb-3">
                        {/* Left Column */}
                        <div className="md:col-span-6 space-y-3">

                            {/* Auchan legal entity + Sort — side by side, each 50% */}
                            {/*<Box sx={{display: 'flex', gap: 1.5, alignItems: 'flex-start'}}>*/}
                            {/*<Box sx={{flex: 1, minWidth: 0}}>*/}
                            <div className="md:col-span-3">
                                {/*<AuchanLegalEntitySelect control={control} width="100%"/>*/}
                                <AuchanLegalEntityUserSelect control={control} width="100%"/>
                            </div>
                            {/*</Box>*/}
                            {/*<Box sx={{ flex: 1, minWidth: 0 }}>*/}
                            <div className="md:col-span-3">
                                <SortControl
                                    value={sort}
                                    onChange={onSortChange}
                                    onReset={onSortReset}
                                    sortFields={documentSortFields}
                                />
                            </div>
                            {/*</Box>*/}
                            {/*</Box>*/}

                            {/* Carousel for Legal Entities / Suppliers */}
                            <Box sx={{
                                border: '1px solid',
                                borderColor: 'divider',
                                borderRadius: 1,
                                p: 2,
                                pt: 1
                            }}>
                                {/* Header with navigation */}
                                <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mb: 1 }}>
                                    <IconButton
                                        onClick={handlePrevFilter}
                                        disabled={currentFilterIndex === 0}
                                        size="small"
                                        color="primary"
                                    >
                                        <ArrowBackIosNewIcon fontSize="small" />
                                    </IconButton>

                                    <Typography variant="subtitle2" sx={{ textAlign: 'center' }}>
                                        {filterComponents[currentFilterIndex].label}
                                    </Typography>

                                    <IconButton
                                        onClick={handleNextFilter}
                                        disabled={currentFilterIndex === totalFilters - 1}
                                        size="small"
                                        color="primary"
                                    >
                                        <ArrowForwardIosIcon fontSize="small" />
                                    </IconButton>
                                </Box>

                                {/* Active filter component */}
                                <Box sx={{ minHeight: '80px' }}>
                                    {filterComponents[currentFilterIndex].component}
                                </Box>

                                {/* Dot indicators */}
                                <Box sx={{ display: 'flex', justifyContent: 'center', gap: 0.5, mt: 1 }}>
                                    {filterComponents.map((_, idx) => (
                                        <Box
                                            key={idx}
                                            onClick={() => setCurrentFilterIndex(idx)}
                                            sx={{
                                                width: 8,
                                                height: 8,
                                                borderRadius: '50%',
                                                cursor: 'pointer',
                                                backgroundColor: idx === currentFilterIndex ? 'primary.main' : 'action.disabled',
                                                transition: 'background-color 0.2s',
                                                '&:hover': { backgroundColor: 'primary.light' },
                                            }}
                                        />
                                    ))}
                                </Box>
                            </Box>
                        </div>

                        {/* Right Column */}
                        <div className="md:col-span-6 space-y-3">
                            {/* Document Source and Type */}
                            <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
                                <div className="md:col-span-6">
                                    <SourceSelect control={control} essenceName={"doc_sources"} />
                                </div>
                                <div className="md:col-span-6">
                                    <DocTypeSelectFiltered
                                        control={control}
                                        mode='multiple'
                                    />
                                </div>
                            </div>

                            <UploadToProviderDatePicker />
                            <DocumentDateRange
                                control={control}
                                errors={errors}
                                startName="date_from"
                                endName="date_to"
                            />

                            {/* Document Name, Number and Direction */}
                            <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
                                <div className="md:col-span-6">
                                    <DocumentNameField
                                        control={control}
                                        errors={errors}
                                    />
                                </div>
                                <div className="md:col-span-3">
                                    <DocumentNumberField
                                        control={control}
                                        errors={errors}
                                        name={"doc_number"}
                                    />
                                </div>
                                <div className="md:col-span-3">
                                    <DirectionSelect
                                        control={control}
                                        errors={errors}
                                        hideAllOption={true}
                                    />
                                </div>
                            </div>

                            <AmountOrRangeInput
                                control={control}
                                errors={errors}
                            />

                            {/* ── Sites Select (enabled only when Source + Auchan LE are selected) ── */}
                            <SitesSelect control={control} multiple={true}/>
                        </div>
                    </div>
                </Box>
            </FormProvider>

            {Object.keys(filters).length > 0 && isAdmin && (
                <>
                    <Divider sx={{ my: 0.5 }} />
                    <Typography variant="body2" color="text.secondary">
                        {cfl(getString('activeFilters'))}: {JSON.stringify(filters, null, 2)}
                    </Typography>
                </>
            )}
        </Paper>
    );
}