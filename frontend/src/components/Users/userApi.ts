import {axiosInstance} from "../../api/axiosInstance.ts";
import type {User} from "./useUserColumns.tsx";

export const fetchUsers = async (): Promise<User[]> => {
    const response = await axiosInstance.get('/auth/user');
    return response.data ?? [];
};

/**
 * PATCH /auth/user?user_id=X
 * Accepts any subset of { username, full_name, email }
 */
export const updateUser = async ({
                                     id,
                                     data,
                                 }: {
    id: number;
    data: Partial<Pick<User, 'username' | 'full_name' | 'email'>>;
}): Promise<User> => {
    const response = await axiosInstance.patch(`/auth/user?user_id=${id}`, data);
    return response.data;
};

// ──────────────────────────────────────────────────────────────
// Access groups <-> user
// ──────────────────────────────────────────────────────────────

// Add a group to a user
export const addGroupToUser = async ({
                                         user_id,
                                         access_group_id,
                                     }: {
    user_id: number;
    access_group_id: number;
}): Promise<{ details: string }> => {
    const response = await axiosInstance.post('/auth/user_access_group', {
        user_id,
        access_group_id,
    });
    return response.data;
};

// Remove a group from a user - just needs the user_access_group_id
export const removeGroupFromUser = async (
    user_access_group_id: number
): Promise<{ detail: string }> => {
    const response = await axiosInstance.delete(
        `/auth/user_access_group?user_access_group_id=${user_access_group_id}`
    );
    return response.data;
};

// ──────────────────────────────────────────────────────────────
// Legal entities <-> user
// Mirrors the access-group join pattern above.
// Only is_auchan=true entities are linkable (a small set), so we
// preload them once like fetchAccessGroups.
// NOTE: adjust USER_LEGAL_ENTITY_PATH / the query-param name below
// if your backend names them differently.
// ──────────────────────────────────────────────────────────────

const USER_LEGAL_ENTITY_PATH = '/auth/user_legal_entities';

export interface LegalEntityLite {
    id: number;
    name: string;
    reg_number?: number | null;
}

/** GET /rosters/legal_entity?is_auchan=true — all Auchan legal entities */
export const fetchAuchanLegalEntities = async (): Promise<LegalEntityLite[]> => {
    const response = await axiosInstance.get('/rosters/legal_entity', {
        params: { is_auchan: true },
    });
    return response.data ?? [];
};

// Add a legal entity to a user
export const addLegalEntityToUser = async ({
                                               user_id,
                                               legal_entity_id,
                                           }: {
    user_id: number;
    legal_entity_id: number;
}): Promise<{ detail?: string; details?: string }> => {
    const response = await axiosInstance.post(USER_LEGAL_ENTITY_PATH, {
        user_id,
        legal_entity_id,
    });
    return response.data;
};

// Remove a legal entity from a user - just needs the join-row id
export const removeLegalEntityFromUser = async (
    user_legal_entity_id: number
): Promise<{ detail?: string; details?: string }> => {
    const response = await axiosInstance.delete(
        `${USER_LEGAL_ENTITY_PATH}?user_legal_entity_id=${user_legal_entity_id}`
    );
    return response.data;
};

export const deleteUser = async (id: number): Promise<void> => {
    await axiosInstance.delete(`/auth/user?user_id=${id}`);
};