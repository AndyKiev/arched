// src/components/UserLanguageSelector.tsx
import React from 'react';
import { Select, MenuItem, FormControl, InputLabel } from '@mui/material';
import type { SelectChangeEvent } from '@mui/material';
import { useAuthStore } from '../stores/auth-store';
import {usePersistedValueStore} from "../stores/usePersistedValueStore.ts";


// Define the language type based on your data structure
interface Language {
    id: number;
    name: string;
    short_name: string;
}

interface UserLanguageSelectorProps {
    style?: React.CSSProperties;
    languages?: Language[]; // Optional prop for languages array
}

const UserLanguageSelector: React.FC<UserLanguageSelectorProps> = ({
                                                                       style,
                                                                       languages = [
                                                                           {
                                                                               "name": "english",
                                                                               "short_name": "eng",
                                                                               "id": 2
                                                                           },
                                                                           {
                                                                               "name": "ukrainian",
                                                                               "short_name": "ukr",
                                                                               "id": 3
                                                                           }
                                                                       ]
                                                                   }) => {
    const { user, setUserLanguage } = useAuthStore();
    const { setValue } = usePersistedValueStore();

    // Get current language with fallbacks
    const currentLanguage = user?.lang || 'ukr';

    const handleLanguageChange = async (event: SelectChangeEvent<string>) => {
        const selectedShortName = event.target.value;

        if (!selectedShortName) return;

        // Find the selected language object
        const selectedLanguage = languages.find(lang => lang.short_name === selectedShortName);
        if (!selectedLanguage) return;

        // Update both stores
        setUserLanguage(selectedLanguage.short_name);
        setValue('user_lang', selectedLanguage.short_name);

        // You can add additional logic here if needed (like refreshing dictionaries)
        // await fetchAllDictionaries(getString, true);
    };

    return (
        <FormControl style={style} size="small">
            <InputLabel id="language-selector-label">Language</InputLabel>
            <Select
                labelId="language-selector-label"
                value={currentLanguage}
                onChange={handleLanguageChange}
                label="Language"
                variant="outlined"
            >
                {languages.map((language) => (
                    <MenuItem key={language.id} value={language.short_name}>
                        {language.name}
                    </MenuItem>
                ))}
            </Select>
        </FormControl>
    );
};

export default UserLanguageSelector;