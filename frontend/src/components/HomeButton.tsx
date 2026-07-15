// HomeButton.tsx
import { Link } from '@tanstack/react-router';
import { IconButton, Avatar } from "@mui/material";
import HomeIcon from "@mui/icons-material/Home";

export function HomeButton() {
    return (
        <IconButton
            component={Link}
            to="/"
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
        >
            <Avatar sx={{ width: 32, height: 32, bgcolor: 'primary.main' }}>
                <HomeIcon/>
            </Avatar>
        </IconButton>
    );
}