// components/SidebarDrawer.tsx

import React, { useEffect } from 'react';
import { useQuery } from '@tanstack/react-query'
import archiveLogo from '../assets/archive_wide.png'
import { Box, IconButton, Tooltip, List, ListItemButton, ListItemText, ListItemIcon, CircularProgress } from '@mui/material'
import { ChevronLeft, ChevronRight } from '@mui/icons-material'
import HandshakeIcon from '@mui/icons-material/Handshake';
import ReceiptIcon from '@mui/icons-material/Receipt'
import AccountBalanceIcon from '@mui/icons-material/AccountBalance'
import CalculateIcon from '@mui/icons-material/Calculate'
import PeopleIcon from '@mui/icons-material/People'
import MonetizationOnIcon from '@mui/icons-material/MonetizationOn'
import RequestPageIcon from '@mui/icons-material/RequestPage';
import FolderIcon from '@mui/icons-material/Folder'
import CloseIcon from '@mui/icons-material/Close'
import { useFeaturePersistedFlagStore } from "../stores/feature-persisted-flag-store.ts"
import { useSidebarModeStore } from '../stores/sidebar-mode-store';
import { entityConfigs } from "./DynamicDirectory/entityConfig.ts";
import { entityApi } from "./DynamicDirectory/entityApi.ts";
import useString from "../hooks/useString.ts";
import str from "../strings/str.ts";

interface ReportGroup {
    id: number;
    name: string;
    key: string;
}

interface DocGroup {
    id: number;
    name: string;
    key: string;
    description: string;
}

const getIconForReportGroup = (key: string) => {
    const iconMap: Record<string, React.ReactElement> = {
        accounting_statistics: <CalculateIcon />,
        accounting_finance: <AccountBalanceIcon />,
        human_resource: <PeopleIcon />,
        tax: <MonetizationOnIcon />,
    };
    return iconMap[key] || <ReceiptIcon />;
};


const getIconForDocGroup = (key: string) => {
    const iconMap: Record<string, React.ReactElement> = {
        agreements: <HandshakeIcon />,
        primary_docs: <ReceiptIcon />,
        human_resource: <PeopleIcon />,
        vat_invoices: <RequestPageIcon />,
    };
    return iconMap[key] || <FolderIcon />;
};

export function SidebarDrawer() {
    const flags = useFeaturePersistedFlagStore((state) => state.flags);
    const setFlag = useFeaturePersistedFlagStore((state) => state.setFlag);
    const getString = useString({ str });
    const {
        mode,
        selectedReportGroupId, setSelectedReportGroupId,
        selectedDocGroupId, setSelectedDocGroupId,
    } = useSidebarModeStore();

    const isCollapsed = flags.sidebarCollapsed ?? false;

    // ── Report groups ────────────────────────────────────────────────────────
    const { data: reportGroupsData, isLoading: loadingReportGroups } = useQuery({
        queryKey: ['report_groups', mode],
        queryFn: async () => {
            const config = entityConfigs.report_groups;
            const endpoint = config.endpoint_by_current_user ?? config.endpoint;
            const response = await entityApi.getAll<ReportGroup[]>(endpoint);
            if (Array.isArray(response) && response.length > 0 && Array.isArray(response[0])) {
                return response[0];
            }
            return response;
        },
        enabled: mode === 'reports',
    });

    const reportGroups: ReportGroup[] = (() => {
        if (!reportGroupsData) return [];
        if (Array.isArray(reportGroupsData)) {
            if (reportGroupsData.length > 0 && Array.isArray(reportGroupsData[0])) {
                return reportGroupsData[0] as ReportGroup[];
            }
            return reportGroupsData as ReportGroup[];
        }
        return [];
    })();

    // ── Doc groups (only those available to the current user) ─────────────────
    // endpoint_by_current_user → /documents/access_doc_groups returns a flat list
    // of accessible groups: [{ id, name, description }, ...] — no dedup needed.
    const { data: docGroupsData, isLoading: loadingDocGroups } = useQuery({
        queryKey: ['access_doc_groups_sidebar', mode],
        queryFn: () => {
            const config = entityConfigs.doc_groups;
            const endpoint = config.endpoint_by_current_user ?? config.endpoint;
            return entityApi.getAll<DocGroup>(endpoint);
        },
        enabled: mode === 'documents',
    });

    const docGroups: DocGroup[] = Array.isArray(docGroupsData) ? docGroupsData : [];

    // ── Helpers ──────────────────────────────────────────────────────────────
    const toggleCollapsed = () => setFlag('sidebarCollapsed', !isCollapsed);

    const handleReportGroupClick = (groupId: number) => {
        setSelectedReportGroupId(selectedReportGroupId === groupId ? null : groupId);
    };

    const handleDocGroupClick = (groupId: number) => {
        setSelectedDocGroupId(selectedDocGroupId === groupId ? null : groupId);
    };

    const sidebarWidth = isCollapsed ? '62px' : '256px';

    useEffect(() => {
        document.documentElement.style.setProperty('--sidebar-width', sidebarWidth);
    }, [sidebarWidth]);

    useEffect(() => {
        if (mode !== 'reports') setSelectedReportGroupId(null);
    }, [mode, setSelectedReportGroupId]);

    useEffect(() => {
        if (mode !== 'documents') setSelectedDocGroupId(null);
    }, [mode, setSelectedDocGroupId]);

    // ── Shared list renderer ─────────────────────────────────────────────────
    const renderGroupList = <T extends { id: number; name: string }>(
        groups: T[],
        selectedId: number | null,
        onItemClick: (id: number) => void,
        getIcon: (item: T) => React.ReactElement,
        // emptyKey: string,
    ) => (
        <List>
            {groups.map((group) => {
                const isActive = selectedId === group.id;
                const Icon = getIcon(group);
                return (
                    <ListItemButton
                        key={group.id}
                        onClick={() => onItemClick(group.id)}
                        sx={{
                            color: 'white',
                            borderRadius: 1,
                            mb: 0.5,
                            bgcolor: isActive ? '#0556a1' : 'transparent',
                            borderLeft: isActive ? '3px solid #90caf9' : '3px solid transparent',
                            '&:hover': {
                                bgcolor: isActive ? '#0669c4' : '#022a51',
                            },
                            '&:hover .group-clear-btn': { visibility: 'visible' },
                        }}
                    >
                        {!isCollapsed && (
                            <>
                                <ListItemIcon sx={{ color: isActive ? '#90caf9' : 'inherit', minWidth: 40 }}>
                                    {Icon}
                                </ListItemIcon>
                                <ListItemText
                                    primary={group.name}
                                    slotProps={{
                                        primary: {
                                            fontWeight: isActive ? 600 : 400,
                                            fontSize: '0.875rem',
                                        },
                                    }}
                                />
                                {isActive && (
                                    <Tooltip title={getString('clearSelection')} placement="right">
                                        <IconButton
                                            size="small"
                                            className="group-clear-btn"
                                            onClick={(e) => {
                                                e.stopPropagation();
                                                onItemClick(group.id); // active → deselect
                                            }}
                                            sx={{
                                                color: 'white',
                                                visibility: 'hidden',
                                                p: 0.25,
                                                ml: 0.5,
                                                '&:hover': { bgcolor: 'rgba(255,255,255,0.2)' },
                                            }}
                                        >
                                            <CloseIcon fontSize="small" />
                                        </IconButton>
                                    </Tooltip>
                                )}
                            </>
                        )}
                        {isCollapsed && (
                            <Tooltip title={group.name} placement="right">
                                <IconButton sx={{ color: isActive ? '#90caf9' : 'white', width: '100%' }}>
                                    {Icon}
                                </IconButton>
                            </Tooltip>
                        )}
                    </ListItemButton>
                );
            })}
        </List>
    );

    // ── Main content ─────────────────────────────────────────────────────────
    const renderContent = () => {
        if (mode === 'reports') {
            if (loadingReportGroups) return <Spinner />;
            if (reportGroups.length === 0) return <Empty label={getString("noReportGroupsAvailable")} />;
            return renderGroupList(
                reportGroups,
                selectedReportGroupId,
                handleReportGroupClick,
                (g) => getIconForReportGroup((g as ReportGroup).key),
                // "noReportGroupsAvailable",
            );
        }

        if (mode === 'documents') {
            if (loadingDocGroups) return <Spinner />;
            if (docGroups.length === 0) return <Empty label={getString("noDocGroupsAvailable")} />;
            return renderGroupList(
                docGroups,
                selectedDocGroupId,
                handleDocGroupClick,
                (g) => getIconForDocGroup((g as DocGroup).key),
                // "noDocGroupsAvailable",
            );
        }

        return null;
    };

    return (
        <Box
            sx={{
                height: '100vh',
                position: 'fixed',
                left: 0,
                top: 0,
                display: 'flex',
                flexDirection: 'column',
                bgcolor: '#053c73',
                transition: 'width 0.4s ease',
                width: sidebarWidth,
                zIndex: 1000,
            }}
        >
            <Box sx={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                p: 1,
                borderBottom: '1px solid rgba(255, 255, 255, 0.1)'
            }}>
                {!isCollapsed && (
                    <img
                        src={archiveLogo}
                        alt="Archive Logo"
                        style={{ width: '80%', height: 'auto', objectFit: 'contain' }}
                    />
                )}
                <Tooltip title={isCollapsed ? getString("expand") : getString("collapse")} placement="right">
                    <IconButton
                        onClick={toggleCollapsed}
                        sx={{
                            bgcolor: '#053c73',
                            color: 'white',
                            '&:hover': { bgcolor: '#0556a1' },
                        }}
                    >
                        {isCollapsed ? <ChevronRight /> : <ChevronLeft />}
                    </IconButton>
                </Tooltip>
            </Box>

            <Box sx={{ flexGrow: 1, overflowY: 'auto', p: 1 }}>
                {renderContent()}
            </Box>
        </Box>
    );
}

// ── Small helpers ────────────────────────────────────────────────────────────
const Spinner = () => (
    <Box sx={{ display: 'flex', justifyContent: 'center', p: 2 }}>
        <CircularProgress size={24} sx={{ color: 'white' }} />
    </Box>
);

const Empty = ({ label }: { label: string }) => (
    <Box sx={{ color: 'rgba(255, 255, 255, 0.5)', textAlign: 'center', p: 2 }}>
        {label}
    </Box>
);