export interface SelectConfig {
    keyField: string;
    valueField: string;
    textField: string;
}

const selectConfigs: Record<string, SelectConfig> = {
    suppliers: {
        keyField: 'id',
        valueField: 'supplier_number',
        textField: 'supplier_name'
    },
    sites: {
        keyField: 'id',
        valueField: 'id',
        textField: 'name'
    },
    supplier_search: {
        keyField: 'id',
        valueField: 'id',
        textField: 'display_text'
    },
    supplier_legalentity: {
        keyField: 'id',
        valueField: 'id', // Store supplier ID
        textField: 'display_text'
    },
    legal_entities: {
        keyField: 'id',
        valueField: 'registration_number',
        textField: 'name'
    },
    legal_entities_search: { // Updated config for search results
        keyField: 'id',
        valueField: 'id', // Store the ID, not reg_number
        textField: 'display_text'
    },
    users: {
        keyField: 'id',
        valueField: 'id',
        textField: 'name'
    },
    doc_sources: {
        keyField: 'id',
        valueField: 'id',
        textField: 'name'
    },
    report_groups: {
        keyField: 'id',
        valueField: 'id',
        textField: 'name'
    },
    report_names: {
        keyField: 'id',
        valueField: 'id',
        textField: 'name'
    },
    report_codes: {
        keyField: 'id',
        valueField: 'id',
        textField: 'code'
    },
};

export const getSelectConfig = (essenceName: string): SelectConfig => {
    return selectConfigs[essenceName] || {
        keyField: 'id',
        valueField: 'id',
        textField: 'name'
    };
};