// ReportsContainer.tsx
import React, { useState, useCallback, useMemo } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useQuery } from '@tanstack/react-query';
import TableViewIcon from '@mui/icons-material/TableView';
import {
    Box,
    Typography,
    Button,
    CircularProgress,
    Backdrop,
    Accordion,
    AccordionDetails,
    AccordionSummary,
} from '@mui/material';
import { DevTool } from '@hookform/devtools';

import {
    createReportFilterSchema,
    type ReportFilterFormValues,
    type ReportOptionalFilterFormValues,
} from './reports.types.ts';

import ClearIcon from '@mui/icons-material/Clear';
import SearchIcon from '@mui/icons-material/Search';
import ExpandMoreIcon from '@mui/icons-material/ExpandMore';

import { useFeaturePersistedFlagStore } from '../../stores/feature-persisted-flag-store';
import useString from '../../hooks/useString';
import cfl from '../../utils/cfl';
import { str } from '../../strings/str';
import ReportsFilterForm_v_1 from './ReportsFilterForm.tsx';
import { reportsApi, type ReportsRequestBody } from './reportsApi.ts';
import ReportDataGrid from './ReportDataGrid.tsx';
import type { ReportItem } from './reports.types.ts';
import { countActiveFilters } from "../Documents/documentsFilterUtils.ts";
import ReportSelectionActions from "./ReportSelectedActions.tsx";
import type {SortState} from "../Documents/SortControl.tsx";
import {PERIOD_TYPE_TO_API_CODE} from "../MultiPeriod/periodTypes.ts";
import type {PeriodRange} from "../MultiPeriod/types.ts";
import { useSidebarModeStore } from '../../stores/sidebar-mode-store.ts';

// ─── Types ────────────────────────────────────────────────────────────────────

export interface ReportsResponse {
    total: number;
    page: number;
    size: number;
    total_pages: number;
    items: ReportItem[];
}

export interface PaginationModel {
    page: number;
    pageSize: number;
}

// ─── Default form values ──────────────────────────────────────────────────────

const REPORT_DEFAULT_VALUES: ReportFilterFormValues = {
    doc_source_id: null,
    auchan_legal_entity_id: '',
    report_name_id: null,
    report_code_id: [],
    periods: [],
    periodType: undefined,
};

// ─── Helpers ──────────────────────────────────────────────────────────────────

/**
 * Builds the POST body from committed filter state + current pagination.
 * Returns null if the two mandatory fields are absent (query stays disabled).
 */
function buildRequestBody(
    filters: ReportOptionalFilterFormValues,
    paginationModel: PaginationModel,
    sort: SortState,
): ReportsRequestBody | null {
    const docSourceId = Array.isArray(filters.doc_source_id)
        ? Number(filters.doc_source_id[0])
        : Number(filters.doc_source_id);

    const legalEntityId = Number(filters.auchan_legal_entity_id);

    if (!docSourceId || !legalEntityId) return null;

    const body: ReportsRequestBody = {
        doc_source_id: docSourceId,
        auchan_legal_entity_id: legalEntityId,
        pagination: {
            page: paginationModel.page + 1, // MUI DataGrid is 0-based, API is 1-based
            size: paginationModel.pageSize,
        },
    };

    if (filters.report_name_id?.length) body.report_name_id = filters.report_name_id;
    if (filters.report_code_id?.length) body.report_code_id = filters.report_code_id;
    if (filters.report_group_id != null) body.report_group_id = filters.report_group_id;
    if (filters.periods?.length)        body.period_date = filters.periods;

    // if (filters.periodType) {
    //     const code = PERIOD_TYPE_TO_API_CODE[filters.periodType as keyof typeof PERIOD_TYPE_TO_API_CODE];
    //     if (code !== undefined) body.period_type = code;
    // }
    if (filters.periodType) {
        const code = PERIOD_TYPE_TO_API_CODE[filters.periodType as keyof typeof PERIOD_TYPE_TO_API_CODE];
        if (code !== undefined) body.period_type = [code];
    }

    if (sort.sortBy) {
        body.sorting = { sort_by: sort.sortBy, sort_order: sort.sortOrder };
    }

    console.log("body",body)

    return body;
}

// ─── Main component ───────────────────────────────────────────────────────────
const DEFAULT_SORT: SortState = { sortBy: '', sortOrder: 'asc' };

export default function ReportsContainer() {
    // "committed" filters — only updated on Search click
    const [filters, setFilters] = useState<ReportOptionalFilterFormValues>({});
    const [sort, setSort]                   = useState<SortState>(DEFAULT_SORT);
    const getString = useString({ str });
    // Live selection from the sidebar — snapshotted into `filters` on Search.
    const selectedReportGroupId = useSidebarModeStore((s) => s.selectedReportGroupId);
    const [selectedRows, setSelectedRows] = useState<number[]>([]);
    const [formExpanded, setFormExpanded] = useState<boolean>(true);
    const [reportLoading, setReportLoading] = useState(false);
    const displayDevtoolRHF = useFeaturePersistedFlagStore(
        (state) => state.flags['displayDevtoolRHF'] ?? false,
    );
    const [paginationModel, setPaginationModel] = useState<PaginationModel>({
        page: 0,
        pageSize: 10,
    });

    const handleSortChange = useCallback((next: SortState) => {
        setSort(next);
        // Reset to first page when sort changes so results are coherent
        setPaginationModel(prev => ({ ...prev, page: 0 }));
    }, []);

    const handleSortReset = useCallback(() => {
        setSort(DEFAULT_SORT);
        setPaginationModel(prev => ({ ...prev, page: 0 }));
    }, []);

    const handleGridSortChange = useCallback((next: SortState) => {
        setSort(next);
        setPaginationModel(prev => ({ ...prev, page: 0 }));
    }, []);

    const reportFilterSchema = useMemo(
        () => createReportFilterSchema(getString),
        [getString],
    );

    const methods = useForm<ReportFilterFormValues>({
        resolver: zodResolver(reportFilterSchema),
        defaultValues: REPORT_DEFAULT_VALUES,
    });

    const {
        formState: { isSubmitting },
        handleSubmit: rhfHandleSubmit,
    } = methods;

    // periods are written into the RHF store by the picker via externalSetValue
    const setPeriods = useCallback(
        (p: PeriodRange[]) => methods.setValue('periods', p, { shouldDirty: false }),
        [methods],
    );

    // ── Build POST body (memoised, derived from committed filters) ────────────

    const requestBody = useMemo(
        () => buildRequestBody(filters, paginationModel, sort),
        [filters, paginationModel, sort],
    );

    // ── Reports query ─────────────────────────────────────────────────────────

    const {
        data: reportsData,
        isLoading: reportsLoading,
        error,
    } = useQuery<ReportsResponse>({
        // include the full body in the key so any filter/page change re-fetches
        queryKey: ['reports', requestBody],
        queryFn: () => reportsApi.getReports(requestBody!),
        enabled: requestBody !== null,
        staleTime: 5 * 60 * 1000,
        gcTime: 10 * 60 * 1000,
        placeholderData: (prev) => prev,
    });

    const reports = reportsData?.items ?? [];
    const totalCount = reportsData?.total ?? 0;

    // ── Handlers ──────────────────────────────────────────────────────────────

    const handleSelectRow = useCallback((ids: number[]) => setSelectedRows(ids), []);

    const handlePaginationModelChange = useCallback((model: PaginationModel) => {
        setPaginationModel(model);
        setSelectedRows([]);
    }, []);

    const handleSubmit = useCallback(
        async (data: ReportFilterFormValues) => {
            // Commit validated form values → triggers query rebuild
            const committed: ReportOptionalFilterFormValues = {
                doc_source_id: data.doc_source_id?.length
                    ? data.doc_source_id
                    : undefined,
                auchan_legal_entity_id: data.auchan_legal_entity_id || undefined,
                report_name_id: data.report_name_id?.length
                    ? data.report_name_id
                    : undefined,
                report_code_id: data.report_code_id?.length
                    ? data.report_code_id
                    : undefined,
                // periods and periodType come from the RHF store (written by the picker)
                periods: (data.periods?.length ? data.periods : undefined) as
                    | PeriodRange[]
                    | undefined,
                periodType: data.periodType || undefined,
                // Snapshot the sidebar selection so the grid query stays stable
                report_group_id: selectedReportGroupId ?? undefined,
            };

            // Drop undefined keys so filters display stays clean
            (
                Object.keys(committed) as (keyof ReportOptionalFilterFormValues)[]
            ).forEach((key) => {
                if (committed[key] === undefined) delete committed[key];
            });

            console.log("filters", committed)

            setPaginationModel((prev) => ({ ...prev, page: 0 }));
            setFilters(committed);
            setSelectedRows([]);

            // Collapse the accordion after submitting search
            setFormExpanded(false);
        },
        [selectedReportGroupId],
    );

    const handleReset = useCallback(() => {
        methods.reset(REPORT_DEFAULT_VALUES);
        setPaginationModel({ page: 0, pageSize: 10 });
        setFilters({});
        setSelectedRows([]);
        setFormExpanded(true);
    }, [methods]);

    const handleButtonSubmit = useCallback(
        async (e: React.MouseEvent) => {
            e.stopPropagation();
            await rhfHandleSubmit(handleSubmit)();
        },
        [rhfHandleSubmit, handleSubmit],
    );

    const handleButtonReset = useCallback(
        (e: React.MouseEvent) => {
            e.stopPropagation();
            handleReset();
        },
        [handleReset],
    );
    const handleDownloadReport = useCallback(
        async (e: React.MouseEvent) => {
            e.stopPropagation();

            const isValid = await methods.trigger();
            if (!isValid) return;

            setReportLoading(true);
            try {
                const data = methods.getValues();

                const docSourceId = Array.isArray(data.doc_source_id)
                    ? Number(data.doc_source_id[0])
                    : Number(data.doc_source_id);

                const legalEntityId = Number(data.auchan_legal_entity_id);
                if (!docSourceId || !legalEntityId) return;

                const body: Omit<ReportsRequestBody, 'pagination'> = {
                    doc_source_id: docSourceId,
                    auchan_legal_entity_id: legalEntityId,
                };

                if (data.report_name_id?.length) body.report_name_id = data.report_name_id;
                if (data.report_code_id?.length) body.report_code_id = data.report_code_id;
                if (selectedReportGroupId != null) body.report_group_id = selectedReportGroupId;
                if (data.periods?.length)        body.period_date    = data.periods;

                if (data.periodType) {
                    const code = PERIOD_TYPE_TO_API_CODE[data.periodType as keyof typeof PERIOD_TYPE_TO_API_CODE];
                    if (code !== undefined) body.period_type = [code];
                }

                console.log("report_to_excel_filter", body)

                const blob = await reportsApi.downloadReport(body);
                const url  = window.URL.createObjectURL(blob);
                const link = document.createElement('a');
                link.href  = url;
                link.setAttribute('download', `reports_${Date.now()}.xlsx`);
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
        },
        [methods, selectedReportGroupId],
    );
    const handleAccordionChange = useCallback((event: React.SyntheticEvent, expanded: boolean) => {
        setFormExpanded(expanded);
    }, []);

    // ── Render ────────────────────────────────────────────────────────────────

    return (
        <>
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
                open={reportsLoading}
            >
                <CircularProgress color="inherit" size={60} />
                <Typography variant="h6" color="white">
                    {getString('loadingReports') || 'Loading reports...'}
                </Typography>
            </Backdrop>

            <Box sx={{
                display: 'flex',
                flexDirection: 'column',
                height: '100%',
                overflow: 'hidden',
                position: 'relative',
                opacity: reportsLoading ? 0.5 : 1,
                transition: 'opacity 0.3s ease',
            }}>
                {/* Filter Form with Accordion */}
                <Box sx={{ flexShrink: 0 }}>
                    <Accordion
                        expanded={formExpanded}
                        onChange={handleAccordionChange}
                        sx={{
                            '& .MuiAccordionSummary-root': {
                                minHeight: '48px',
                                '&.Mui-expanded': { minHeight: '48px' },
                            },
                            '& .MuiAccordionSummary-content': {
                                my: 1,
                                '&.Mui-expanded': { my: 1 },
                            },
                        }}
                        disabled={reportsLoading}
                    >
                        <AccordionSummary
                            expandIcon={<ExpandMoreIcon />}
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
                                <Typography variant="h6" sx={{ display: 'flex', alignItems: 'center' }}>
                                    {cfl(getString('reportFilters'))}
                                    {Object.keys(filters).length > 0 && (
                                        <Typography component="span" sx={{
                                            ml: 2,
                                            color: 'text.secondary',
                                            fontSize: '0.875rem',
                                            alignSelf: 'center',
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
                                    disabled={reportsLoading}
                                    size="small"
                                >
                                    {cfl(getString('clearFilter'))}
                                </Button>
                                <Button
                                    type="button"
                                    variant="contained"
                                    startIcon={<SearchIcon />}
                                    disabled={reportsLoading || isSubmitting}
                                    size="small"
                                    onClick={handleButtonSubmit}
                                >
                                    {reportsLoading ? (
                                        <CircularProgress size={20} />
                                    ) : (
                                        cfl(getString('search'))
                                    )}
                                </Button>
                                <Button
                                    type="button"
                                    variant="contained"
                                    color="success"
                                    startIcon={reportLoading
                                        ? <CircularProgress size={16} color="inherit" />
                                        : <TableViewIcon />
                                    }
                                    disabled={reportsLoading || reportLoading}
                                    size="small"
                                    onClick={handleDownloadReport}
                                >
                                    {cfl(getString('exportExcelTotal') || 'Export Report Total')}
                                </Button>
                            </Box>
                        </AccordionSummary>

                        <AccordionDetails sx={{ p: 0 }}>
                            {/* Remove the old button container - it's no longer needed */}
                            <ReportsFilterForm_v_1
                                methods={methods}
                                onSubmit={handleSubmit}
                                setPeriods={setPeriods}
                                filters={filters}
                                sort={sort}
                                onSortChange={handleSortChange}
                                onSortReset={handleSortReset}
                            />
                        </AccordionDetails>
                    </Accordion>
                </Box>

                {/* DataGrid */}
                <ReportSelectionActions
                    selectedRows={selectedRows}
                    reports={reports}
                    filters={filters}
                />
                <Box sx={{ width: '100%', flexGrow: 1, minHeight: '500px' }}>
                    <ReportDataGrid
                        reports={reports}
                        selectedRows={selectedRows}
                        onSelectRow={handleSelectRow}
                        isLoading={reportsLoading}
                        error={error as Error | null}
                        totalCount={totalCount}
                        filters={filters}
                        paginationModel={paginationModel}
                        onPaginationModelChange={handlePaginationModelChange}
                        onGridSortChange={handleGridSortChange}
                    />
                </Box>

                {displayDevtoolRHF && import.meta.env.DEV && (
                    <DevTool control={methods.control} />
                )}
            </Box>
        </>
    );
}