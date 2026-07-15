import { create } from 'zustand';

type SidebarMode = 'documents' | 'reports' | 'directories' | 'admin' | null;

interface SidebarModeStore {
    mode: SidebarMode;
    setMode: (mode: SidebarMode) => void;
    clearMode: () => void;

    selectedReportGroupId: number | null;
    setSelectedReportGroupId: (id: number | null) => void;

    selectedDocGroupId: number | null;
    setSelectedDocGroupId: (id: number | null) => void;
}

export const useSidebarModeStore = create<SidebarModeStore>()((set) => ({
    mode: null,
    setMode: (mode) => set({ mode }),
    clearMode: () => set({ mode: null, selectedReportGroupId: null, selectedDocGroupId: null }),

    selectedReportGroupId: null,
    setSelectedReportGroupId: (id) => set({ selectedReportGroupId: id }),

    selectedDocGroupId: null,
    setSelectedDocGroupId: (id) => set({ selectedDocGroupId: id }),
}));