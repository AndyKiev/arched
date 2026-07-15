// frontend/src/components/dynamicEssenceCrud/components/DeleteConfirmationDialog.tsx
import React from 'react';
import {
    Dialog,
    DialogTitle,
    DialogContent,
    DialogContentText,
    DialogActions,
    Button,
    Box,
    Typography,
    CircularProgress,
    // useTheme
} from '@mui/material';
import WarningIcon from '@mui/icons-material/Warning';
import DeleteIcon from '@mui/icons-material/Delete';
import useString from "../../hooks/useString.ts";
import str from "../../strings/str.ts";

interface DeleteConfirmationDialogProps {
    open: boolean;
    itemName: string;
    entityName: string;
    isDeleting: boolean;
    onClose: () => void;
    onConfirm: () => void;
}

export const DeleteConfirmationDialog: React.FC<DeleteConfirmationDialogProps> = ({
                                                                                      open,
                                                                                      itemName,
                                                                                      entityName,
                                                                                      isDeleting,
                                                                                      onClose,
                                                                                      onConfirm
                                                                                  }) => {
    const getString = useString({ str });
    // const theme = useTheme();

    return (
        <Dialog
            open={open}
            onClose={onClose}
            aria-labelledby="delete-dialog-title"
            aria-describedby="delete-dialog-description"
            maxWidth="sm"
            fullWidth
        >
            <DialogTitle id="delete-dialog-title" sx={{ pb: 1 }}>
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
                    <WarningIcon
                        // sx={{
                        //     color: theme.palette.mode === 'dark'
                        //         ? theme.palette.warning.light
                        //         : theme.palette.warning.main
                        // }}
                    />
                    <Typography variant="h6" component="span">
                        {getString("delete") + ' `' + getString(entityName) + '`' }
                    </Typography>
                </Box>
            </DialogTitle>

            <DialogContent sx={{ pt: 1 }}>
                <DialogContentText id="delete-dialog-description">
                    <Typography variant="body1">
                        {getString("youAreAboutToDelete")}:
                    </Typography>
                    <Box
                        // sx={{
                        //     bgcolor: theme.palette.mode === 'dark'
                        //         ? theme.palette.grey[800]
                        //         : theme.palette.grey[100],
                        //     p: 2,
                        //     borderRadius: 1,
                        //     mb: 2,
                        //     border: `1px solid ${theme.palette.divider}`
                        // }}
                    >
                        <Typography variant="body2" fontWeight="medium">
                            {getString(itemName)}
                        </Typography>
                    </Box>
                    <Typography variant="body2" color="error" fontWeight="medium">
                        {`⚠️` +  ' ' + getString("thisActionCanNotBeUndone")}
                    </Typography>
                </DialogContentText>
            </DialogContent>

            <DialogActions sx={{ px: 3, pb: 3, pt: 1 }}>
                <Button
                    onClick={onClose}
                    color="inherit"
                    disabled={isDeleting}
                    sx={{
                        mr: 1,
                        minWidth: 100
                    }}
                >
                    {getString("cancel")}
                </Button>
                <Button
                    onClick={onConfirm}
                    color="error"
                    variant="contained"
                    disabled={isDeleting}
                    startIcon={
                        isDeleting ? (
                            <CircularProgress size={20} color="inherit" />
                        ) : (
                            <DeleteIcon />
                        )
                    }
                    // sx={{
                    //     minWidth: 120,
                    //     bgcolor: theme.palette.error.main,
                    //     '&:hover': {
                    //         bgcolor: theme.palette.error.dark
                    //     }
                    // }}
                >
                    {isDeleting ? getString("deletingProcess") : getString("delete")}
                </Button>
            </DialogActions>
        </Dialog>
    );
};