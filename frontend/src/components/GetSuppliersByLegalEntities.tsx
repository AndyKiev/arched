// GetSuppliersByLegalEntities.tsx
import React, { useState, useEffect } from 'react';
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
import { ArrowForward, Clear, Numbers, Search, Tag } from '@mui/icons-material';
import { useFormContext, useWatch, type RegisterOptions } from 'react-hook-form';
import FormItemTextAreaRHF from './FormItemTextAreaRHF.tsx';
import useString from "../hooks/useString.ts";
import { str } from "../strings/str.ts";
import { validateRegistryNumbers, getTextAreaConfig } from '../utils/validationUtils.ts';
import type { ValidationConfig } from '../utils/validationUtils.ts';
import {
    validateSupplierCodes,
    getSupplierCodeTextAreaConfig,
    getSupplierNameTextAreaConfig
} from './supplierValidationUtils.ts';
import type { SupplierCodeValidationConfig } from './supplierValidationUtils.ts';
import { suppliersApi } from "./suppliersApi.ts";
import type { Supplier } from "../types/supplier.ts";
import CustomSelectRHF_12 from "./CustomSelectRHF_12.tsx";
import type {GetStringFn} from "../types/getStringFn.ts";

/**
 * Factory signature for rule sets that need getString for translated messages.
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

interface GetSuppliersByLegalEntitiesProps {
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

export default function GetSuppliersByLegalEntities({
                                                        name,
                                                        label = "suppliersLabel",
                                                        multiple = true,
                                                        width = "100%",
                                                        rules = {},
                                                        autoSelect = 'selectOne',
                                                    }: GetSuppliersByLegalEntitiesProps) {
    const { control, setValue, trigger } = useFormContext();
    const [searchQuery, setSearchQuery] = useState<string>('');
    const [hasSearched, setHasSearched] = useState(false);
    const [shouldFetch, setShouldFetch] = useState(false);
    const [validationErrors, setValidationErrors] = useState<string[]>([]);
    const [searchMode, setSearchMode] = useState<'regNumber' | 'name' | 'code'>('regNumber');

    const selectedSuppliers = useWatch({
        control,
        name: name,
        defaultValue: []
    });

    const searchTextValue = useWatch({
        control,
        name: `${name}_search_text`,
        defaultValue: ''
    });

    const minRegNumberLen = 5;
    const maxRegNumberLen = 13;
    const minSupplierCodeLen = 1;
    const maxSupplierCodeLen = 20;
    const getString = useString({ str: str });

    // If rules is a factory function, resolve it now that getString is available.
    const resolvedRules: RegisterOptions =
        typeof rules === 'function' ? rules(getString) : (rules ?? {});

    const regNumberValidationConfig: ValidationConfig = {
        minRegNumberLen,
        maxRegNumberLen,
        getString
    };

    const supplierCodeValidationConfig: SupplierCodeValidationConfig = {
        minCodeLen: minSupplierCodeLen,
        maxCodeLen: maxSupplierCodeLen,
        getString
    };

    const { data: suppliers = [], isLoading, error } = useQuery({
        queryKey: ['suppliers_search_v2', searchQuery, searchMode],
        queryFn: async () => {
            try {
                if (!searchQuery && searchMode !== 'name') {
                    throw new Error(getString('searchQueryRequired'));
                }

                let data: Supplier[];

                if (searchMode === 'name') {
                    data = await suppliersApi.searchSuppliersByName(searchQuery);
                } else if (searchMode === 'code') {
                    data = await suppliersApi.searchSuppliersByCodes(searchQuery);
                } else {
                    data = await suppliersApi.searchSuppliersByLegalEntities(searchQuery);
                }

                return data.map((supplier: Supplier) => ({
                    ...supplier,
                    display_text: `(${supplier.supplier_code}) "${supplier.name}" (${supplier.legal_entity_reg_number || '-'})`
                }));
            } catch (err) {
                console.error('Error fetching suppliers:', err);
                throw err;
            }
        },
        enabled: shouldFetch && (searchMode === 'name' || !!searchQuery),
        staleTime: 5 * 60 * 1000,
        retry: false,
    });

    // ── Auto-select logic ──────────────────────────────────────────────────
    useEffect(() => {
        if (!suppliers.length) return;
        if (autoSelect === 'none') return;

        const allIds = suppliers.map((s: Supplier) => s.id);

        if (autoSelect === 'selectAll') {
            // Always set as array for consistency with form schema
            setValue(name, allIds, { shouldValidate: true, shouldDirty: true });
            return;
        }

        // autoSelect === 'selectOne': only act when exactly one result came back.
        if (suppliers.length === 1) {
            // Always wrap in array regardless of multiple prop
            setValue(name, [allIds[0]], { shouldValidate: true, shouldDirty: true });
        }
        // Multiple results — let the user pick manually via the select.
    }, [suppliers, autoSelect, name, setValue]);

    const handleSearch = async () => {
        const searchText = searchTextValue || '';
        setValidationErrors([]);

        if (searchMode === 'regNumber') {
            const validation = validateRegistryNumbers(searchText, regNumberValidationConfig);
            if (!validation.isValid) {
                setValidationErrors(validation.errors);
                await trigger(`${name}_search_text`);
                return;
            }
            const regNumbers = validation.validNumbers.join(',');
            if (regNumbers) {
                setSearchQuery(regNumbers);
                setHasSearched(true);
                setShouldFetch(true);
            }
        } else if (searchMode === 'code') {
            const validation = validateSupplierCodes(searchText, supplierCodeValidationConfig);
            if (!validation.isValid) {
                setValidationErrors(validation.errors);
                await trigger(`${name}_search_text`);
                return;
            }
            const supplierCodes = validation.validCodes.join(',');
            if (supplierCodes) {
                setSearchQuery(supplierCodes);
                setHasSearched(true);
                setShouldFetch(true);
            }
        } else {
            if (searchText.trim()) {
                setSearchQuery(searchText.trim());
                setHasSearched(true);
                setShouldFetch(true);
            } else {
                setValidationErrors([getString('enterSupplierNameForSearch')]);
            }
        }

        // Reset the form value to empty array when starting new search
        setValue(name, [], { shouldValidate: false });
    };

    const handleClearSearch = () => {
        setSearchQuery('');
        setHasSearched(false);
        setShouldFetch(false);
        setValidationErrors([]);
        setValue(name, [], { shouldValidate: false });
        setValue(`${name}_search_text`, '');
    };

    const handleSearchModeChange = (
        _event: React.MouseEvent<HTMLElement>,
        newMode: 'regNumber' | 'name' | 'code' | null
    ) => {
        if (newMode !== null) {
            setSearchMode(newMode);
            handleClearSearch();
        }
    };

    const getTextAreaConfigForMode = () => {
        if (searchMode === 'regNumber') {
            return getTextAreaConfig(
                name,
                control,
                getString,
                validateRegistryNumbers,
                regNumberValidationConfig
            );
        } else if (searchMode === 'code') {
            return getSupplierCodeTextAreaConfig(
                name,
                control,
                getString,
                validateSupplierCodes,
                supplierCodeValidationConfig
            );
        } else {
            return getSupplierNameTextAreaConfig(
                name,
                control,
                getString
            );
        }
    };

    const textAreaConfig = getTextAreaConfigForMode();

    const selectedCount = Array.isArray(selectedSuppliers)
        ? selectedSuppliers.filter(item => item !== '' && item !== null && item !== undefined).length
        : 0;

    const isSearchDisabled = () => {
        return isLoading || !searchTextValue?.trim();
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
                        <ToggleButton value="regNumber" aria-label="search by legal entity reg number">
                            <Numbers sx={{ mr: 1 }} />
                            {getString('searchByRegNumber')}
                        </ToggleButton>
                        <ToggleButton value="name" aria-label="search by supplier name">
                            <Search sx={{ mr: 1 }} />
                            {getString('bySupplierName')}
                        </ToggleButton>
                        <ToggleButton value="code" aria-label="search by supplier code">
                            <Tag sx={{ mr: 1 }} />
                            {getString('bySupplierCode')}
                        </ToggleButton>
                    </ToggleButtonGroup>
                </Grid>

                <Grid size={{ xs: 12, md: 3 }} sx={{ height: '124px' }}>
                    <FormItemTextAreaRHF
                        {...textAreaConfig}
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
                                disabled={isLoading || (!hasSearched && !searchQuery && !selectedCount)}
                                color={(!hasSearched && !searchQuery && !selectedCount) ? "default" : "secondary"}
                                sx={{
                                    bgcolor: (!hasSearched && !searchQuery && !selectedCount)
                                        ? 'grey.100'
                                        : 'error.light',
                                    color: (!hasSearched && !searchQuery && !selectedCount)
                                        ? 'grey.400'
                                        : 'white',
                                    '&:hover': {
                                        bgcolor: (!hasSearched && !searchQuery && !selectedCount)
                                            ? 'grey.100'
                                            : 'error.main',
                                        transform: (!hasSearched && !searchQuery && !selectedCount)
                                            ? 'none'
                                            : 'scale(1.05)',
                                    },
                                    '&:active': {
                                        transform: (!hasSearched && !searchQuery && !selectedCount)
                                            ? 'none'
                                            : 'scale(0.95)',
                                    },
                                    transition: 'all 0.2s ease',
                                    boxShadow: (!hasSearched && !searchQuery && !selectedCount)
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
                    <CustomSelectRHF_12
                        essenceName="supplier_search"
                        name={name}
                        multiple={multiple}
                        label={getString(label)}
                        width="100%"
                        height={40}
                        size="small"
                        hasNone={false}
                        externalData={suppliers}
                        isLoading={isLoading}
                        error={error}
                        rules={resolvedRules}
                        displayField="display_text"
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
                                    : searchMode === 'code'
                                        ? getString('invalidSupplierCodes')
                                        : getString('invalidNameInput')}
                            </Typography>
                            <Box component="ul" sx={{ mt: 0, mb: 0, pl: 2 }}>
                                {validationErrors.map((err, index) => (
                                    <li key={index}>
                                        <Typography variant="body2">{err}</Typography>
                                    </li>
                                ))}
                            </Box>
                        </Alert>
                    )}

                    {isLoading && (
                        <Typography variant="body2" color="text.secondary" sx={{ mt: 1 }}>
                            {getString('searchingSuppliers')}
                        </Typography>
                    )}

                    {error && !validationErrors.length && (
                        <Alert severity="error" sx={{ mt: 1 }}>
                            {getString('errorSearchingSuppliers', { error: (error as Error)?.message || 'Unknown error' })}
                        </Alert>
                    )}

                    {hasSearched && !isLoading && !error && suppliers.length === 0 && (
                        <Alert severity="info" sx={{ mt: 1 }}>
                            {searchMode === 'regNumber'
                                ? getString('noSuppliersFound', { codes: searchQuery })
                                : searchMode === 'code'
                                    ? getString('noSuppliersFoundByCode', { codes: searchQuery })
                                    : getString('noSuppliersFoundByName', { name: searchQuery })}
                        </Alert>
                    )}

                    {hasSearched && !isLoading && !error && suppliers.length > 0 && (
                        <Typography variant="body2" color="success.main" sx={{ mt: 1 }}>
                            {getString('selectedCount', {
                                selected: selectedCount.toString(),
                                total: suppliers.length.toString()
                            })}
                        </Typography>
                    )}
                </Grid>
            </Grid>
        </Box>
    );
}