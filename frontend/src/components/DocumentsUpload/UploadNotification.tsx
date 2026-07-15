
// UploadNotification.tsx
import { Snackbar, Alert, type AlertColor } from '@mui/material';
// import { useState, useEffect } from 'react';

interface UploadNotificationProps {
    open: boolean;
    message: string;
    severity?: AlertColor;
    onClose: () => void;
    autoHideDuration?: number;
}

export function UploadNotification({
                                       open,
                                       message,
                                       severity = 'success',
                                       onClose,
                                       autoHideDuration = 6000
                                   }: UploadNotificationProps) {
    return (
        <Snackbar
            open={open}
            autoHideDuration={autoHideDuration}
            onClose={onClose}
            anchorOrigin={{ vertical: 'top', horizontal: 'right' }}
        >
            <Alert
                onClose={onClose}
                severity={severity}
                variant="filled"
                sx={{
                    width: '100%',
                    '&.MuiAlert-filledSuccess': {
                        backgroundColor: '#4caf50', // lighter green
                        color: '#ffffff' // force white text
                    }
                }}
            >
                {message}
            </Alert>
        </Snackbar>
    );
}