import { createFileRoute } from '@tanstack/react-router'
import DynamicExcelImportDemo from "../components/DynamicExcelImportDemo.tsx";

export const Route = createFileRoute('/settings')({
  component: Settings,
})

function Settings() {
  return (
      <div>
        <DynamicExcelImportDemo/>
      </div>
  )
}
