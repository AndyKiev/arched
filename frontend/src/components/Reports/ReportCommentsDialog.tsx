// ReportCommentsDialog.tsx
import {
    Dialog,
    DialogTitle,
    DialogContent,
    IconButton,
    Box,
    Typography,
} from '@mui/material';
import CloseIcon from '@mui/icons-material/Close';
import ReportCommentsModal from './ReportCommentsModal.tsx';
import type {GetStringFn} from "../../types/getStringFn.ts";

interface ReportInfo {
    id: number;
    name?: string;
    /** Any extra fields you want shown in the header */
    [key: string]: unknown;
}

interface ReportCommentsDialogProps {
    open: boolean;
    onClose: () => void;
    reportId: number;
    reportData?: ReportInfo | null;
    getString: GetStringFn;
}

export default function ReportCommentsDialog({
                                                 open,
                                                 onClose,
                                                 reportId,
                                                 reportData,
                                                 getString,
                                             }: ReportCommentsDialogProps) {
    return (
        <Dialog open={open} onClose={onClose} maxWidth="lg" fullWidth scroll="paper">
            <DialogTitle>
                <Box sx={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'flex-start',
                    gap: 2
                }}>
                    <Box sx={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: 2,
                        flexWrap: 'wrap',
                        flex: 1,
                        minWidth: 0
                    }}>
                        <Typography variant="h6" sx={{ flexShrink: 0 }}>
                            {getString('reportComments')}
                        </Typography>
                        {reportData?.name && (
                            <Typography
                                variant="body2"
                                sx={{
                                    color: 'primary.main',
                                    border: '1px solid',
                                    borderColor: 'primary.main',
                                    borderRadius: 1,
                                    px: 1,
                                    py: 0.5,
                                    wordBreak: 'break-word',
                                    flex: '1 1 auto',
                                    minWidth: 0
                                }}
                            >
                                {reportData.name}
                            </Typography>
                        )}
                    </Box>
                    <IconButton onClick={onClose} size="small" sx={{ flexShrink: 0 }}>
                        <CloseIcon />
                    </IconButton>
                </Box>
            </DialogTitle>

            <DialogContent dividers>
                {open && reportId && (
                    <ReportCommentsModal reportId={reportId} getString={getString} />
                )}
            </DialogContent>
        </Dialog>
    );
}