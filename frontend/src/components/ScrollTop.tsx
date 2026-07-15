// ScrollTop.tsx
import React from 'react';
import { Box, Fab, Zoom, useScrollTrigger, type FabProps } from '@mui/material';
import KeyboardArrowUpIcon from '@mui/icons-material/KeyboardArrowUp';

interface ScrollTopProps {
    /**
     * The threshold (in pixels) after which the button becomes visible
     * @default 400
     */
    threshold?: number;
    /**
     * The position of the button
     * @default { bottom: 32, left: 32 }
     */
    position?: {
        bottom?: number | string;
        left?: number | string;
        right?: number | string;
        top?: number | string;
    };
    /**
     * Props to pass to the Fab component
     */
    fabProps?: Partial<FabProps>;
    /**
     * Additional styles to apply to the container
     */
    containerSx?: object;
    /**
     * Custom icon to display
     * @default <KeyboardArrowUpIcon />
     */
    icon?: React.ReactNode;
    /**
     * Custom click handler (defaults to scroll to top)
     */
    onClick?: () => void;
    /**
     * Target element selector to scroll (defaults to window)
     */
    target?: string | HTMLElement | Window;
}

export default function ScrollTop({
                                      threshold = 400,
                                      position = { bottom: 32, left: 32 },
                                      fabProps = {},
                                      containerSx = {},
                                      icon = <KeyboardArrowUpIcon />,
                                      onClick,
                                      target = window
                                  }: ScrollTopProps) {
    const trigger = useScrollTrigger({
        disableHysteresis: true,
        threshold,
        target: typeof target === 'string' ? document.querySelector(target) as Element : target
    });

    const handleClick = () => {
        if (onClick) {
            onClick();
        } else {
            if (typeof target === 'string') {
                document.querySelector(target)?.scrollTo({ top: 0, behavior: 'smooth' });
            } else {
                (target as Window).scrollTo({ top: 0, behavior: 'smooth' });
            }
        }
    };

    return (
        <Zoom in={trigger}>
            <Box
                onClick={handleClick}
                role="presentation"
                sx={{
                    position: 'fixed',
                    zIndex: 1000,
                    ...position,
                    ...containerSx
                }}
            >
                <Fab
                    color="primary"
                    size="medium"
                    aria-label="scroll back to top"
                    sx={{
                        boxShadow: 3,
                        '&:hover': { backgroundColor: 'primary.dark' }
                    }}
                    {...fabProps}
                >
                    {icon}
                </Fab>
            </Box>
        </Zoom>
    );
}