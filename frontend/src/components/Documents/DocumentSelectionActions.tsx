// DocumentSelectionActions.tsx - Added multi-document PDF preview carousel
import { useState } from 'react';
import {
    Paper,
    Typography,
    Button,
    Tooltip,
    Stack,
    Dialog,
    DialogTitle,
    DialogContent,
    DialogContentText,
    DialogActions,
    Snackbar,
    Alert,
    CircularProgress,
    Box
} from '@mui/material';
import DownloadIcon from '@mui/icons-material/Download';
import EmailIcon from '@mui/icons-material/Email';
import TableViewIcon from '@mui/icons-material/TableView';
import VisibilityIcon from '@mui/icons-material/Visibility';
import useString from "../../hooks/useString.ts";
import { str } from "../../strings/str.ts";
import cfl from "../../utils/cfl.ts";
import { documentsApi } from "./documentsApi.ts";
import MultiPDFPreviewModal_v_1 from './MultiPDFPreviewModal_v_1.tsx';
import { useForm, FormProvider } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import * as z from 'zod';
import FileTypeSelector_v_1 from '../FileTypeSelector_v_1.tsx';
import { type SelectionActionsProps, type FileType} from './documents.types_v_3.ts';
import type { GetStringFn } from "../../types/getStringFn.ts";

// Define schema for form validation
const createDownloadFormSchema = (getString: GetStringFn) => {
    return z.object({
        file_types: z.array(z.enum(['pdf', 'zip']))
            .min(1, getString('selectFileType') || 'Select at least one file type')
    });
};

type DownloadFormValues = z.infer<ReturnType<typeof createDownloadFormSchema>>;

export default function DocumentSelectionActions
({
     selectedRows,
     documents,
     onClearSelection,
 }: SelectionActionsProps) {
    const getString = useString({ str });
    const downloadFormSchema = createDownloadFormSchema(getString);
    const [downloadDialogOpen, setDownloadDialogOpen] = useState(false);
    const [emailDialogOpen, setEmailDialogOpen] = useState(false);
    const [loading, setLoading] = useState(false);
    const [actionType, setActionType] = useState<'download' | 'email' | 'excel' | null>(null);
    const [multiPreviewOpen, setMultiPreviewOpen] = useState(false);
    const [snackbar, setSnackbar] = useState<{
        open: boolean;
        message: string;
        severity: 'success' | 'error' | 'info';
    }>({
        open: false,
        message: '',
        severity: 'info'
    });

    const MAX_DOCUMENTS_FOR_QUICK_DOWNLOAD = 10;
    const isEmailMode = selectedRows.length > MAX_DOCUMENTS_FOR_QUICK_DOWNLOAD;

    // React Hook Form for file type selection
    const methods = useForm<DownloadFormValues>({
        resolver: zodResolver(downloadFormSchema),
        defaultValues: {
            file_types: ['pdf']
        }
    });

    const { handleSubmit, formState: { errors }, reset, watch } = methods;
    const selectedFileTypes = watch('file_types') || ['pdf'];

    const handleDownloadClick = () => {
        if (selectedRows.length > MAX_DOCUMENTS_FOR_QUICK_DOWNLOAD) {
            setEmailDialogOpen(true);
        } else {
            setDownloadDialogOpen(true);
        }
    };

    const downloadFiles = async (ids: number[], fileTypes: FileType[]) => {
        setLoading(true);
        setActionType('download');
        try {
            const requestBody = {
                id: ids,
                file_type: fileTypes
            };

            console.log('Download request body:', requestBody);

            const response = await documentsApi.downloadFiles(requestBody);

            console.log('Response received:', response);

            const url = window.URL.createObjectURL(response);
            const link = document.createElement('a');
            link.href = url;
            const fileTypeStr = fileTypes.join('_');
            link.setAttribute('download', `documents_${new Date().getTime()}_${fileTypeStr}.zip`);
            document.body.appendChild(link);
            link.click();

            setTimeout(() => {
                window.URL.revokeObjectURL(url);
                document.body.removeChild(link);
            }, 100);

            setSnackbar({
                open: true,
                message: getString('docsDownloadSuccess') || 'Files downloaded successfully',
                severity: 'success'
            });

            return true;
        } catch (error) {
            console.error('Download error details:', error);
            setSnackbar({
                open: true,
                message: (error instanceof Error ? error.message : undefined)
                    || getString('docsDownloadFailed') || 'Failed to download files',
                severity: 'error'
            });
            return false;
        } finally {
            setLoading(false);
            setActionType(null);
        }
    };

    const sendToEmail = async (ids: number[], fileTypes: FileType[]) => {
        setLoading(true);
        setActionType('email');
        try {
            const requestBody = {
                id: ids,
                file_type: fileTypes
            };
            console.log('Download request body (for email):', requestBody);
            await documentsApi.sendToEmail(requestBody);

            setSnackbar({
                open: true,
                message: getString('emailWithDocsSentSuccess') || 'Document files sent to email successfully',
                severity: 'success'
            });

            return true;
        } catch (error) {
            console.error('Email error:', error);
            setSnackbar({
                open: true,
                message: (error instanceof Error ? error.message : undefined)
                    || getString('emailWithDocsSentFailed') || 'Failed to send files to email',
                severity: 'error'
            });
            return false;
        } finally {
            setLoading(false);
            setActionType(null);
        }
    };



    const exportToExcel = async () => {
        setLoading(true);
        setActionType('excel');
        try {
            const blob = await documentsApi.downloadReportByIds(selectedRows);

            const url = window.URL.createObjectURL(blob);
            const link = document.createElement('a');
            link.href = url;
            const timestamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, -5);
            link.setAttribute('download', `documents_register_${timestamp}.xlsx`);
            document.body.appendChild(link);
            link.click();

            setTimeout(() => {
                window.URL.revokeObjectURL(url);
                document.body.removeChild(link);
            }, 100);

            setSnackbar({
                open: true,
                message: getString('excelExportSuccess') || 'Excel register exported successfully',
                severity: 'success'
            });

            return true;
        } catch (error) {
            console.error('Excel export error:', error);
            setSnackbar({
                open: true,
                message: (error instanceof Error ? error.message : undefined)
                    || getString('excelExportFailed') || 'Failed to export Excel register',
                severity: 'error'
            });
            return false;
        } finally {
            setLoading(false);
            setActionType(null);
        }
    };

    const handleExcelExportClick = async () => {
        const success = await exportToExcel();
        if (success) {
            onClearSelection();
        }
    };

    const onDownloadSubmit = async (data: DownloadFormValues) => {
        setDownloadDialogOpen(false);
        const success = await downloadFiles(selectedRows, data.file_types);
        if (success) {
            onClearSelection();
            reset();
        }
    };

    const handleConfirmEmail = async () => {
        setEmailDialogOpen(false);
        const success = await sendToEmail(selectedRows, selectedFileTypes);
        if (success) {
            onClearSelection();
        }
    };

    const handleForceDownload = async () => {
        setEmailDialogOpen(false);
        const success = await downloadFiles(selectedRows, selectedFileTypes);
        if (success) {
            onClearSelection();
        }
    };

    const handleCloseDownloadDialog = () => {
        if (!loading) {
            setDownloadDialogOpen(false);
            reset();
        }
    };

    const handleCloseEmailDialog = () => {
        if (!loading) {
            setEmailDialogOpen(false);
        }
    };

    const handleCloseSnackbar = () => {
        setSnackbar(prev => ({ ...prev, open: false }));
    };

    const isDownloadDisabled = loading && actionType === 'download';
    const isEmailDisabled = loading && actionType === 'email';
    const isExcelDisabled = loading && actionType === 'excel';

    return (
        <>
            <Paper elevation={2} sx={{ p: 2, mb: 1 }}>
                <Stack direction="row" alignItems="center" spacing={2} justifyContent="space-between">
                    <Stack direction="row" alignItems="center" spacing={2}>
                        <Typography variant="subtitle1">
                            {selectedRows.length > 0
                                ? `${cfl(getString('selected'))}: ${selectedRows.length} ${cfl(getString('documents'))}`
                                : cfl(getString('noDocumentsSelected'))
                            }
                        </Typography>

                        <Tooltip title={
                            selectedRows.length === 0
                                ? cfl(getString('selectDocumentsToDownload') || 'Select items to download')
                                : isEmailMode
                                    ? cfl(getString('sendSelectedDocumentsToEmail') || 'Selected documents will be sent to email')
                                    : cfl(getString('downloadSelectedDocuments'))
                        }>
                            <span>
                                <Button
                                    variant="contained"
                                    size="small"
                                    onClick={handleDownloadClick}
                                    startIcon={
                                        isDownloadDisabled
                                            ? <CircularProgress size={16} color="inherit" />
                                            : isEmailMode ? <EmailIcon /> : <DownloadIcon />
                                    }
                                    disabled={loading || selectedRows.length === 0}
                                    color="primary"
                                >
                                    {isDownloadDisabled
                                        ? cfl(getString('downloading') || 'Downloading...')
                                        : isEmailMode
                                            ? cfl(getString('sendToEmail') || 'Send to Email')
                                            : cfl(getString('download'))
                                    }
                                </Button>
                            </span>
                        </Tooltip>

                        <Tooltip title={
                            selectedRows.length === 0
                                ? cfl(getString('selectDocumentsToExport') || 'Select items to export')
                                : cfl(getString('exportToExcel') || 'Export to Excel')
                        }>
                            <span>
                                <Button
                                    variant="contained"
                                    size="small"
                                    onClick={handleExcelExportClick}
                                    startIcon={<TableViewIcon />}
                                    disabled={loading || selectedRows.length === 0}
                                    color="success"
                                >
                                    {isExcelDisabled ? (
                                        <CircularProgress size={20} />
                                    ) : (
                                        cfl(getString('exportExcelPage') || 'Export Excel Page')
                                    )}
                                </Button>
                            </span>
                        </Tooltip>

                        <Tooltip title={
                            selectedRows.length === 0
                                ? cfl(getString('selectDocumentsToPreview') || 'Select items to preview')
                                : `${cfl(getString('previewSelected') || 'Preview selected')} (${selectedRows.length})`
                        }>
                            <span>
                                <Button
                                    variant="contained"
                                    size="small"
                                    onClick={() => setMultiPreviewOpen(true)}
                                    startIcon={<VisibilityIcon />}
                                    disabled={selectedRows.length === 0}
                                    color="info"
                                >
                                    {cfl(getString('previewSelected') || 'Preview')}
                                </Button>
                            </span>
                        </Tooltip>
                    </Stack>
                </Stack>
            </Paper>

            {/* Download Confirmation Dialog */}
            <Dialog
                open={downloadDialogOpen}
                onClose={handleCloseDownloadDialog}
                maxWidth="sm"
                fullWidth
            >
                <FormProvider {...methods}>
                    <form onSubmit={handleSubmit(onDownloadSubmit)}>
                        <DialogTitle>
                            {cfl(getString('confirmDownload') || 'Confirm Download')}
                        </DialogTitle>
                        <DialogContent>
                            <DialogContentText sx={{ mb: 2 }}>
                                {cfl(getString('downloadConfirmationMessage', {
                                    count: selectedRows.length
                                }) || `You are about to download ${selectedRows.length} document(s). Continue?`)}
                            </DialogContentText>

                            <Box sx={{ mt: 2, mb: 1 }}>
                                <FileTypeSelector_v_1 disabled={loading} />
                            </Box>
                        </DialogContent>
                        <DialogActions>
                            <Button
                                onClick={handleCloseDownloadDialog}
                                disabled={loading}
                            >
                                {cfl(getString('cancel') || 'Cancel')}
                            </Button>
                            <Button
                                type="submit"
                                variant="contained"
                                autoFocus
                                disabled={isDownloadDisabled || Object.keys(errors).length > 0}
                                startIcon={isDownloadDisabled ? <CircularProgress size={20} /> : null}
                            >
                                {isDownloadDisabled ?
                                    cfl(getString('downloading') || 'Downloading...') :
                                    cfl(getString('downloadFileTypes', {
                                        types: selectedFileTypes.map(t => t.toUpperCase()).join(', ')
                                    }) || `Download (${selectedFileTypes.map(t => t.toUpperCase()).join(', ')})`)
                                }
                            </Button>
                        </DialogActions>
                    </form>
                </FormProvider>
            </Dialog>

            {/* Email Recommendation Dialog */}
            <Dialog
                open={emailDialogOpen}
                onClose={handleCloseEmailDialog}
                maxWidth="sm"
                fullWidth
            >
                <DialogTitle>
                    {cfl(getString('largeSelectionWarning') || 'Large Selection')}
                </DialogTitle>
                <DialogContent>
                    <DialogContentText sx={{ mb: 2 }}>
                        {cfl(getString('emailRecommendationMessage', {
                            count: selectedRows.length,
                            maxDocuments: MAX_DOCUMENTS_FOR_QUICK_DOWNLOAD
                        }) || `You have selected ${selectedRows.length} documents (more than ${MAX_DOCUMENTS_FOR_QUICK_DOWNLOAD}). For better performance, we recommend sending them to your email.`)}
                    </DialogContentText>

                    <FormProvider {...methods}>
                        <FileTypeSelector_v_1 disabled={loading} />
                    </FormProvider>

                    <DialogContentText variant="body2" color="text.secondary" sx={{ mt: 2 }}>
                        {cfl(getString('downloadAlternativeMessage') || 'You can still download them to your device, but it may take longer.')}
                    </DialogContentText>
                </DialogContent>
                <DialogActions sx={{ justifyContent: 'space-between' }}>
                    <Button
                        onClick={handleCloseEmailDialog}
                        disabled={loading}
                    >
                        {cfl(getString('cancel') || 'Cancel')}
                    </Button>
                    <Stack direction="row" spacing={1}>
                        <Button
                            onClick={handleForceDownload}
                            disabled={isDownloadDisabled || Object.keys(errors).length > 0}
                            startIcon={isDownloadDisabled ? <CircularProgress size={20} /> : <DownloadIcon />}
                            variant="outlined"
                        >
                            {isDownloadDisabled ?
                                cfl(getString('downloading') || 'Downloading...') :
                                cfl(getString('downloadToDevice') || 'Download to Device')
                            }
                        </Button>
                        <Button
                            onClick={handleConfirmEmail}
                            variant="contained"
                            autoFocus
                            disabled={isEmailDisabled || Object.keys(errors).length > 0}
                            startIcon={isEmailDisabled ? <CircularProgress size={20} /> : <EmailIcon />}
                        >
                            {isEmailDisabled ?
                                cfl(getString('sending') || 'Sending...') :
                                cfl(getString('sendToEmail') || 'Send to Email')
                            }
                        </Button>
                    </Stack>
                </DialogActions>
            </Dialog>

            <Snackbar
                open={snackbar.open}
                autoHideDuration={6000}
                onClose={handleCloseSnackbar}
                anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }}
            >
                <Alert
                    onClose={handleCloseSnackbar}
                    severity={snackbar.severity}
                    sx={{ width: '100%' }}
                >
                    {snackbar.message}
                </Alert>
            </Snackbar>

            <MultiPDFPreviewModal_v_1

                open={multiPreviewOpen}
                onClose={() => setMultiPreviewOpen(false)}
                queryKeyName={'doc_comments'}
                essenceName={'document'}
                Ids={selectedRows}
                items={documents}
            />
        </>
    );
}