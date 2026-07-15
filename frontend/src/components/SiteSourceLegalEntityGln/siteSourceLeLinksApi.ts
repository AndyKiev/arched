// siteSourceLeLinksApi.ts


import {axiosInstance} from "../../api/axiosInstance.ts";

export interface SiteSourceLeLink {
    id: number;
    site_id: number;
    site_name: string;
    auchan_legal_entity_id: number;
    auchan_legal_entity_name: string;
    doc_source_id: number;
    doc_source_name: string;
    gln_id: number;
    gln_value: string;
    is_active: boolean;
}

export interface SiteSourceLeLinkCreate {
    site_id: number;
    gln_id: number;
    auchan_legal_entity_id: number;
    doc_source_id: number;
}

const API_PATH = '/rosters/site_source_le_links';

export const siteSourceLeLinksApi = {
    /** GET /rosters/site_source_le_links?is_active=true|false (optional) */
    search: async (isActive?: boolean): Promise<SiteSourceLeLink[]> => {
        const params: Record<string, unknown> = {};
        if (isActive !== undefined) {
            params.is_active = isActive;
        }

        const response = await axiosInstance.get<SiteSourceLeLink[]>(API_PATH, { params });
        return response.data ?? [];
    },

    /** POST /rosters/site_source_le_links */
    create: async (data: SiteSourceLeLinkCreate): Promise<SiteSourceLeLink> => {
        const response = await axiosInstance.post<SiteSourceLeLink>(API_PATH, data);
        return response.data;
    },

    /** PATCH /rosters/site_source_le_links/toggle_is_active/{site_link_id} */
    toggleActive: async (id: number): Promise<SiteSourceLeLink> => {
        const response = await axiosInstance.patch<SiteSourceLeLink>(
            `${API_PATH}/toggle_is_active/${id}`
        );
        return response.data;
    },
};