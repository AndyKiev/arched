// frontend/src/components/dynamicEssenceCrud/config/entityConfig.ts
export type FieldType = 'text' | 'number' | 'date' | 'select' | 'textarea';

export interface EntityFieldConfig {
    name: string; // Field name (matches API field, e.g. "report_group_id")
    label: string; // Display label
    type: FieldType; // Input type
    required: boolean;
    maxLength?: number;
    placeholder?: string;
    editableInTable: boolean; // Whether this field can be edited inline
    columnWidth?: string | number;  // <-- ADD THIS
    selectConfig?: {
        essenceName: string; // Which essence to use for select options
        /**
         * When the API returns a nested object alongside the FK id, specify:
         *   nestedObject – the key on the item that holds the nested object  (e.g. "report_group")
         *   displayField – the field inside that nested object to show        (e.g. "name")
         *
         * Example: item = { report_group_id: 21, report_group: { name: "Відділ кадрів" } }
         *   nestedObject = "report_group"
         *   displayField  = "name"
         */
        nestedObject?: string;
        displayField?: string;
    };
    validation?: {
        pattern?: RegExp;
        min?: number;
        max?: number;
    };
}

export interface EntityConfig {
    name: string;
    id_name: string;
    title: string;
    pluralTitle: string;
    endpoint: string;
    endpoint_by_current_user?: string;
    fields: EntityFieldConfig[];
    keyField: string;
    /**
     * Optional override for the key used to look up permissions in
     * ui_permissions.scopes[activeTab][scopeKey]. Set this only when the backend
     * scope key differs from `name` and its camelCase form. If omitted, the
     * permission hook falls back to `name` -> camelCase(name).
     */
    scopeKey?: string;
}

// Entity configurations for doc_sources and doc_types
export const entityConfigs: Record<string, EntityConfig> = {
    sites: {
        name: 'sites',
        id_name:'site_id',
        title: 'site',
        pluralTitle: 'sites',
        endpoint: '/rosters/sites',
        keyField: 'id',
        fields: [
            {
                name: 'name',
                label: 'name',
                type: 'text',
                required: true,
                maxLength: 128,
                placeholder: 'Enter site name',
                editableInTable: true,
                validation: {
                    pattern: /^[A-Za-zА-Яа-яЁёЇїІіЄєҐґ0-9\s\-_]+$/,
                }
            }
        ]
    },
    doc_sources: {
        name: 'doc_sources',
        id_name:'doc_source_id',
        title: 'documentSource',
        pluralTitle: 'documentSource',
        endpoint: '/rosters/doc_sources',
        keyField: 'id',
        fields: [
            {
                name: 'name',
                label: 'name',
                type: 'text',
                required: true,
                maxLength: 128,
                placeholder: 'Enter document source name',
                editableInTable: true,
                validation: {
                    pattern: /^[A-Za-zА-Яа-яЁёЇїІіЄєҐґ0-9\s\-_]+$/,
                }
            }
        ]
    },
    report_sources: {
        name: 'report_sources',
        id_name:'doc_source_id',
        title: 'reportSource',
        pluralTitle: 'reportSource',
        endpoint: '/rosters/doc_sources',
        keyField: 'id',
        fields: [
            {
                name: 'name',
                label: 'name',
                type: 'text',
                required: true,
                maxLength: 128,
                placeholder: 'Enter report source name',
                editableInTable: true,
                validation: {
                    pattern: /^[A-Za-zА-Яа-яЁёЇїІіЄєҐґ0-9\s\-_]+$/,
                }
            }
        ]
    },
    // NOTE: `doc_types` was removed from the generic CRUD flow — the endpoint
    // now returns nested source links (doc_types_by_source) and is managed by
    // the standalone <DocTypesManagement /> component (see components/DocTypes).
    report_groups: {
        name: 'report_groups',
        id_name: 'report_group_id',
        title: 'reportGroup',
        pluralTitle: 'reportGroup',
        endpoint: '/reports/report_groups',
        endpoint_by_current_user: '/reports/access_report_groups',
        keyField: 'id',
        fields: [
            {
                name: 'name',
                label: 'name',
                type: 'text',
                required: true,
                maxLength: 255,
                placeholder: 'Enter report group name',
                editableInTable: true,
            },
            {
                name: 'key',
                label: 'key',
                type: 'text',
                required: true,
                maxLength: 255,
                placeholder: 'Enter report key',
                editableInTable: true,
            }
        ]
    },

    report_names: {
        name: 'report_names',
        id_name: 'report_name_id',
        title: 'reportName',
        pluralTitle: 'reportName',
        endpoint: '/reports/report_names',
        keyField: 'id',
        fields: [
            {
                name: 'name',
                label: 'name',
                type: 'text',
                required: true,
                // maxLength: 255,
                columnWidth: '20%',
                placeholder: 'Enter report name',
                editableInTable: true,
            },
            {
                name: 'report_group_id',
                label: 'reportGroup',
                type: 'select',
                required: true,
                editableInTable: true,
                columnWidth: '50%',
                selectConfig: {
                    essenceName: 'report_groups',
                    // API returns: { report_group_id: 21, report_group: { name: "Відділ кадрів", ... } }
                    nestedObject: 'report_group',
                    displayField: 'name',
                }
            }
        ]
    },

    report_codes: {
        name: 'report_codes',
        id_name: 'report_code_id',
        title: 'reportCode',
        pluralTitle: 'reportCodes',
        endpoint: '/reports/report_codes',
        keyField: 'id',
        fields: [
            {
                name: 'code',
                label: 'code',
                type: 'text',
                required: true,
                placeholder: 'Enter report code',
                editableInTable: true,
                columnWidth: '15%',
            },
            {
                name: 'report_name_id',
                label: 'reportName',
                type: 'select',
                required: true,
                editableInTable: true,
                columnWidth: '50%',
                selectConfig: {
                    essenceName: 'report_names',
                    nestedObject: 'report_name',
                    displayField: 'name',
                }
            }
        ],
    },
    doc_groups: {
        name: 'doc_groups',
        id_name: 'doc_group_id',
        title: 'docGroup',
        pluralTitle: 'docGroups',
        endpoint: '/documents/doc_groups',
        endpoint_by_current_user: '/documents/access_doc_groups',
        keyField: 'id',
        fields: [
            {
                name: 'name',
                label: 'name',
                type: 'text',
                required: true,
                maxLength: 255,
                placeholder: 'Enter document group name',
                editableInTable: true,
            },
            {
                name: 'key',
                label: 'key',
                type: 'text',
                required: false,
                maxLength: 255,
                placeholder: 'Enter document key',
                editableInTable: true,
            },
            {
                name: 'description',
                label: 'description',
                type: 'text',
                required: true,
                maxLength: 255,
                placeholder: 'Enter document group description',
                editableInTable: true,
            }
        ]
    },
};

export const getEntityConfig = (entityName: string): EntityConfig => {
    return entityConfigs[entityName] || {
        name: entityName,
        title: entityName,
        pluralTitle: entityName,
        endpoint: `/${entityName}`,
        keyField: 'id',
        fields: []
    };
};