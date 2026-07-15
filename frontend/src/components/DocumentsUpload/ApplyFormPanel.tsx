// ApplyFormPanel.tsx
// Renders form fields only — Apply / Cancel buttons live in the parent action bar.
// Pass `registerSubmit` to receive a stable callback the parent can invoke to
// trigger RHF validation + applyFormDataToSelected (with resolved display names).

import { useEffect } from "react";
import { useFileUploadStore } from "./useFileUploadStore.ts";
import { FormProvider, useForm } from "react-hook-form";
import { type ApplyFormData, applyFormSchema } from "./fileUpload.types.ts";
import { zodResolver } from "@hookform/resolvers/zod";
import { Button, Chip, Grid, Paper, Stack, Typography } from "@mui/material";
import EditNoteIcon from "@mui/icons-material/EditNote";
import ClearIcon from "@mui/icons-material/Clear";
import AuchanLegalEntitySelect from "../AuchanLegalEntity.tsx";
import GetLegalEntitiesNew from "../GetLegalEntitiesNew.tsx";
import DirectionSelect from "../DirectionSelect.tsx";
import GetSuppliersByLegalEntities from "../GetSuppliersByLegalEntities.tsx";
import useString from "../../hooks/useString.ts";
import str from "../../strings/str.ts";
import { axiosInstance } from "../../api/axiosInstance.ts";
// import cfl from "../../utils/cfl.ts";

interface ApplyFormPanelProps {
    /**
     * Called once on mount (and whenever the callback identity changes).
     * The parent stores this function and calls it when the user clicks Apply.
     * The function runs RHF validation and, if valid, fetches entity/supplier
     * display names, then stamps all data onto selected rows.
     * Returns true if validation passed, false otherwise.
     */
    registerSubmit: (submitFn: () => Promise<boolean>) => void;
    /**
     * Called once on mount to give the parent a way to reset the form fields.
     */
    registerReset: (resetFn: () => void) => void;
}

// ─── Name resolution helpers ────────────────────────────────────────────────

/**
 * Fetch the name for a single legal entity by id.
 * Falls back to the stringified id if the request fails.
 */
async function fetchLegalEntityName(id: number | string): Promise<string> {
    try {
        const res = await axiosInstance.get(`/rosters/legal_entity/${id}`);
        return (res.data.name as string) ?? String(id);
    } catch {
        return String(id);
    }
}

/**
 * Fetch the name for a single supplier by id.
 * Falls back to the stringified id if the request fails.
 */
async function fetchSupplierName(id: number): Promise<string> {
    try {
        const res = await axiosInstance.get(`/rosters/suppliers/${id}`);
        return (res.data.name as string) ?? String(id);
    } catch {
        return String(id);
    }
}

// ─── Component ───────────────────────────────────────────────────────────────

function ApplyFormPanel({ registerSubmit, registerReset }: ApplyFormPanelProps) {
    const selectedIds = useFileUploadStore((s) => s.selectedIds);
    const applyFormDataToSelected = useFileUploadStore((s) => s.applyFormDataToSelected);
    const rowCount = useFileUploadStore((s) => s.rows.length);
    const getString = useString({ str });

    const methods = useForm<ApplyFormData>({
        resolver: zodResolver(applyFormSchema),
        defaultValues: {
            auchan_legal_entity_id: undefined,
            legal_entity_id: [],
            supplier_id: [],
        },
    });

    const DIRECTION_LABELS: Record<string, string> = {
        in: getString("incoming"),
        out: getString("outgoing"),
        internal: getString("internal"),
    };

    const { handleSubmit, reset } = methods;
    const selCount = selectedIds.size;

    /**
     * Resolves all display names in parallel, then stamps the full payload
     * (ids + names) onto every selected row in the store.
     */
    const onApply = async (data: ApplyFormData) => {
        // ── Auchan legal entity: single id → single name ─────────────────────
        let auchan_legal_entity_name: string | undefined;
        if (data.auchan_legal_entity_id !== undefined && data.auchan_legal_entity_id !== '') {
            auchan_legal_entity_name = await fetchLegalEntityName(data.auchan_legal_entity_id);
        }

        // ── Legal entities: array of ids → comma-separated names ─────────────
        //    Using Promise.all so all requests run in parallel, even when there
        //    is currently only one item (future-proof for multi-select).
        let legal_entity_names: string | undefined;
        if (data.legal_entity_id?.length) {
            const names = await Promise.all(
                data.legal_entity_id.map((id) => fetchLegalEntityName(id))
            );
            legal_entity_names = names.join(', ');
        }

        // ── Suppliers: array of ids → comma-separated names ──────────────────
        let supplier_names: string | undefined;
        if (data.supplier_id?.length) {
            const names = await Promise.all(
                data.supplier_id.map((id) => fetchSupplierName(id))
            );
            supplier_names = names.join(', ');
        }

        applyFormDataToSelected({
            auchan_legal_entity_id: data.auchan_legal_entity_id,
            auchan_legal_entity_name,
            legal_entity_id: data.legal_entity_id,
            legal_entity_names,
            supplier_id: data.supplier_id ?? [],
            supplier_names,
            direction: data.direction,
            direction_label: DIRECTION_LABELS[data.direction] ?? data.direction,
        });
    };

    const handleReset = () => {
        reset({
            auchan_legal_entity_id: undefined,
            legal_entity_id: [],
            supplier_id: [],
            direction: '',
        });
    };

    // Register submit + reset callbacks with the parent once on mount.
    // handleSubmit accepts an async onValid handler and will await it before
    // resolving, so the Promise<boolean> contract is maintained correctly.
    useEffect(() => {
        registerSubmit(() =>
            new Promise<boolean>((resolve) => {
                handleSubmit(
                    async (data) => { await onApply(data); resolve(true); },
                    ()           => { resolve(false); }
                )();
            })
        );
        registerReset(handleReset);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    return (
        <FormProvider {...methods}>
            <Paper variant="outlined" sx={{ p: 1 }}>
                {/* ── Header ── */}
                <Stack direction="row" alignItems="center" justifyContent="space-between" mb={2}>
                    <Stack direction="row" alignItems="center" spacing={1}>
                        <EditNoteIcon color="action" fontSize="small" />
                        <Typography variant="subtitle1" fontWeight={600}>
                            {getString("generalDataAppliedToAllRows")}
                        </Typography>
                        <Typography variant="caption" color="text.secondary" display="block" mb={2}>
                            {getString("uploadFilesFieldUploadEditRules")}
                        </Typography>
                    </Stack>
                    <Chip
                        size="small"
                        label={
                            selCount === 0
                                ? `${getString("rowsNotSelected")}`
                                : `${getString("selected")}: ${selCount} / ${rowCount}`
                        }
                        color={selCount > 0 ? 'primary' : 'default'}
                        variant={selCount > 0 ? 'filled' : 'outlined'}
                    />
                </Stack>

                {/* ── Row 1: Auchan legal entity + Direction + Reset button ── */}
                <Grid container spacing={2} alignItems="center">
                    <Grid size={{ xs: 12, md: 5 }}>
                        <AuchanLegalEntitySelect control={methods.control} />
                    </Grid>
                    <Grid size={{ xs: 12, sm: 6, md: 2 }}>
                        <DirectionSelect
                            control={methods.control}
                            errors={methods.formState.errors}
                            hideAllOption
                        />
                    </Grid>
                    {/* Spacer pushes Reset to the right */}
                    <Grid size={{ xs: 12, sm: 6, md: 'grow' }} />
                    <Grid size={{ xs: 12, md: 'auto' }}>
                        <Button
                            type="button"
                            // variant="outlined"
                            variant="contained"
                            color="error"
                            startIcon={<ClearIcon />}
                            onClick={handleReset}
                            size="small"
                        >
                            {getString("cancel")}
                        </Button>
                    </Grid>
                </Grid>

                {/* ── Row 2: Legal entities + Suppliers ── */}
                <Grid container spacing={2} sx={{ mt: 1 }}>
                    <Grid size={{ xs: 12, sm: 6, md: 6 }}>
                        <GetLegalEntitiesNew
                            name="legal_entity_id"
                            label="legalEntities"
                            multiple={false}
                            width="100%"
                            autoSelect="selectOne"
                        />
                    </Grid>
                    <Grid size={{ xs: 12, sm: 6, md: 6 }}>
                        <GetSuppliersByLegalEntities
                            name="supplier_id"
                            label="suppliersLabel"
                            multiple={false}
                            width="100%"
                            autoSelect="selectOne"
                        />
                    </Grid>
                </Grid>
            </Paper>
        </FormProvider>
    );
}

export default ApplyFormPanel;
