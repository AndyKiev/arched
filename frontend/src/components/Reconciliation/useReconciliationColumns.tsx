// useReconciliationColumns.tsx
//
// Column definitions for the reconciliations DataGrid, following the project
// pattern of a dedicated use*Columns hook. The final column is an action column
// with an eye icon that opens the details modal for that reconciliation.
//
// doc_source_id and discrepancy_type_id are shown raw here. If you later want to
// display their names, pass lookup maps in via props (the list endpoint returns
// only ids). doc_source name is available per-row in the details endpoint, but
// not in the list payload.

import { IconButton, Tooltip, Box } from '@mui/material';
import VisibilityIcon from '@mui/icons-material/Visibility';
import { type GridColDef } from '@mui/x-data-grid';
import type { Reconciliation } from './reconciliationApi.ts';

type GetStringFn = (key: string, variables?: Record<string, unknown>) => string;

interface UseReconciliationColumnsParams {
    getString: GetStringFn;
    onViewDetails: (reconciliation: Reconciliation) => void;
}

export function useReconciliationColumns({
                                             getString,
                                             onViewDetails,
                                         }: UseReconciliationColumnsParams): GridColDef<Reconciliation>[] {
    return [
        {
            field: 'id',
            headerName: getString('idColumn'),
            width: 80,
        },
        {
            field: 'doc_source_id',
            headerName: getString('source'),
            width: 110,
            valueGetter: (_value, row) => row.doc_source?.name ?? '',
        },
        {
            field: 'discrepancy_type_id',
            headerName: getString('discrepancyType'),
            width: 240,
            valueGetter: (_value, row) => row.discrepancy_type?.name ?? '',
        },
        {
            field: 'period_start',
            headerName: getString('resultStart'),
            width: 120,
        },
        {
            field: 'period_end',
            headerName: getString('resultEnd'),
            width: 120,
        },
        {
            field: 'discrepancies_count',
            headerName: getString('discrepanciesCount'),
            width: 140,
            type: 'number',
            headerAlign: 'left',
            align: 'left',
        },
        {
            field: 'check_date',
            headerName: getString('checkDate'),
            width: 130,
        },
        {
            field: 'user',
            headerName: getString('userColumn'),
            // flex so the columns fill the grid width and no empty filler
            // column appears on the right.
            flex: 1,
            minWidth: 200,
            sortable: false,
            valueGetter: (_value, row) => row.user?.full_name ?? '',
            renderCell: (params) => (
                <Tooltip title={params.row.user?.email ?? ''}>
                    <span>{params.row.user?.full_name ?? ''}</span>
                </Tooltip>
            ),
        },
        {
            field: 'actions',
            headerName: getString('actionsColumn'),
            width: 100,
            sortable: false,
            filterable: false,
            disableColumnMenu: true,
            renderCell: (params) => (
                <Box
                    sx={{
                        display: 'flex',
                        alignItems: 'center',
                        height: '100%',
                    }}
                >
                    <Tooltip title={getString('viewDetails')}>
                        <IconButton
                            size="small"
                            onClick={(e) => {
                                e.stopPropagation();
                                onViewDetails(params.row);
                            }}
                        >
                            <VisibilityIcon fontSize="small" />
                        </IconButton>
                    </Tooltip>
                </Box>
            ),
        },
    ];
}