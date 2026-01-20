# Enterprise User Account Creation & Onboarding Flow - Implementation

## Overview

This document describes the complete implementation of the enterprise user account creation and onboarding workflow. The system follows a strict approval chain: **HR initiates → Management approves → Compliance reviews (if needed) → IT provisions → User activates**.

---

## ✅ Implementation Status

All components have been successfully implemented:

- ✅ Database schema (`userRequests` table)
- ✅ API routes for all workflow steps
- ✅ Frontend pages for HR, Managers, Compliance, and IT Admin
- ✅ Email notifications for each step
- ✅ Audit logging integration
- ✅ User activation page

---

## 🗄️ Database Schema

### `userRequests` Table

Located in `lib/db/schema.ts`, this table tracks the entire onboarding workflow:

**Key Fields:**
- `requestNumber` - Unique request identifier (UR-{timestamp}-{id})
- `status` - Workflow status enum:
  - `pending_approval` - Awaiting manager approval
  - `approved_by_manager` - Manager approved, awaiting compliance (if needed)
  - `security_cleared` - Ready for IT provisioning
  - `rejected` - Request rejected
  - `provisioned` - Account created, awaiting activation
  - `active` - User activated account
  - `cancelled` - Request cancelled

**Workflow Tracking:**
- `initiatedBy` - HR officer who created the request
- `managerId` - Department head for approval
- `managerApprovedAt` - Manager approval timestamp
- `complianceReviewedBy` - Compliance officer (if review required)
- `provisionedBy` - IT admin who created the account
- `userId` - Link to created user account
- `activationToken` - Secure token for account activation

**Compliance Review:**
- `requiresComplianceReview` - Automatically set to `true` for sensitive roles:
  - `finance-officer`
  - `compliance-officer`
  - `super-admin`
  - `it-admin`

---

## 🔌 API Routes

### 1. User Requests Management

**`GET /api/user-requests`**
- List all user requests (filtered by role)
- Query params: `status`, `role`, `myRequests`

**`POST /api/user-requests`**
- HR initiates a new user request
- Validates email uniqueness
- Sets `requiresComplianceReview` based on role
- Creates audit log

**`GET /api/user-requests/[id]`**
- Get detailed request information
- Includes initiator name and workflow history

**`PATCH /api/user-requests/[id]`**
- Update request details (admin only)
- Cannot update if already provisioned

### 2. Approval Workflow

**`POST /api/user-requests/[id]/approve`**
- Department head approves request
- Updates status to `approved_by_manager` or `security_cleared`
- Sends notification and email to initiator
- Creates audit log

**`POST /api/user-requests/[id]/reject`**
- Manager/Compliance/Admin rejects request
- Requires rejection reason
- Updates status to `rejected`
- Sends notification and email

**`POST /api/user-requests/[id]/compliance-review`**
- Compliance officer reviews request
- Body: `{ approved: boolean, comments?: string }`
- Updates status to `security_cleared` or `rejected`
- Only available for requests requiring compliance review

### 3. Account Provisioning

**`POST /api/user-requests/[id]/provision`**
- IT admin creates user account
- Generates temporary password
- Creates secure activation token (7-day expiry)
- Sends activation email to new user
- Updates request status to `provisioned`
- Links request to created user account

### 4. User Activation

**`GET /api/user-requests/[id]/activate?token=...`**
- Validates activation token
- Returns user info if valid

**`POST /api/user-requests/[id]/activate`**
- User sets password and activates account
- Body: `{ token: string, password: string }`
- Validates password strength (min 8 characters)
- Updates user account to active
- Clears activation token
- Creates audit log

---

## 🖥️ Frontend Pages

### 1. HR Portal - User Requests List

**Location:** `/admin/user-requests`

**Features:**
- List all user requests with status badges
- Create new staff request dialog
- Filter by status
- View request details

**Access:** HR officers, admins

### 2. Request Detail Page

**Location:** `/admin/user-requests/[id]`

**Features:**
- View complete request information
- Workflow status timeline
- Action buttons based on user role:
  - **Manager:** Approve/Reject buttons (if status is `pending_approval`)
  - **Compliance:** Compliance Review button (if status is `approved_by_manager` and review required)
  - **IT Admin:** Provision Account button (if status is `security_cleared`)
- Comments and approval history

### 3. User Activation Page

**Location:** `/auth/activate?id={requestId}&token={token}`

**Features:**
- Validates activation token
- Password setup form
- Password strength validation
- Success message and redirect to login

**Access:** Public (via activation link in email)

---

## 📧 Email Notifications

All workflow steps send email notifications:

1. **Manager Approval** → Email to HR initiator
2. **Compliance Review** → Email to HR initiator
3. **Account Provisioned** → Activation email to new user + notification to HR
4. **Request Rejected** → Email to HR initiator with reason

**Email Templates:**
- Located in `lib/email.ts`
- Uses Gmail SMTP (configured via `GMAIL_USER` and `GMAIL_APP_PASSWORD`)
- HTML formatted with activation links
- Includes temporary password in provisioning email

---

## 🔐 Security Features

1. **Role-Based Access Control:**
   - HR can initiate requests
   - Managers can approve their department requests
   - Compliance officers review sensitive roles
   - IT admins provision accounts
   - Super-admin has full access

2. **Activation Token Security:**
   - Cryptographically secure random tokens
   - 7-day expiration
   - Single-use (cleared after activation)
   - Validated on both GET and POST

3. **Password Security:**
   - Minimum 8 characters required
   - Bcrypt hashing (10 rounds)
   - Temporary password sent securely via email

4. **Audit Logging:**
   - All actions logged with:
     - User ID
     - IP address
     - User agent
     - Timestamp
     - Previous/new status
     - Comments/reasons

---

## 🔄 Complete Workflow Example

1. **HR Officer** creates request:
   - Fills staff information form
   - Selects role (e.g., `finance-officer`)
   - System sets `requiresComplianceReview = true`
   - Status: `pending_approval`

2. **Department Head** receives notification:
   - Reviews request details
   - Approves with optional comments
   - Status: `approved_by_manager`
   - HR receives email notification

3. **Compliance Officer** reviews:
   - Reviews role and access requirements
   - Approves or rejects with comments
   - Status: `security_cleared` or `rejected`
   - HR receives email notification

4. **IT Admin** provisions account:
   - Creates user account in database
   - Generates temporary password
   - Creates activation token
   - Sends activation email
   - Status: `provisioned`

5. **New User** activates:
   - Clicks activation link in email
   - Sets new password
   - Account becomes active
   - Status: `active`
   - Can now log in

---

## 🧪 Testing the Workflow

### 1. Create a Request (as HR/Admin)
```bash
POST /api/user-requests
{
  "fullName": "John Doe",
  "email": "john.doe@example.com",
  "jobTitle": "Finance Officer",
  "requestedRole": "finance-officer",
  "department": "finance",
  "managerId": "{manager_user_id}"
}
```

### 2. Approve Request (as Manager)
```bash
POST /api/user-requests/{id}/approve
{
  "comments": "Approved - role confirmed"
}
```

### 3. Compliance Review (as Compliance Officer)
```bash
POST /api/user-requests/{id}/compliance-review
{
  "approved": true,
  "comments": "Security clearance granted"
}
```

### 4. Provision Account (as IT Admin)
```bash
POST /api/user-requests/{id}/provision
```

### 5. Activate Account (as New User)
```bash
POST /api/user-requests/{id}/activate
{
  "token": "{activation_token}",
  "password": "SecurePassword123"
}
```

---

## 📝 Notes

- **No Direct User Creation:** The old `/api/users` POST endpoint still exists but should only be used by IT admins during provisioning. All new users should go through the onboarding workflow.

- **Compliance Review:** Automatically triggered for sensitive roles. Can be skipped for low-risk roles like `producer` or `buyer`.

- **Email Configuration:** Ensure `GMAIL_USER` and `GMAIL_APP_PASSWORD` are set in `.env.local` for production email sending.

- **Audit Trail:** All actions are logged in the `audit_logs` table for compliance and security auditing.

---

## 🎯 Key Benefits

✅ **Clear Approval Chain** - No random user creation  
✅ **Role-Based Security** - Each role has specific permissions  
✅ **Audit Compliance** - Complete audit trail for all actions  
✅ **Email Notifications** - All stakeholders informed at each step  
✅ **Secure Activation** - Token-based activation with expiration  
✅ **Government-Grade** - Suitable for enterprise and government use  

---

## 🔗 Related Files

- Database Schema: `lib/db/schema.ts`
- API Routes: `app/api/user-requests/**`
- Frontend Pages: `app/admin/user-requests/**`
- Activation Page: `app/auth/activate/page.tsx`
- Email Utils: `lib/email.ts`
- Audit Utils: `lib/audit.ts`
- RBAC: `lib/rbac.ts`

---

**Implementation Date:** 2024  
**Status:** ✅ Complete and Ready for Use
