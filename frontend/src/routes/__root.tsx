import {createRootRoute, Outlet, redirect} from '@tanstack/react-router'
import { useAuthStore } from '../stores/auth-store'
import NavigationMenu from "../components/NavigationMenu.tsx"
import { CssBaseline, CircularProgress, Box } from "@mui/material"
import useDetectPageReload from '../hooks/useDetectPageReload';
import {SidebarDrawer} from "../components/SidebarDrawer.tsx";

export const Route = createRootRoute({
    component: RootComponent,
    beforeLoad: ({ location }) => {
        const { isAuthorized } = useAuthStore.getState();

        console.log("beforeLoad - isAuthorized:", isAuthorized);

        if (!isAuthorized && location.pathname !== '/auth') {
            throw redirect({ to: '/auth' });
        }

        if (isAuthorized && location.pathname === '/auth') {
            throw redirect({ to: '/' });
        }
    },
})

function RootComponent() {
    const { isAuthorized, isLoading } = useAuthStore()
    useDetectPageReload();
    if (isLoading) {
        return (
            <Box
                sx={{
                    display: 'flex',
                    justifyContent: 'center',
                    alignItems: 'center',
                    height: '100vh',
                    width: '100vw',
                    backgroundColor: 'background.default'
                }}
            >
                <CircularProgress />
            </Box>
        )
    }

    return (
        <>
            <CssBaseline />
            {isAuthorized ? (
                <>
                    <SidebarDrawer/>
                    <NavigationMenu>
                        <Outlet />
                    </NavigationMenu>
                </>
            ) : (
                <Outlet />
            )}
        </>
    )
}