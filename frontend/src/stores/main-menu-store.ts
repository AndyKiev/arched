// src/stores/main-menu-store.ts
import { create } from 'zustand';

interface MainMenuStore {
    /** First path segment of the current route, e.g. "directories", "reports". */
    activeTab: string | null;
    setActiveTab: (tab: string | null) => void;
    clearActiveTab: () => void;
}

export const useMainMenuStore = create<MainMenuStore>()((set) => ({
    activeTab: null,
    setActiveTab: (activeTab) => set({ activeTab }),
    clearActiveTab: () => set({ activeTab: null }),
}));