// ReconciliationDetailsModal.tsx
//
// Dialog that shows the discrepancy details for a single reconciliation in a
// nested DataGrid. Fetches /rosters/reconciliations/{id}/details on open via
// TanStack Query (enabled only while a reconciliation is selected).

import { useMemo } from 'react';
import {
    Dialog,
    DialogTitle,
    DialogContent,
    DialogActions,
    Button,
    Box,
    CircularProgress,
    Alert,
} from '@mui/material';
import { DataGrid, type GridColDef } from '@mui/x-data-grid';
import { useQuery } from '@tanstack/react-query';
import useString from '../../hooks/useString.ts';
import str from '../../strings/str.ts';
import { useDataGridLocale } from '../Users/useDataGridLocale.ts';
import {
    fetchReconciliationDetails,
    type ReconciliationDetail,
    type Reconciliation,
} from './reconciliationApi.ts';

interface ReconciliationDetailsModalProps {
    open: boolean;
    reconciliation: Reconciliation | null;
    onClose: () => void;
}

export default function ReconciliationDetailsModal({
                                                       open,
                                                       reconciliation,
                                                       onClose,
                                                   }: ReconciliationDetailsModalProps) {
    const getString = useString({ str });
    const localeText = useDataGridLocale();

    const reconciliationId = reconciliation?.id ?? null;

    const {
        data: details = [],
        isLoading,
        error,
    } = useQuery({
        queryKey: ['reconciliation_details', reconciliationId],
        queryFn: () => fetchReconciliationDetails(reconciliationId as number),
        enabled: open && reconciliationId != null,
        staleTime: 60 * 1000,
    });

    const columns: GridColDef<ReconciliationDetail>[] = useMemo(
        () => [
            { field: 'id', headerName: getString('idColumn'), width: 90 },
            {
                field: 'external_id',
                headerName: getString('externalId'),
                width: 180,
            },
            {
                field: 'item_name',
                headerName: getString('itemName'),
                flex: 1,
                minWidth: 220,
            },
            {
                field: 'doc_source',
                headerName: getString('source'),
                width: 140,
                sortable: false,
                valueGetter: (_value, row) => row.doc_source?.name ?? '',
            },
            {
                field: 'legal_entity_reg_number',
                headerName: getString('legalEntityRegNumber'),
                width: 150,
            },
            {
                field: 'legal_entity_name',
                headerName: getString('legalEntityName'),
                width: 180,
            },
            {
                field: 'provider_upload_date',
                headerName: getString('providerUploadDate'),
                width: 160,
            },
        ],
        [getString]
    );

    return (
        <Dialog open={open} onClose={onClose} maxWidth="lg" fullWidth>
            <DialogTitle>
                {getString('reconciliationDetailsTitle', {
                    id: reconciliation?.id ?? '',
                })}
            </DialogTitle>
            <DialogContent dividers>
                {isLoading ? (
                    <Box sx={{ display: 'flex', justifyContent: 'center', p: 4 }}>
                        <CircularProgress />
                    </Box>
                ) : error ? (
                    <Alert severity="error">
                        {getString('errorLoadingDetails', {
                            errorMessage: (error as Error).message,
                        })}
                    </Alert>
                ) : (
                    <Box sx={{ width: '100%' }}>
                        <DataGrid
                            rows={details}
                            columns={columns}
                            autoHeight
                            initialState={{
                                pagination: {
                                    paginationModel: { page: 0, pageSize: 10 },
                                },
                            }}
                            pageSizeOptions={[5, 10, 25, 50]}
                            disableRowSelectionOnClick
                            getRowId={(row) => row.id}
                            hideFooterSelectedRowCount
                            localeText={localeText}
                        />
                    </Box>
                )}
            </DialogContent>
            <DialogActions>
                <Button variant="contained" onClick={onClose}>
                    {getString('close')}
                </Button>
            </DialogActions>
        </Dialog>
    );
}