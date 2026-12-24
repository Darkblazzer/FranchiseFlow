import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import {
  LayoutDashboard,
  FileText,
  Building2,
  Store,
  Package,
  Warehouse,
  ShoppingBag,
  Percent,
  MessageSquare,
  Shield,
  ShoppingCart,
  Receipt,
  Users,
  ClipboardList,
  Clock,
  CalendarOff,
} from 'lucide-react';
import { AuthProvider, useAuth, ROLE_HOME } from './context/AuthContext';
import { ToastProvider } from './context/ToastContext';
import { DashboardLayout } from './layouts/DashboardLayout';

import { LandingPage } from './pages/public/LandingPage';
import { LoginPage } from './pages/auth/LoginPage';
import { RegisterPage } from './pages/auth/RegisterPage';
import { ForgotPasswordPage, ResetPasswordPage } from './pages/auth/PasswordPages';

import { BrandDashboard } from './pages/brand/BrandDashboard';
import { ApplicationsPage } from './pages/brand/ApplicationsPage';
import { FranchisesPage } from './pages/brand/FranchisesPage';
import { StoresPage } from './pages/brand/StoresPage';
import { ProductsPage } from './pages/brand/ProductsPage';
import { WarehousePage } from './pages/brand/WarehousePage';
import { AuditLogsPage } from './pages/brand/AuditLogsPage';

import { FranchiseeDashboard } from './pages/franchisee/FranchiseeDashboard';
import { PosPage } from './pages/franchisee/PosPage';
import { SalesHistoryPage } from './pages/franchisee/SalesHistoryPage';
import { StoreInventoryPage } from './pages/franchisee/StoreInventoryPage';
import { EmployeesPage } from './pages/franchisee/EmployeesPage';

import { EmployeeDashboard } from './pages/employee/EmployeeDashboard';

import { OrdersPage } from './pages/shared/OrdersPage';
import { RoyaltiesPage } from './pages/shared/RoyaltiesPage';
import { MessagesPage } from './pages/shared/MessagesPage';
import { TasksPage } from './pages/shared/TasksPage';
import { AttendancePage } from './pages/shared/AttendancePage';
import { LeavesPage } from './pages/shared/LeavesPage';

const BRAND_NAV = [
  { to: '/brand', label: 'Dashboard', icon: LayoutDashboard, end: true },
  { section: 'Network' },
  { to: '/brand/applications', label: 'Applications', icon: FileText },
  { to: '/brand/franchises', label: 'Franchisees', icon: Building2 },
  { to: '/brand/stores', label: 'Store Outlets', icon: Store },
  { section: 'Supply Chain' },
  { to: '/brand/products', label: 'Products', icon: Package },
  { to: '/brand/warehouse', label: 'Warehouse', icon: Warehouse },
  { to: '/brand/orders', label: 'Purchase Orders', icon: ShoppingBag },
  { section: 'Finance & Ops' },
  { to: '/brand/royalties', label: 'Royalties', icon: Percent },
  { to: '/brand/messages', label: 'Communication', icon: MessageSquare },
  { to: '/brand/audit-logs', label: 'Audit Logs', icon: Shield },
];

const FRANCHISEE_NAV = [
  { to: '/franchisee', label: 'Dashboard', icon: LayoutDashboard, end: true },
  { section: 'Sales & Billing' },
  { to: '/franchisee/pos', label: 'POS Terminal', icon: ShoppingCart },
  { to: '/franchisee/sales', label: 'Sales & Invoices', icon: Receipt },
  { section: 'Outlets & Stock' },
  { to: '/franchisee/stores', label: 'My Stores', icon: Store },
  { to: '/franchisee/inventory', label: 'Store Inventory', icon: Package },
  { to: '/franchisee/orders', label: 'Purchase Orders', icon: ShoppingBag },
  { section: 'Team & Finance' },
  { to: '/franchisee/employees', label: 'Employees', icon: Users },
  { to: '/franchisee/tasks', label: 'Tasks', icon: ClipboardList },
  { to: '/franchisee/attendance', label: 'Attendance', icon: Clock },
  { to: '/franchisee/leaves', label: 'Leave Requests', icon: CalendarOff },
  { to: '/franchisee/royalties', label: 'Royalties', icon: Percent },
  { to: '/franchisee/messages', label: 'Messages', icon: MessageSquare },
];

const EMPLOYEE_NAV = [
  { to: '/employee', label: 'Dashboard', icon: LayoutDashboard, end: true },
  { to: '/employee/tasks', label: 'My Tasks', icon: ClipboardList },
  { to: '/employee/attendance', label: 'Attendance', icon: Clock },
  { to: '/employee/leaves', label: 'My Leaves', icon: CalendarOff },
  { to: '/employee/messages', label: 'Messages', icon: MessageSquare },
];

const ProtectedRoute = ({ allowedRoles, children }) => {
  const { user, loading } = useAuth();
  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50">
        <div className="h-9 w-9 animate-spin rounded-full border-4 border-indigo-200 border-t-indigo-600" />
      </div>
    );
  }
  if (!user) return <Navigate to="/login" replace />;
  if (allowedRoles && !allowedRoles.includes(user.role)) {
    return <Navigate to={ROLE_HOME[user.role] || '/login'} replace />;
  }
  return children;
};

const PublicOnly = ({ children }) => {
  const { user, loading } = useAuth();
  if (loading) return null;
  if (user) return <Navigate to={ROLE_HOME[user.role] || '/'} replace />;
  return children;
};

export default function App() {
  return (
    <ToastProvider>
      <AuthProvider>
        <BrowserRouter>
          <Routes>
            {/* Public Marketing & Auth */}
            <Route path="/" element={<LandingPage />} />
            <Route path="/login" element={<PublicOnly><LoginPage /></PublicOnly>} />
            <Route path="/register" element={<PublicOnly><RegisterPage /></PublicOnly>} />
            <Route path="/forgot-password" element={<ForgotPasswordPage />} />
            <Route path="/reset-password" element={<ResetPasswordPage />} />

            {/* Brand Owner / Super Admin */}
            <Route
              path="/brand"
              element={
                <ProtectedRoute allowedRoles={['BRAND_OWNER']}>
                  <DashboardLayout navItems={BRAND_NAV} roleLabel="Brand Owner" />
                </ProtectedRoute>
              }
            >
              <Route index element={<BrandDashboard />} />
              <Route path="applications" element={<ApplicationsPage />} />
              <Route path="franchises" element={<FranchisesPage />} />
              <Route path="stores" element={<StoresPage mode="brand" />} />
              <Route path="products" element={<ProductsPage />} />
              <Route path="warehouse" element={<WarehousePage />} />
              <Route path="orders" element={<OrdersPage mode="brand" />} />
              <Route path="royalties" element={<RoyaltiesPage mode="brand" />} />
              <Route path="messages" element={<MessagesPage />} />
              <Route path="audit-logs" element={<AuditLogsPage />} />
            </Route>

            {/* Franchisee / Store Owner */}
            <Route
              path="/franchisee"
              element={
                <ProtectedRoute allowedRoles={['FRANCHISEE_OWNER']}>
                  <DashboardLayout navItems={FRANCHISEE_NAV} roleLabel="Franchisee Owner" />
                </ProtectedRoute>
              }
            >
              <Route index element={<FranchiseeDashboard />} />
              <Route path="pos" element={<PosPage />} />
              <Route path="sales" element={<SalesHistoryPage />} />
              <Route path="stores" element={<StoresPage mode="franchisee" />} />
              <Route path="inventory" element={<StoreInventoryPage />} />
              <Route path="orders" element={<OrdersPage mode="franchisee" />} />
              <Route path="employees" element={<EmployeesPage />} />
              <Route path="tasks" element={<TasksPage mode="franchisee" />} />
              <Route path="attendance" element={<AttendancePage mode="franchisee" />} />
              <Route path="leaves" element={<LeavesPage mode="franchisee" />} />
              <Route path="royalties" element={<RoyaltiesPage mode="franchisee" />} />
              <Route path="messages" element={<MessagesPage />} />
            </Route>

            {/* Store Employee */}
            <Route
              path="/employee"
              element={
                <ProtectedRoute allowedRoles={['EMPLOYEE']}>
                  <DashboardLayout navItems={EMPLOYEE_NAV} roleLabel="Store Employee" />
                </ProtectedRoute>
              }
            >
              <Route index element={<EmployeeDashboard />} />
              <Route path="tasks" element={<TasksPage mode="employee" />} />
              <Route path="attendance" element={<AttendancePage mode="employee" />} />
              <Route path="leaves" element={<LeavesPage mode="employee" />} />
              <Route path="messages" element={<MessagesPage />} />
            </Route>

            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </BrowserRouter>
      </AuthProvider>
    </ToastProvider>
  );
}
