// useUserColumns.tsx (talent project)
import React, { useState } from 'react';
import type { GridColDef, GridRenderCellParams } from '@mui/x-data-grid';
import {
    Box,
    Typography,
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
import { ReadonlyCell } from './ReadonlyCell.tsx';
import { TextEditCell } from './TextEditCell.tsx';

import type {GetStringFn} from "../../types/getStringFn.ts";
import type { UseMutationResult } from '@tanstack/react-query';

// Updated User interface with user_access_groups + legal_entities_access
export interface User {
    id: number;
    username: string;
    full_name: string;
    email: string;
    group: string[];
    user_access_groups?: Array<{
        user_access_group_id: number;
        access_group_id: number;
        access_group: {
            name: string;
            description?: string | null;
            doc_group_id?: number | null;
            report_group_id?: number | null;
        };
    }>;
    legal_entities_access?: Array<{
        id: number;              // join-row id (user_legal_entity_id) — used for deletion
        legal_entity: {
            id: number;          // legal entity id — used when adding
            name: string;
        };
    }>;
}

interface AccessGroup {
    id: number;
    name: string;
    description?: string;
}

// Linkable legal entities (is_auchan=true), preloaded like access groups
interface LegalEntityOption {
    id: number;
    name: string;
}

interface AddGroupParams {
    user_id: number;
    access_group_id: number;
}

interface AddLegalEntityParams {
    user_id: number;
    legal_entity_id: number;
}

interface UseUserColumnsParams {
    getString: GetStringFn;

    // Inline field editing (username / full_name / email share the same slot)
    editingUserId: number | null;
    editingField: string | null;
    editingValue: string;
    setEditingValue: (v: string) => void;
    onEditFieldClick: (user: User, field: string, event: React.MouseEvent) => void;
    onSaveEdit: (value: string) => void;
    onCancelEdit: () => void;
    updateUserMutation: UseMutationResult<User, Error, { id: number; data: Partial<Pick<User, 'username' | 'full_name' | 'email'>> }, unknown>;

    // Group editing - add/remove functionality
    editingGroupUserId: number | null;
    onEditGroupClick: (user: User, event: React.MouseEvent) => void;
    onCancelGroup: () => void;
    addGroupMutation: UseMutationResult<{ details: string }, Error, AddGroupParams, unknown>;
    removeGroupMutation: UseMutationResult<{ detail: string }, Error, number, unknown>;
    allAccessGroups: AccessGroup[];
    pendingGroupActions: Set<string>;

    // Legal entity editing - add/remove functionality
    editingLegalEntityUserId: number | null;
    onEditLegalEntityClick: (user: User, event: React.MouseEvent) => void;
    onCancelLegalEntity: () => void;
    addLegalEntityMutation: UseMutationResult<{ detail?: string; details?: string }, Error, AddLegalEntityParams, unknown>;
    removeLegalEntityMutation: UseMutationResult<{ detail?: string; details?: string }, Error, number, unknown>;
    allLegalEntities: LegalEntityOption[];
    pendingLegalEntityActions: Set<string>;
}

export function useUserColumns({
                                   getString,
                                   editingUserId,
                                   editingField,
                                   editingValue,
                                   onEditFieldClick,
                                   onSaveEdit,
                                   onCancelEdit,
                                   updateUserMutation,
                                   editingGroupUserId,
                                   onEditGroupClick,
                                   onCancelGroup,
                                   addGroupMutation,
                                   removeGroupMutation,
                                   allAccessGroups,
                                   pendingGroupActions,
                                   editingLegalEntityUserId,
                                   onEditLegalEntityClick,
                                   onCancelLegalEntity,
                                   addLegalEntityMutation,
                                   removeLegalEntityMutation,
                                   allLegalEntities,
                                   pendingLegalEntityActions,
                               }: UseUserColumnsParams): GridColDef[] {

    // Component for adding new groups (shown in edit mode)
    function AddGroupSelect({ user, onClose }: { user: User; onClose: () => void }) {
        const existingGroupNames = new Set(user.group);
        const availableGroups = allAccessGroups.filter(ag => !existingGroupNames.has(ag.name));
        const [selectedGroupId, setSelectedGroupId] = useState<number | null>(null);

        const handleAdd = () => {
            if (selectedGroupId) {
                addGroupMutation.mutate({
                    user_id: user.id,
                    access_group_id: selectedGroupId,
                });
                onClose();
            }
        };

        if (availableGroups.length === 0) {
            return (
                <Typography variant="body2" color="text.secondary" sx={{ p: 1 }}>
                    {getString('noAvailableGroups')}
                </Typography>
            );
        }

        return (
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5, mt: 1 }}>
                <FormControl size="small" sx={{ minWidth: 200 }}>
                    <Select
                        value={selectedGroupId ?? ''}
                        onChange={(e) => setSelectedGroupId(Number(e.target.value))}
                        displayEmpty
                        disabled={addGroupMutation.isPending}
                    >
                        <MenuItem value="" disabled>
                            {getString('selectGroupToAdd')}
                        </MenuItem>
                        {availableGroups.map((ag) => (
                            <MenuItem key={ag.id} value={ag.id}>
                                {ag.name}
                            </MenuItem>
                        ))}
                    </Select>
                </FormControl>
                <IconButton
                    size="small"
                    color="success"
                    onClick={handleAdd}
                    disabled={!selectedGroupId || addGroupMutation.isPending}
                >
                    <CheckIcon sx={{ fontSize: '16px' }} />
                </IconButton>
                <IconButton
                    size="small"
                    color="error"
                    onClick={onClose}
                    disabled={addGroupMutation.isPending}
                >
                    <CloseIcon sx={{ fontSize: '16px' }} />
                </IconButton>
            </Box>
        );
    }

    // Component for adding legal entities (shown in edit mode).
    // Same shape as AddGroupSelect — preloaded is_auchan=true entities in a Select.
    function AddLegalEntitySelect({ user, onClose }: { user: User; onClose: () => void }) {
        const linkedIds = new Set((user.legal_entities_access ?? []).map((le) => le.legal_entity.id));
        const availableEntities = allLegalEntities.filter((le) => !linkedIds.has(le.id));
        const [selectedId, setSelectedId] = useState<number | null>(null);

        const handleAdd = () => {
            if (selectedId) {
                addLegalEntityMutation.mutate({
                    user_id: user.id,
                    legal_entity_id: selectedId,
                });
                onClose();
            }
        };

        if (availableEntities.length === 0) {
            return (
                <Typography variant="body2" color="text.secondary" sx={{ p: 1 }}>
                    {getString('noAvailableLegalEntities')}
                </Typography>
            );
        }

        return (
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5, mt: 1 }}>
                <FormControl size="small" sx={{ minWidth: 280 }}>
                    <Select
                        value={selectedId ?? ''}
                        onChange={(e) => setSelectedId(Number(e.target.value))}
                        displayEmpty
                        disabled={addLegalEntityMutation.isPending}
                    >
                        <MenuItem value="" disabled>
                            {getString('selectLegalEntityToAdd')}
                        </MenuItem>
                        {availableEntities.map((le) => (
                            <MenuItem key={le.id} value={le.id}>
                                {le.name}
                            </MenuItem>
                        ))}
                    </Select>
                </FormControl>
                <IconButton
                    size="small"
                    color="success"
                    onClick={handleAdd}
                    disabled={!selectedId || addLegalEntityMutation.isPending}
                >
                    <CheckIcon sx={{ fontSize: '16px' }} />
                </IconButton>
                <IconButton
                    size="small"
                    color="error"
                    onClick={onClose}
                    disabled={addLegalEntityMutation.isPending}
                >
                    <CloseIcon sx={{ fontSize: '16px' }} />
                </IconButton>
            </Box>
        );
    }

    return [
        {
            field: 'username',
            headerName: cfl(getString('userCode')),
            width: 140,
            renderCell: (params: GridRenderCellParams<User>) => {
                const user = params.row;
                const isEditing = editingUserId === user.id && editingField === 'username';
                return isEditing ? (
                    <TextEditCell
                        value={editingValue}
                        onSave={onSaveEdit}
                        onCancel={onCancelEdit}
                        isPending={updateUserMutation.isPending}
                    />
                ) : (
                    <ReadonlyCell
                        value={user.username}
                        onEdit={(e) => onEditFieldClick(user, 'username', e)}
                        editTitle={getString('editUsername')}
                    />
                );
            },
        },
        {
            field: 'full_name',
            headerName: cfl(getString('fullName')),
            flex: 1,
            minWidth: 180,
            renderCell: (params: GridRenderCellParams<User>) => {
                const user = params.row;
                const isEditing = editingUserId === user.id && editingField === 'full_name';
                return isEditing ? (
                    <TextEditCell
                        value={editingValue}
                        onSave={onSaveEdit}
                        onCancel={onCancelEdit}
                        isPending={updateUserMutation.isPending}
                    />
                ) : (
                    <ReadonlyCell
                        value={user.full_name}
                        onEdit={(e) => onEditFieldClick(user, 'full_name', e)}
                        editTitle={getString('editFullName')}
                    />
                );
            },
        },
        {
            field: 'email',
            headerName: cfl(getString('email')),
            flex: 1,
            minWidth: 200,
            renderCell: (params: GridRenderCellParams<User>) => {
                const user = params.row;
                const isEditing = editingUserId === user.id && editingField === 'email';
                return isEditing ? (
                    <TextEditCell
                        value={editingValue}
                        onSave={onSaveEdit}
                        onCancel={onCancelEdit}
                        isPending={updateUserMutation.isPending}
                    />
                ) : (
                    <ReadonlyCell
                        value={user.email}
                        onEdit={(e) => onEditFieldClick(user, 'email', e)}
                        editTitle={getString('editEmail')}
                        placeholder={getString('noEmail')}
                    />
                );
            },
        },
        {
            field: 'group',
            headerName: cfl(getString('groups')),
            flex: 1,
            minWidth: 300,
            sortable: false,
            renderCell: (params: GridRenderCellParams<User>) => {
                const user = params.row;
                const isEditing = editingGroupUserId === user.id;

                return (
                    <Box sx={{ width: '100%' }}>
                        {/* Existing groups display */}
                        <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 0.5, alignItems: 'center' }}>
                            {user.group.length > 0 ? (
                                user.group.map((g: string) => {
                                    const userAccessGroup = user.user_access_groups?.find(
                                        (ug) => ug.access_group?.name === g
                                    );
                                    const isPendingRemove = pendingGroupActions.has(`${user.id}-remove-${g}`);

                                    return (
                                        <Chip
                                            key={g}
                                            label={g}
                                            size="small"
                                            variant="outlined"
                                            color="primary"
                                            onDelete={isEditing && userAccessGroup ? () => {
                                                removeGroupMutation.mutate(userAccessGroup.user_access_group_id);
                                            } : undefined}
                                            deleteIcon={isEditing ? <DeleteIcon /> : undefined}
                                            disabled={isPendingRemove || removeGroupMutation.isPending}
                                        />
                                    );
                                })
                            ) : (
                                <Typography variant="body2" color="text.secondary">
                                    {getString('noGroups')}
                                </Typography>
                            )}

                            {/* Edit button - toggles add mode */}
                            {!isEditing && (
                                <Tooltip title={getString('editGroups')}>
                                    <IconButton
                                        size="small"
                                        color="primary"
                                        onClick={(e) => onEditGroupClick(user, e)}
                                        sx={{ padding: '2px', ml: 0.5 }}
                                    >
                                        <EditIcon sx={{ fontSize: '16px' }} />
                                    </IconButton>
                                </Tooltip>
                            )}
                        </Box>

                        {/* Add group selector (shown in edit mode) */}
                        {isEditing && (
                            <AddGroupSelect user={user} onClose={onCancelGroup} />
                        )}
                    </Box>
                );
            },
        },
        {
            field: 'legal_entities',
            headerName: cfl(getString('legalEntities')),
            flex: 1,
            minWidth: 300,
            sortable: false,
            renderCell: (params: GridRenderCellParams<User>) => {
                const user = params.row;
                const isEditing = editingLegalEntityUserId === user.id;
                const entries = user.legal_entities_access ?? [];

                return (
                    <Box sx={{ width: '100%' }}>
                        {/* Existing legal entities display */}
                        <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 0.5, alignItems: 'center' }}>
                            {entries.length > 0 ? (
                                entries.map((le) => {
                                    const isPendingRemove = pendingLegalEntityActions.has(`${user.id}-remove-${le.id}`);

                                    return (
                                        <Chip
                                            key={le.id}
                                            label={le.legal_entity.name}
                                            size="small"
                                            variant="outlined"
                                            color="secondary"
                                            onDelete={isEditing ? () => {
                                                removeLegalEntityMutation.mutate(le.id);
                                            } : undefined}
                                            deleteIcon={isEditing ? <DeleteIcon /> : undefined}
                                            disabled={isPendingRemove || removeLegalEntityMutation.isPending}
                                        />
                                    );
                                })
                            ) : (
                                <Typography variant="body2" color="text.secondary">
                                    {getString('noLegalEntities')}
                                </Typography>
                            )}

                            {/* Edit button - toggles add mode */}
                            {!isEditing && (
                                <Tooltip title={getString('editLegalEntities')}>
                                    <IconButton
                                        size="small"
                                        color="primary"
                                        onClick={(e) => onEditLegalEntityClick(user, e)}
                                        sx={{ padding: '2px', ml: 0.5 }}
                                    >
                                        <EditIcon sx={{ fontSize: '16px' }} />
                                    </IconButton>
                                </Tooltip>
                            )}
                        </Box>

                        {/* Add legal entity selector (shown in edit mode) */}
                        {isEditing && (
                            <AddLegalEntitySelect user={user} onClose={onCancelLegalEntity} />
                        )}
                    </Box>
                );
            },
        },
    ];
}