// FilesDataGrid.tsx (updated with consistent styling)
import { type FileRow, useFileUploadStore } from "./useFileUploadStore.ts";
import {
    DataGrid,
    type GridColDef,
    type GridRenderCellParams,
    type GridRenderEditCellParams,
    type GridRowId,
    type GridRowSelectionModel,
    useGridApiRef,
} from "@mui/x-data-grid";
import { Box, IconButton, Tooltip, Typography } from "@mui/material";
import dayjs from "dayjs";
import DeleteOutlineIcon from "@mui/icons-material/DeleteOutline";
import DocDateEditCell from "./DocDateEditCell.tsx";
import DocTypeEditCell from "./DocTypeEditCell.tsx";
import AmountEditCell from "./AmountEditCell.tsx";
import StatusChip from "./StatusChip.tsx";
import useString from "../../hooks/useString.ts";
import str from "../../strings/str.ts";
import cfl from "../../utils/cfl.ts";
import { DATE_FORMAT } from "../../utils/enum.ts";
import { useMemo, useState } from "react";
import { isMandatoryField } from "./fileUpload.types.ts";
import { ConfirmDialog } from "./ConfirmDialog.tsx";
import {FileTypeIcon} from "./FileTypeIcon.tsx";

interface FilesDataGridProps {
    types: Array<{ id: string | number; name: string }>;
}

function FilesDataGrid({ types }: FilesDataGridProps) {
    const rows = useFileUploadStore((s) => s.rows);
    const selectedIds = useFileUploadStore((s) => s.selectedIds);
    const setSelectedIds = useFileUploadStore((s) => s.setSelectedIds);
    const removeFile = useFileUploadStore((s) => s.removeFile);
    const [confirmDelete, setConfirmDelete] = useState<{ open: boolean; id: string; name: string }>({
        open: false,
        id: '',
        name: '',
    });
    const updateRowField = useFileUploadStore((s) => s.updateRowField);
    const apiRef = useGridApiRef();
    const editSymbol = "✎";
    const getString = useString({ str });

    // Build id→name lookup for doc types
    const typeMap = useMemo(
        () => new Map(types.map((t) => [String(t.id), t.name])),
        [types]
    );

    const selectionModel: GridRowSelectionModel = useMemo(() => {
        return {
            type: "include" as const,
            ids: new Set<GridRowId>(selectedIds),
        };
    }, [selectedIds]);

    const handleSelectionChange = (model: GridRowSelectionModel) => {
        if (model.type === "exclude") {
            const excludedIds = new Set(Array.from(model.ids).map(String));
            const allIds = new Set<string>(
                rows.map((r) => r.id).filter((id) => !excludedIds.has(id))
            );
            setSelectedIds(allIds);
        } else {
            setSelectedIds(new Set<string>(Array.from(model.ids).map(String)));
        }
    };

    const processRowUpdate = (newRow: FileRow): FileRow => {
        updateRowField(newRow.id, "doc_name", newRow.doc_name);
        updateRowField(newRow.id, "doc_type_id", newRow.doc_type_id);
        updateRowField(newRow.id, "doc_number", newRow.doc_number);
        updateRowField(newRow.id, "doc_date", newRow.doc_date);
        updateRowField(newRow.id, "amount", newRow.amount);
        return newRow;
    };

    // Helper function to check if a field value is empty/missing
    const isFieldEmpty = (row: FileRow, field: string): boolean => {
        const value = row[field as keyof FileRow];
        if (value === undefined || value === null) return true;
        if (typeof value === 'string') return value.trim() === '';
        if (Array.isArray(value)) return value.length === 0;
        return false;
    };

    // Function to get cell styling based on whether it's mandatory and empty
    const getCellStyle = (row: FileRow, field: string) => {
        const isMandatory = isMandatoryField(field);
        const isEmpty = isFieldEmpty(row, field);

        if (isMandatory && isEmpty && row.status !== 'uploaded') {
            return {
                cursor: "text",
                borderBottom: "2px solid",
                borderColor: "error.main",
                backgroundColor: "rgba(211, 47, 47, 0.1)",
                px: 0.5,
                minWidth: 60,
                color: "text.primary",
            };
        }

        return {
            cursor: "text",
            borderBottom: "1px dashed",
            borderColor: "action.disabled",
            px: 0.5,
            minWidth: 60,
        };
    };

    // Special styling for entity name cells
    const getEntityCellStyle = (row: FileRow, field: string) => {
        const isMandatory = isMandatoryField(field);
        const isEmpty = isFieldEmpty(row, field);

        if (isMandatory && isEmpty && row.status !== 'uploaded') {
            return {
                backgroundColor: "rgba(211, 47, 47, 0.1)",
                px: 0.5,
                borderRadius: 0.5,
                display: 'inline-block',
                width: '100%',
            };
        }
        return {};
    };

    const columns: GridColDef[] = [
        // {
        //     field: "fileName",
        //     headerName: cfl(getString("file")),
        //     flex: 1.5,
        //     minWidth: 150,
        //     renderCell: (params: GridRenderCellParams) => (
        //         <Tooltip title={params.value as string}>
        //             <Typography variant="body2" noWrap sx={{ maxWidth: 180 }}>
        //                 {params.value as string}
        //             </Typography>
        //         </Tooltip>
        //     ),
        // },
        {
            field: "fileName",
            headerName: cfl(getString("file")),
            flex: 1.5,
            minWidth: 150,
            renderCell: (params: GridRenderCellParams) => (
                <Box sx={{ display: "flex", alignItems: "center", gap: 1, width: "100%", overflow: "hidden" }}>
                    <FileTypeIcon fileName={params.value as string} />
                    <Typography variant="body2" noWrap sx={{ overflow: "hidden", textOverflow: "ellipsis" }}>
                        {params.value as string}
                    </Typography>
                </Box>
            ),
        },

        {
            field: "doc_name",
            headerName: cfl(getString("documentName")) + " " + editSymbol,
            flex: 1.5,
            minWidth: 180,
            editable: true,
            renderCell: (params: GridRenderCellParams) => (
                <Typography
                    variant="body2"
                    color={params.value ? "text.primary" : "error.main"}
                    sx={getCellStyle(params.row, "doc_name")}
                    noWrap
                >
                    {params.value || getString("doubleClick") + "  " + getString("toEdit")}
                </Typography>
            ),
        },
        {
            field: "doc_number",
            headerName: cfl(getString("documentNumber")) + " " + editSymbol,
            flex: 1.1,
            minWidth: 130,
            editable: true,
            renderCell: (params: GridRenderCellParams) => (
                <Typography
                    variant="body2"
                    color={params.value ? "text.primary" : "text.disabled"}
                    sx={getCellStyle(params.row, "doc_number")}
                >
                    {params.value || getString("doubleClick") + "  " + getString("toEdit")}
                </Typography>
            ),
        },
        {
            // Field key kept as "auchan_legal_entity_name" so DataGrid maps it to
            // the new stored name string; the mandatory-check still uses
            // auchan_legal_entity_id (the real value field).
            field: "auchan_legal_entity_name",
            headerName: cfl(getString("auchanLegalEntity")) + " *",
            flex: 1.2,
            minWidth: 150,
            renderCell: (params: GridRenderCellParams) => {
                const name = params.row.auchan_legal_entity_name as string | undefined;
                const hasId = params.row.auchan_legal_entity_id !== undefined
                    && params.row.auchan_legal_entity_id !== null
                    && params.row.auchan_legal_entity_id !== '';
                const isEmpty = !hasId;
                const entityStyle = getEntityCellStyle(params.row, "auchan_legal_entity_id");

                if (isEmpty && params.row.status !== 'uploaded') {
                    return (
                        <Box sx={entityStyle}>
                            <Typography variant="body2" color="error.main">
                                {getString("required")}
                            </Typography>
                        </Box>
                    );
                }

                return (
                    <Tooltip title={name ?? '—'}>
                        <Typography variant="body2" color="text.primary" noWrap>
                            {name ?? '—'}
                        </Typography>
                    </Tooltip>
                );
            },
        },
        {
            field: "legal_entity_name",
            headerName: cfl(getString("legalEntitiesFull")) + " *",
            flex: 1.5,
            minWidth: 150,
            renderCell: (params: GridRenderCellParams) => {
                const names = params.row.legal_entity_names as string | undefined;
                const ids: number[] = params.row.legal_entity_id || [];
                const isEmpty = !ids.length;
                const entityStyle = getEntityCellStyle(params.row, "legal_entity_id");

                if (isEmpty && params.row.status !== 'uploaded') {
                    return (
                        <Box sx={entityStyle}>
                            <Typography variant="body2" color="error.main">
                                {getString("required")}
                            </Typography>
                        </Box>
                    );
                }

                return (
                    <Tooltip title={names ?? '—'}>
                        <Typography variant="body2" color="text.primary" noWrap>
                            {names ?? '—'}
                        </Typography>
                    </Tooltip>
                );
            },
        },
        {
            field: "supplier_name",
            headerName: cfl(getString("suppliersLabel")),
            flex: 1.5,
            minWidth: 150,
            renderCell: (params: GridRenderCellParams) => {
                const names = params.row.supplier_names as string | undefined;
                return (
                    <Tooltip title={names ?? '—'}>
                        <Typography
                            variant="body2"
                            color={names ? "text.primary" : "text.disabled"}
                            noWrap
                        >
                            {names ?? '—'}
                        </Typography>
                    </Tooltip>
                );
            },
        },
        {
            field: "doc_type_id",
            headerName: cfl(getString("documentType")) + " " + editSymbol + " *",
            flex: 1.4,
            minWidth: 150,
            editable: true,
            renderCell: (params: GridRenderCellParams) => {
                const label = params.value
                    ? typeMap.get(String(params.value)) ?? String(params.value)
                    : null;
                return (
                    <Typography
                        variant="body2"
                        color={label ? "text.primary" : "error.main"}
                        sx={getCellStyle(params.row, "doc_type_id")}
                    >
                        {label ?? getString("doubleClick") + "  " + getString("toSelect")}
                    </Typography>
                );
            },
            renderEditCell: (params: GridRenderEditCellParams) => (
                <DocTypeEditCell {...params} types={types} />
            ),
        },
        {
            field: "doc_date",
            headerName: cfl(getString("documentDate")) + " " + editSymbol + " *",
            flex: 1.2,
            minWidth: 150,
            editable: true,
            renderCell: (params: GridRenderCellParams) => {
                const stored = params.value as string | undefined;
                const d = stored ? dayjs(stored, DATE_FORMAT) : null;
                const label = d?.isValid() ? d.format(DATE_FORMAT) : null;
                return (
                    <Typography
                        variant="body2"
                        color={label ? "text.primary" : "error.main"}
                        sx={getCellStyle(params.row, "doc_date")}
                    >
                        {label ?? getString("doubleClick") + "  " + getString("toSelect")}
                    </Typography>
                );
            },
            renderEditCell: (params: GridRenderEditCellParams) => (
                <DocDateEditCell {...params} />
            ),
        },
        {
            field: "direction",
            headerName: cfl(getString("category")) + " *",
            flex: 0.9,
            minWidth: 110,
            renderCell: (params: GridRenderCellParams) => (
                <Typography
                    variant="body2"
                    color={params.row.direction_label ? "text.primary" : "error.main"}
                    sx={getCellStyle(params.row, "direction")}
                >
                    {params.row.direction_label ?? getString("required")}
                </Typography>
            ),
        },
        {
            field: "amount",
            headerName: cfl(getString("amount")) + " " + editSymbol,
            flex: 0.9,
            minWidth: 100,
            editable: true,
            renderCell: (params: GridRenderCellParams) => (
                <Typography
                    variant="body2"
                    color={params.value !== undefined ? "text.primary" : "text.disabled"}
                    sx={getCellStyle(params.row, "amount")}
                >
                    {params.value !== undefined
                        ? Number(params.value).toLocaleString("uk-UA")
                        : getString("doubleClick") + "  " + getString("toEdit")}
                </Typography>
            ),
            renderEditCell: (params: GridRenderEditCellParams) => (
                <AmountEditCell {...params} />
            ),
        },
        {
            field: "status",
            headerName: cfl(getString("status")),
            flex: 1,
            minWidth: 110,
            renderCell: (params: GridRenderCellParams) => (
                <StatusChip
                    status={params.row.status}
                    errorMessage={params.row.errorMessage}
                />
            ),
        },
        {
            field: "__delete",
            headerName: "",
            width: 48,
            sortable: false,
            filterable: false,
            disableColumnMenu: true,
            renderCell: (params: GridRenderCellParams) => (
                <Tooltip title={getString("delete")}>
                    <span>
                        <IconButton
                            size="small"
                            color="error"
                            onClick={(e) => {
                                e.stopPropagation();
                                setConfirmDelete({
                                    open: true,
                                    id: params.row.id,
                                    name: params.row.fileName,
                                });
                            }}
                            disabled={params.row.status === "uploading"}
                        >
                            <DeleteOutlineIcon fontSize="small" />
                        </IconButton>
                    </span>
                </Tooltip>
            ),
        },
    ];

    if (rows.length === 0) {
        return (
            <Box
                sx={{
                    border: "1px solid",
                    borderColor: "divider",
                    borderRadius: 2,
                    p: 4,
                    textAlign: "center",
                }}
            >
                <Typography variant="body2" color="text.disabled">
                    {getString("selectDocumentsForUploadUseTheAboveArea")}
                </Typography>
            </Box>
        );
    }

    return (
        <Box>
            <DataGrid
                apiRef={apiRef}
                rows={rows}
                columns={columns}
                getRowId={(row) => row.id}
                checkboxSelection
                disableRowSelectionOnClick
                rowSelectionModel={selectionModel}
                onRowSelectionModelChange={handleSelectionChange}
                processRowUpdate={processRowUpdate}
                editMode="cell"
                autoHeight
                hideFooter
                sx={{
                    "& .MuiDataGrid-cell--editable": {
                        cursor: "cell",
                        "&:hover": { bgcolor: "action.hover" },
                    },
                }}
            />
            <Typography
                variant="caption"
                color="text.secondary"
                sx={{ mt: 0.5, display: "block" }}
            >
                {cfl(
                    getString("columnsMarkedWithSymbolAreEditableInTable", {
                        symbol: editSymbol,
                    })
                )}
                {" • "}
                <Typography component="span" color="error.main">
                    * {getString("mandatoryFields")}
                </Typography>
            </Typography>
            <ConfirmDialog
                open={confirmDelete.open}
                title={getString("confirmDelete")}
                message={getString("areYouSureYouWantToDeleteThisFile", { fileName: confirmDelete.name })}
                onConfirm={() => {
                    removeFile(confirmDelete.id);
                    setConfirmDelete({ open: false, id: '', name: '' });
                }}
                onCancel={() => setConfirmDelete({ open: false, id: '', name: '' })}
                confirmText={getString("delete")}
                cancelText={getString("cancel")}
            />
        </Box>
    );
}

export default FilesDataGrid;
