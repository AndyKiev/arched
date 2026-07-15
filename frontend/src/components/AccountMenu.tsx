import React from 'react';
import {
    Box,
    Avatar,
    Menu,
    MenuItem,
    Typography,
    IconButton,
} from "@mui/material";

import PersonOutlineIcon from '@mui/icons-material/PersonOutline';
import { useAuthStore } from '../stores/auth-store';
import UserLanguageSelector from "./UserLanguageSelector.tsx";
import useString from "../hooks/useString.ts";
import {str} from "../strings/str.ts";
import cfl from "../utils/cfl.ts";
import LogoutComponent from "./LogoutComponent.tsx";


export function AccountMenu() {
    const { user } = useAuthStore();
    const [anchorEl, setAnchorEl] = React.useState<null | HTMLElement>(null);
    const open = Boolean(anchorEl);
    const getString = useString({ str });

    const handleProfileMenuOpen = (event: React.MouseEvent<HTMLElement>) => {
        setAnchorEl(event.currentTarget);
    };

    const handleMenuClose = () => {
        setAnchorEl(null);
    };

    const formatGroups = (groups: string[] | undefined) => {
        if (!groups || groups.length === 0) return 'Не вказано';
        return groups.join(', ');
    };

    return (
        <div>
            <IconButton
                onClick={handleProfileMenuOpen}
                aria-controls={open ? 'account-menu' : undefined}
                aria-haspopup="true"
                aria-expanded={open ? 'true' : undefined}
                tabIndex={0}
                sx={{
                    display: 'flex',
                    alignItems: 'center',
                    cursor: 'pointer',
                    padding: '4px 8px',
                    borderRadius: '4px',
                    transition: 'background-color 0.2s',
                    '&:hover': {
                        backgroundColor: 'rgba(0, 0, 0, 0.04)',
                    },
                    '&:focus, &:focus-visible': {
                        outline: 'none',
                        backgroundColor: 'rgba(0, 0, 0, 0.04)',
                    },
                }}
                onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        handleProfileMenuOpen(e as unknown as React.MouseEvent<HTMLElement>);
                    }
                }}
            >
                <Avatar sx={{ width: 32, height: 32, bgcolor: 'primary.main' }}>
                    <PersonOutlineIcon/>
                </Avatar>

                <span className="ml-2 font-small">
                    {user?.full_name || 'Гість'}
                </span>

            </IconButton>

            <Menu
                anchorEl={anchorEl}
                id="account-menu"
                open={open}
                onClose={handleMenuClose}
                onClick={handleMenuClose}
                slotProps={{
                    paper: {
                        elevation: 0,
                        sx: {
                            overflow: 'visible',
                            filter: 'drop-shadow(0px 2px 8px rgba(0,0,0,0.32))',
                            mt: 1.5,
                            '& .MuiAvatar-root': {
                                width: 32,
                                height: 32,
                                ml: -0.5,
                                mr: 1,
                            },
                            width: 320,
                            maxWidth: '90vw',
                        },
                    }
                }}
                transformOrigin={{ horizontal: 'right', vertical: 'top' }}
                anchorOrigin={{ horizontal: 'right', vertical: 'bottom' }}
            >
                <MenuItem onClick={(e) => e.stopPropagation()} sx={{ overflow: 'hidden' }}>
                    <Box sx={{ p: 2, width: '100%' }}>
                        <Box sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
                            <Avatar sx={{ width: 64, height: 64, mb: 2, bgcolor: 'primary.main' }}>
                                <PersonOutlineIcon/>
                            </Avatar>
                            <Typography variant="h6" textAlign="center" sx={{ wordBreak: 'break-word', width: '100%' }}>
                                {user?.full_name || 'Не вказано'}
                            </Typography>
                        </Box>

                        <Box sx={{ mt: 2 }}>
                            <Typography
                                variant="body2"
                                color="text.secondary"
                                textAlign="left"
                                sx={{
                                    wordBreak: 'break-word',
                                    mt: 0.5,
                                    mb: 2,
                                    overflowWrap: 'break-word',
                                    whiteSpace: 'normal',
                                    display: 'block',
                                }}
                            >
                                {cfl(getString('accessGroupsMsg', { groups: formatGroups(user?.group)}))}
                            </Typography>
                        </Box>

                        {/* Language selector and logout in one line */}
                        <Box sx={{
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'space-between',
                            mt: 2,
                            pt: 2,
                            borderTop: '1px solid',
                            borderColor: 'divider'
                        }}>
                            <UserLanguageSelector />
                            <LogoutComponent />
                        </Box>
                    </Box>
                </MenuItem>
            </Menu>
        </div>
    );
}