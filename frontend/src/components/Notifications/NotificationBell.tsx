import { useState } from 'react';
import {
    Badge,
    IconButton,
    Menu,
    List,
    ListItem,
    ListItemText,
    ListItemIcon,
    Typography,
    Box,
    Button,
    Chip,
    Divider,
    Alert,
    Avatar
} from '@mui/material';
import {
    Notifications as NotificationsIcon,
    Check as CheckIcon,
    Close as CloseIcon
} from '@mui/icons-material';
import dayjs from 'dayjs';
import relativeTime from 'dayjs/plugin/relativeTime';
import { useNotifications } from './useNotifications';

dayjs.extend(relativeTime);



export const NotificationBell = () => {
    const {
        notifications,
        unreadCount,
        markAsRead,
        deleteNotification,
        markAllAsRead,
        clearAll
    } = useNotifications();

    const [anchorEl, setAnchorEl] = useState<null | HTMLElement>(null);
    const open = Boolean(anchorEl);

    const handleClick = (event: React.MouseEvent<HTMLElement>) => {
        setAnchorEl(event.currentTarget);
    };

    const handleClose = () => {
        setAnchorEl(null);
    };

    const getTagColor = (type: string) => {
        switch (type) {
            case 'success': return 'success';
            case 'error': return 'error';
            case 'warning': return 'warning';
            default: return 'info';
        }
    };

    const getSeverity = (type: string) => {
        switch (type) {
            case 'success': return 'success';
            case 'error': return 'error';
            case 'warning': return 'warning';
            default: return 'info';
        }
    };

    return (
        <div>
            <IconButton
                onClick={handleClick}
                sx={{
                    '&:hover': {backgroundColor: 'transparent',},
                    '&.Mui-focusVisible': {backgroundColor: 'transparent',},
                    '&:focus, &:focus-visible': {outline: 'none',},
                }}
                disableRipple
            >
                <Badge badgeContent={unreadCount} color="error">
                    <Avatar
                        sx={{
                            bgcolor: 'primary.main',
                            width: 32,
                            height: 32,
                            borderRadius: '50%',
                        }}
                    >
                        <NotificationsIcon sx={{ fontSize: 20 }} />
                    </Avatar>
                </Badge>
            </IconButton>

            <Menu
                anchorEl={anchorEl}
                open={open}
                onClose={handleClose}
                slotProps={{
                    paper: {
                        sx: { width: 400, maxWidth: '100%' }
                    }
                }}
                transformOrigin={{ horizontal: 'right', vertical: 'top' }}
                anchorOrigin={{ horizontal: 'right', vertical: 'bottom' }}
            >
                {/* Header */}
                <Box sx={{ p: 2, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <Typography variant="h6">Notifications</Typography>
                    <Button
                        size="small"
                        onClick={clearAll}
                        disabled={notifications.length === 0}
                    >
                        Clear All
                    </Button>
                </Box>

                <Divider />

                {/* Notifications List or Empty State */}
                {notifications.length === 0 ? (
                    <Box sx={{ p: 3, textAlign: 'center' }}>
                        <Typography variant="body2" color="text.secondary">
                            No notifications
                        </Typography>
                    </Box>
                ) : (
                    <List sx={{ maxHeight: 400, overflow: 'auto' }}>
                        {notifications.map(notification => (
                            <ListItem
                                key={notification.id}
                                sx={{
                                    backgroundColor: notification.read ? 'transparent' : 'action.hover',
                                    '&:hover': { backgroundColor: 'action.selected' }
                                }}
                                secondaryAction={
                                    <IconButton
                                        edge="end"
                                        aria-label="delete"
                                        onClick={() => deleteNotification(notification.id)}
                                        size="small"
                                    >
                                        <CloseIcon fontSize="small" />
                                    </IconButton>
                                }
                            >
                                <ListItemIcon>
                                    <Chip
                                        label={notification.type.charAt(0).toUpperCase()}
                                        color={getTagColor(notification.type)}
                                        size="small"
                                    />
                                </ListItemIcon>
                                <ListItemText
                                    primary={
                                        <Alert
                                            severity={getSeverity(notification.type)}
                                            sx={{
                                                py: 0,
                                                '& .MuiAlert-message': { padding: '4px 0' }
                                            }}
                                        >
                                            {notification.content}
                                        </Alert>
                                    }
                                    secondary={dayjs(notification.timestamp).fromNow()}
                                />
                                {!notification.read && (
                                    <IconButton
                                        edge="end"
                                        aria-label="mark as read"
                                        onClick={() => markAsRead(notification.id)}
                                        size="small"
                                        sx={{ ml: 1 }}
                                    >
                                        <CheckIcon fontSize="small" />
                                    </IconButton>
                                )}
                            </ListItem>
                        ))}
                    </List>
                )}

                {/* Footer - Mark All as Read Button */}
                {notifications.length > 0 && (
                    <div>
                        <Divider />
                        <Box sx={{ p: 1, display: 'flex', justifyContent: 'center' }}>
                            <Button
                                startIcon={<CheckIcon />}
                                onClick={markAllAsRead}
                                disabled={unreadCount === 0}
                            >
                                Mark all as read
                            </Button>
                        </Box>
                    </div>
                )}
            </Menu>
        </div>
    );
};