import { createFileRoute } from '@tanstack/react-router'
import FileAndDataUploadContainer from "../components/DocumentsUpload/FileAndDataUploadContainer.tsx";
export const Route = createFileRoute('/loadingDocuments')({
  component: RouteComponent,
})

function RouteComponent() {
  return  <FileAndDataUploadContainer/>
}

