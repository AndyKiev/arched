// UploadedDocumentsGrid.tsx
import { DataGrid, type GridColDef } from '@mui/x-data-grid';
import { Box, Typography, IconButton, Tooltip, Chip } from '@mui/material';
import DeleteOutlineIcon from '@mui/icons-material/DeleteOutline';
import { useUploadedDocumentsStore } from './useUploadedDocumentsStore';
import useString from '../../hooks/useString';
import str from '../../strings/str';
import cfl from '../../utils/cfl';
import dayjs from 'dayjs';
import {FileTypeIcon} from "./FileTypeIcon.tsx";

interface UploadedDocumentsGridProps {
    types: Array<{ id: string | number; name: string }>;
}

export function UploadedDocumentsGrid({ types }: UploadedDocumentsGridProps) {
    const { uploadedDocuments, removeUploadedDocument } = useUploadedDocumentsStore();
    const getString = useString({ str });

    const typeMap = new Map(types.map(t => [String(t.id), t.name]));

    const columns: GridColDef[] = [
        {
            field: 'fileName',
            headerName: cfl(getString('file')),
            flex: 1.5,
            minWidth: 180,
            renderCell: (params) => (
                <Box sx={{ display: "flex", alignItems: "center", gap: 1, overflow: "hidden" }}>
                    <FileTypeIcon fileName={params.value as string} />
                    <Typography variant="body2" noWrap>{params.value}</Typography>
                </Box>
            ),
        },
        {
            field: 'name',
            headerName: cfl(getString('documentName')),
            flex: 1.5,
            minWidth: 180,
        },
        {
            field: 'number',
            headerName: cfl(getString('documentNumber')),
            flex: 1,
            minWidth: 130,
        },
        {
            field: 'date',
            headerName: cfl(getString('documentDate')),
            flex: 1,
            minWidth: 120,
            renderCell: (params) => {
                const date = params.value ? dayjs(params.value).format('DD.MM.YYYY') : '—';
                return <Typography variant="body2">{date}</Typography>;
            }
        },
        {
            field: 'doc_type_id',
            headerName: cfl(getString('documentType')),
            flex: 1.2,
            minWidth: 140,
            renderCell: (params) => {
                const typeName = typeMap.get(String(params.value));
                return <Typography variant="body2">{typeName || '—'}</Typography>;
            }
        },
        {
            field: 'direction',
            headerName: cfl(getString('category')),
            flex: 0.9,
            minWidth: 100,
            renderCell: (params) => {
                const directionLabels: Record<string, string> = {
                    in: getString('incoming'),
                    out: getString('outgoing'),
                    internal: getString('internal'),
                };
                return (
                    <Chip
                        size="small"
                        label={directionLabels[params.value] || params.value}
                        variant="outlined"
                    />
                );
            }
        },
        {
            field: 'amount',
            headerName: cfl(getString('amount')),
            flex: 0.9,
            minWidth: 100,
            renderCell: (params) => (
                <Typography variant="body2">
                    {params.value ? Number(params.value).toLocaleString('uk-UA') : '—'}
                </Typography>
            )
        },
        {
            field: 'status',
            headerName: cfl(getString('status')),
            flex: 0.9,
            minWidth: 100,
            renderCell: (params) => (
                <Chip
                    size="small"
                    label={params.value}
                    color={params.value === 'ready' ? 'success' : 'default'}
                    variant="outlined"
                />
            )
        },
        {
            field: 'created',
            headerName: cfl(getString('uploadDate')),
            flex: 1,
            minWidth: 140,
            renderCell: (params) => {
                const date = params.value ? dayjs(params.value).format('DD.MM.YYYY HH:mm') : '—';
                return <Typography variant="body2" fontSize="0.75rem">{date}</Typography>;
            }
        },
        {
            field: '__delete',
            headerName: '',
            width: 48,
            sortable: false,
            filterable: false,
            disableColumnMenu: true,
            renderCell: (params) => (
                <Tooltip title={getString('delete')}>
                    <IconButton
                        size="small"
                        color="error"
                        onClick={(e) => {
                            e.stopPropagation();
                            removeUploadedDocument(params.row.id);
                        }}
                    >
                        <DeleteOutlineIcon fontSize="small" />
                    </IconButton>
                </Tooltip>
            ),
        },
    ];

    if (uploadedDocuments.length === 0) {
        return null;
    }

    return (
        <Box sx={{ mt: 3 }}>
            <Typography variant="subtitle1" fontWeight={600} gutterBottom>
                {getString('successfullyUploadedDocuments')}
            </Typography>
            <Box sx={{ height: 400, width: '100%' }}>
                <DataGrid
                    rows={uploadedDocuments}
                    columns={columns}
                    getRowId={(row) => row.id}
                    autoHeight
                    hideFooter
                    sx={{
                        '& .MuiDataGrid-cell': {
                            fontSize: '0.875rem',
                        },
                    }}
                />
            </Box>
        </Box>
    );
}