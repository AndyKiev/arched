// components/ExcelUploadButton.tsx
import React, { useRef } from 'react';
import { Button } from '@mui/material';
import UploadFileIcon from '@mui/icons-material/UploadFile';
import type { ChangeEvent } from 'react';

interface ExcelUploadButtonProps {
    onFileSelect: (file: File) => void;
    isLoading?: boolean;
    accept?: string;
}

export const ExcelUploadButton: React.FC<ExcelUploadButtonProps> = ({
                                                                        onFileSelect,
                                                                        isLoading = false,
                                                                        accept = '.xlsx, application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
                                                                    }) => {
    const fileInputRef = useRef<HTMLInputElement>(null);

    const handleFileChange = (event: ChangeEvent<HTMLInputElement>) => {
        const file = event.target.files?.[0];
        if (file) {
            onFileSelect(file);
        }
        // Reset input to allow uploading same file again
        if (fileInputRef.current) {
            fileInputRef.current.value = '';
        }
    };

    const handleButtonClick = () => {
        fileInputRef.current?.click();
    };

    return (
        <>
            <Button
                variant="contained"
                startIcon={<UploadFileIcon />}
                onClick={handleButtonClick}
                disabled={isLoading}
                className="bg-blue-600 hover:bg-blue-700 disabled:bg-gray-400"
            >
                {isLoading ? 'Processing...' : 'Upload Excel File'}
            </Button>

            <input
                type="file"
                ref={fileInputRef}
                onChange={handleFileChange}
                accept={accept}
                className="hidden"
            />
        </>
    );
};