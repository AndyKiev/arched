import { createFileRoute } from '@tanstack/react-router'
import ReconciliationManagement from "../components/Reconciliation/ReconciliationManagement.tsx";
import React, {type SyntheticEvent, useState} from "react";
import useString from "../hooks/useString.ts";
import str from "../strings/str.ts";
import {reportGroupStr} from "../components/ReportGroups/reportGroupStr.ts";
import {Box, Tab, Tabs} from "@mui/material";
// import AccountBox from "@mui/icons-material/AccountBox";
import JoinRightIcon from '@mui/icons-material/JoinRight';


export const Route = createFileRoute('/reconciliation')({
    component: Reconciliation,
})
interface TabPanelProps {
    children?: React.ReactNode;
    index: number;
    value: number;
}

function TabPanel(props: TabPanelProps) {
    const { children, value, index, ...other } = props;

    return (
        <div
            role="tabpanel"
            hidden={value !== index}
            id={`reconciliation-tabpanel-${index}`}
            aria-labelledby={`reconciliation-tab-${index}`}
            {...other}
        >
            {value === index && (
                <Box sx={{ p: 3 }}>
                    {children}
                </Box>
            )}
        </div>
    );
}

function a11yProps(index: number) {
    return {
        id: `reconciliation-tab-${index}`,
        'aria-controls': `reconciliation-tabpanel-${index}`,
    };
}
function Reconciliation() {    const [tabValue, setTabValue] = useState(0);
    const getString = useString({ str: { ...str, ...reportGroupStr } });
    const handleTabChange = (event: SyntheticEvent, newValue: number) => {
        setTabValue(newValue);
    };

    return (
        <div>
            <Box sx={{ borderBottom: 1, borderColor: 'divider' }}>
                <Tabs value={tabValue} onChange={handleTabChange} aria-label="Admin settings tabs">
                    <Tab label={getString("reconciliationManagement")} iconPosition="start" icon={<JoinRightIcon fontSize="small" />} {...a11yProps(0)} />
                </Tabs>
            </Box>


            <TabPanel value={tabValue} index={0}>
                <ReconciliationManagement/>
            </TabPanel>

        </div>
    )
}