// components/TogglePersistedFlagSwitch.tsx
import React from 'react';
import { Switch, FormControlLabel, Tooltip } from '@mui/material';
import { useFeaturePersistedFlagStore } from "../stores/feature-persisted-flag-store.ts";
import { toggles } from "../utils/toggles.ts";

// Define the type for individual toggle configuration
type ToggleConfig = {
    checkedChildren: string;
    unCheckedChildren: string;
    tipLabel?: string;
    defaultValue?: boolean;
};

// Get the type of your toggles object
type Toggles = typeof toggles;

// Type for all possible toggle names
type ToggleName = keyof Toggles;

interface TogglePersistedFlagSwitchProps {
    toggleName: ToggleName;
    alwaysDisplayTooltip?: boolean;
    toolTipPlacement?: 'top' | 'bottom' | 'left' | 'right';
    classNameComponent?: string;
    onChange?: () => void;
}

const TogglePersistedFlagSwitch: React.FC<TogglePersistedFlagSwitchProps> = ({
                                                                                        toggleName,
                                                                                        toolTipPlacement = 'top',
                                                                                        classNameComponent = '',
                                                                                        onChange,
                                                                                    }) => {
    const toggleFlag = useFeaturePersistedFlagStore((state) => state.toggleFlag);
    const flags = useFeaturePersistedFlagStore((state) => state.flags);

    // Type-safe access to toggle data
    const toggleData: ToggleConfig = toggles[toggleName];

    // Safe access to optional properties with fallbacks
    const isChecked = flags[toggleName] ?? toggleData.defaultValue ?? false;
    const tooltipText = toggleData.tipLabel ?? '';

    const handleSwitchFlagChange = (_event: React.ChangeEvent<HTMLInputElement>) => {
        toggleFlag(toggleName);
        onChange?.();
    };

    const switchElement = (
        <FormControlLabel
            control={
                <Switch
                    checked={isChecked}
                    onChange={handleSwitchFlagChange}
                    size="small"
                    className={classNameComponent}
                />
            }
            label={isChecked ? toggleData.checkedChildren : toggleData.unCheckedChildren}
            // labelPlacement="end"
        />
    );

    return tooltipText ? (
        <Tooltip
            title={tooltipText}
            placement={toolTipPlacement}
            arrow
        >
            {switchElement}
        </Tooltip>
    ) : (
        switchElement
    );
};

export default TogglePersistedFlagSwitch;