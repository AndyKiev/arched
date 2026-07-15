// UsersManagement.tsx
import { useState } from 'react';
import { Box, Button } from '@mui/material';
import AddIcon from '@mui/icons-material/Add';
import UsersGrid from "./UsersGrid.tsx";
import useString from "../../hooks/useString.ts";
import cfl from "../../utils/cfl.ts";
import UserForm from "./UserForm.tsx";
import str from "../../strings/str.ts";
import { useCanCreate } from "../../hooks/usePermissions.ts";

// Scope key for the users create permission, resolved against the active tab:
// ui_permissions.scopes[activeTab].usersManagement.create (activeTab === 'admin').
// Change this string if the backend uses a different essence key.
const USERS_SCOPE_KEY = 'users_management';

export default function UsersManagement() {
    const getString = useString({ str });
    const [isFormOpen, setIsFormOpen] = useState(false);

    // Missing scope / `create: false` => Add button disabled.
    const canCreate = useCanCreate(USERS_SCOPE_KEY);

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
                    {cfl(getString("addUser"))}
                </Button>
            </Box>
            <UsersGrid/>
            <UserForm
                open={isFormOpen}
                onClose={() => setIsFormOpen(false)}
            />

        </Box>
    );
}