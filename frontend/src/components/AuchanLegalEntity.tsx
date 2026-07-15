// AuchanLegalEntity.tsx
import CustomSelectRHF_4 from "./CustomSelectRHF_4.tsx";
import useString from "../hooks/useString.ts";
import { str } from "../strings/str.ts";
import cfl from "../utils/cfl.ts";
import { type Control, type FieldValues } from "react-hook-form";

interface AuchanLegalEntitySelectProps<T extends FieldValues> {
    control: Control<T>;
    width?: string;
}

export default function AuchanLegalEntitySelect<T extends FieldValues>({
                                                                           control,
                                                                           width = "100%",
                                                                       }: AuchanLegalEntitySelectProps<T>) {
    const getString = useString({ str });

    return (
        <CustomSelectRHF_4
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