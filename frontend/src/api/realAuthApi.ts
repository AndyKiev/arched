import {axiosInstance, axiosFormDataInstance} from './axiosInstance';


interface LoginResponse {
    username: string;
    full_name: string;
    group: string[];
    exp: number;
    iat: number;
}

export const realAuthApi = {
    login: async (username: string, password: string): Promise<LoginResponse> => {
        // Create FormData for multipart/form-data
        const formData = new FormData();
        formData.append('username', username);
        formData.append('password', password);
        const response = await axiosFormDataInstance.post<LoginResponse>('/auth/login', formData);
        return response.data;
    },

    logout: async (): Promise<{ success: boolean }> => {
        const response = await axiosInstance.post<{ success: boolean }>('/auth/logout');
        console.log("LOGOUT response", response)
        return response.data;
    },

    getCurrentUser: async (): Promise<LoginResponse> => {
        const response = await axiosInstance.get<LoginResponse>('/auth/user');
        return response.data;
    },


};
