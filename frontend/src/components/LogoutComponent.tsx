import { MenuItem } from '@mui/material';
import { Logout } from '@mui/icons-material';
import { useAuthStore } from '../stores/auth-store';
import { useSidebarModeStore } from '../stores/sidebar-mode-store';
import useString from "../hooks/useString.ts";
import str from "../strings/str.ts";
import { useNavigate } from '@tanstack/react-router';
import { safeNavigate } from '../utils/navigation';

function LogoutComponent() {
    const { logout } = useAuthStore();
    const { clearMode } = useSidebarModeStore();
    const getString = useString({ str: str });
    const navigate = useNavigate()

    const handleLogout = async () => {
        clearMode(); // Clear sidebar mode before logout
        await logout();
        safeNavigate(navigate, '/auth')
    };

    return (
        <MenuItem onClick={handleLogout}>
            <Logout fontSize="small" sx={{ mr: 1 }} />
            {getString('exit')}
        </MenuItem>
    );
}

export default LogoutComponent;