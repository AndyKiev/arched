// src/stores/auth-store.ts
import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { realAuthApi } from '../api/realAuthApi'
import { usePersistedValueStore } from "./usePersistedValueStore.ts";
import { onUnauthorized } from '../api/authEvents'
import { z } from 'zod';

export const UserGroupSchema = z.object({
    id: z.number(),
    name: z.string(),
    description: z.string()
});

type UserGroup = z.infer<typeof UserGroupSchema>;

export interface ScopeActions {
    create?: boolean
    view?: boolean
    update?: boolean
    delete?: boolean
    [action: string]: boolean | undefined
}
interface UiPermissions {
    // Top-level menu tabs the user is allowed to see, e.g. ["documents", "directories", ...]
    allowed_tabs: string[]
    // scopes[tab][essenceName] = { create: true, ... }
    scopes: Record<string, Record<string, ScopeActions>>
}
interface User {
    username: string
    full_name: string
    group: string[]
    current_groups: string[]
    exp: number
    iat: number
    isAdmin: boolean
    lang: string
    ui_permissions?: UiPermissions
}
interface AuthState {
    user: User | null
    isAuthorized: boolean
    isLoading: boolean
    login: (username: string, password: string) => Promise<void>
    logout: () => Promise<void>
    loginError: string
    updateUserGroups: (groupNames: string[]) => Promise<void>
    getUserGroups: () => UserGroup[]
    setUserLanguage: (lang: string) => void
    fetchCurrentUser: () => Promise<void>
}
export const useAuthStore = create<AuthState>()(
    persist(
        (set, get) => ({
            user: null,
            isAuthorized: false,
            isLoading: false,
            loginError: "",
            availableDocuments: [],
            login: async (username: string, password: string) => {
                set({ isLoading: true, loginError: "" })
                try {
                    const userData = await realAuthApi.login(username, password)
                    // console.log("userData", userData)
                    if (userData) {
                        // Get language from persisted store or default to 'ukr'
                        const persistedLang = usePersistedValueStore.getState().values.user_lang;
                        const userLang = typeof persistedLang === 'string' ? persistedLang : 'ukr';
                        // Check if user has admin privileges
                        const isAdmin = userData.group.some(groupName =>
                            groupName.toLowerCase() === 'admin' ||
                            groupName.toLowerCase() === 'it_team'
                        )
                        set({
                            // `...userData` carries `ui_permissions` (allowed_tabs + scopes) through.
                            user: {
                                ...userData,
                                group: userData.group,
                                current_groups: userData.group,
                                isAdmin,
                                lang: userLang
                            },
                            isAuthorized: true,
                            isLoading: false,
                            loginError: ""
                        })
                    }
                } catch (error: any) {
                    set({ isLoading: false })
                    // Handle 401 Unauthorized error
                    if (error.response?.status === 401) {
                        const errorDetail = error.response?.data?.detail;
                        if (typeof errorDetail === 'string') {
                            set({ loginError: errorDetail })
                            throw new Error(errorDetail)
                        } else if (Array.isArray(errorDetail) && errorDetail.length > 0) {
                            // Handle array of errors
                            const firstError = errorDetail[0];
                            const errorMsg = firstError.msg || JSON.stringify(firstError);
                            set({ loginError: errorMsg })
                            throw new Error(errorMsg)
                        } else {
                            // Default 401 message
                            const defaultMessage = "Невірний логін або пароль. Спробуйте ще раз."
                            set({ loginError: defaultMessage })
                            throw new Error(defaultMessage)
                        }
                    }
                    // Handle other errors
                    if (typeof error === 'object' && error !== null && 'detail' in error) {
                        const apiError = error as { detail: string }
                        set({ loginError: apiError.detail })
                        throw new Error(apiError.detail)
                    }
                    if (error instanceof Error) {
                        const errorMessage = error.message || 'Помилка автентифікації'
                        set({ loginError: errorMessage })
                        throw error
                    }
                    const unknownError = new Error('Сталася невідома помилка')
                    set({ loginError: unknownError.message })
                    throw unknownError
                }
            },
            logout: async () => {
                set({ isLoading: true })
                try {
                    await realAuthApi.logout()
                } catch (error) {
                    console.error('Logout error:', error)
                    // Continue with clearing local state even if logout API fails
                } finally {
                    set({
                        user: null,
                        isAuthorized: false,
                        isLoading: false,
                        loginError: "",
                    })
                    localStorage.removeItem('auth-storage')
                }
            },
            fetchCurrentUser: async () => {
                try {
                    const userData = await realAuthApi.getCurrentUser()
                    const persistedLang = usePersistedValueStore.getState().values.user_lang;
                    const userLang = typeof persistedLang === 'string' ? persistedLang : 'ukr';
                    const isAdmin = userData.group.some(groupName =>
                        groupName.toLowerCase() === 'admin' ||
                        groupName.toLowerCase() === 'it_team'
                    )
                    set({
                        // `...userData` carries `ui_permissions` (allowed_tabs + scopes) through.
                        user: {
                            ...userData,
                            group: userData.group,
                            current_groups: userData.group,
                            isAdmin,
                            lang: userLang
                        },
                        isAuthorized: true,
                        loginError: ""
                    })
                } catch (error) {
                    console.error('Failed to fetch current user:', error)
                    set({
                        user: null,
                        isAuthorized: false,
                        loginError: ""
                    })
                }
            },
            updateUserGroups: async (groupNames: string[]) => {
                const { user } = get();
                if (!user) return;
                set({
                    user: {
                        ...user,
                        current_groups: groupNames
                    }
                });
            },
            getUserGroups: (): UserGroup[] => {
                const { user } = get();
                if (!user) return [];
                return user.current_groups.map(groupName => {
                    return {
                        id: Date.now(),
                        name: groupName,
                        description: groupName
                    };
                });
            },
            setUserLanguage: (lang: string) => {
                const { user } = get();
                if (!user) return;
                set({
                    user: {
                        ...user,
                        lang: lang
                    }
                });
            }
        }),
        {
            name: 'auth-storage',
        }
    )
)

// Reset auth state when the axios interceptor reports a 401. Registered via the
// authEvents bus so axiosInstance never imports this store (avoids the
// axiosInstance → auth-store → realAuthApi → axiosInstance cycle).
onUnauthorized(() => {
    useAuthStore.setState({
        user: null,
        isAuthorized: false,
        isLoading: false,
        loginError: "",
    })
})