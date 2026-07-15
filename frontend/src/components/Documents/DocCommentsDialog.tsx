// DocCommentsDialog.tsx
import {
    Dialog,
    DialogTitle,
    DialogContent,
    IconButton,
    Box,
    Typography,
} from '@mui/material';
import CloseIcon from '@mui/icons-material/Close';
import DocCommentsModal from './DocCommentsModal.tsx';

import type {GetStringFn} from "../../types/getStringFn.ts";

interface DocumentInfo {
    id: number;
    name?: string;
    /** Any extra fields you want shown in the header */
    [key: string]: unknown;
}

interface DocCommentsDialogProps {
    open: boolean;
    onClose: () => void;
    docId: number;
    docData?: DocumentInfo | null;
    getString: GetStringFn;
}

export default function DocCommentsDialog({
                                              open,
                                              onClose,
                                              docId,
                                              docData,
                                              getString,
                                          }: DocCommentsDialogProps) {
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
                            {getString('documentComments')}
                        </Typography>
                        {docData?.name && (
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
                                {docData.name}
                            </Typography>
                        )}
                    </Box>
                    <IconButton onClick={onClose} size="small" sx={{ flexShrink: 0 }}>
                        <CloseIcon />
                    </IconButton>
                </Box>
            </DialogTitle>

            <DialogContent dividers>
                {open && docId && (
                    <DocCommentsModal docId={docId} getString={getString} />
                )}
            </DialogContent>
        </Dialog>
    );
}