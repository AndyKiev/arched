import { createFileRoute } from '@tanstack/react-router'
import DynamicEssenceCRUD from "../components/DynamicDirectory/DynamicEssenceCRUD.tsx";
import LegalEntitySearch from "../components/LegalEntitySearch.tsx";
import BusinessIcon from '@mui/icons-material/Business';
import useString from "../hooks/useString.ts";
import str from "../strings/str.ts";
import {Paper} from "@mui/material";
import SiteSourceLeGlnLinksSearch from "../components/SiteSourceLegalEntityGln/SiteSourceLeGlnLinksSearch.tsx";
import AddRoadIcon from '@mui/icons-material/AddRoad';
// import AddLocationIcon from '@mui/icons-material/AddLocation';
import GlnSearch from "../components/SiteSourceLegalEntityGln/GlnSearch.tsx";
import QrCodeIcon from '@mui/icons-material/QrCode';
import DocTypesManagement from "../components/DocTypes/DocTypesManagement.tsx";
import DescriptionIcon from '@mui/icons-material/Description';

export const Route = createFileRoute('/directories')({
    component: DirectoriesComponent,
})

function DirectoriesComponent() {
    const getString = useString({ str });
    return (
        // <div className="p-2">
        <Paper elevation={1} sx={{ p: 0.5, mb: 0 }} className="w-full">
            <DynamicEssenceCRUD
                extraTabs={
                    [
                        {
                            label: getString('docTypesTitle'),
                            icon: <DescriptionIcon />,
                            component: <DocTypesManagement />,
                            scopeKey: 'doc_types',
                        },
                        {
                            label: getString('legalEntities'),
                            icon: <BusinessIcon />,
                            component: <LegalEntitySearch />,
                            scopeKey: 'legal_entities',
                        },
                        {
                            label: getString('siteSourceLeGlnLink'),
                            icon: <AddRoadIcon />,
                            component: <SiteSourceLeGlnLinksSearch />,
                            scopeKey: 'site_source_le_gln_link',
                        },
                        {
                            label: getString('gln'),
                            icon: <QrCodeIcon />,
                            component: <GlnSearch />,
                            scopeKey: 'gln',
                        }
                    ]
                }
            />

        </Paper>
// </div>
    )
}