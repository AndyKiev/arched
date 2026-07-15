// ReconciliationGrid.tsx
//
// The reconciliations list DataGrid. Owns the list query, the details-modal
// selection state, and the columns (which carry the eye action). The run button
// lives in the parent (ReconciliationManagement) so it can sit on the top row,
// but invalidation of THIS query is what makes a freshly-run reconciliation
// appear at the top — so the query key is exported for the parent to invalidate.

import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
    Box,
    Paper,
    CircularProgress,
    Alert,
} from '@mui/material';
import { DataGrid } from '@mui/x-data-grid';
import useString from '../../hooks/useString.ts';
import str from '../../strings/str.ts';
import { useDataGridLocale } from '../Users/useDataGridLocale.ts';
import {
    fetchReconciliations,
    type Reconciliation,
} from './reconciliationApi.ts';
import { useReconciliationColumns } from './useReconciliationColumns.tsx';
import ReconciliationDetailsModal from './ReconciliationDetailsModal.tsx';

export const RECONCILIATIONS_QUERY_KEY = ['reconciliations'] as const;

export default function ReconciliationGrid() {
    const getString = useString({ str });
    const localeText = useDataGridLocale();

    const [paginationModel, setPaginationModel] = useState({
        page: 0,
        pageSize: 10,
    });

    const [selected, setSelected] = useState<Reconciliation | null>(null);
    const [detailsOpen, setDetailsOpen] = useState(false);

    const {
        data: rows = [],
        isLoading,
        error,
    } = useQuery({
        queryKey: RECONCILIATIONS_QUERY_KEY,
        queryFn: fetchReconciliations,
        staleTime: 60 * 1000,
    });

    const handleViewDetails = (reconciliation: Reconciliation) => {
        setSelected(reconciliation);
        setDetailsOpen(true);
    };

    const columns = useReconciliationColumns({
        getString,
        onViewDetails: handleViewDetails,
    });

    if (isLoading) {
        return (
            <Box sx={{ display: 'flex', justifyContent: 'center', p: 3 }}>
                <CircularProgress />
            </Box>
        );
    }

    if (error) {
        return (
            <Alert severity="error" sx={{ m: 2 }}>
                {getString('errorLoadingReconciliations', {
                    errorMessage: (error as Error).message,
                })}
            </Alert>
        );
    }

    return (
        <Box>
            <Paper sx={{ width: '100%' }}>
                <DataGrid
                    rows={rows}
                    columns={columns}
                    paginationModel={paginationModel}
                    onPaginationModelChange={setPaginationModel}
                    pageSizeOptions={[5, 10, 25, 50]}
                    disableRowSelectionOnClick
                    getRowId={(row) => row.id}
                    hideFooterSelectedRowCount
                    localeText={localeText}
                    autoHeight
                />
            </Paper>

            <ReconciliationDetailsModal
                open={detailsOpen}
                reconciliation={selected}
                onClose={() => setDetailsOpen(false)}
            />
        </Box>
    );
}