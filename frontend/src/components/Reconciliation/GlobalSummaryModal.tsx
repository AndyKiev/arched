// GlobalSummaryModal.tsx
//
// Dialog showing the reconciliation global summary, one Card per section
// (total requests / matches / discrepancies). Fetches /rosters/global-summary
// via TanStack Query, enabled only while open. Provider values are pre-formatted
// strings from the backend.

import {
    Dialog,
    DialogTitle,
    DialogContent,
    DialogActions,
    Button,
    Box,
    Card,
    CardContent,
    Typography,
    Divider,
    Stack,
    CircularProgress,
    Alert,
} from '@mui/material';
import { useQuery } from '@tanstack/react-query';
import useString from '../../hooks/useString.ts';
import str from '../../strings/str.ts';
import {
    fetchGlobalSummary,
    type GlobalSummarySection,
} from './reconciliationApi.ts';

interface GlobalSummaryModalProps {
    open: boolean;
    onClose: () => void;
}

function SummaryCard({
                         title,
                         section,
                     }: {
    title: string;
    section: GlobalSummarySection;
}) {
    return (
        <Card variant="outlined" sx={{ flex: '1 1 240px', minWidth: 240 }}>
            <CardContent>
                <Typography variant="subtitle2" color="text.secondary">
                    {title}
                </Typography>
                <Typography variant="h5" sx={{ mt: 0.5, mb: 1.5 }}>
                    {section.total_value}
                </Typography>
                <Divider sx={{ mb: 1 }} />
                <Stack spacing={0.5}>
                    {section.providers.map((p) => (
                        <Box
                            key={p.name}
                            sx={{
                                display: 'flex',
                                justifyContent: 'space-between',
                                gap: 2,
                            }}
                        >
                            <Typography variant="body2" color="text.secondary">
                                {p.name}
                            </Typography>
                            <Typography variant="body2" fontWeight={500}>
                                {p.value}
                            </Typography>
                        </Box>
                    ))}
                </Stack>
            </CardContent>
        </Card>
    );
}

export default function GlobalSummaryModal({
                                               open,
                                               onClose,
                                           }: GlobalSummaryModalProps) {
    const getString = useString({ str });

    const {
        data: summary,
        isLoading,
        error,
    } = useQuery({
        queryKey: ['global_summary'],
        queryFn: fetchGlobalSummary,
        enabled: open,
        staleTime: 60 * 1000,
    });

    return (
        <Dialog open={open} onClose={onClose} maxWidth="md" fullWidth>
            <DialogTitle>{getString('globalSummaryTitle')}</DialogTitle>
            <DialogContent dividers>
                {isLoading ? (
                    <Box sx={{ display: 'flex', justifyContent: 'center', p: 4 }}>
                        <CircularProgress />
                    </Box>
                ) : error ? (
                    <Alert severity="error">
                        {getString('errorLoadingSummary', {
                            errorMessage: (error as Error).message,
                        })}
                    </Alert>
                ) : summary ? (
                    <Box
                        sx={{
                            display: 'flex',
                            flexWrap: 'wrap',
                            gap: 2,
                        }}
                    >
                        <SummaryCard
                            title={getString('summaryTotalRequests')}
                            section={summary.total_requests}
                        />
                        <SummaryCard
                            title={getString('summaryMatches')}
                            section={summary.matches}
                        />
                        <SummaryCard
                            title={getString('summaryDiscrepancies')}
                            section={summary.discrepancies}
                        />
                    </Box>
                ) : null}
            </DialogContent>
            <DialogActions>
                <Button variant="contained" onClick={onClose}>
                    {getString('close')}
                </Button>
            </DialogActions>
        </Dialog>
    );
}