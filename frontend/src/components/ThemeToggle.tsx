import { IconButton } from '@mui/material';
import {Brightness4, Brightness7} from '@mui/icons-material';
// import { useTheme as useMuiTheme } from '@mui/material/styles';
import { useTheme } from "../contexts/ThemeContext.tsx";

const ThemeToggle = () => {
    const { theme, toggleTheme } = useTheme();
    return (
        <IconButton
            onClick={toggleTheme}
            disableRipple
            // sx={{ color: theme.palette.primary.main, padding: '8px 12px', }}
            sx={{
                width: 32,
                height: 32,
                padding: '8px 8px',
                marginRight: '8px',
                bgcolor: theme.palette.primary.main,
                color: theme.palette.primary.contrastText,
                borderRadius: '50%',
                '&:hover': {
                    bgcolor: theme.palette.primary.dark,
                },
            }}
        >
            {theme.palette.mode === 'dark' ? <Brightness7 /> : <Brightness4 />}
        </IconButton>
    );
};

export default ThemeToggle;