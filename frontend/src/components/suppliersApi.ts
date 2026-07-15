// suppliersApi_v_2.ts
import { axiosInstance } from '../api/axiosInstance.ts';
import type {Supplier} from "../types/supplier.ts";

export const suppliersApi = {
    searchSuppliersByLegalEntities: async (regNumbers: string): Promise<Supplier[]> => {
        const params: any = {};

        if (regNumbers && regNumbers.trim().length > 0) {
            params.reg_number = regNumbers;
        }

        const response = await axiosInstance.get<Supplier[]>('/rosters/suppliers/by_legal_entities', {
            params
        });

        return response.data;
    },
    getById: async (id: number): Promise<Supplier> => {
        const response = await axiosInstance.get<Supplier>(`/rosters/suppliers/${id}`);
        return response.data;
    },

    // Method for searching suppliers by name
    searchSuppliersByName: async (name: string): Promise<Supplier[]> => {
        const params: any = {};

        if (name && name.trim().length > 0) {
            params.name = name;
        }

        const response = await axiosInstance.get<Supplier[]>('/rosters/suppliers', {
            params,
            validateStatus: function (status) {
                return (status >= 200 && status < 300) || status === 204;
            }
        });

        // Handle 204 No Content
        if (response.status === 204 || !response.data) {
            return [];
        }

        return response.data;
    },

    // Method for searching suppliers by codes
    // This will create a query string like: /rosters/suppliers?supplier_code=7255&supplier_code=683
    searchSuppliersByCodes: async (supplierCodes: string): Promise<Supplier[]> => {
        if (!supplierCodes || supplierCodes.trim().length === 0) {
            return [];
        }

        // Convert comma-separated string to array of numbers
        const codesArray = supplierCodes.split(',').map(code => {
            const trimmed = code.trim();
            return isNaN(Number(trimmed)) ? trimmed : Number(trimmed);
        });

        const response = await axiosInstance.get<Supplier[]>('/rosters/suppliers', {
            params: {
                supplier_code: codesArray
            },
            paramsSerializer: {
                indexes: null  // This tells axios to use repeat style: supplier_code=1&supplier_code=2
            },
            validateStatus: function (status) {
                return (status >= 200 && status < 300) || status === 204;
            }
        });

        // Handle 204 No Content
        if (response.status === 204 || !response.data) {
            return [];
        }

        return response.data;
    },
};