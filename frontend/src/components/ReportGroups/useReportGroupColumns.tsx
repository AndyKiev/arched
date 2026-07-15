// useReportGroupColumns.tsx
import React, { useState, useEffect } from 'react';
import type { RefObject } from 'react';
import type { GridColDef, GridRenderCellParams } from '@mui/x-data-grid';
import { Box, Typography, TextField, IconButton, Tooltip } from '@mui/material';
import EditIcon from '@mui/icons-material/Edit';
import CheckIcon from '@mui/icons-material/Check';
import CloseIcon from '@mui/icons-material/Close';
import DeleteIcon from '@mui/icons-material/Delete';
import cfl from '../../utils/cfl.ts';
import type { EditableCellProps } from '../AccessGroups/types.ts';
import type { GetStringFn } from '../../types/getStringFn.ts';

// ── Types ──────────────────────────────────────────────────────────────────────

export interface ReportGroup {
    id: number;
    name: string;
    key: string;
}

interface UseReportGroupColumnsParams {
    getString: GetStringFn;

    editingGroupId: number | null;
    editingField: string | null;

    editingNameRef: RefObject<string>;
    editingKeyRef: RefObject<string>;

    setEditingName: (value: string) => void;
    setEditingKey: (value: string) => void;

    onEditFieldClick: (group: ReportGroup, field: string, event: React.MouseEvent) => void;
    onSaveEdit: (field: string) => void;
    onCancelEdit: () => void;
    onDeleteGroup: (group: ReportGroup, event: React.MouseEvent) => void;

    updateGroupMutation: { isPending: boolean };
    deleteGroupMutation: { isPending: boolean };
}

// ── Component ──────────────────────────────────────────────────────────────────

export function useReportGroupColumns({
    getString,
    editingGroupId,
    editingField,
    editingNameRef,
    editingKeyRef,
    setEditingName,
    setEditingKey,
    onEditFieldClick,
    onSaveEdit,
    onCancelEdit,
    onDeleteGroup,
    updateGroupMutation,
    deleteGroupMutation,
}: UseReportGroupColumnsParams): GridColDef[] {

    function Cell(props: EditableCellProps) {
        const [value, setValue] = useState(props.initialValue);

        useEffect(() => {
            props.onValueChange(props.initialValue);
            // eslint-disable-next-line react-hooks/exhaustive-deps
        }, []);

        const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
            setValue(e.target.value);
            props.onValueChange(e.target.value);
        };

        const handleKeyDown = (e: React.KeyboardEvent) => {
            e.stopPropagation();
            if (e.key === 'Enter') props.onSave(props.field);
            else if (e.key === 'Escape') props.onCancel();
        };

        return (
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5, width: '100%' }}>
                <TextField
                    size="small"
                    value={value}
                    onChange={handleChange}
                    onKeyDown={handleKeyDown}
                    placeholder={props.placeholder}
                    disabled={props.isPending}
                    autoFocus
                    fullWidth
                    onClick={(e) => e.stopPropagation()}
                />
                <Tooltip title={getString('save')}>
                    <IconButton
                        size="small"
                        color="success"
                        onClick={(e) => { e.stopPropagation(); props.onSave(props.field); }}
                        disabled={props.isPending}
                    >
                        <CheckIcon fontSize="small" />
                    </IconButton>
                </Tooltip>
                <Tooltip title={getString('cancel')}>
                    <IconButton
                        size="small"
                        color="error"
                        onClick={(e) => { e.stopPropagation(); props.onCancel(); }}
                        disabled={props.isPending}
                    >
                        <CloseIcon fontSize="small" />
                    </IconButton>
                </Tooltip>
            </Box>
        );
    }

    return [
        {
            field: 'id',
            headerName: 'ID',
            width: 70,
            sortable: true,
        },
        {
            field: 'name',
            headerName: cfl(getString('name')),
            flex: 1,
            minWidth: 200,
            renderCell: (params: GridRenderCellParams<ReportGroup>) => {
                const group = params.row;
                const isEditing = editingGroupId === group.id && editingField === 'name';

                return isEditing ? (
                    <Cell
                        initialValue={editingNameRef.current ?? group.name}
                        field="name"
                        onValueChange={setEditingName}
                        onSave={onSaveEdit}
                        onCancel={onCancelEdit}
                        isPending={updateGroupMutation.isPending}
                        placeholder={getString('reportGroupName')}
                    />
                ) : (
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                        <Typography variant="body2" fontWeight="medium">
                            {group.name}
                        </Typography>
                        <Tooltip title={getString('editReportGroupName')}>
                            <IconButton
                                size="small"
                                color="primary"
                                onClick={(e) => onEditFieldClick(group, 'name', e)}
                                sx={{ padding: '2px' }}
                            >
                                <EditIcon sx={{ fontSize: '16px' }} />
                            </IconButton>
                        </Tooltip>
                    </Box>
                );
            },
        },
        {
            field: 'key',
            headerName: cfl(getString('key')),
            flex: 1,
            minWidth: 180,
            renderCell: (params: GridRenderCellParams<ReportGroup>) => {
                const group = params.row;
                const isEditing = editingGroupId === group.id && editingField === 'key';

                return isEditing ? (
                    <Cell
                        initialValue={editingKeyRef.current ?? group.key}
                        field="key"
                        onValueChange={setEditingKey}
                        onSave={onSaveEdit}
                        onCancel={onCancelEdit}
                        isPending={updateGroupMutation.isPending}
                        placeholder={getString('reportGroupKey')}
                    />
                ) : (
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                        <Typography variant="body2" fontFamily="monospace">
                            {group.key}
                        </Typography>
                        <Tooltip title={getString('editReportGroupKey')}>
                            <IconButton
                                size="small"
                                color="primary"
                                onClick={(e) => onEditFieldClick(group, 'key', e)}
                                sx={{ padding: '2px' }}
                            >
                                <EditIcon sx={{ fontSize: '16px' }} />
                            </IconButton>
                        </Tooltip>
                    </Box>
                );
            },
        },
        {
            field: 'actions',
            headerName: cfl(getString('actions')),
            width: 80,
            sortable: false,
            filterable: false,
            renderCell: (params: GridRenderCellParams<ReportGroup>) => (
                <Tooltip title={getString('deleteReportGroup')}>
                    <IconButton
                        size="small"
                        color="error"
                        onClick={(e) => onDeleteGroup(params.row, e)}
                        disabled={deleteGroupMutation.isPending}
                    >
                        <DeleteIcon fontSize="small" />
                    </IconButton>
                </Tooltip>
            ),
        },
    ];
}
