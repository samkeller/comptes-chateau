
interface BooleanIconProps {
    value: boolean
}

export function BooleanIcon({ value }: BooleanIconProps) {
    return value ?
        <i className="pi pi-check text-success"></i> :
        <i className="pi pi-times text-error"></i>
}
