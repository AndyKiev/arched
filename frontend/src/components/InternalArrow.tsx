import {Tooltip} from "@mui/material";
import cfl from "../utils/cfl.ts";
import SwapHorizIcon from '@mui/icons-material/SwapHoriz';
import useString from "../hooks/useString.ts";
import {str} from "../strings/str.ts";


export default function InternalArrow() {
    const getString = useString({ str: str });
    return (
        <Tooltip title={cfl(getString('internalPl'))}>
            <SwapHorizIcon
                fontSize="small"
                sx={{
                    color: 'warning.main',
                    '&:hover': {
                        color: 'warning.dark'
                    }
                }}
            />
        </Tooltip>
    );
}