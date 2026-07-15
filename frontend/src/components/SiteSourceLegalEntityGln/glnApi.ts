// glnApi.ts

import {axiosInstance} from "../../api/axiosInstance.ts";

export interface Gln {
    id: number;
    gln: string;
    is_active: boolean;
}

export interface GlnCreate {
    gln: string;
}

const API_PATH = '/rosters/glns';

export const glnApi = {
    /** GET /rosters/glns */
    getAll: async (): Promise<Gln[]> => {
        const response = await axiosInstance.get<Gln[]>(API_PATH);
        return response.data ?? [];
    },

    /** POST /rosters/glns */
    create: async (data: GlnCreate): Promise<Gln> => {
        const response = await axiosInstance.post<Gln>(API_PATH, data);
        return response.data;
    },


    /** PATCH /rosters/glns/{gln_id}/toggle */
    toggleActive: async (id: number): Promise<Gln> => {
        const response = await axiosInstance.patch<Gln>(`${API_PATH}/toggle_is_active/${id}`);
        return response.data;
    },

    /** DELETE /rosters/glns/{gln_id} */
    remove: async (id: number): Promise<void> => {
        await axiosInstance.delete(`${API_PATH}/${id}`);
    },
};