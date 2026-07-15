import { useEffect } from 'react';
import {AppBar, Toolbar} from "@mui/material"
import useDetectPageReload from '../hooks/useDetectPageReload'
import { AccountMenu } from './AccountMenu'
import { useAuthStore } from '../stores/auth-store'
import { NotificationBell } from "./Notifications/NotificationBell.tsx";
import { HomeButton } from './HomeButton';
import NavigationButton from "./NavigationButton.tsx";
import ThemeToggle from "./ThemeToggle.tsx";
import type {ReactNode} from "react";
import useString from "../hooks/useString.ts";
import str from "../strings/str.ts";
import cfl from "../utils/cfl.ts";
import { useLocation } from '@tanstack/react-router';
import { useSidebarModeStore } from '../stores/sidebar-mode-store';
import { useMainMenuStore } from '../stores/main-menu-store';

// Single source of truth for the top-level tabs.
// `key` must match the values returned in ui_permissions.allowed_tabs.
const MENU_TABS: { key: string; to: string; labelKey: string }[] = [
    { key: 'documents',        to: '/documents',        labelKey: 'documents' },
    { key: 'reports',          to: '/reports',          labelKey: 'reports' },
    { key: 'loadingDocuments', to: '/loadingDocuments', labelKey: 'loadingDocuments' },
    { key: 'directories',      to: '/directories',      labelKey: 'directories' },
    { key: 'reconciliation',   to: '/reconciliation',   labelKey: 'reconciliationManagement' },
    { key: 'admin',            to: '/admin',            labelKey: 'admin' },
];

export default function NavigationMenu({children}:{children: ReactNode}) {
    const { setMode, clearMode } = useSidebarModeStore();
    const setActiveTab = useMainMenuStore((s) => s.setActiveTab);
    const { user } = useAuthStore()
    const getString = useString({ str });
    const location = useLocation();
    const currentPath = location.pathname;

    // Tabs the current user is allowed to see. Missing permissions => no tabs.
    const allowedTabs = user?.ui_permissions?.allowed_tabs ?? [];
    const visibleTabs = MENU_TABS.filter((tab) => allowedTabs.includes(tab.key));

    useDetectPageReload();

    useEffect(() => {
        if (currentPath.startsWith('/reports')) {
            setMode('reports');
        } else if (currentPath.startsWith('/documents')) {
            setMode('documents');
        } else {
            clearMode();
        }
        // First path segment == menu tab key (e.g. "/directories" -> "directories").
        setActiveTab(currentPath.split('/')[1] || null);
    }, [currentPath, setMode, clearMode, setActiveTab]);

    const handleNavigation = (path: string) => {
        if (path === '/reports') {
            setMode('reports');
        } else if (path === '/documents') {
            setMode('documents');
        } else {
            clearMode();
        }
        setActiveTab(path.split('/')[1] || null);
    };

    return (
        <div
            className="min-h-screen bg-background-default"
            style={{
                marginLeft: 'var(--sidebar-width, 256px)',
                transition: 'margin-left 0.4s ease',
                width: 'calc(100vw - var(--sidebar-width, 256px))',
                position: 'relative',
                overflow: 'hidden',
            }}
        >
            {/* Navigation Bar */}
            <AppBar
                color="inherit"
                position="fixed"
                sx={{
                    backgroundColor: 'background.paper',
                    backgroundImage: 'none',
                    boxShadow: '0px 2px 4px -1px rgba(0,0,0,0.2), 0px 4px 5px 0px rgba(0,0,0,0.14), 0px 1px 10px 0px rgba(0,0,0,0.12)',
                    width: 'calc(100vw - var(--sidebar-width, 256px))',
                    marginLeft: 'var(--sidebar-width, 256px)',
                    transition: 'width 0.4s ease, margin-left 0.4s ease',
                    zIndex: 1100,
                    left: 0,
                }}
            >
                <Toolbar
                    className="flex justify-between items-center w-full px-2"
                    sx={{
                        minHeight: '52px !important',
                        '&.MuiToolbar-root': {
                            minHeight: '52px !important',
                        }
                    }}
                >
                    {/* Left section */}
                    <div className="flex items-center">
                        <div className="flex items-center">
                            {visibleTabs.map((tab) => (
                                <NavigationButton
                                    key={tab.key}
                                    to={tab.to}
                                    onClick={() => handleNavigation(tab.to)}
                                >
                                    {cfl(getString(tab.labelKey))}
                                </NavigationButton>
                            ))}
                        </div>
                    </div>

                    {/* Right section */}
                    <div className="flex items-center gap-4">
                        <ThemeToggle />
                        <HomeButton />
                        <NotificationBell />
                        <AccountMenu/>
                    </div>
                </Toolbar>
            </AppBar>

            {/* Main Content Container */}
            <div
                style={{
                    position: 'relative',
                    width: '100%',
                    minHeight: '100vh',
                    paddingTop: '63px',
                    paddingLeft: '8px',
                    paddingRight: '24px',
                    paddingBottom: '6px',
                    boxSizing: 'border-box',
                    overflowX: 'hidden',
                }}
            >
                {children}
            </div>
        </div>
    )
}