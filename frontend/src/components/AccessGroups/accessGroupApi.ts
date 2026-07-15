import type {AccessGroup} from "./useAccessGroupColumns.tsx";
import {axiosInstance} from "../../api/axiosInstance.ts";

export const fetchAccessGroups = async (): Promise<AccessGroup[]> => {
    const response = await axiosInstance.get('/auth/access_group');
    return response.data ?? [];
};


export const updateAccessGroup = async ({
                                     id,
                                     data,
                                 }: {
    id: number;
    data: Partial<AccessGroup>;
}): Promise<AccessGroup> => {
    const response = await axiosInstance.patch(`/auth/access_group?access_group_id=${id}`, data);
    return response.data;
};

export const deleteAccessGroup = async (id: number): Promise<void> => {
    await axiosInstance.delete(`/auth/access_group?access_group_id=${id}`);
};

export const linkDocGroup = async ({
                                       doc_group_id,
                                       access_group_id,
                                   }: {
    doc_group_id: number;
    access_group_id: number;
}): Promise<void> => {
    await axiosInstance.post('/auth/doc_access_group', { doc_group_id, access_group_id });
};

export const unlinkDocGroup = async (docAccessGroupId: number): Promise<void> => {
    await axiosInstance.delete(`/auth/doc_access_group?doc_access_group_id=${docAccessGroupId}`);
};

export const fetchDocGroups = async (): Promise<{ id: number; name: string; description?: string }[]> => {
    const response = await axiosInstance.get('/documents/doc_groups');
    return response.data ?? [];
};
