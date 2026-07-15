// AccessGroupsManagement.tsx
import { useState } from 'react';
import { Box, Button } from '@mui/material';
import AddIcon from '@mui/icons-material/Add';
import AccessGroupsGrid from './AccessGroupsGrid.tsx';
import AccessGroupForm from './AccessGroupForm.tsx';
import useString from "../../hooks/useString.ts";
import str from "../../strings/str.ts";
import cfl from "../../utils/cfl.ts";
import { useCanCreate } from "../../hooks/usePermissions.ts";

// Scope key for the access-groups create permission, resolved against the active
// tab: ui_permissions.scopes[activeTab].accessGroupsManagement.create (activeTab === 'admin').
// Change this string if the backend uses a different essence key.
const ACCESS_GROUPS_SCOPE_KEY = 'access_groups_management';

export default function AccessGroupsManagement() {
    const getString = useString({ str });
    const [isFormOpen, setIsFormOpen] = useState(false);

    // Missing scope / `create: false` => Add button disabled.
    const canCreate = useCanCreate(ACCESS_GROUPS_SCOPE_KEY);

    return (
        <Box>
            <Box sx={{ display: 'flex', gap: 2, mb: 2 }}>
                <Button
                    startIcon={<AddIcon />}
                    onClick={() => setIsFormOpen(true)}
                    variant="contained"
                    size="medium"
                    disabled={!canCreate}
                >
                    {cfl(getString('addAccessGroup'))}
                </Button>
            </Box>
            <AccessGroupsGrid />
            <AccessGroupForm
                open={isFormOpen}
                onClose={() => setIsFormOpen(false)}
            />
        </Box>
    );
}