// SourceSelect.tsx
//
// Single-select for doc_source_id that stores the chosen value wrapped in an
// array: e.g. user picks id=2 → form field value becomes ["2"].
//
// This keeps the form payload shape consistent with the multi-select used by
// other filter fields (doc_type_id, etc.) and is compatible with the existing
// toStringArray() helper in DocumentsContainer and the backend, which expects
// doc_source_id as a comma-separated string (e.g. "2").
//
// Replaces DocSourceSelect_v_2 (which was a true multi-select).
// The only prop-interface change: `sources` and `isLoading` are still accepted
// but unused — data is fetched internally by CustomSelectWithWrapper via
// react-query. They are kept so the call-site in DocumentsFilterForm needs
import useString from "../hooks/useString.ts";
import { str } from "../strings/str.ts";
import cfl from "../utils/cfl.ts";
import CustomSelectWithWrapper from "./CustomSelectWithWrapper.tsx";

interface DocSourceSelect_v_3Props {
    control: any;
    width?: number | string;
    sources?: any[];
    isLoading?: boolean;
    filterByIds?: number[];
    essenceName: string; // e.g., 'doc_sources', 'doc_types', 'legal_entities_search'
}

export const SourceSelect = ({
                                        control,
                                        filterByIds,
                                        width,
                                        essenceName
                                       }: DocSourceSelect_v_3Props) => {
    const getString = useString({ str });

    return (
        <CustomSelectWithWrapper
            control={control}
            essenceName={essenceName}
            filterByIds={filterByIds}
            name="doc_source_id"
            multiple={false}
            wrapValueAsArray={true}
            defaultValue={null}
            label={cfl(getString('source'))}
            width={width}
            size="small"
            autoSelectIfOnlyItem={true}
            showError={false}
        />
    );
};