// Define the store interface
import {create} from "zustand";
import {createJSONStorage, persist} from "zustand/middleware";

interface PersistedValues {
    [key: string]: string | number | boolean | null | undefined;
}

interface PersistedValueStore {
    values: PersistedValues;
    setValue: (key: string, value: string | number | boolean | null | undefined) => void;
}

// Create the store with TypeScript and persistence middleware
export const usePersistedValueStore = create<PersistedValueStore>()(
    persist(
        (set) => ({
            values: {},

            setValue: (key, value) => {
                if (!key || typeof value === 'undefined') return;

                set((state) => {
                    const updatedValues = {
                        ...state.values,
                        [key]: value,
                    };
                    return { values: updatedValues };
                });
            },
        }),
        {
            name: 'persistedValues',
            storage: createJSONStorage(() => localStorage),
        }
    )
);
