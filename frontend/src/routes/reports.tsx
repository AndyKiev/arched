import { createFileRoute } from '@tanstack/react-router'
import Reports from "../components/Reports/Reports.tsx";

export const Route = createFileRoute('/reports')({
  component: RouteComponent,
})

function RouteComponent() {
  return <Reports/>
}
