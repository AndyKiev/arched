// store/feature-persisted-flag-store.ts
import { create } from 'zustand';
import { persist } from 'zustand/middleware';

interface FeatureFlagStore {
    flags: Record<string, boolean>;
    toggleFlag: (key: string) => void;
    setFlag: (key: string, value: boolean) => void;
    removeFlag: (key: string) => void;
}

export const useFeaturePersistedFlagStore = create<FeatureFlagStore>()(
    persist(
        (set) => ({
            flags: {},

            toggleFlag: (key) => {
                if (!key) return;
                set((state) => {
                    const updatedFlags = {
                        ...state.flags,
                        [key]: !state.flags[key],
                    };
                    return { flags: updatedFlags };
                });
            },

            setFlag: (key, value) => {
                if (!key) return;
                set((state) => {
                    const updatedFlags = {
                        ...state.flags,
                        [key]: value,
                    };
                    return { flags: updatedFlags };
                });
            },

            removeFlag: (key) => {
                if (!key) return;
                set((state) => {
                    const { [key]: _, ...updatedFlags } = state.flags;
                    return { flags: updatedFlags };
                });
            },
        }),
        {
            name: 'featureFlags', // unique name for localStorage key
            // getStorage: () => localStorage, // specify localStorage as the storage
        }
    )
);