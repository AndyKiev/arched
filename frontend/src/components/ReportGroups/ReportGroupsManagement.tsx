// ReportGroupsManagement.tsx
import { useState } from 'react';
import { Box, Button } from '@mui/material';
import AddIcon from '@mui/icons-material/Add';
import ReportGroupsGrid from './ReportGroupsGrid.tsx';
import ReportGroupForm from './ReportGroupForm.tsx';
import useString from '../../hooks/useString.ts';
import { reportGroupStr } from './reportGroupStr.ts';
import str from '../../strings/str.ts';
import cfl from '../../utils/cfl.ts';

export default function ReportGroupsManagement() {
    const getString = useString({ str: { ...str, ...reportGroupStr } });
    const [isFormOpen, setIsFormOpen] = useState(false);

    return (
        <Box>
            <Box sx={{ display: 'flex', gap: 2, mb: 2 }}>
                <Button
                    startIcon={<AddIcon />}
                    onClick={() => setIsFormOpen(true)}
                    variant="contained"
                    size="medium"
                >
                    {cfl(getString('addReportGroup'))}
                </Button>
            </Box>

            <ReportGroupsGrid />

            <ReportGroupForm
                open={isFormOpen}
                onClose={() => setIsFormOpen(false)}
            />
        </Box>
    );
}
