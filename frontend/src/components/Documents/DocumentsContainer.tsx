// DocumentsContainer.tsx
import React, { useState, useCallback, useMemo, useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useQuery } from '@tanstack/react-query';
import TableViewIcon from '@mui/icons-material/TableView';
import {
    Box,
    Accordion,
    AccordionSummary,
    AccordionDetails,
    Typography,
    Button,
    CircularProgress,
    Backdrop,
} from '@mui/material';
import ExpandMoreIcon from '@mui/icons-material/ExpandMore';
import { DevTool } from '@hookform/devtools';

import { documentsApi, type GetDocumentsParams } from "./documentsApi.ts";
import DocumentsFilterForm from "./DocumentsFilterForm.tsx";
import cfl from "../../utils/cfl.ts";
import useString from "../../hooks/useString.ts";
import { str } from "../../strings/str.ts";
import { countActiveFilters } from "./documentsFilterUtils.ts";
import ClearIcon from "@mui/icons-material/Clear";
import SearchIcon from "@mui/icons-material/Search";
import type { OptionalDocsFilterFormValues } from "./documents.types_v_3.ts";
import { type DocumentItem, type FilterFormValues_v_3, createDocsFilterSchema } from "./documents.types_v_3.ts";
import { useFeaturePersistedFlagStore } from "../../stores/feature-persisted-flag-store.ts";
import DocumentsDataGrid_v_5 from "./DocumentsDataGrid_v_5.tsx";
import { type SortState } from './SortControl.tsx';
import DocumentSelectionActions from "./DocumentSelectionActions.tsx";
import {useDebouncedValue} from "../../hooks/useDebouncedValue.ts";
import { useSidebarModeStore } from '../../stores/sidebar-mode-store.ts';

// ─── Types ────────────────────────────────────────────────────────────────────

export interface DocumentsResponse {
    total: number;
    page: number;
    size: number;
    total_pages: number;
    items: DocumentItem[];
}

export interface PaginationModel {
    page: number;       // 0-based (MUI DataGrid convention)
    pageSize: number;
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

const toStringArray = (val: unknown): string[] | undefined => {
    if (!val) return undefined;
    const arr = Array.isArray(val) ? val : [String(val)];
    const filtered = arr.map(String).filter(Boolean);
    return filtered.length ? filtered : undefined;
};

const DEFAULT_SORT: SortState = { sortBy: '', sortOrder: 'asc' };

/** Shared default values — used by useForm and handleReset. */
const DEFAULT_FORM_VALUES: FilterFormValues_v_3 = {
    name: '',
    doc_number: '',
    direction: '',
    doc_source_id: null,
    doc_type_id: [],
    auchan_legal_entity_id: '',
    legal_entity_id: [],
    supplier_id: [],
    site_id: [],
    amount: undefined,
    amount_from: undefined,
    amount_to: undefined,
    date_created_from: undefined,
    date_created_to: undefined,
    date_from: undefined,
    date_to: undefined,
};

/**
 * Transforms raw form values into clean OptionalDocsFilterFormValues.
 */
const buildApiParams = (values: FilterFormValues_v_3): OptionalDocsFilterFormValues => {
    const p: OptionalDocsFilterFormValues = {};

    if (values.name)        p.name        = values.name;
    if (values.doc_number)  p.doc_number  = values.doc_number;
    if (values.direction)   p.direction   = values.direction;

    if (values.date_from)         p.date_from         = values.date_from         || undefined;
    if (values.date_to)           p.date_to           = values.date_to           || undefined;
    if (values.date_created_from) p.date_created_from = values.date_created_from || undefined;
    if (values.date_created_to)   p.date_created_to   = values.date_created_to   || undefined;

    if (values.doc_source_id?.length) p.doc_source_id = toStringArray(values.doc_source_id);
    if (values.doc_type_id?.length)   p.doc_type_id   = toStringArray(values.doc_type_id);

    if (values.auchan_legal_entity_id !== undefined && values.auchan_legal_entity_id !== '') {
        p.auchan_legal_entity_id = values.auchan_legal_entity_id;
    }

    if (values.legal_entity_id?.length) p.legal_entity_id = values.legal_entity_id;
    if (values.supplier_id?.length)    p.supplier_id    = values.supplier_id;
    if (values.site_id?.length)        p.site_id        = values.site_id;  // ← ADD THIS
    if (values.amount      != null) p.amount      = Math.round(values.amount      * 100);
    if (values.amount_from != null) p.amount_from = Math.round(values.amount_from * 100);
    if (values.amount_to   != null) p.amount_to   = Math.round(values.amount_to   * 100);
    return p;
};

/**
 * Converts committed OptionalDocsFilterFormValues + sort state → GetDocumentsParams.
 */
const toQueryParams = (
    filters: OptionalDocsFilterFormValues,
    pagination: PaginationModel,
    sort: SortState,
): GetDocumentsParams => {
    const p: GetDocumentsParams = {
        page: pagination.page + 1,
        size: pagination.pageSize,
    };

    if (filters.name)              p.name              = filters.name;
    if (filters.doc_number)        p.doc_number        = filters.doc_number;
    if (filters.direction)         p.direction         = filters.direction;
    if (filters.date_from)         p.date_from         = filters.date_from;
    if (filters.date_to)           p.date_to           = filters.date_to;
    if (filters.date_created_from) p.date_created_from = filters.date_created_from;
    if (filters.date_created_to)   p.date_created_to   = filters.date_created_to;

    if (filters.doc_source_id?.length) {
        p.doc_source_id = (filters.doc_source_id as (string | number)[]).map(String).join(',');
    }
    if (filters.doc_type_id?.length) {
        p.doc_type_id = (filters.doc_type_id as string[]).join(',');
    }
    if (filters.auchan_legal_entity_id !== undefined && filters.auchan_legal_entity_id !== '') {
        p.auchan_legal_entity_id = String(filters.auchan_legal_entity_id);
    }

    if (filters.legal_entity_id?.length) p.legal_entity_id = filters.legal_entity_id;
    if (filters.supplier_id?.length)    p.supplier_id     = filters.supplier_id;
    if (filters.site_id?.length)        p.site_id         = filters.site_id;
    if (filters.doc_group_id != null)   p.doc_group_id    = filters.doc_group_id;
    if (filters.amount      != null) p.amount      = filters.amount;
    if (filters.amount_from != null) p.amount_from = filters.amount_from;
    if (filters.amount_to   != null) p.amount_to   = filters.amount_to;

    // Sort — only include when a field is actually selected
    if (sort.sortBy) {
        p.sort_by    = sort.sortBy;
        p.sort_order = sort.sortOrder;
    }

    console.log("p", p)

    return p;
};

// ─── Main component ───────────────────────────────────────────────────────────

export default function DocumentsContainer() {
    const [filters, setFilters]= useState<OptionalDocsFilterFormValues>({});
    const [sort, setSort]= useState<SortState>(DEFAULT_SORT);
    const debouncedSort = useDebouncedValue(sort, 300);
    const [selectedRows, setSelectedRows]   = useState<number[]>([]);
    const [formExpanded, setFormExpanded]   = useState(true);
    const [reportLoading, setReportLoading] = useState(false);
    const [paginationModel, setPaginationModel] = useState<PaginationModel>({
        page: 0,
        pageSize: 10,
    });

    const displayDevtoolRHF = useFeaturePersistedFlagStore(
        (state) => state.flags['displayDevtoolRHF'] ?? false,
    );
    const getString = useString({ str });
    // Live selection from the sidebar — snapshotted into `filters` on Search.
    const selectedDocGroupId = useSidebarModeStore((s) => s.selectedDocGroupId);

    const FilterSchema_v_3 = useMemo(
        () => createDocsFilterSchema(getString),
        [getString],
    );

    const methods = useForm<FilterFormValues_v_3>({
        resolver: zodResolver(FilterSchema_v_3),
        defaultValues: DEFAULT_FORM_VALUES,
    });

    const { formState: { isSubmitting } } = methods;

    // ── API params (memoised) ────────────────────────────────────────────────

    // const queryParams = useMemo(
    //     () => toQueryParams(filters, paginationModel, sort),
    //     [filters, paginationModel, sort],
    // );
    const queryParams = useMemo(
        () => toQueryParams(filters, paginationModel, debouncedSort),
        [filters, paginationModel, debouncedSort],
    );

    // ── Documents query ──────────────────────────────────────────────────────

    const {
        data: docsData,
        isLoading: docsLoading,
        error,
        isSuccess,
    } = useQuery<DocumentsResponse>({
        queryKey: ['documents', queryParams],
        queryFn: () => documentsApi.getDocuments(queryParams),
        enabled: Object.keys(filters).length > 0,
        staleTime: 5 * 60 * 1000,
        gcTime: 10 * 60 * 1000,
        placeholderData: (prev) => prev,
    });

    // Auto-collapse filter accordion after successful search
    useEffect(() => {
        if (isSuccess && Object.keys(filters).length > 0) {
            setFormExpanded(false);
        }
    }, [isSuccess, filters]);

    const documents  = docsData?.items ?? [];

    // console.log("documents",documents)

    const totalCount = docsData?.total  ?? 0;

    // ── Handlers ─────────────────────────────────────────────────────────────

    const handleSelectRow      = useCallback((ids: number[]) => setSelectedRows(ids), []);
    const handleClearSelection = useCallback(() => setSelectedRows([]), []);

    const handlePaginationModelChange = useCallback((model: PaginationModel) => {
        setPaginationModel(model);
        setSelectedRows([]);
    }, []);

    const handleSortChange = useCallback((next: SortState) => {
        setSort(next);
        // Reset to first page when sort changes so results are coherent
        setPaginationModel(prev => ({ ...prev, page: 0 }));
    }, []);

    const handleSortReset = useCallback(() => {
        setSort(DEFAULT_SORT);
        setPaginationModel(prev => ({ ...prev, page: 0 }));
    }, []);

    /** Called by RHF onSubmit — transforms and commits validated form values to filters state. */
    const handleSubmit = useCallback(async (data: FilterFormValues_v_3) => {
        const params = buildApiParams(data);
        // Snapshot the sidebar selection so the grid query stays stable
        if (selectedDocGroupId != null) params.doc_group_id = selectedDocGroupId;
        setFilters(params);
        setPaginationModel(prev => ({ ...prev, page: 0 }));
        setSelectedRows([]);
    }, [selectedDocGroupId]);

    const handleReset = useCallback(() => {
        methods.reset(DEFAULT_FORM_VALUES);
        setPaginationModel({ page: 0, pageSize: 10 });
        setFilters({});
        setSort(DEFAULT_SORT);
        setSelectedRows([]);
    }, [methods]);

    const handleFormAccordionChange = useCallback(
        (_event: React.SyntheticEvent, isExpanded: boolean) => setFormExpanded(isExpanded),
        [],
    );

    const handleButtonSubmit = useCallback((e: React.MouseEvent) => {
        e.stopPropagation();
        void methods.trigger().then((isValid) => {
            if (isValid) void handleSubmit(methods.getValues());
        });
    }, [methods, handleSubmit]);

    const handleButtonReset = useCallback((e: React.MouseEvent) => {
        e.stopPropagation();
        handleReset();
    }, [handleReset]);

    const handleDownloadReport = useCallback(async (e: React.MouseEvent) => {
        e.stopPropagation();

        const isValid = await methods.trigger();
        if (!isValid) return;

        setReportLoading(true);
        try {
            const reportParams = buildApiParams(methods.getValues());
            if (selectedDocGroupId != null) reportParams.doc_group_id = selectedDocGroupId;

            console.log("reportParams", reportParams)

            const blob = await documentsApi.downloadReport(reportParams);
            const url  = window.URL.createObjectURL(blob);
            const link = document.createElement('a');
            link.href  = url;
            link.setAttribute('download', `documents_report_${Date.now()}.xlsx`);
            document.body.appendChild(link);
            link.click();
            setTimeout(() => {
                window.URL.revokeObjectURL(url);
                document.body.removeChild(link);
            }, 100);
        } catch (err) {
            console.error('Report download failed:', err);
        } finally {
            setReportLoading(false);
        }
    }, [methods, selectedDocGroupId]);

    // ── Render ────────────────────────────────────────────────────────────────

    return (
        <div style={{display: 'flex', flexDirection: 'column', height: 'calc(100vh - 75px)'}}>
            <Backdrop

                sx={{
                    color: '#fff',
                    zIndex: (theme) => theme.zIndex.drawer + 1,
                    position: 'fixed',
                    top: 0, left: 0, right: 0, bottom: 0,
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: 2,
                }}
                open={docsLoading}
            >
                <CircularProgress color="inherit" size={60}/>
                <Typography variant="h6" color="white">
                    {getString('loadingDocuments') || 'Loading items...'}
                </Typography>
            </Backdrop>

            <Box sx={{
                display: 'flex',
                flexDirection: 'column',
                height: '100%',
                overflow: 'hidden',
                position: 'relative',
                opacity: docsLoading ? 0.5 : 1,
                transition: 'opacity 0.3s ease',
            }}>
                {/* Filter Form */}
                <Box sx={{flexShrink: 0}}>
                    <Accordion
                        expanded={formExpanded}
                        onChange={handleFormAccordionChange}
                        sx={{
                            '& .MuiAccordionSummary-root': {minHeight: '48px', '&.Mui-expanded': {minHeight: '48px'}},
                            '& .MuiAccordionSummary-content': {my: 1, '&.Mui-expanded': {my: 1}},
                        }}
                        disabled={docsLoading}
                    >
                        <AccordionSummary
                            expandIcon={<ExpandMoreIcon/>}
                            sx={{
                                '& .MuiAccordionSummary-content': {
                                    display: 'flex',
                                    alignItems: 'center',
                                    justifyContent: 'space-between',
                                    width: '100%',
                                },
                            }}
                        >
                            <Box sx={{ display: 'flex', alignItems: 'center', flexShrink: 0 }}>
                                <Typography variant="h6" sx={{display: 'flex', alignItems: 'center'}}>
                                    {cfl(getString('documentFilters'))}
                                    {Object.keys(filters).length > 0 && (
                                        <Typography component="span" sx={{
                                            ml: 2,
                                            color: 'text.secondary', fontSize: '0.875rem', alignSelf: 'center'
                                        }}>
                                            ({countActiveFilters(filters)} {getString('activeFiltersQty')})
                                        </Typography>
                                    )}
                                </Typography>
                            </Box>

                            {/* Buttons always visible */}
                            <Box sx={{
                                display: 'flex',
                                gap: 2,
                                ml: 'auto', // pushes buttons to the right
                                mr: 1, // spacing from the expand icon
                            }}>
                                <Button
                                    type="button"
                                    variant="contained"
                                    color="error"
                                    startIcon={<ClearIcon/>}
                                    onClick={handleButtonReset}
                                    disabled={docsLoading}
                                    size="small"
                                >
                                    {cfl(getString('clearFilter'))}
                                </Button>
                                <Button
                                    type="button"
                                    variant="contained"
                                    startIcon={<SearchIcon/>}
                                    disabled={docsLoading || isSubmitting}
                                    size="small"
                                    onClick={handleButtonSubmit}
                                >
                                    {docsLoading ? <CircularProgress size={20}/> : cfl(getString('search'))}
                                </Button>
                                <Button
                                    type="button"
                                    variant="contained"
                                    color="success"
                                    startIcon={reportLoading
                                        ? <CircularProgress size={16} color="inherit"/>
                                        : <TableViewIcon/>
                                    }
                                    disabled={docsLoading || reportLoading}
                                    size="small"
                                    onClick={handleDownloadReport}
                                >
                                    {cfl(getString('exportExcelTotal') || 'Export Report Total')}
                                </Button>
                            </Box>
                        </AccordionSummary>

                        <AccordionDetails sx={{p: 0}}>
                            {/* Remove the old button container from here */}
                            <DocumentsFilterForm
                                methods={methods}
                                onSubmit={handleSubmit}
                                filters={filters}
                                sort={sort}
                                onSortChange={handleSortChange}
                                onSortReset={handleSortReset}
                            />
                        </AccordionDetails>
                    </Accordion>
                </Box>

                {/* Selection Actions */}
                <Box sx={{flexShrink: 0}}>
                    <DocumentSelectionActions
                        selectedRows={selectedRows}
                        documents={documents}
                        onClearSelection={handleClearSelection}
                        filters={filters}
                    />
                </Box>

                {/* Documents DataGrid */}
                <Box sx={{ flex: 1, minHeight: 0, overflow: 'hidden' }}>
                    <DocumentsDataGrid_v_5
                        documents={documents}
                        selectedRows={selectedRows}
                        onSelectRow={handleSelectRow}
                        isLoading={docsLoading}
                        error={error}
                        totalCount={totalCount}
                        filters={filters}
                        paginationModel={paginationModel}
                        onPaginationModelChange={handlePaginationModelChange}
                        onGridSortChange={handleSortChange}
                    />
                </Box>

                {displayDevtoolRHF && import.meta.env.DEV && <DevTool control={methods.control}/>}
            </Box>
        </div>
    );
}