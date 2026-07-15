import { createFileRoute, useNavigate } from '@tanstack/react-router'
import { useForm } from 'react-hook-form'
import AccountCircle from '@mui/icons-material/AccountCircle';
import { DevTool } from "@hookform/devtools";
import { zodResolver } from '@hookform/resolvers/zod'
import * as z from 'zod'
import {useState} from 'react'
import {
    Box,
    Button,
    TextField,
    Paper,
    Container,
    IconButton,
    InputAdornment, FormHelperText,
} from '@mui/material'
import { Visibility, VisibilityOff } from '@mui/icons-material'

import archiveLogo from '../assets/archive_wide.png'
import { useAuthStore } from '../stores/auth-store'
import {userNameParam} from "../utils/enum.ts";
import {useFeaturePersistedFlagStore} from "../stores/feature-persisted-flag-store.ts";
import {safeNavigate} from "../utils/navigation.ts";
import useDetectPageReload from '../hooks/useDetectPageReload';
import useString from "../hooks/useString.ts";
import {str} from "../strings/str.ts";

// --- Validation schema
const loginSchema = z.object({
    username: z.string()
        .min(1, 'Username is required')
        .length(userNameParam.length, `Username length should ne equal to ${userNameParam.length} characters`)
        .regex(
            /^ukr\d{7}$/i, // 👈 case-insensitive match
            'Username must start with "UKR" followed by 7 digits'
        ),
    password: z.string().min(3, 'Password is required'),
})
type LoginFormData = z.infer<typeof loginSchema>

export const Route = createFileRoute('/auth')({
    component: AuthComponent,
})

function AuthComponent() {
    const navigate = useNavigate()
    const { login, isAuthorized, loginError } = useAuthStore()
    const [showPassword, setShowPassword] = useState(false)
    const getString = useString({ str });
    const displayDevtoolRHF = useFeaturePersistedFlagStore((state) => state.flags['displayDevtoolRHF'] ?? false);

    useDetectPageReload({
        componentName: 'AuthComponent',
        onReloadDetected: () => {
            useAuthStore.setState({ loginError: "" });
        }
    });

    const {
        register,
        handleSubmit,
        control,
        formState: { errors },
    } = useForm<LoginFormData>({
        resolver: zodResolver(loginSchema),
    })

    if (isAuthorized) {
        navigate({ to: '/' }).catch(() => {  // ← This happens during render!
            console.error('Navigation to / failed')
        })
        return null
    }

    const onSubmit = async (data: LoginFormData) => {
            await login(data.username, data.password)
            safeNavigate(navigate, '/')
    }

    return (
        <Container
            component="main"
            maxWidth="md"
            sx={{
                display: 'flex',
                justifyContent: 'center',
                alignItems: 'center',
                minHeight: '100vh', // This makes the container take full viewport height
                p: 2, // Add some padding
            }}
        >

            <Box
                sx={{
                    width: '100%',
                    maxWidth: 300, // Slightly increased max width
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                }}
            >
                <Paper
                    elevation={4}
                    sx={{
                        p: 4,
                        display: 'flex',
                        flexDirection: 'column',
                        alignItems: 'center',
                        width: '100%',
                    }}
                >
                    {/* Logo */}
                    <Box
                        component="img"
                        src={archiveLogo}
                        alt="Archive Logo"
                        sx={{
                            width: 160,
                            height: 'auto',
                            mb: 2,
                        }}
                    />

                    {/*{error && (*/}
                    {/*    <Typography color="error" sx={{mb: 2}}>*/}
                    {/*        {error}*/}
                    {/*    </Typography>*/}
                    {/*)}*/}

                    <Box
                        component="form"
                        onSubmit={handleSubmit(onSubmit)}
                        noValidate
                        sx={{mt: 1, width: '100%'}}
                    >
                        <Box sx={{display: 'flex', alignItems: 'flex-end', mb: 2}}>
                            <TextField
                                id="username"
                                margin="dense"
                                {...register('username')}
                                type="text"
                                fullWidth
                                size="small"
                                error={!!errors.username}
                                helperText={errors.username?.message}

                                slotProps={{
                                    input: {
                                        startAdornment: (
                                            <InputAdornment position="start">
                                                <AccountCircle sx={{color: 'action.active'}}/>
                                            </InputAdornment>
                                        ),
                                        // sx:{p: 0.5}
                                    },

                                }}
                            />
                        </Box>
                        <Box sx={{display: 'flex', alignItems: 'flex-end', mb: 2}}>
                            <TextField
                                margin="dense"
                                type={showPassword ? 'text' : 'password'}
                                error={!!errors.password}
                                size="small"
                                fullWidth
                                helperText={errors.password?.message}
                                {...register('password')}
                                slotProps={{
                                    input: {
                                        endAdornment: (
                                            <InputAdornment position="end">
                                                <IconButton
                                                    onClick={() => setShowPassword(!showPassword)}
                                                    // onMouseDown={handleMouseDownPassword}
                                                    // onMouseUp={handleMouseUpPassword}
                                                    edge="end"
                                                    disableRipple
                                                    // sx={{
                                                    //     '&:focus': { outline: 'none' },
                                                    //     '&:focus-visible': { outline: 'none' },
                                                    // }}
                                                >
                                                    {showPassword ? <VisibilityOff/> : <Visibility/>}
                                                </IconButton>
                                            </InputAdornment>
                                        ),
                                        // sx:{p: 0.5,m: 0.5 }
                                    }
                                }}
                            />
                        </Box>


                        {loginError && (
                            <FormHelperText sx={{
                                mx: 0,
                                mt: 0.5,
                                mb: 0,
                                fontSize: '0.75rem', // Same as body2 variant
                                lineHeight: 1.66,
                                color:'red'
                                // ...errorSx
                            }}>
                                {loginError}
                            </FormHelperText>
                        )}
                        <Button
                            type="submit"
                            fullWidth
                            variant="contained"
                            sx={{mt: 3, mb: 2}}
                        >
                            {/*Login*/}
                            {getString("loginAct")||'Login'}
                        </Button>
                    </Box>
                </Paper>
            </Box>
            {displayDevtoolRHF && import.meta.env.DEV  && <DevTool control={control}/>}
        </Container>
)
}