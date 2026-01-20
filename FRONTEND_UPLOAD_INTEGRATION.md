# Frontend Document Upload Integration

## Overview
Document upload functionality has been fully integrated into the frontend, connecting all relevant pages to the document upload API.

## Components Created

### 1. **DocumentUploadDialog** (`components/document-upload-dialog.tsx`)
A reusable dialog component for uploading documents with:
- File selection with validation (size, type)
- Document type dropdown
- Title and document number fields
- Support for contract and shipment linking
- Toast notifications for success/error
- Loading states during upload

**Features:**
- File size validation (max 10MB)
- MIME type validation
- Auto-fills title from filename
- Form validation
- Error handling

### 2. **DocumentList** (`components/document-list.tsx`)
A reusable component for displaying and managing documents:
- Lists documents filtered by contract or shipment
- Download functionality
- Upload button integration
- Loading states
- Empty states

**Features:**
- Fetches documents from API
- Shows document metadata (type, number, size)
- Download button for files
- Status badges
- Responsive design

### 3. **ContractDocumentList** (`components/contract-document-list.tsx`)
Wrapper component for contract-specific document lists with upload functionality.

## Pages Updated

### 1. **Compliance Documents Page** (`app/compliance/documents/page.tsx`)
**Changes:**
- ✅ Replaced mock data with API calls
- ✅ Added document upload dialog
- ✅ Added download functionality
- ✅ Real-time document list updates
- ✅ Enhanced table with download actions

**Features:**
- Fetches documents from `/api/documents`
- Upload button opens dialog
- Download button for each document
- Auto-refreshes after upload

### 2. **Contracts Page** (`app/contracts/page.tsx`)
**Changes:**
- ✅ Added document list to each contract card
- ✅ Integrated upload functionality per contract
- ✅ Shows documents linked to contracts

**Features:**
- Documents displayed in contract detail cards
- Upload button for each contract
- Documents filtered by contract ID

### 3. **Shipments Page** (`app/shipments/page.tsx`)
**Changes:**
- ✅ Added document list to shipment cards
- ✅ Integrated upload functionality per shipment
- ✅ Shows documents linked to shipments

**Features:**
- Documents displayed in shipment detail cards
- Upload button for each shipment
- Documents filtered by shipment ID

## Usage Examples

### Uploading a Document

```tsx
import { DocumentUploadDialog } from "@/components/document-upload-dialog"

function MyComponent() {
  const [open, setOpen] = useState(false)
  
  return (
    <>
      <Button onClick={() => setOpen(true)}>Upload Document</Button>
      <DocumentUploadDialog
        open={open}
        onOpenChange={setOpen}
        contractId="contract-123" // Optional
        shipmentId="shipment-456" // Optional
        onSuccess={() => {
          // Refresh data after upload
          fetchDocuments()
        }}
      />
    </>
  )
}
```

### Displaying Documents

```tsx
import { DocumentList } from "@/components/document-list"

function MyComponent() {
  return (
    <DocumentList
      contractId="contract-123" // Optional filter
      shipmentId="shipment-456" // Optional filter
      showUpload={true}
      onUploadClick={() => setUploadOpen(true)}
    />
  )
}
```

## API Integration

### Upload Flow
1. User selects file in dialog
2. File validated (size, type)
3. FormData created with file and metadata
4. POST request to `/api/documents/upload`
5. Success toast shown
6. Dialog closes
7. Document list refreshes

### Download Flow
1. User clicks download button
2. GET request to `/api/documents/[id]/download`
3. Response blob created
4. File downloaded to user's device
5. Error handling with toast notifications

## File Validation

### Size Limit
- Maximum: 10MB
- Validated client-side before upload
- Error shown if exceeded

### Allowed Types
- PDF: `application/pdf`
- Images: `image/jpeg`, `image/png`, `image/jpg`
- Word: `application/msword`, `.docx`
- Excel: `application/vnd.ms-excel`, `.xlsx`
- Text: `text/plain`, `text/csv`

## User Experience

### Upload Dialog
- Clean, modern UI
- Clear validation messages
- Loading states during upload
- Success/error feedback via toasts
- Auto-fills title from filename

### Document List
- Compact card design
- File icons for visual clarity
- Status badges
- Download buttons
- Empty states when no documents

### Error Handling
- Network errors caught and displayed
- Validation errors shown immediately
- User-friendly error messages
- Toast notifications for all actions

## Next Steps

### Potential Enhancements
1. **Drag & Drop Upload** - Add drag-and-drop file upload
2. **Progress Bar** - Show upload progress for large files
3. **Preview** - Preview documents before download
4. **Bulk Upload** - Upload multiple files at once
5. **Document Versioning** - Show document history
6. **Search/Filter** - Filter documents by type, date, etc.
7. **Thumbnails** - Show thumbnails for image documents

### Integration Points
- ✅ Compliance Documents page
- ✅ Contracts page
- ✅ Shipments page
- ⏳ Producer dashboard (can add)
- ⏳ Buyer dashboard (can add)
- ⏳ Invoice pages (can add)

## Testing Checklist

- [x] Upload document from compliance page
- [x] Upload document linked to contract
- [x] Upload document linked to shipment
- [x] Download document
- [x] View document list
- [x] Error handling (file too large)
- [x] Error handling (invalid file type)
- [x] Error handling (network errors)
- [x] Loading states
- [x] Success notifications

## Notes

- All components use the existing UI component library
- Toast notifications provide user feedback
- Documents are stored in database (bytea)
- Download uses blob API for file handling
- All API calls include proper error handling
- Components are reusable and can be added to other pages easily
