// src/components/Menu/NavigationButton.tsx
import { Link, useLocation } from '@tanstack/react-router';
import { Button, styled } from '@mui/material';
import type { ReactNode } from "react";

interface NavigationButtonProps {
    to: string;
    children: ReactNode;
    onClick?: () => void;
}

// Create a styled button with better active state
const StyledButton = styled(Button, {
    shouldForwardProp: (prop) => prop !== 'isActive',
})<{ isActive?: boolean }>(({ theme, isActive }) => ({
    textTransform: 'none',
    borderRadius: '8px',
    fontWeight: isActive ? 600 : 400,
    fontSize: '1rem',
    position: 'relative',
    overflow: 'visible',

    // Active state with underline
    '&::after': isActive ? {
        content: '""',
        position: 'absolute',
        bottom: -2,
        left: '50%',
        transform: 'translateX(-50%)',
        width: '70%',
        height: 3,
        backgroundColor: theme.palette.primary.main,
        borderRadius: '2px',
    } : 'none',

    // Base colors
    backgroundColor: isActive
        ? theme.palette.mode === 'light'
            ? 'rgba(25, 118, 210, 0.08)'
            : 'rgba(144, 202, 249, 0.16)'
        : 'transparent',

    color: isActive
        ? theme.palette.primary.main
        : theme.palette.text.primary,

    // Hover state
    '&:hover': {
        backgroundColor: isActive
            ? theme.palette.mode === 'light'
                ? 'rgba(25, 118, 210, 0.12)'
                : 'rgba(144, 202, 249, 0.24)'
            : theme.palette.mode === 'light'
                ? 'rgba(0, 0, 0, 0.04)'
                : 'rgba(255, 255, 255, 0.08)',
    },

    // Focus state
    '&:focus': {
        backgroundColor: isActive
            ? theme.palette.mode === 'light'
                ? 'rgba(25, 118, 210, 0.12)'
                : 'rgba(144, 202, 249, 0.24)'
            : 'transparent',
    },

    // Remove MUI default focus styles
    '&.Mui-focusVisible': {
        boxShadow: 'none',
    },
}));

const NavigationButton = ({ to, children, onClick }: NavigationButtonProps) => {
    const location = useLocation();
    const currentPath = location.pathname;

    const isActive = () => {
        if (to === '/' && currentPath === '/') return true;
        if (to !== '/' && currentPath.startsWith(to)) return true;
        return false;
    };

    return (
        <Link
            to={to}
            onClick={onClick}
            style={{
                textDecoration: 'none',
                position: 'relative',
                display: 'inline-block'
            }}
        >
            <StyledButton
                isActive={isActive()}
                sx={{
                    mx: 1,
                    px: 2,
                    py: 1,
                }}
            >
                {children}
            </StyledButton>
        </Link>
    );
};

export default NavigationButton;