// ReportSelectedActions.tsx
import { useState } from 'react';
import {
    Paper,
    Typography,
    Button,
    Tooltip,
    Stack,
    // Chip,
    Dialog,
    DialogTitle,
    DialogContent,
    DialogContentText,
    DialogActions,
    Snackbar,
    Alert,
    CircularProgress,
} from '@mui/material';
import DownloadIcon from '@mui/icons-material/Download';
import EmailIcon from '@mui/icons-material/Email';
import TableViewIcon from '@mui/icons-material/TableView';
import useString from '../../hooks/useString.ts';
import { str } from '../../strings/str.ts';
import cfl from '../../utils/cfl.ts';
import { reportsApi } from './reportsApi.ts';
import { axiosInstance } from '../../api/axiosInstance.ts';
import type { ReportItem, ReportOptionalFilterFormValues } from './reports.types.ts';

interface ReportSelectionActionsProps {
    selectedRows: number[];
    reports: ReportItem[];
    filters?: ReportOptionalFilterFormValues;
}

export default function ReportSelectionActions({
                                                   selectedRows,
                                                   reports,
                                                   filters,
                                               }: ReportSelectionActionsProps) {
    const getString = useString({ str });

    const [emailDialogOpen, setEmailDialogOpen] = useState(false);
    const [loading, setLoading] = useState(false);
    const [actionType, setActionType] = useState<'download' | 'email' | 'excel' | null>(null);

    const isMultiple = selectedRows.length > 1;
    const [snackbar, setSnackbar] = useState<{
        open: boolean;
        message: string;
        severity: 'success' | 'error' | 'info';
    }>({ open: false, message: '', severity: 'info' });

    const handleCloseSnackbar = () =>
        setSnackbar((prev) => ({ ...prev, open: false }));

    // ── Download ──────────────────────────────────────────────────────────────

    const downloadReports = async (ids: number[]): Promise<boolean> => {
        setLoading(true);
        setActionType('download');
        try {
            const response = await axiosInstance.get('/reports/download', {
                params: { report_ids: ids },
                paramsSerializer: { indexes: null },
                responseType: 'blob',
            });
            const blob: Blob = response.data;

            const url = window.URL.createObjectURL(blob);
            const link = document.createElement('a');
            link.href = url;
            const timestamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, -5);
            link.setAttribute('download', `reports_${timestamp}.zip`);
            document.body.appendChild(link);
            link.click();
            setTimeout(() => {
                window.URL.revokeObjectURL(url);
                document.body.removeChild(link);
            }, 100);

            setSnackbar({
                open: true,
                message: getString('reportsDownloadSuccess') || 'Reports downloaded successfully',
                severity: 'success',
            });
            return true;
        } catch (error: any) {
            setSnackbar({
                open: true,
                message: error.message || getString('reportsDownloadFailed') || 'Failed to download reports',
                severity: 'error',
            });
            return false;
        } finally {
            setLoading(false);
            setActionType(null);
        }
    };

    const sendReportsToEmail = async (ids: number[]): Promise<boolean> => {
        setLoading(true);
        setActionType('email');
        try {
            await axiosInstance.get('/reports/download', {
                params: { report_ids: ids },
                paramsSerializer: { indexes: null },
            });

            setSnackbar({
                open: true,
                message: getString('reportsEmailSentSuccess') || 'Reports will be sent to your email',
                severity: 'success',
            });
            return true;
        } catch (error: any) {
            setSnackbar({
                open: true,
                message: error.message || getString('reportsEmailSentFailed') || 'Failed to send reports to email',
                severity: 'error',
            });
            return false;
        } finally {
            setLoading(false);
            setActionType(null);
        }
    };

    // ── Main action button click ───────────────────────────────────────────────

    const handleActionClick = () => {
        if (isMultiple) {
            setEmailDialogOpen(true);
        } else {
            downloadReports(selectedRows);
        }
    };

    // ── Email confirmation dialog handlers ────────────────────────────────────

    const handleConfirmEmail = async () => {
        setEmailDialogOpen(false);
        await sendReportsToEmail(selectedRows);
    };

    const handleCloseEmailDialog = () => {
        if (!loading) setEmailDialogOpen(false);
    };

    // ── Excel export (existing) ───────────────────────────────────────────────

    const handleExcelExportClick = async () => {
        if (selectedRows.length === 0) return;
        setLoading(true);
        setActionType('excel');
        try {
            const blob = await reportsApi.downloadReportByIds(selectedRows);
            const url = window.URL.createObjectURL(blob);
            const link = document.createElement('a');
            link.href = url;
            const timestamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, -5);
            link.setAttribute('download', `reports_register_${timestamp}.xlsx`);
            document.body.appendChild(link);
            link.click();
            setTimeout(() => {
                window.URL.revokeObjectURL(url);
                document.body.removeChild(link);
            }, 100);
            setSnackbar({
                open: true,
                message: getString('exportSuccess') || 'Export successful',
                severity: 'success',
            });
        } catch (error: any) {
            setSnackbar({
                open: true,
                message: error.message || getString('exportFailed') || 'Export failed',
                severity: 'error',
            });
        } finally {
            setLoading(false);
            setActionType(null);
        }
    };

    const isActionLoading = loading && (actionType === 'download' || actionType === 'email');
    const isExcelDisabled = loading && actionType === 'excel';

    return (
        <>
            <Paper
                elevation={3}
                sx={{
                    p: 1.5,
                    mt: 1,
                    borderRadius: 1,
                    backgroundColor: 'background.paper',
                    flexShrink: 0,
                }}
            >
                <Stack direction="row" spacing={2} alignItems="center">
                    <Typography variant="subtitle1">
                        {selectedRows.length > 0
                            ? `${cfl(getString('selected'))}: ${selectedRows.length} ${cfl(getString('reports'))}`
                            : cfl(getString('noReportsSelected'))
                        }
                    </Typography>

                    {/*{filters?.report_group_id != null && (*/}
                    {/*    <Chip*/}
                    {/*        size="small"*/}
                    {/*        color="info"*/}
                    {/*        variant="outlined"*/}
                    {/*        label={getString('reportGroupFilter', { id: filters.report_group_id })}*/}
                    {/*    />*/}
                    {/*)}*/}

                    <Stack direction="row" spacing={1}>
                        {/* Download / Send to Email button */}
                        <Tooltip
                            title={
                                selectedRows.length === 0
                                    ? cfl(getString('selectReportsToDownload') || 'Select reports to download')
                                    : isMultiple
                                        ? cfl(getString('sendSelectedReportsToEmail') || 'Selected reports will be sent to email')
                                        : cfl(getString('downloadSelectedReport') || 'Download selected report')
                            }
                        >
                            <span>
                                <Button
                                    variant="contained"
                                    size="small"
                                    onClick={handleActionClick}
                                    startIcon={
                                        isActionLoading
                                            ? <CircularProgress size={16} color="inherit" />
                                            : isMultiple ? <EmailIcon /> : <DownloadIcon />
                                    }
                                    disabled={loading || selectedRows.length === 0}
                                    color="primary"
                                >
                                    {isActionLoading
                                        ? cfl(isMultiple ? getString('sending') || 'Sending...' : getString('downloading') || 'Downloading...')
                                        : cfl(isMultiple ? getString('sendToEmail') || 'Send to Email' : getString('download') || 'Download')
                                    }
                                </Button>
                            </span>
                        </Tooltip>

                        {/* Excel export button */}
                        <Tooltip
                            title={
                                selectedRows.length === 0
                                    ? cfl(getString('selectReportsToExport') || 'Select reports to export')
                                    : cfl(getString('exportToExcel') || 'Export to Excel')
                            }
                        >
                            <span>
                                <Button
                                    variant="contained"
                                    size="small"
                                    onClick={handleExcelExportClick}
                                    startIcon={
                                        isExcelDisabled
                                            ? <CircularProgress size={16} color="inherit" />
                                            : <TableViewIcon />
                                    }
                                    disabled={loading || selectedRows.length === 0}
                                    color="success"
                                >
                                    {cfl(getString('exportExcelPage') || 'Export Excel Page')}
                                </Button>
                            </span>
                        </Tooltip>
                    </Stack>
                </Stack>
            </Paper>

            {/* Send to email confirmation dialog (2+ selected) */}
            <Dialog
                open={emailDialogOpen}
                onClose={handleCloseEmailDialog}
                maxWidth="sm"
                fullWidth
            >
                <DialogTitle>
                    {cfl(getString('confirmSendToEmail') || 'Send to Email')}
                </DialogTitle>
                <DialogContent>
                    <DialogContentText>
                        {getString('reportEmailConfirmationMessage', {
                            count: selectedRows.length,
                        }) || `You have selected ${selectedRows.length} reports. They will be sent to your email.`}
                    </DialogContentText>
                </DialogContent>
                <DialogActions>
                    <Button onClick={handleCloseEmailDialog} disabled={loading}>
                        {cfl(getString('cancel') || 'Cancel')}
                    </Button>
                    <Button
                        variant="contained"
                        autoFocus
                        onClick={handleConfirmEmail}
                        disabled={loading && actionType === 'email'}
                        startIcon={loading && actionType === 'email' ? <CircularProgress size={20} /> : <EmailIcon />}
                    >
                        {loading && actionType === 'email'
                            ? cfl(getString('sending') || 'Sending...')
                            : cfl(getString('sendToEmail') || 'Send to Email')
                        }
                    </Button>
                </DialogActions>
            </Dialog>

            <Snackbar
                open={snackbar.open}
                autoHideDuration={6000}
                onClose={handleCloseSnackbar}
                anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }}
            >
                <Alert onClose={handleCloseSnackbar} severity={snackbar.severity} sx={{ width: '100%' }}>
                    {snackbar.message}
                </Alert>
            </Snackbar>
        </>
    );
}