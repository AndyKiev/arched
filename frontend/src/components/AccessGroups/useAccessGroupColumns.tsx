// useAccessGroupColumns.tsx
import React, { useState } from 'react';
import type { RefObject } from 'react';
import type { GridColDef, GridRenderCellParams } from '@mui/x-data-grid';
import {
    Box,
    Typography,
    TextField,
    IconButton,
    Tooltip,
    Chip,
    MenuItem,
    Select,
    FormControl,
} from '@mui/material';
import EditIcon from '@mui/icons-material/Edit';
import CheckIcon from '@mui/icons-material/Check';
import CloseIcon from '@mui/icons-material/Close';
import DeleteIcon from '@mui/icons-material/Delete';
import cfl from '../../utils/cfl.ts';
import type { EditableCellProps } from './types.ts';
import type { GetStringFn } from '../../types/getStringFn.ts';
import type { UseMutationResult } from '@tanstack/react-query';

// ── Types ──────────────────────────────────────────────────────────────────────

export interface ReportAccessGroupEntry {
    id: number;
    report_group_id: number;
    access_group_id: number;
    report_group: { id: number; name: string; key: string };
}

export interface DocAccessGroupEntry {
    id: number;
    doc_group_id: number;
    access_group_id: number;
    doc_group: { id: number; name: string; description?: string };
}

interface ReportGroupOption {
    id: number;
    name: string;
    key: string;
}

interface DocGroupOption {
    id: number;
    name: string;
    description?: string;
}

export interface AccessGroup {
    id: number;
    name: string;
    description?: string;
    report_access_groups?: ReportAccessGroupEntry[];
    doc_access_groups?: DocAccessGroupEntry[];
}

interface UseAccessGroupColumnsParams {
    getString: GetStringFn;

    // ── Name / description inline editing ──
    editingGroupId: number | null;
    editingField: string | null;
    editingNameRef: RefObject<string>;
    editingDescriptionRef: RefObject<string>;
    setEditingName: (value: string) => void;
    setEditingDescription: (value: string) => void;
    onEditFieldClick: (group: AccessGroup, field: string, event: React.MouseEvent) => void;
    onSaveEdit: (field: string) => void;
    onCancelEdit: () => void;
    updateGroupMutation: { isPending: boolean };

    // ── Delete access group ──
    onDeleteGroup: (group: AccessGroup, event: React.MouseEvent) => void;
    deleteGroupMutation: { isPending: boolean };

    // ── Report group linking ──
    editingReportGroupId: number | null;
    onEditReportGroupClick: (group: AccessGroup, event: React.MouseEvent) => void;
    onCancelReportGroup: () => void;
    allReportGroups: ReportGroupOption[];
    linkReportGroupMutation: UseMutationResult<void, Error, { report_group_id: number; access_group_id: number }, unknown>;
    unlinkReportGroupMutation: UseMutationResult<void, Error, number, unknown>;

    // ── Doc group linking ──
    editingDocGroupId: number | null;
    onEditDocGroupClick: (group: AccessGroup, event: React.MouseEvent) => void;
    onCancelDocGroup: () => void;
    allDocGroups: DocGroupOption[];
    linkDocGroupMutation: UseMutationResult<void, Error, { doc_group_id: number; access_group_id: number }, unknown>;
    unlinkDocGroupMutation: UseMutationResult<void, Error, number, unknown>;

    setSnackbar: (s: { open: boolean; message: string; severity: 'success' | 'error' }) => void;
}

// ── Hook ───────────────────────────────────────────────────────────────────────

export function useAccessGroupColumns({
    getString,
    editingGroupId,
    editingField,
    editingNameRef,
    editingDescriptionRef,
    setEditingName,
    setEditingDescription,
    onEditFieldClick,
    onSaveEdit,
    onCancelEdit,
    updateGroupMutation,
    onDeleteGroup,
    deleteGroupMutation,
    editingReportGroupId,
    onEditReportGroupClick,
    onCancelReportGroup,
    allReportGroups,
    linkReportGroupMutation,
    unlinkReportGroupMutation,
    editingDocGroupId,
    onEditDocGroupClick,
    onCancelDocGroup,
    allDocGroups,
    linkDocGroupMutation,
    unlinkDocGroupMutation,
    setSnackbar,
}: UseAccessGroupColumnsParams): GridColDef[] {

    // ── Inline text edit cell ─────────────────────────────────────────────────
    function Cell(props: EditableCellProps) {
        const [value, setValue] = useState(props.initialValue);

        const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
            setValue(e.target.value);
            props.onValueChange(e.target.value);
        };

        React.useEffect(() => { props.onValueChange(props.initialValue); }, []); // eslint-disable-line react-hooks/exhaustive-deps

        const handleKeyDown = (e: React.KeyboardEvent) => {
            e.stopPropagation();
            if (e.key === 'Enter' && !props.multiline) props.onSave(props.field);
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
                    multiline={props.multiline}
                    maxRows={props.multiline ? 3 : undefined}
                    onClick={(e) => e.stopPropagation()}
                />
                <Tooltip title={getString('save')}>
                    <IconButton size="small" color="success"
                        onClick={(e) => { e.stopPropagation(); props.onSave(props.field); }}
                        disabled={props.isPending}>
                        <CheckIcon fontSize="small" />
                    </IconButton>
                </Tooltip>
                <Tooltip title={getString('cancel')}>
                    <IconButton size="small" color="error"
                        onClick={(e) => { e.stopPropagation(); props.onCancel(); }}
                        disabled={props.isPending}>
                        <CloseIcon fontSize="small" />
                    </IconButton>
                </Tooltip>
            </Box>
        );
    }

    // ── Add-report-group dropdown ─────────────────────────────────────────────
    function AddReportGroupSelect({ group, onClose }: { group: AccessGroup; onClose: () => void }) {
        const linkedIds = new Set((group.report_access_groups ?? []).map((e) => e.report_group_id));
        const available = allReportGroups.filter((rg) => !linkedIds.has(rg.id));
        const [selectedId, setSelectedId] = useState<number | ''>('');

        const handleAdd = () => {
            if (!selectedId) return;
            linkReportGroupMutation.mutate(
                { report_group_id: selectedId as number, access_group_id: group.id },
                { onSuccess: onClose },
            );
        };

        if (available.length === 0) {
            return (
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5, mt: 0.5 }}>
                    <Typography variant="body2" color="text.secondary" sx={{ fontSize: '0.75rem' }}>
                        {getString('noAvailableReportGroups')}
                    </Typography>
                    <IconButton size="small" color="error" onClick={onClose}>
                        <CloseIcon sx={{ fontSize: '16px' }} />
                    </IconButton>
                </Box>
            );
        }

        return (
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5, mt: 0.5 }}
                onClick={(e) => e.stopPropagation()}>
                <FormControl size="small" sx={{ minWidth: 200 }}>
                    <Select
                        variant="outlined"
                        value={selectedId}
                        onChange={(e) => setSelectedId(Number(e.target.value))}
                        displayEmpty
                        disabled={linkReportGroupMutation.isPending}
                    >
                        <MenuItem value="" disabled>
                            {getString('selectReportGroup')}
                        </MenuItem>
                        {available.map((rg) => (
                            <MenuItem key={rg.id} value={rg.id}>
                                {rg.name}{' '}
                                <Typography component="span" variant="caption" color="text.secondary" sx={{ ml: 0.5 }}>
                                    ({rg.key})
                                </Typography>
                            </MenuItem>
                        ))}
                    </Select>
                </FormControl>
                <IconButton size="small" color="success"
                    onClick={handleAdd}
                    disabled={!selectedId || linkReportGroupMutation.isPending}>
                    <CheckIcon sx={{ fontSize: '16px' }} />
                </IconButton>
                <IconButton size="small" color="error"
                    onClick={onClose}
                    disabled={linkReportGroupMutation.isPending}>
                    <CloseIcon sx={{ fontSize: '16px' }} />
                </IconButton>
            </Box>
        );
    }

    // ── Add-doc-group dropdown ────────────────────────────────────────────────
    function AddDocGroupSelect({ group, onClose }: { group: AccessGroup; onClose: () => void }) {
        const linkedIds = new Set((group.doc_access_groups ?? []).map((e) => e.doc_group_id));
        const available = allDocGroups.filter((dg) => !linkedIds.has(dg.id));
        const [selectedId, setSelectedId] = useState<number | ''>('');

        const handleAdd = () => {
            if (!selectedId) return;
            linkDocGroupMutation.mutate(
                { doc_group_id: selectedId as number, access_group_id: group.id },
                { onSuccess: onClose },
            );
        };

        if (available.length === 0) {
            return (
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5, mt: 0.5 }}>
                    <Typography variant="body2" color="text.secondary" sx={{ fontSize: '0.75rem' }}>
                        {getString('noAvailableDocGroups')}
                    </Typography>
                    <IconButton size="small" color="error" onClick={onClose}>
                        <CloseIcon sx={{ fontSize: '16px' }} />
                    </IconButton>
                </Box>
            );
        }

        return (
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5, mt: 0.5 }}
                onClick={(e) => e.stopPropagation()}>
                <FormControl size="small" sx={{ minWidth: 200 }}>
                    <Select
                        variant="outlined"
                        value={selectedId}
                        onChange={(e) => setSelectedId(Number(e.target.value))}
                        displayEmpty
                        disabled={linkDocGroupMutation.isPending}
                    >
                        <MenuItem value="" disabled>
                            {getString('selectDocGroup')}
                        </MenuItem>
                        {available.map((dg) => (
                            <MenuItem key={dg.id} value={dg.id}>
                                {dg.name}
                            </MenuItem>
                        ))}
                    </Select>
                </FormControl>
                <IconButton size="small" color="success"
                    onClick={handleAdd}
                    disabled={!selectedId || linkDocGroupMutation.isPending}>
                    <CheckIcon sx={{ fontSize: '16px' }} />
                </IconButton>
                <IconButton size="small" color="error"
                    onClick={onClose}
                    disabled={linkDocGroupMutation.isPending}>
                    <CloseIcon sx={{ fontSize: '16px' }} />
                </IconButton>
            </Box>
        );
    }

    // ── Columns ────────────────────────────────────────────────────────────────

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
            renderCell: (params: GridRenderCellParams<AccessGroup>) => {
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
                        placeholder={getString('groupName')}
                    />
                ) : (
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1,
                        '&:hover .edit-icon': { opacity: 1 } }}>
                        <Typography variant="body2" fontWeight="medium">{group.name}</Typography>
                        <Tooltip title={getString('editGroupName')}>
                            <IconButton size="small" color="primary"
                                onClick={(e) => onEditFieldClick(group, 'name', e)}
                                className="edit-icon"
                                sx={{ padding: '2px', opacity: 0, transition: 'opacity 0.15s' }}>
                                <EditIcon sx={{ fontSize: '16px' }} />
                            </IconButton>
                        </Tooltip>
                    </Box>
                );
            },
        },
        {
            field: 'description',
            headerName: cfl(getString('description')),
            flex: 1,
            minWidth: 220,
            sortable: false,
            renderCell: (params: GridRenderCellParams<AccessGroup>) => {
                const group = params.row;
                const isEditing = editingGroupId === group.id && editingField === 'description';
                return isEditing ? (
                    <Cell
                        initialValue={editingDescriptionRef.current ?? group.description ?? ''}
                        field="description"
                        onValueChange={setEditingDescription}
                        onSave={onSaveEdit}
                        onCancel={onCancelEdit}
                        isPending={updateGroupMutation.isPending}
                        placeholder={getString('description')}
                        multiline
                    />
                ) : (
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, width: '100%',
                        '&:hover .edit-icon': { opacity: 1 } }}>
                        <Typography variant="body2"
                            color={group.description ? 'text.primary' : 'text.secondary'}>
                            {group.description || getString('noDescription')}
                        </Typography>
                        <Tooltip title={getString('editGroupDescription')}>
                            <IconButton size="small" color="primary"
                                onClick={(e) => onEditFieldClick(group, 'description', e)}
                                className="edit-icon"
                                sx={{ padding: '2px', opacity: 0, flexShrink: 0, transition: 'opacity 0.15s' }}>
                                <EditIcon sx={{ fontSize: '16px' }} />
                            </IconButton>
                        </Tooltip>
                    </Box>
                );
            },
        },
        {
            field: 'report_access_groups',
            headerName: cfl(getString('reportGroupsColumn')),
            flex: 2,
            minWidth: 300,
            sortable: true,
            filterable: false,
            renderCell: (params: GridRenderCellParams<AccessGroup>) => {
                const group = params.row;
                const entries = group.report_access_groups ?? [];
                const isEditing = editingReportGroupId === group.id;

                return (
                    <Box sx={{ width: '100%', py: 0.5 }} onClick={(e) => e.stopPropagation()}>
                        <Box sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 0.5 }}>
                            {entries.length === 0 && !isEditing && (
                                <Typography variant="body2" color="text.secondary"
                                    sx={{ fontSize: '0.8rem', fontStyle: 'italic' }}>
                                    {getString('noLinkedReportGroups')}
                                </Typography>
                            )}

                            {entries.map((entry) => (
                                <Chip
                                    key={entry.id}
                                    label={entry.report_group.name}
                                    size="small"
                                    variant="outlined"
                                    color="primary"
                                    onDelete={isEditing ? () => unlinkReportGroupMutation.mutate(entry.id) : undefined}
                                    deleteIcon={isEditing ? <DeleteIcon /> : undefined}
                                    disabled={unlinkReportGroupMutation.isPending}
                                    sx={{ maxWidth: 160 }}
                                />
                            ))}

                            {!isEditing && (
                                <Tooltip title={getString('linkReportGroup')}>
                                    <IconButton size="small" color="primary"
                                        onClick={(e) => onEditReportGroupClick(group, e)}
                                        sx={{ padding: '2px' }}>
                                        <EditIcon sx={{ fontSize: '16px' }} />
                                    </IconButton>
                                </Tooltip>
                            )}
                        </Box>

                        {isEditing && (
                            <AddReportGroupSelect group={group} onClose={onCancelReportGroup} />
                        )}
                    </Box>
                );
            },
        },
        {
            field: 'doc_access_groups',
            headerName: cfl(getString('docGroupsColumn')),
            flex: 2,
            minWidth: 300,
            sortable: true,
            filterable: false,
            renderCell: (params: GridRenderCellParams<AccessGroup>) => {
                const group = params.row;
                const entries = group.doc_access_groups ?? [];
                const isEditing = editingDocGroupId === group.id;

                return (
                    <Box sx={{ width: '100%', py: 0.5 }} onClick={(e) => e.stopPropagation()}>
                        <Box sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 0.5 }}>
                            {entries.length === 0 && !isEditing && (
                                <Typography variant="body2" color="text.secondary"
                                    sx={{ fontSize: '0.8rem', fontStyle: 'italic' }}>
                                    {getString('noLinkedDocGroups')}
                                </Typography>
                            )}

                            {entries.map((entry) => (
                                <Chip
                                    key={entry.id}
                                    label={entry.doc_group.name}
                                    size="small"
                                    variant="outlined"
                                    color="secondary"
                                    onDelete={isEditing ? () => unlinkDocGroupMutation.mutate(entry.id) : undefined}
                                    deleteIcon={isEditing ? <DeleteIcon /> : undefined}
                                    disabled={unlinkDocGroupMutation.isPending}
                                    sx={{ maxWidth: 160 }}
                                />
                            ))}

                            {!isEditing && (
                                <Tooltip title={getString('linkDocGroup')}>
                                    <IconButton size="small" color="secondary"
                                        onClick={(e) => onEditDocGroupClick(group, e)}
                                        sx={{ padding: '2px' }}>
                                        <EditIcon sx={{ fontSize: '16px' }} />
                                    </IconButton>
                                </Tooltip>
                            )}
                        </Box>

                        {isEditing && (
                            <AddDocGroupSelect group={group} onClose={onCancelDocGroup} />
                        )}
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
            renderCell: (params: GridRenderCellParams<AccessGroup>) => (
                <Tooltip title={getString('deleteGroupTitle')}>
                    <IconButton size="small" color="error"
                        onClick={(e) => onDeleteGroup(params.row, e)}
                        disabled={deleteGroupMutation.isPending}>
                        <DeleteIcon fontSize="small" />
                    </IconButton>
                </Tooltip>
            ),
        },
    ];
}
