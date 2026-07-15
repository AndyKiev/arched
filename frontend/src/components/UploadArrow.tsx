import {Tooltip} from "@mui/material";
import cfl from "../utils/cfl.ts";
// import UploadIcon from "@mui/icons-material/Upload";
import ArrowUpwardIcon from "@mui/icons-material/ArrowUpwardOutlined";
import useString from "../hooks/useString.ts";
import {str} from "../strings/str.ts";


export default function UploadArrow() {
    const getString = useString({ str: str });
    return (
        <Tooltip title={cfl(getString('outbound'))}>
            <ArrowUpwardIcon
                fontSize="small"
                sx={{
                    color: 'success.main',
                    '&:hover': {
                        color: 'success.dark'
                    }
                }}
            />
        </Tooltip>
    );
}