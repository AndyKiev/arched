// frontend/src/components/dynamicEssenceCrud/DynamicEssenceCRUD.tsx
import React, { useState } from 'react';
import {
    Box,
    Paper,
    Tabs,
    Tab,
} from '@mui/material';
import { EditableTable } from './EditableTable.tsx';
import { getEntityConfig, entityConfigs } from './entityConfig.ts';
import useString from '../../hooks/useString.ts';
import str from '../../strings/str.ts';
import { useActiveTabScopes, resolveScopeAction } from '../../hooks/usePermissions.ts';

// ── Extra tab descriptor ───────────────────────────────────────────────────────

interface ExtraTab {
    label: string;
    icon?: React.ReactElement;
    component: React.ReactNode;
    /**
     * snake_case essence key used for `view` permission gating
     * (e.g. 'legal_entities'). Omit to leave the tab always visible.
     */
    scopeKey?: string;
}

// ── Props ──────────────────────────────────────────────────────────────────────

interface DynamicEssenceCRUDProps {
    entityName?: string;
    extraTabs?: ExtraTab[];
}

// ── Component ──────────────────────────────────────────────────────────────────

const DynamicEssenceCRUD: React.FC<DynamicEssenceCRUDProps> = ({
                                                                          entityName,
                                                                          extraTabs = [],
                                                                      }) => {
    const [selectedTab, setSelectedTab] = useState(0);
    const getString = useString({ str });

    // Scopes for the active top-level tab (e.g. 'directories'); keys are snake_case.
    const tabScopes = useActiveTabScopes();
    const hasTabScopes = Object.keys(tabScopes).length > 0;

    const allEntities = entityName
        ? [getEntityConfig(entityName)]
        : Object.values(entityConfigs);

    // View gating: when the active tab carries scopes, show only essences whose
    // `view` is true. Single-entity mode (entityName) is always shown. When the
    // backend sent no scopes for this tab, fall back to showing everything.
    const entities = (!entityName && hasTabScopes)
        ? allEntities.filter((e) => resolveScopeAction(tabScopes, e.name, 'view', e.scopeKey))
        : allEntities;

    // Extra tabs: gate only those that declare a scopeKey; ungated ones stay visible.
    const visibleExtraTabs = hasTabScopes
        ? extraTabs.filter((t) => !t.scopeKey || resolveScopeAction(tabScopes, t.scopeKey, 'view'))
        : extraTabs;

    const entityTabCount = entities.length;
    const totalTabCount = entityTabCount + visibleExtraTabs.length;

    // Clamp the selected index in case the previously active tab is now hidden.
    const activeIndex = selectedTab < totalTabCount ? selectedTab : 0;

    const isExtraTab = activeIndex >= entityTabCount;
    const activeExtraTab = isExtraTab ? visibleExtraTabs[activeIndex - entityTabCount] : null;
    const selectedEntity = !isExtraTab ? entities[activeIndex] : null;

    const handleTabChange = (_event: React.SyntheticEvent, newValue: number) => {
        setSelectedTab(newValue);
    };

    const showTabStrip = !entityName && (totalTabCount > 1 || visibleExtraTabs.length > 0);

    return (
        <Box sx={{ width: '100%' }}>
            {/* ── Tab strip ── */}
            {showTabStrip && (
                <Paper sx={{ mb: 3 }}>
                    <Tabs
                        value={activeIndex}
                        onChange={handleTabChange}
                        variant="scrollable"
                        scrollButtons="auto"
                    >
                        {entities.map((entity, index) => (
                            <Tab
                                key={entity.name}
                                label={getString(entity.pluralTitle)}
                                value={index}
                            />
                        ))}
                        {visibleExtraTabs.map((tab, index) => (
                            <Tab
                                key={`extra-tab-${index}`}
                                label={tab.label}
                                value={entityTabCount + index}
                                icon={tab.icon}
                                iconPosition="start"
                            />
                        ))}
                    </Tabs>
                </Paper>
            )}

            {/* ── Extra tab content ── */}
            {isExtraTab && activeExtraTab && (
                <Box>{activeExtraTab.component}</Box>
            )}

            {/* ── CRUD tab content ── */}
            {!isExtraTab && selectedEntity && (
                <Paper elevation={2} sx={{ p: 2 }}>
                    <EditableTable entityConfig={selectedEntity} />
                </Paper>
            )}
        </Box>
    );
};

export default DynamicEssenceCRUD;