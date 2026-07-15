import type { ReactNode } from 'react'
import { createContext, useContext, useState } from 'react'
import { createTheme, ThemeProvider, type Theme } from '@mui/material/styles'
import type {} from '@mui/x-date-pickers/themeAugmentation'
import type {} from '@mui/x-data-grid/themeAugmentation'

interface ThemeContextType {
    toggleTheme: () => void
    isDark: boolean
    theme: Theme
}

const ThemeContext = createContext<ThemeContextType | undefined>(undefined)

// Extract common DataGrid styles
const commonDataGridStyles = {
    styleOverrides: {
        root: {
            '--DataGrid-rowHeight': '24px', // or whatever height you want
        },
        cell: {
            borderBottom: '1px solid',
            borderColor: 'divider',
            display: 'flex',
            alignItems: 'center',
        },
        columnHeaders: {
            borderBottom: '2px solid',
        },
        columnHeader: {
            '&:last-child': {
                borderRight: 'none',
            },
        },
        columnSeparator: {
            color: '#777575',
        },
    },
}

const lightTheme = createTheme({
    palette: {
        mode: 'light',
        primary: { main: '#1373d3' },
        text: {
            primary: '#1a1a1a',
            secondary: '#2b2b2b',
            disabled: '#767676',
        },
        divider: '#b0b0b0',
        background: {
            default: '#d9e8f6',
            paper: '#f8fcff',
        },
        action: {
            active: '#333333',
            hover: 'rgba(0, 0, 0, 0.06)',
            selected: 'rgba(0, 0, 0, 0.1)',
            disabled: '#999999',
            disabledBackground: 'rgba(0, 0, 0, 0.08)',
        },
    },
    components: {
        MuiPickersLayout: {
            styleOverrides: {
                root: {
                    '& .MuiOutlinedInput-notchedOutline': {
                        borderColor: '#423f3f',
                    },
                    '&:hover .MuiOutlinedInput-notchedOutline': {
                        borderColor: '#100f0f',
                    },
                },
            },
        },
        MuiOutlinedInput: {
            styleOverrides: {
                root: {
                    '& .MuiOutlinedInput-notchedOutline': {
                        borderColor: '#bcbbbb',
                    },
                    '&:hover:not(.Mui-focused) .MuiOutlinedInput-notchedOutline': {
                        borderColor: '#423f3f',
                    },
                },
                notchedOutline: {
                    borderColor: '#9e9e9e',
                },
            },
        },
        MuiInputLabel: {
            styleOverrides: {
                root: {
                    '& .MuiOutlinedInput-notchedOutline': {
                        borderColor: '#bcbbbb',
                    },
                    '&:hover:not(.Mui-focused) .MuiOutlinedInput-notchedOutline': {
                        borderColor: '#423f3f',
                    },
                },
            },
        },
        MuiTableCell: {
            styleOverrides: {
                root: {
                    borderBottomColor: '#c0c0c0',
                },
            },
        },
        MuiDataGrid: commonDataGridStyles, // Reused here
        MuiPickersDay: {
            styleOverrides: {
                root: {
                    color: '#1a1a1a',
                    '&:not(.Mui-selected)': {
                        borderColor: '#656565',
                    },
                },
            },
        },
        MuiMonthCalendar: {
            styleOverrides: {
                button: {
                    color: '#bbdefb',
                    borderRadius: '9px',
                    borderWidth: '5px',
                    borderColor: '#2196f3',
                    border: '5px solid',
                    backgroundColor: '#0d47a1',
                }
            }
        },
        MuiPickersCalendarHeader: {
            styleOverrides: {
                label: {
                    color: '#127c0b',
                },
                switchViewButton: {
                    color: '#770b16',
                },
            },
        },
        MuiPickersArrowSwitcher: {
            styleOverrides: {
                button: {
                    color: '#444444',
                },
            },
        },
    },
})

const darkTheme = createTheme({
    palette: {
        mode: 'dark',
        primary: { main: '#90caf9' }
    },
    components: {
        MuiDataGrid: commonDataGridStyles, // Reused here too
    },
})

export const CustomThemeProvider = ({ children }: { children: ReactNode }) => {
    const [isDark, setIsDark] = useState(true)
    const theme = isDark ? darkTheme : lightTheme

    const toggleTheme = () => setIsDark((prev) => !prev)

    return (
        <ThemeContext.Provider value={{ toggleTheme, isDark, theme }}>
            <ThemeProvider theme={theme}>{children}</ThemeProvider>
        </ThemeContext.Provider>
    )
}

export const useTheme = () => {
    const context = useContext(ThemeContext)
    if (!context) throw new Error('useTheme must be used within CustomThemeProvider')
    return context
}