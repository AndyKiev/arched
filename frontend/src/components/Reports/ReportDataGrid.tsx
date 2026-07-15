// ReportDataGrid.tsx
import { useCallback, useState, useMemo } from 'react';
import {
    Paper,
    Box,
    Typography,
    Alert,
    Snackbar,
    Alert as MuiAlert,
    IconButton,
    Tooltip,
    // Chip,
} from '@mui/material';
import {
    DataGrid,
    type GridColDef,
    type GridRowSelectionModel,
    type GridRenderCellParams,
    type GridLocaleText,
    type GridPaginationModel,
    type GridSortModel,
} from '@mui/x-data-grid';

import ChatBubbleOutlineIcon from '@mui/icons-material/ChatBubbleOutline';
import ChatBubbleIcon from '@mui/icons-material/ChatBubble';
import { useQueryClient } from '@tanstack/react-query';
import cfl from '../../utils/cfl.ts';
import useString from '../../hooks/useString.ts';
import { str } from '../../strings/str.ts';
import type { OptionalReportsFilterFormValues, ReportItem } from './reports.types.ts';
import type { PaginationModel } from './ReportsContainer.tsx';
import ReportCommentsDialog from './ReportCommentsDialog.tsx';
import type { SortState } from '../Documents/SortControl.tsx';


// const PERIOD_LABELS: Record<number, string> = {
//     0: 'Місячний',
//     10: 'Квартальний',
//     20: 'Півріччя',
//     25: '9 місяців',
//     30: 'Річний',
// };

interface ReportsDataGridProps {
    reports: ReportItem[];
    selectedRows: number[];
    onSelectRow: (ids: number[]) => void;
    isLoading: boolean;
    error: Error | null;
    totalCount: number;
    filters?: OptionalReportsFilterFormValues;
    paginationModel: PaginationModel;
    onPaginationModelChange: (model: PaginationModel) => void;
    onGridSortChange: (sort: SortState) => void;
}


export default function ReportDataGrid({
                                           reports = [],
                                           selectedRows,
                                           onSelectRow,
                                           isLoading,
                                           error,
                                           totalCount,
                                           paginationModel,
                                           onPaginationModelChange,
                                           onGridSortChange,
                                       }: ReportsDataGridProps) {
    const getString = useString({ str });
    const queryClient = useQueryClient();

    // ── Grid column → backend sort field mapping ──────────────────────────────
    const GRID_FIELD_TO_SORT_FIELD: Record<string, string> = {
        name:                    'report_name',
        code:                    'report_code',
        auchan_legal_entity_code: 'legal_entity_reg_number',
        date_create:             'date_created',
        period_name:              'period_type',
        date_accept:             'report_date',
        report_year:             'report_year',
    };

    const handleSortModelChange = useCallback(
        (model: GridSortModel) => {
            if (model.length === 0) {
                onGridSortChange({ sortBy: '', sortOrder: 'asc' });
            } else {
                const backendField = GRID_FIELD_TO_SORT_FIELD[model[0].field];
                if (!backendField) {
                    onGridSortChange({ sortBy: '', sortOrder: 'asc' });
                    return;
                }
                onGridSortChange({
                    sortBy: backendField,
                    sortOrder: model[0].sort ?? 'asc',
                });
            }
        },
        [onGridSortChange],
    );



    const [commentsReportId, setCommentsReportId] = useState<number | null>(null);
    const [commentsReportName, setCommentsReportName] = useState<string>('');

    const [snackbar, setSnackbar] = useState<{
        open: boolean;
        message: string;
        severity: 'success' | 'error';
    }>({ open: false, message: '', severity: 'success' });


    const selectionModel: GridRowSelectionModel = useMemo(
        () => ({ type: 'include', ids: new Set(selectedRows) }),
        [selectedRows],
    );

    const handleSelectionModelChange = useCallback(
        (model: GridRowSelectionModel) => {
            if (model.type === 'include') {
                onSelectRow(Array.from(model.ids).map(Number));
            } else {
                onSelectRow(reports.map((r) => r.id));
            }
        },
        [onSelectRow, reports],
    );

    const handlePaginationModelChange = useCallback(
        (model: GridPaginationModel) => {
            onPaginationModelChange({ page: model.page, pageSize: model.pageSize });
        },
        [onPaginationModelChange],
    );


    const handleOpenComments = useCallback((reportId: number, reportName: string) => {
        setCommentsReportId(reportId);
        setCommentsReportName(reportName);
    }, []);

    const handleCloseComments = useCallback(async () => {
        setCommentsReportId(null);
        setCommentsReportName('');
        await queryClient.invalidateQueries({ queryKey: ['reports'] });
    }, [queryClient]);

    const handleCloseSnackbar = useCallback(() => {
        setSnackbar((prev) => ({ ...prev, open: false }));
    }, []);



    const columns: GridColDef<ReportItem>[] = [
        {
            field: 'actions',
            headerName: cfl(getString('actions')),
            width: 88,
            sortable: false,
            filterable: false,
            disableColumnMenu: true,
            align: 'center',
            headerAlign: 'center',
            renderCell: (params: GridRenderCellParams<ReportItem>) => (
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>

                    <Tooltip title={cfl(getString('comments') || 'Comments')}>
                        <IconButton
                            size="small"
                            onClick={() =>
                                handleOpenComments(
                                    params.row.id,
                                    params.row.name || String(params.row.id),
                                )
                            }
                            sx={{ p: 0.5 }}
                            color={params.row.has_comments ? 'primary' : 'default'}
                        >
                            {params.row.has_comments ? (
                                <ChatBubbleIcon fontSize="small" color="primary" />
                            ) : (
                                <ChatBubbleOutlineIcon fontSize="small" />
                            )}
                        </IconButton>
                    </Tooltip>
                </Box>
            ),
        },
        {
            field: 'name',
            headerName: cfl(getString('name')),
            flex: 2,
            minWidth: 220,
            renderCell: (params: GridRenderCellParams<ReportItem>) => (
                <Typography
                    variant="body2"
                    noWrap
                    title={params.value || ''}
                    sx={{ width: '100%' }}
                >
                    {params.value || '-'}
                </Typography>
            ),
        },
        {
            field: 'code',
            headerName: cfl(getString('reportCode')),
            // flex: 2,
            minWidth: 120,
            width: 104,
            renderCell: (params: GridRenderCellParams<ReportItem>) => (
                <Typography
                    variant="body2"
                    noWrap
                    title={params.value || ''}
                    sx={{ width: '100%' }}
                >
                    {params.value || '-'}
                </Typography>
            ),
        },
        {
            field: 'auchan_legal_entity_code',
            headerName: cfl(getString('legalEntityRegNumber')),
            minWidth: 120,
            width: 104,
            renderCell: (params: GridRenderCellParams<ReportItem>) => (
                <Typography
                    variant="body2"
                    noWrap
                    title={params.value || ''}
                    sx={{ width: '100%' }}
                >
                    {params.value || '-'}
                </Typography>
            ),
        },
        {
            field: 'type',
            headerName: cfl(getString('documentType')),
            width: 110,
            renderCell: (params: GridRenderCellParams<ReportItem>) => (
                <Typography variant="body2" noWrap>
                    {params.value || '-'}
                </Typography>
            ),
        },

        {
            field: 'date_create',
            headerName: cfl(getString('uploadToProviderDateTime')),
            width: 110,
            renderCell: (params: GridRenderCellParams<ReportItem>) => (
                <Typography variant="body2" noWrap>
                    {params.value || '-'}
                </Typography>
            ),
        },
        // {
        //     field: 'period',
        //     headerName: cfl(getString('periodType')),
        //     width: 110,
        //     renderCell: (params: GridRenderCellParams<ReportItem>) => (
        //         <Typography variant="body2" noWrap>
        //             {/*{params.value || '-'}*/}
        //             {PERIOD_LABELS[params.value]}
        //         </Typography>
        //     ),
        // },

        {
            field: 'period_name',
            headerName: cfl(getString('periodType')),
            width: 110,
            renderCell: (params: GridRenderCellParams<ReportItem>) => (
                <Typography variant="body2" noWrap>
                    {params.value || '-'}
                </Typography>
            ),
        },
        {
            field: 'date_accept',
            headerName: cfl(getString('dateAcceptance')),
            width: 120,
            renderCell: (params: GridRenderCellParams<ReportItem>) => (
                <Typography variant="body2" noWrap>
                    {params.value || '-'}
                </Typography>
            ),
        },
        {
            field: 'report_year',
            headerName: cfl(getString('reportYear')),
            width: 120,
            renderCell: (params: GridRenderCellParams<ReportItem>) => (
                <Typography variant="body2" noWrap>
                    {params.value || '-'}
                </Typography>
            ),
        },

    ];


    const localeText: Partial<GridLocaleText> = useMemo(
        () => ({
            noRowsLabel: getString('noReportFound') || 'Нічого не знайдено',
            footerRowSelected: (count: number) => (
                <span>
                    {count !== 1
                        ? `${count} ${getString('rowsSelected') || 'рядки вибрано'}`
                        : `${count} ${getString('rowSelected') || 'рядок вибрано'}`}
                </span>
            ),
            footerTotalRows: (
                <span>
                    {getString('totalRows') || 'Всього'}: {totalCount}
                </span>
            ),
            paginationRowsPerPage:
                cfl(getString('rowsPerPage')) || 'Рядків на сторінці:',
            paginationDisplayedRows: ({
                                          from,
                                          to,
                                          count,
                                      }: {
                from: number;
                to: number;
                count: number;
            }) =>
                `${from}–${to} ${getString('of') || 'з'} ${
                    count !== -1
                        ? count
                        : `${cfl(getString('moreThan') || 'більше ніж')} ${to}`
                }`,
        }),
        [getString, totalCount],
    );



    if (error) {
        return (
            <Paper sx={{ p: 2 }}>
                <Alert severity="error">
                    {getString('errorLoadingReports')}: {error.message}
                </Alert>
            </Paper>
        );
    }

    return (
        <>
            <Paper sx={{ height: '100%', display: 'flex', flexDirection: 'column' }}>
                <DataGrid
                    rows={reports}
                    columns={columns}
                    loading={isLoading}
                    checkboxSelection
                    disableRowSelectionOnClick
                    paginationMode="server"
                    sortingMode="server"
                    onSortModelChange={handleSortModelChange}
                    rowCount={totalCount}
                    paginationModel={paginationModel}
                    onPaginationModelChange={handlePaginationModelChange}
                    pageSizeOptions={[10, 25, 50, 100]}
                    rowSelectionModel={selectionModel}
                    onRowSelectionModelChange={handleSelectionModelChange}
                    localeText={localeText}
                    sx={{
                        '& .MuiDataGrid-row': {
                            '&:hover .edit-button': { visibility: 'visible !important' },
                        },
                        '& .edit-button': { transition: 'visibility 0.2s' },
                    }}
                />
            </Paper>

            {/* Comments dialog */}
            {commentsReportId !== null && (
                <ReportCommentsDialog
                    open={true}
                    onClose={handleCloseComments}
                    reportId={commentsReportId}
                    reportData={{ id: commentsReportId, name: commentsReportName }}
                    getString={getString}
                />
            )}

            {/* Snackbar */}
            <Snackbar
                open={snackbar.open}
                autoHideDuration={6000}
                onClose={handleCloseSnackbar}
                anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
            >
                <MuiAlert
                    onClose={handleCloseSnackbar}
                    severity={snackbar.severity}
                    sx={{ width: '100%' }}
                    variant="filled"
                >
                    {snackbar.message}
                </MuiAlert>
            </Snackbar>
        </>
    );
}