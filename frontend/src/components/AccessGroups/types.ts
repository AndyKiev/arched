
export interface EditableCellProps {
    initialValue: string;
    field: string;
    onValueChange: (value: string) => void;
    onSave: (field: string) => void;
    onCancel: () => void;
    isPending: boolean;
    placeholder: string;
    multiline?: boolean;
}


