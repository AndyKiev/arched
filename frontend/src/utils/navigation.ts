
export const safeNavigate = (navigate: (opts: { to: string }) => Promise<void>, to: string) => {
    navigate({ to }).catch((error) => {
        console.error(`Navigation to ${to} failed:`, error)
    })
}
