import { createFileRoute } from '@tanstack/react-router'
import {Tabs, Tab, Box, Grid} from "@mui/material";
import AccountBox from '@mui/icons-material/AccountBox';
import GroupIcon from '@mui/icons-material/Group';
import FolderIcon from '@mui/icons-material/Folder';
import React, { useState } from 'react';
import type { SyntheticEvent } from 'react';
import AccessGroupsManagement from "../components/AccessGroups/AccessGroupsManagement.tsx";
import UsersManagement from "../components/Users/UsersManagement.tsx";
import useString from "../hooks/useString.ts";
import str from "../strings/str.ts";
import { reportGroupStr } from "../components/ReportGroups/reportGroupStr.ts";
import TogglePersistedFlagSwitch from "../components/TogglePersistedFlagSwitch.tsx";
import { useActiveTabScopes, resolveScopeAction } from "../hooks/usePermissions.ts";

export const Route = createFileRoute('/admin')({
    component: AdminComponent,
})

interface TabPanelProps {
    children?: React.ReactNode;
    index: number;
    value: number;
}

function TabPanel(props: TabPanelProps) {
    const { children, value, index, ...other } = props;

    return (
        <div
            role="tabpanel"
            hidden={value !== index}
            id={`admin-tabpanel-${index}`}
            aria-labelledby={`admin-tab-${index}`}
            {...other}
        >
            {value === index && (
                <Box sx={{ p: 3 }}>
                    {children}
                </Box>
            )}
        </div>
    );
}

function a11yProps(index: number) {
    return {
        id: `admin-tab-${index}`,
        'aria-controls': `admin-tabpanel-${index}`,
    };
}

interface AdminTab {
    label: string;
    icon: React.ReactElement;
    content: React.ReactNode;
}

function AdminComponent() {
    const [tabValue, setTabValue] = useState(0);
    const getString = useString({ str: { ...str, ...reportGroupStr } });

    // Scopes for the 'admin' tab (snake_case keys). When present, hide any tab
    // whose essence view is not true; when absent, fall back to showing all.
    const tabScopes = useActiveTabScopes();
    const hasScopes = Object.keys(tabScopes).length > 0;
    const canViewUsers = !hasScopes || resolveScopeAction(tabScopes, 'users_management', 'view');
    const canViewAccessGroups = !hasScopes || resolveScopeAction(tabScopes, 'access_groups_management', 'view');

    const tabs: AdminTab[] = [
        canViewUsers && {
            label: getString("usersManagement"),
            icon: <AccountBox fontSize="small" />,
            content: <UsersManagement />,
        },
        canViewAccessGroups && {
            label: getString("accessGroupsManagement"),
            icon: <GroupIcon fontSize="small" />,
            content: <AccessGroupsManagement />,
        },
        {
            // Dev tooling — not an essence, always shown.
            label: getString("adminSettings"),
            icon: <FolderIcon fontSize="small" />,
            content: (
                <Grid container spacing={4}>
                    <TogglePersistedFlagSwitch
                        toggleName="displayDevtoolRHF"
                        toolTipPlacement={'right'}
                    />
                    <TogglePersistedFlagSwitch
                        toggleName="displayDevtoolRQ"
                        toolTipPlacement={'right'}
                    />
                    <TogglePersistedFlagSwitch
                        toggleName="displayDevtoolRouter"
                        toolTipPlacement={'right'}
                    />
                </Grid>
            ),
        },
    ].filter(Boolean) as AdminTab[];

    // Clamp in case the previously selected tab is now hidden.
    const activeIndex = tabValue < tabs.length ? tabValue : 0;

    const handleTabChange = (_event: SyntheticEvent, newValue: number) => {
        setTabValue(newValue);
    };

    return (
        <div>
            <Box sx={{ borderBottom: 1, borderColor: 'divider' }}>
                <Tabs value={activeIndex} onChange={handleTabChange} aria-label="Admin settings tabs">
                    {tabs.map((t, i) => (
                        <Tab
                            key={i}
                            label={t.label}
                            iconPosition="start"
                            icon={t.icon}
                            {...a11yProps(i)}
                        />
                    ))}
                </Tabs>
            </Box>

            {tabs.map((t, i) => (
                <TabPanel key={i} value={activeIndex} index={i}>
                    {t.content}
                </TabPanel>
            ))}
        </div>
    )
}