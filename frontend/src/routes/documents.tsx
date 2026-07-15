import { createFileRoute } from '@tanstack/react-router'
import Documents from "../components/Documents/Documents.tsx";

export const Route = createFileRoute('/documents')({
    component: DocumentsPage,
})

function DocumentsPage() {
    return <Documents />
}