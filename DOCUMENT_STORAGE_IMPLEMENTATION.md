# Document Storage Implementation - Database Storage

## Overview
Document upload and storage has been implemented to store files directly in the PostgreSQL database using the `bytea` data type.

## Database Schema Changes

### Documents Table Updates
Added new fields to the `documents` table:
- `fileData` (bytea) - Binary file data stored in database
- `fileName` (text) - Original file name
- `fileSize` (integer) - File size in bytes
- `mimeType` (text) - MIME type (e.g., 'application/pdf', 'image/png')
- `documentUrl` (text) - Made optional, for external URLs if needed

## API Endpoints

### 1. Upload Document
**POST** `/api/documents/upload`

**Request:**
- FormData with:
  - `file` (File) - Required
  - `contractId` (string) - Optional
  - `shipmentId` (string) - Optional
  - `type` (string) - Required (document type enum)
  - `title` (string) - Optional
  - `number` (string) - Optional

**Features:**
- File size validation (max 10MB)
- MIME type validation (PDF, images, Office docs, etc.)
- Converts file to buffer and stores in database
- Returns document metadata (without file data)

**Response:**
```json
{
  "message": "Document uploaded successfully",
  "document": {
    "id": "...",
    "type": "bill-of-lading",
    "title": "Document Title",
    "fileName": "document.pdf",
    "fileSize": 12345,
    "mimeType": "application/pdf",
    "status": "draft",
    "createdAt": "..."
  }
}
```

### 2. Download Document
**GET** `/api/documents/[id]/download`

**Features:**
- Retrieves file data from database
- Returns file as downloadable response with proper headers
- Logs download activity in audit log

**Response:**
- Binary file data with headers:
  - `Content-Type`: MIME type
  - `Content-Disposition`: attachment with filename
  - `Content-Length`: File size

### 3. List Documents
**GET** `/api/documents`

**Query Parameters:**
- `contractId` - Filter by contract
- `shipmentId` - Filter by shipment
- `type` - Filter by document type

**Response:**
- Returns list of documents with metadata
- Does NOT include file data (use download endpoint)
- Includes `hasFile` boolean to indicate if file exists

### 4. Get Document Details
**GET** `/api/documents/[id]`

**Response:**
- Returns document metadata
- Includes `downloadUrl` for easy access
- Does NOT include file data

### 5. Update Document
**PATCH** `/api/documents/[id]`

**Features:**
- Updates document metadata
- Cannot update file data through this endpoint (use upload for new file)
- Logs changes in audit log

### 6. Delete Document
**DELETE** `/api/documents/[id]`

**Features:**
- Deletes document and file data from database
- Logs deletion in audit log

## Security Features

1. **Authentication Required** - All endpoints require authentication
2. **Permission Checks** - Uses RBAC to verify user permissions
3. **File Validation**:
   - Size limit: 10MB
   - MIME type whitelist
4. **Audit Logging** - All operations are logged

## Allowed File Types

- PDF: `application/pdf`
- Images: `image/jpeg`, `image/png`, `image/jpg`
- Word: `application/msword`, `application/vnd.openxmlformats-officedocument.wordprocessingml.document`
- Excel: `application/vnd.ms-excel`, `application/vnd.openxmlformats-officedocument.spreadsheetml.sheet`
- Text: `text/plain`, `text/csv`

## Usage Example

### Upload Document (Frontend)
```typescript
const formData = new FormData();
formData.append('file', file);
formData.append('type', 'bill-of-lading');
formData.append('contractId', contractId);
formData.append('title', 'Bill of Lading #123');

const response = await fetch('/api/documents/upload', {
  method: 'POST',
  body: formData,
});

const data = await response.json();
```

### Download Document (Frontend)
```typescript
// Option 1: Direct link
<a href={`/api/documents/${documentId}/download`} download>
  Download Document
</a>

// Option 2: Programmatic download
const response = await fetch(`/api/documents/${documentId}/download`);
const blob = await response.blob();
const url = window.URL.createObjectURL(blob);
const a = document.createElement('a');
a.href = url;
a.download = fileName;
a.click();
```

## Database Considerations

### Storage
- Files are stored as `bytea` (binary) in PostgreSQL
- Suitable for files up to ~1GB (PostgreSQL limit)
- For larger files, consider external storage (S3, etc.)

### Performance
- Database storage is good for:
  - Small to medium files (< 10MB)
  - Files that need transactional consistency
  - Files that need to be backed up with database
  
- Consider external storage for:
  - Large files (> 10MB)
  - High-volume file operations
  - Files that don't need transactional guarantees

### Migration
After updating the schema, run:
```bash
npm run db:generate
npm run db:push
```

## Future Enhancements

1. **File Versioning** - Store multiple versions of the same document
2. **Compression** - Compress files before storage
3. **Thumbnail Generation** - For image documents
4. **Virus Scanning** - Scan uploaded files
5. **External Storage Option** - Hybrid approach (small files in DB, large in S3)
