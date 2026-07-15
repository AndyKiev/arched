// GetLegalEntitiesNew.tsx
import React, {useEffect, useState} from 'react';
import { useQuery } from '@tanstack/react-query';
import {
    Box,
    Typography,
    Alert,
    IconButton,
    Grid,
    ToggleButtonGroup,
    ToggleButton,
    Tooltip,
    CircularProgress
} from '@mui/material';
import { ArrowForward, Search, Numbers, Clear } from '@mui/icons-material';
import { useFormContext, useWatch, type RegisterOptions } from 'react-hook-form';
import FormItemTextAreaRHF from './FormItemTextAreaRHF.tsx';
import { legalEntitiesApi } from './legalEntitiesApi.ts';
import type { LegalEntity } from './legalEntitiesApi.ts';
import useString from "../hooks/useString.ts";
import { str } from "../strings/str.ts";
import { validateRegistryNumbers, getTextAreaConfig } from '../utils/validationUtils.ts';
import type { ValidationConfig } from '../utils/validationUtils.ts';
import CustomSelectRHF_5 from "./CustomSelectRHF_5.tsx";
import type {GetStringFn} from "../types/getStringFn.ts";

/**
 * Factory signature for rule sets that need getString for translated messages.
 * Use this when building Zod-based validators that depend on i18n:
 *
 * @example
 * const myRules: RulesFactory = (getString) => ({
 *   validate: (v) => v.length > 0 || getString('fieldRequired'),
 * });
 */
type RulesFactory = (getString: GetStringFn) => RegisterOptions;

/** Controls what gets pre-selected after a successful search. */
type AutoSelectMode =
    | 'selectAll'   // pre-select every returned item (only meaningful with multiple=true)
    | 'selectOne'   // pre-select only when exactly one result is returned
    | 'none';       // never auto-select; user always picks manually

interface GetLegalEntitiesNewProps {
    name: string;
    label?: string;
    multiple?: boolean;
    width?: number | string;
    /** Pass a plain RegisterOptions object, or a RulesFactory when your
     *  validation messages need to be translated via getString. */
    rules?: RegisterOptions | RulesFactory;
    /**
     * Controls automatic selection after a search returns results.
     * Defaults to 'selectOne' — auto-selects only when exactly one result comes back.
     */
    autoSelect?: AutoSelectMode;
}

// Helper function to create full response object structure
interface SearchResponse {
    data: LegalEntity[];
    status: number;
    isEmpty: boolean;
}

export default function GetLegalEntitiesNew({
                                                name,
                                                label = "legalEntities",
                                                multiple = true,
                                                width = "100%",
                                                rules = {},
                                                autoSelect = 'selectOne',
                                            }: GetLegalEntitiesNewProps) {
    const { control, setValue, trigger } = useFormContext();
    const [searchQuery, setSearchQuery] = useState<string>('');
    const [hasSearched, setHasSearched] = useState(false);
    const [shouldFetch, setShouldFetch] = useState(false);
    const [validationErrors, setValidationErrors] = useState<string[]>([]);
    const [searchMode, setSearchMode] = useState<'regNumber' | 'name'>('regNumber');

    const currentValue = useWatch({
        control,
        name: name
    });

    const searchTextValue = useWatch({
        control,
        name: `${name}_search_text`,
        defaultValue: ''
    });

    const minRegNumberLen = 5;
    const maxRegNumberLen = 13;
    const getString = useString({ str: str });

    // If rules is a factory function, resolve it now that getString is available.
    const resolvedRules: RegisterOptions =
        typeof rules === 'function' ? rules(getString) : (rules ?? {});

    const validationConfig: ValidationConfig = {
        minRegNumberLen,
        maxRegNumberLen,
        getString
    };



    // Fixed: Query for searching legal entities using correct API methods
    const { data: legalEntities = [], isLoading, error } = useQuery({
        queryKey: ['legal_entities_search_new_v1', searchQuery, searchMode],
        queryFn: async () => {
            try {
                if (searchMode === 'regNumber' && !searchQuery) {
                    throw new Error(getString('searchQueryRequired'));
                }

                let response: SearchResponse;
                let data: LegalEntity[];

                if (searchMode === 'name') {
                    // Search by name using searchByName method
                    data = await legalEntitiesApi.searchByName(searchQuery);
                    response = {
                        data,
                        status: data.length > 0 ? 200 : 204,
                        isEmpty: data.length === 0
                    };
                } else {
                    // Search by reg number using searchByRegNumberFullResponse method
                    // Note: We need to add this method to the API or create a wrapper
                    response = await searchByRegNumberFullResponse(searchQuery);
                    data = response.data;
                }

                // If response is empty (204 or empty array), return empty array
                if (response.isEmpty) {
                    return [];
                }

                // Ensure each item has the proper display_text format
                return data.map((entity: LegalEntity) => ({
                    ...entity,
                    display_text: `(${entity.reg_number||'-'}) ${entity.name}`
                }));
            } catch (err) {
                console.error('Error fetching legal entities:', err);
                throw err;
            }
        },
        enabled: shouldFetch && (searchMode === 'name' || !!searchQuery),
        staleTime: 5 * 60 * 1000,
        retry: false,
    });

    useEffect(() => {
        if (!legalEntities.length) return;
        if (autoSelect === 'none') return;

        const allIds = legalEntities.map((e: LegalEntity) => e.id);

        if (autoSelect === 'selectAll') {
            // Pre-select every returned id.
            // Values are always stored as arrays; single-select just uses [id].
            setValue(name, allIds, { shouldValidate: true, shouldDirty: true });
            return;
        }

        // autoSelect === 'selectOne': only act when exactly one result came back
        if (legalEntities.length === 1) {
            setValue(name, [allIds[0]], { shouldValidate: true, shouldDirty: true });
        }
        // Multiple results — let the user pick manually via the select.
    }, [legalEntities, autoSelect, name, setValue]);

    // Helper function to replicate searchByRegNumberFullResponse
    const searchByRegNumberFullResponse = async (regNumbers: string): Promise<SearchResponse> => {
        const data = await legalEntitiesApi.searchByRegNumber(regNumbers);
        return {
            data,
            status: data.length > 0 ? 200 : 204,
            isEmpty: data.length === 0
        };
    };

    const handleSearch = async () => {
        const searchText = searchTextValue || '';

        setValidationErrors([]);

        if (searchMode === 'regNumber') {
            const validation = validateRegistryNumbers(searchText, validationConfig);

            if (!validation.isValid) {
                setValidationErrors(validation.errors);
                await trigger(`${name}_search_text`);
                return;
            }

            const regNumbers = validation.validNumbers.join(',');

            if (regNumbers) {
                console.log('Searching for reg numbers:', regNumbers);
                setSearchQuery(regNumbers);
                setHasSearched(true);
                setShouldFetch(true);
            }
        } else {
            if (searchText.trim()) {
                console.log('Searching for name:', searchText);
                setSearchQuery(searchText.trim());
                setHasSearched(true);
                setShouldFetch(true);
            } else {
                setValidationErrors([getString('enterNameForSearch')]);
            }
        }
    };

    const handleClearSearch = () => {
        setSearchQuery('');
        setHasSearched(false);
        setShouldFetch(false);
        setValidationErrors([]);
        setValue(name, multiple ? [] : '');
        setValue(`${name}_search_text`, '');
    };

    const handleSearchModeChange = (
        _event: React.MouseEvent<HTMLElement>,
        newMode: 'regNumber' | 'name' | null
    ) => {
        if (newMode !== null) {
            setSearchMode(newMode);
            handleClearSearch();
        }
    };

    const textAreaConfig = getTextAreaConfig(
        name,
        control,
        getString,
        validateRegistryNumbers,
        validationConfig
    );

    const getSelectedCount = () => {
        if (!currentValue) return 0;
        if (Array.isArray(currentValue)) {
            return currentValue.length;
        }
        return currentValue ? 1 : 0;
    };

    const isSearchDisabled = () => {
        if (isLoading) return true;
        return !searchTextValue?.trim();
    };


    return (
        <Box sx={{ width, mb: 3 }}>
            <Grid container spacing={0.5} alignItems="flex-start">
                <Grid size={{ xs: 12 }}>
                    <ToggleButtonGroup
                        value={searchMode}
                        exclusive
                        onChange={handleSearchModeChange}
                        aria-label="search mode"
                        size="small"
                        sx={{ mb: 0.5 }}
                    >
                        <ToggleButton value="regNumber" aria-label="search by registration number">
                            <Numbers sx={{ mr: 1 }} />
                            {getString('searchByRegNumber')}
                        </ToggleButton>
                        <ToggleButton value="name" aria-label="search by name">
                            <Search sx={{ mr: 1 }} />
                            {getString('byLegalEntityName')}
                        </ToggleButton>
                    </ToggleButtonGroup>
                </Grid>

                <Grid size={{ xs: 12, md: 3 }} sx={{ height: '124px' }}>
                    <FormItemTextAreaRHF
                        {...textAreaConfig}
                        label={searchMode === 'regNumber'
                            ? getString('enterRegistryCodes')
                            : getString('enterLegalEntityName')}
                        placeholder={searchMode === 'regNumber'
                            ? getString('registryCodesPlaceholder')
                            : getString('legalEntityNamePlaceholder')}
                        minRows={3}
                        maxRows={3}
                    />
                </Grid>

                <Grid size={{ xs: 12, md: 1 }}
                      sx={{
                          display: 'flex',
                          flexDirection: 'column',
                          justifyContent: 'flex-start',
                          alignItems: 'center',
                          gap: 1,
                          pt: 1.5,
                          height: '124px'
                      }}
                >
                    <Tooltip title={getString('clearSearch')}>
                        <span>
                            <IconButton
                                onClick={handleClearSearch}
                                disabled={isLoading || (!hasSearched && !searchQuery && !currentValue?.length)}
                                color={(!hasSearched && !searchQuery && !currentValue?.length) ? "default" : "secondary"}
                                sx={{
                                    bgcolor: (!hasSearched && !searchQuery && !currentValue?.length)
                                        ? 'grey.100'
                                        : 'error.light',
                                    color: (!hasSearched && !searchQuery && !currentValue?.length)
                                        ? 'grey.400'
                                        : 'white',
                                    '&:hover': {
                                        bgcolor: (!hasSearched && !searchQuery && !currentValue?.length)
                                            ? 'grey.100'
                                            : 'error.main',
                                        transform: (!hasSearched && !searchQuery && !currentValue?.length)
                                            ? 'none'
                                            : 'scale(1.05)',
                                    },
                                    '&:active': {
                                        transform: (!hasSearched && !searchQuery && !currentValue?.length)
                                            ? 'none'
                                            : 'scale(0.95)',
                                    },
                                    transition: 'all 0.2s ease',
                                    boxShadow: (!hasSearched && !searchQuery && !currentValue?.length)
                                        ? 'none'
                                        : '0 2px 4px rgba(0,0,0,0.1)',
                                }}
                                aria-label={getString('clearSearch')}
                            >
                                <Clear />
                            </IconButton>
                        </span>
                    </Tooltip>

                    <Tooltip title={getString('search')}>
                        <span>
                            <IconButton
                                onClick={handleSearch}
                                disabled={isSearchDisabled()}
                                color="primary"
                                sx={{
                                    bgcolor: isSearchDisabled() ? 'grey.300' : 'primary.main',
                                    color: 'white',
                                    '&:hover': {
                                        bgcolor: isSearchDisabled() ? 'grey.300' : 'primary.dark',
                                        transform: isSearchDisabled() ? 'none' : 'scale(1.05)',
                                    },
                                    '&:active': {
                                        transform: isSearchDisabled() ? 'none' : 'scale(0.95)',
                                    },
                                    transition: 'all 0.2s ease',
                                    boxShadow: '0 2px 4px rgba(0,0,0,0.1)',
                                }}
                                aria-label={getString('search')}
                            >
                                {isLoading ? (
                                    <CircularProgress size={20} color="inherit" />
                                ) : (
                                    <ArrowForward />
                                )}
                            </IconButton>
                        </span>
                    </Tooltip>
                </Grid>

                <Grid size={{ xs: 12, md: 8 }}>
                    <CustomSelectRHF_5
                        essenceName="legal_entities_search"
                        name={name}
                        multiple={multiple}
                        label={getString(label)}
                        width="100%"
                        height={40}
                        size="small"
                        hasNone={false}
                        externalData={legalEntities}
                        isLoading={isLoading}
                        error={error}
                        rules={resolvedRules}
                        sx={{
                            '& .MuiSelect-select': {
                                padding: '6px 14px',
                            }
                        }}
                        errorSx={{ mt: 0.2, mb: 0, ml: 2 }}
                    />

                    {validationErrors.length > 0 && (
                        <Alert severity="error" sx={{ mt: 1 }}>
                            <Typography variant="subtitle2" gutterBottom>
                                {searchMode === 'regNumber'
                                    ? getString('invalidRegistryCodes')
                                    : getString('invalidNameInput')}
                            </Typography>
                            <Box component="ul" sx={{ mt: 0, mb: 0, pl: 2 }}>
                                {validationErrors.map((error, index) => (
                                    <li key={index}>
                                        <Typography variant="body2">{error}</Typography>
                                    </li>
                                ))}
                            </Box>
                        </Alert>
                    )}

                    {isLoading && (
                        <Typography variant="body2" color="text.secondary" sx={{ mt: 1 }}>
                            {getString('searchingLegalEntities')}
                        </Typography>
                    )}

                    {error && !validationErrors.length && (
                        <Alert severity="error" sx={{ mt: 1 }}>
                            {error.message === getString('searchQueryRequired')
                                ? getString('enterCodesForSearch')
                                : getString('errorSearchingLegalEntities', { error: (error as Error)?.message || 'Unknown error' })}
                        </Alert>
                    )}

                    {hasSearched && !isLoading && !error && legalEntities.length === 0 && (
                        <Alert severity="info" sx={{ mt: 1 }}>
                            {searchMode === 'regNumber'
                                ? getString('noLegalEntitiesFound', { codes: searchQuery })
                                : getString('noLegalEntitiesFoundByName', { name: searchQuery })}
                        </Alert>
                    )}

                    {hasSearched && !isLoading && !error && legalEntities.length > 0 && (
                        <Typography variant="body2" color="success.main" sx={{ mt: 1 }}>
                            {getString('selectedCount', {
                                selected: getSelectedCount().toString(),
                                total: legalEntities.length.toString()
                            })}
                        </Typography>
                    )}
                </Grid>
            </Grid>
        </Box>
    );
}