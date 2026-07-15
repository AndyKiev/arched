// src/api/axiosInstance.ts - COOKIE-BASED AUTH VERSION
import axios from 'axios';
import type { AxiosInstance, InternalAxiosRequestConfig, AxiosResponse, AxiosError } from 'axios';
import { emitUnauthorized } from './authEvents';

// Base configuration
const createBaseAxiosInstance = (contentType?: string, withCredentials: boolean = true): AxiosInstance => {
    const baseUrl = import.meta.env.VITE_BACKEND_API_URL;
    const axiosInst: AxiosInstance = axios.create({
        baseURL: baseUrl,
        headers: {
            'Content-Type': contentType || 'application/json;charset=utf-8',
            'Access-Control-Allow-Origin': '*',
            'Access-Control-Allow-Methods': 'GET,PUT,POST,DELETE,PATCH,OPTIONS',
        },
        // Make withCredentials configurable
        withCredentials,
        timeout: 1000000,
    });

    // Request interceptor
    axiosInst.interceptors.request.use(
        (config: InternalAxiosRequestConfig) => {
            // console.log(`Making ${config.method?.toUpperCase()} request to: ${config.url}`);
            // console.log('withCredentials:', config.withCredentials);
            // console.log('Cookies will be sent automatically:', config.withCredentials);
            return config;
        },
        (error: AxiosError) => {
            console.error('Request interceptor error:', error);
            return Promise.reject(error);
        }
    );

    // Response interceptor
    axiosInst.interceptors.response.use(
        (response: AxiosResponse) => {
            // Treat 209 as a business logic error (e.g. duplicate record)
            if (response.status === 209) {
                const detail = (response.data as { detail?: string })?.detail;
                const error = new Error(detail || 'Request failed with status 209') as AxiosError;
                return Promise.reject(error);
            }
            return response;
        },
        (error: AxiosError) => {
            console.error('Response error details:');
            console.error('Status:', error.response?.status);
            console.error('Headers:', error.response?.headers);
            console.error('Data:', error.response?.data);
            console.error('Full error:', error);

            if (error.code === 'NETWORK_ERROR' || error.code === 'ECONNREFUSED') {
                console.error('Network error: Backend server might be down');
            }

            // Handle 401 Unauthorized
            if (error.response?.status === 401 && window.location.pathname !== '/auth') {
                console.error('Authentication failed');
                console.error('This usually means:');
                console.error('1. No authentication cookie present');
                console.error('2. Cookie has expired');
                console.error('3. CORS is blocking cookies');
                console.error('Check: DevTools → Application → Cookies');

                // Notify subscribers (the auth store registers one) without importing
                // it here — keeps this module out of the auth-store cycle entirely.
                emitUnauthorized();

                // Clear localStorage
                localStorage.removeItem('auth-storage');

                // Redirect to auth page (hard navigation ensures clean state)
                setTimeout(() => {
                    window.location.href = '/auth';
                }, 100);
            }

            // Rewrite error.message from backend's detail field if present
            if (error.response?.data && typeof error.response.data === 'object' && 'detail' in error.response.data) {
                error.message = (error.response.data as { detail: string }).detail;
            }

            return Promise.reject(error);
        }
    );

    return axiosInst;
};

// Create default instances WITH credentials (for authenticated requests)
export const axiosInstance = createBaseAxiosInstance(); // Default: withCredentials: true
export const axiosFormDataInstance = createBaseAxiosInstance('multipart/form-data'); // withCredentials: true
