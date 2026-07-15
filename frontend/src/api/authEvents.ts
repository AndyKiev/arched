// src/api/authEvents.ts
// Tiny event bus that lets the axios interceptor signal "unauthorized" without
// importing the auth store. Importing the store here (or there) would recreate
// the axiosInstance → auth-store → realAuthApi → axiosInstance cycle. This
// module imports nothing, so it is a graph leaf and cannot be part of a cycle.

type UnauthorizedListener = () => void;

const listeners = new Set<UnauthorizedListener>();

/** Register a handler for 401s. Returns an unsubscribe function. */
export function onUnauthorized(listener: UnauthorizedListener): () => void {
    listeners.add(listener);
    return () => {
        listeners.delete(listener);
    };
}

/** Fired by the axios response interceptor when a request comes back 401. */
export function emitUnauthorized(): void {
    listeners.forEach((listener) => listener());
}