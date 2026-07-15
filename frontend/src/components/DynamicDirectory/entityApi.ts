// frontend/src/components/dynamicEssenceCrud/api/entityApi.ts


import {axiosInstance} from "../../api/axiosInstance.ts";


export const entityApi = {
    // GET - Fetch all items for an entity
    getAll: async <T>(endpoint: string): Promise<T[]> => {
        const response = await axiosInstance.get<T[]>(endpoint);
        return response.data;
    },

    // GET by ID
    getById: async <T>(endpoint: string, id: number | string): Promise<T> => {
        const response = await axiosInstance.get<T>(`${endpoint}/${id}`);
        return response.data;
    },

    // POST - Create new item
    create: async <T>(endpoint: string, data: any): Promise<T> => {
        const response = await axiosInstance.post<T>(endpoint, data);
        return response.data;
    },

    // // PATCH - Update specific fields
    // update: async <T>(endpoint: string, id_name:string, id: number | string, data: Partial<any>): Promise<T> => {
    //     // const response = await axiosInstance.patch<T>(`${endpoint}/${id}`, data);
    //     const response = await axiosInstance.patch<T>(`${endpoint}?${id_name}=${id}`, data);
    //     return response.data;
    // },
    //
    // // DELETE - Remove item
    // delete: async (endpoint: string, id_name:string, id: number | string): Promise<void> => {
    //     // await axiosInstance.delete(`${endpoint}/${id}`);
    //     await axiosInstance.delete(`${endpoint}?${id_name}=${id}`);
    // },


    update: async <T>(
        endpoint: string,
        id_name: string,
        id: number | string,
        data: Partial<any>
    ): Promise<T> => {
        const paramName = id_name || 'id';
        const response = await axiosInstance.patch<T>(`${endpoint}?${paramName}=${id}`, data);
        return response.data;
    },

    delete: async (
        endpoint: string,
        id_name: string,
        id: number | string
    ): Promise<void> => {
        const paramName = id_name || 'id';
        await axiosInstance.delete(`${endpoint}?${paramName}=${id}`);
    }

};