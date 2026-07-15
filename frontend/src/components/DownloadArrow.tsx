
import ArrowDownwardIcon from "@mui/icons-material/ArrowDownwardOutlined";
import useString from "../hooks/useString.ts";
import {str} from "../strings/str.ts";
import cfl from "../utils/cfl.ts";
import Tooltip from "@mui/material/Tooltip";

export default function DownloadArrow() {
    const getString = useString({ str: str });
    return (
        <Tooltip title={cfl(getString('inbound'))}>
            <ArrowDownwardIcon
                fontSize="small"
                sx={{
                    color: 'primary.main',
                    '&:hover': {
                        color: 'primary.dark'
                    }
                }}
            />
        </Tooltip>
    );
}
