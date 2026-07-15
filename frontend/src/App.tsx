// src/App.tsx
import { QueryClientProvider } from '@tanstack/react-query';
import { ReactQueryDevtools } from '@tanstack/react-query-devtools';
import { TanStackRouterDevtools } from '@tanstack/react-router-devtools';
import { useFeaturePersistedFlagStore } from "./stores/feature-persisted-flag-store.ts";
import { RouterProvider } from '@tanstack/react-router';
import { queryClient, router } from './app-instances';
import {NotificationProvider} from "./components/Notifications/NotificationManager.tsx";

import {CustomThemeProvider} from "./contexts/ThemeContext.tsx";

export function App() {
    const displayDevtoolRQ = useFeaturePersistedFlagStore((state) => state.flags['displayDevtoolRQ'] ?? false);
    const displayDevtoolRouter = useFeaturePersistedFlagStore((state) => state.flags['displayDevtoolRouter'] ?? false);

    return (
        <QueryClientProvider client={queryClient}>
            <CustomThemeProvider>
                <NotificationProvider>
                    <RouterProvider router={router} />
                    {displayDevtoolRQ && <ReactQueryDevtools initialIsOpen={false} />}
                    {displayDevtoolRouter && <TanStackRouterDevtools router={router} />}
                </NotificationProvider>
            </CustomThemeProvider>
        </QueryClientProvider>
    );
}