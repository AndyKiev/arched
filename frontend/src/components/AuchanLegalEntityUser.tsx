// AuchanLegalEntityUser.tsx

import useString from "../hooks/useString.ts";
import { str } from "../strings/str.ts";
import cfl from "../utils/cfl.ts";
import { type Control, type FieldValues } from "react-hook-form";
import UserAuchanLegalEntitySelect from "./UserAuchanLegalEntitySelect.tsx";

interface AuchanLegalEntityUserSelectProps<T extends FieldValues> {
    control: Control<T>;
    width?: string;
}

export default function AuchanLegalEntityUserSelect<T extends FieldValues>({
                                                                           control,
                                                                           width = "100%",
                                                                       }: AuchanLegalEntityUserSelectProps<T>) {
    const getString = useString({ str });

    return (
        <UserAuchanLegalEntitySelect
            control={control}
            essenceName="legal_entities_search"
            name="auchan_legal_entity_id"
            multiple={false}
            label={cfl(getString('auchanLegalEntity'))}
            width={width}
            size="small"
            hasNone={false}
            isAuchan={true}
            isRequired={true}
            errorSx={{ mt: 0.2, mb: 0, ml: 2 }}
            showError={true}
            rules={{
                required: cfl(getString('auchanLegalEntityRequired')),
            }}
        />
    );
}