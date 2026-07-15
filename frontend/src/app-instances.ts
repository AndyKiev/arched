// src/app-instances.ts
// Shared app-level singletons. Kept out of main.tsx / App.tsx so neither has to
// import the other (breaks the App ↔ main circular dependency).
import { createRouter } from '@tanstack/react-router'
import { QueryClient } from '@tanstack/react-query'
import { routeTree } from './routeTree.gen'

export const queryClient = new QueryClient()
export const router = createRouter({ routeTree })

declare module '@tanstack/react-router' {
    interface Register {
        router: typeof router
    }
}