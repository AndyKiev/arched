// hooks/useDocSources.ts
import { useQuery } from '@tanstack/react-query';
import { axiosInstance } from '../api/axiosInstance';
import type {DocSource} from "../types/doc_source.ts";


const fetchDocSources = async (): Promise<DocSource[]> => {
    const response = await axiosInstance.get('/rosters/doc_sources');
    return response.data;
};

export const useDocSources = () => {
    return useQuery({
        queryKey: ['doc_sources'],
        queryFn: fetchDocSources,
        staleTime: 5 * 60 * 1000,
    });
};