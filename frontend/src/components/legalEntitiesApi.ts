// legalEntitiesApi.ts

import { axiosInstance } from '../api/axiosInstance.ts';

export interface LegalEntity {
    id: number;
    name: string;
    reg_number: number | null;
    is_auchan: boolean | null;
    activated: boolean | null;
    method: string;
}

export interface LegalEntityCreate {
    name: string;
    reg_number?: number | null;
    is_auchan?: boolean | null;
    activated?: boolean | null;
    // method: string;
}

export interface LegalEntityPartialUpdate {
    name?: string | null;
    reg_number?: number | null;
    is_auchan?: boolean | null;
    activated?: boolean | null;
    method?: string;
}

interface LegalEntitiesSearchResponse {
    data: LegalEntity[];
    status: number;
    isEmpty: boolean;
}

const API_PATH = '/rosters/legal_entity';
const API_PATH_USER_LE = '/auth/user_legal_entity';

export const legalEntitiesApi = {
    /** GET /rosters/legal_entity?reg_number=...&is_auchan=... */
    searchByRegNumber: async (
        regNumbers: string,
        isAuchan?: boolean,
    ): Promise<LegalEntity[]> => {
        const params: Record<string, unknown> = {};
        if (isAuchan !== undefined) params.is_auchan = isAuchan;
        if (regNumbers.trim()) params.reg_number = regNumbers.trim();

        const response = await axiosInstance.get<LegalEntity[]>(API_PATH, { params });
        return response.data ?? [];
    },

    userLeSearchByRegNumber: async (
        regNumbers: string,
        isAuchan?: boolean,
    ): Promise<LegalEntity[]> => {
        const params: Record<string, unknown> = {};
        if (isAuchan !== undefined) params.is_auchan = isAuchan;
        if (regNumbers.trim()) params.reg_number = regNumbers.trim();

        const response = await axiosInstance.get<LegalEntity[]>(API_PATH_USER_LE, { params });
        return response.data ?? [];
    },




    // getById: async (id: number): Promise<LegalEntity> => {
    //     const response = await axiosInstance.get<LegalEntity>(`${API_PATH}/${id}`);
    //     return response.data;
    // },

    /** GET — same as above but also returns HTTP status (useful for 204 handling) */
    searchByRegNumberFullResponse: async (
        regNumbers: string,
        isAuchan?: boolean,
    ): Promise<LegalEntitiesSearchResponse> => {
        const params: Record<string, unknown> = {};
        if (isAuchan !== undefined) params.is_auchan = isAuchan;
        if (regNumbers.trim()) params.reg_number = regNumbers.trim();

        const response = await axiosInstance.get<LegalEntity[]>(API_PATH, {
            params,
            validateStatus: (s) => (s >= 200 && s < 300) || s === 204,
        });

        return {
            data: response.data ?? [],
            status: response.status,
            isEmpty: response.status === 204 || !response.data || response.data.length === 0,
        };
    },

    /** GET /rosters/legal_entity?name=... */
    searchByName: async (name: string, isAuchan?: boolean): Promise<LegalEntity[]> => {
        const params: Record<string, unknown> = { name };
        if (isAuchan !== undefined) params.is_auchan = isAuchan;

        const response = await axiosInstance.get<LegalEntity[]>(API_PATH, { params });
        return response.data ?? [];
    },

    /** POST /rosters/legal_entity */
    create: async (data: LegalEntityCreate): Promise<LegalEntity> => {
        const response = await axiosInstance.post<LegalEntity>(API_PATH, data);
        return response.data;
    },

    /**
     * PATCH /rosters/legal_entity?legal_entity_id=<id>
     * Body: LegalEntityPartialUpdate — send only the fields you want to change.
     */
    partialUpdate: async (
        id: number,
        update: LegalEntityPartialUpdate,
    ): Promise<LegalEntity> => {
        const response = await axiosInstance.patch<LegalEntity>(
            API_PATH,
            update,
            { params: { legal_entity_id: id } },
        );
        return response.data;
    },

    /** DELETE /rosters/legal_entity?legal_entity_id=<id> */
    remove: async (id: number): Promise<void> => {
        await axiosInstance.delete(API_PATH, { params: { legal_entity_id: id } });
    },
};