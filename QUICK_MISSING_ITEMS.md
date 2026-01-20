# Quick Reference - Missing Items

## 🚨 Critical Missing Items (Must Have)

### API Routes (35+ missing)
```
❌ /api/buyers (GET, POST, PATCH, DELETE, [id])
❌ /api/shipments (GET, POST, PATCH, DELETE, [id])
❌ /api/invoices (GET, POST, PATCH, DELETE, [id], send, mark-paid)
❌ /api/payments (GET, POST, PATCH, DELETE, [id], invoice/[id])
❌ /api/contracts/[id] (GET, PATCH, DELETE, reject, approvals)
❌ /api/inventory (GET, POST, PATCH, DELETE, reserve)
❌ /api/users (POST, [id] GET/PATCH/DELETE, role, password)
❌ /api/dashboard/stats
```

### Pages (20+ missing)
```
❌ /buyers - Buyers management
❌ /buyers/[id] - Buyer details
❌ /finance/payments - Payments page
❌ /producer/inventory - Inventory management
❌ /contracts/[id] - Contract details/edit
❌ /shipments/[id] - Shipment details/edit
❌ /invoices/[id] - Invoice details/edit
❌ /messages - Messages/inbox
❌ /admin/settings - Settings
```

### Forms/Dialogs (15+ missing)
```
❌ Create Contract dialog
❌ Edit Contract dialog
❌ Create Shipment dialog
❌ Create Invoice dialog
❌ Create Buyer dialog
❌ Create Payment dialog
❌ Edit User dialog
❌ Approval workflow dialog
```

### Table Features (All tables)
```
❌ Search bar
❌ Filters
❌ Pagination
❌ Sorting
❌ Export (CSV/PDF)
❌ Row actions (Edit, Delete, View)
❌ Empty states
❌ Loading states
```

### Action Buttons (Missing everywhere)
```
❌ Edit buttons
❌ Delete buttons
❌ Approve/Reject buttons
❌ Send Invoice button
❌ Mark as Paid button
❌ Download PDF buttons
❌ Export buttons
```

## ⚠️ Data Integration Issues

### Pages Using Mock Data (Need API Integration)
- ✅ `/contracts` - Uses mock data
- ✅ `/shipments` - Uses mock data
- ✅ `/producers` - Uses mock data
- ✅ `/finance/invoices` - Uses mock data
- ✅ `/buyer/invoices` - Uses mock data
- ✅ `/buyer/orders` - Uses mock data
- ✅ `/buyer/commodities` - Uses mock data
- ✅ `/reports` - Uses mock data
- ⚠️ `/buyer/dashboard` - Partially integrated (fetches contracts)
- ⚠️ `/producer/dashboard` - Partially integrated (fetches contracts)
- ✅ `/compliance/documents` - Fully integrated ✅

### Missing Error Handling
- All pages need try/catch blocks
- All API calls need error handling
- User-friendly error messages needed

### Missing Loading States
- Most pages don't show loading indicators
- Buttons don't show loading during API calls
- Tables don't show skeleton loaders

## 🎨 UI/UX Missing

### Visual Feedback
- ❌ Toast notifications (only some pages have them)
- ❌ Success messages
- ❌ Error messages
- ❌ Loading spinners on buttons
- ❌ Progress indicators

### Navigation
- ❌ Breadcrumbs
- ❌ Back buttons
- ❌ Page titles
- ❌ Quick actions menu

### Data Display
- ❌ Charts/graphs on dashboard
- ❌ Map for shipment tracking
- ❌ Status timelines
- ❌ Approval workflow visualization

## 📊 Statistics

| Category | Missing Count |
|----------|--------------|
| API Routes | ~35 |
| Pages | ~20 |
| Forms | ~15 |
| Table Features | ~8 per table |
| Action Buttons | ~10 per page |
| UI Components | ~50+ |

## 🔥 Top 10 Priority Fixes

1. **API Routes**: Buyers, Shipments, Invoices, Payments CRUD
2. **Forms**: Create/edit forms for all entities
3. **Data Integration**: Replace mock data with API calls
4. **Error Handling**: Add everywhere
5. **Loading States**: Add everywhere
6. **Table Search/Filter**: Add to all tables
7. **Action Buttons**: Edit, Delete, View on all tables
8. **Detail Pages**: Create detail pages for all entities
9. **Notifications**: Toast notifications for all actions
10. **Workflow UI**: Contract approval interface
