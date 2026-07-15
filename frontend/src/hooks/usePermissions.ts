// src/hooks/usePermissions.ts
import { useAuthStore } from '../stores/auth-store';
import { useMainMenuStore } from '../stores/main-menu-store';
import type { ScopeActions } from '../stores/auth-store';
import { camelToSnakeCase } from '../utils/camelToSnakeCase.ts';

/**
 * Scopes map for the currently active top-level menu tab.
 * Shape: { [essence_snake_case]: { create?, view?, update?, delete? } }
 * Backend (Python) sends snake_case essence keys.
 */
export function useActiveTabScopes(): Record<string, ScopeActions> {
    const scopes = useAuthStore((s) => s.user?.ui_permissions?.scopes);
    const activeTab = useMainMenuStore((s) => s.activeTab);
    if (!scopes || !activeTab) return {};
    return scopes[activeTab] ?? {};
}

/**
 * Pure resolver: does `essenceName` (or `scopeKey`) grant `action` in the given
 * tab-scopes map? Keys are snake_case, so we also try camelToSnakeCase(essenceName)
 * to accept camelCase call sites (e.g. 'legalEntities' -> 'legal_entities').
 * Missing key or `false` => false.
 *
 * Used directly by tab containers (DynamicEssenceCRUD, admin route) to gate
 * `view`, and by useScopeAction below to gate `create`.
 */
export function resolveScopeAction(
    tabScopes: Record<string, ScopeActions>,
    essenceName: string,
    action: keyof ScopeActions,
    scopeKey?: string,
): boolean {
    const candidates = [scopeKey, essenceName, camelToSnakeCase(essenceName)]
        .filter(Boolean) as string[];
    for (const key of candidates) {
        const s = tabScopes[key];
        if (s && typeof s[action] === 'boolean') return s[action] as boolean;
    }
    return false;
}

function useScopeAction(
    essenceName: string,
    action: keyof ScopeActions,
    scopeKey?: string,
): boolean {
    const tabScopes = useActiveTabScopes();
    if (!essenceName && !scopeKey) return false;
    return resolveScopeAction(tabScopes, essenceName, action, scopeKey);
}

// create: default-deny — the Add button stays disabled unless explicitly allowed.
export function useCanCreate(essenceName: string, scopeKey?: string): boolean {
    return useScopeAction(essenceName, 'create', scopeKey);
}