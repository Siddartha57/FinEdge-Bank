import { BrowserRouter, Route, Routes } from 'react-router-dom';

import { ALL_ROLES, ROLES } from 'constants/roles';
import { APP_ROUTES } from 'constants/routes';
import AdminBranchesPage from 'pages/admin/AdminBranchesPage';
import AdminDashboardPage from 'pages/admin/AdminDashboardPage';
import AdminReportsAuditPage from 'pages/admin/AdminReportsAuditPage';
import AdminUserManagementPage from 'pages/admin/AdminUserManagementPage';
import ForgotPasswordPage from 'pages/auth/ForgotPasswordPage';
import LoginPage from 'pages/auth/LoginPage';
import RegisterPage from 'pages/auth/RegisterPage';
import CustomerAccountsPage from 'pages/customer/CustomerAccountsPage';
import CustomerBeneficiariesPage from 'pages/customer/CustomerBeneficiariesPage';
import CustomerDashboardPage from 'pages/customer/CustomerDashboardPage';
import CustomerLoansPage from 'pages/customer/CustomerLoansPage';
import CustomerReportsPage from 'pages/customer/CustomerReportsPage';
import CustomerTransactionsPage from 'pages/customer/CustomerTransactionsPage';
import EmployeeAccountsPage from 'pages/employee/EmployeeAccountsPage';
import EmployeeDashboardPage from 'pages/employee/EmployeeDashboardPage';
import EmployeeLoansPage from 'pages/employee/EmployeeLoansPage';
import EmployeeReportsPage from 'pages/employee/EmployeeReportsPage';
import EmployeeTransactionsPage from 'pages/employee/EmployeeTransactionsPage';
import LandingPage from 'pages/shared/LandingPage';
import NotFoundPage from 'pages/shared/NotFoundPage';
import ProfilePage from 'pages/shared/ProfilePage';
import StaffCustomerLookupPage from 'pages/shared/StaffCustomerLookupPage';
import UnauthorizedPage from 'pages/shared/UnauthorizedPage';
import ProtectedRoute from 'routes/ProtectedRoute';

function AppRouter() {
  return (
    <BrowserRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
      <Routes>
        <Route path={APP_ROUTES.ROOT} element={<LandingPage />} />
        <Route path={APP_ROUTES.LOGIN} element={<LoginPage />} />
        <Route path={APP_ROUTES.REGISTER} element={<RegisterPage />} />
        <Route path={APP_ROUTES.FORGOT_PASSWORD} element={<ForgotPasswordPage />} />
        <Route path={APP_ROUTES.UNAUTHORIZED} element={<UnauthorizedPage />} />
        <Route
          path={APP_ROUTES.PROFILE}
          element={
            <ProtectedRoute allowedRoles={ALL_ROLES}>
              <ProfilePage />
            </ProtectedRoute>
          }
        />
        <Route
          path={APP_ROUTES.STAFF_CUSTOMER_LOOKUP}
          element={
            <ProtectedRoute allowedRoles={[ROLES.ADMIN, ROLES.EMPLOYEE]}>
              <StaffCustomerLookupPage />
            </ProtectedRoute>
          }
        />
        <Route
          path={APP_ROUTES.ADMIN_DASHBOARD}
          element={
            <ProtectedRoute allowedRoles={[ROLES.ADMIN]}>
              <AdminDashboardPage />
            </ProtectedRoute>
          }
        />
        <Route
          path={APP_ROUTES.ADMIN_USER_MANAGEMENT}
          element={
            <ProtectedRoute allowedRoles={[ROLES.ADMIN]}>
              <AdminUserManagementPage />
            </ProtectedRoute>
          }
        />
        <Route
          path={APP_ROUTES.ADMIN_BRANCHES}
          element={
            <ProtectedRoute allowedRoles={[ROLES.ADMIN]}>
              <AdminBranchesPage />
            </ProtectedRoute>
          }
        />
        <Route
          path={APP_ROUTES.ADMIN_REPORTS_AUDIT}
          element={
            <ProtectedRoute allowedRoles={[ROLES.ADMIN]}>
              <AdminReportsAuditPage />
            </ProtectedRoute>
          }
        />
        <Route
          path={APP_ROUTES.EMPLOYEE_DASHBOARD}
          element={
            <ProtectedRoute allowedRoles={[ROLES.EMPLOYEE]}>
              <EmployeeDashboardPage />
            </ProtectedRoute>
          }
        />
        <Route
          path={APP_ROUTES.EMPLOYEE_TRANSACTIONS}
          element={
            <ProtectedRoute allowedRoles={[ROLES.EMPLOYEE]}>
              <EmployeeTransactionsPage />
            </ProtectedRoute>
          }
        />
        <Route
          path={APP_ROUTES.EMPLOYEE_ACCOUNTS}
          element={
            <ProtectedRoute allowedRoles={[ROLES.EMPLOYEE]}>
              <EmployeeAccountsPage />
            </ProtectedRoute>
          }
        />
        <Route
          path={APP_ROUTES.EMPLOYEE_LOANS}
          element={
            <ProtectedRoute allowedRoles={[ROLES.EMPLOYEE]}>
              <EmployeeLoansPage />
            </ProtectedRoute>
          }
        />
        <Route
          path={APP_ROUTES.EMPLOYEE_REPORTS}
          element={
            <ProtectedRoute allowedRoles={[ROLES.EMPLOYEE]}>
              <EmployeeReportsPage />
            </ProtectedRoute>
          }
        />
        <Route
          path={APP_ROUTES.CUSTOMER_DASHBOARD}
          element={
            <ProtectedRoute allowedRoles={[ROLES.CUSTOMER]}>
              <CustomerDashboardPage />
            </ProtectedRoute>
          }
        />
        <Route
          path={APP_ROUTES.CUSTOMER_ACCOUNTS}
          element={
            <ProtectedRoute allowedRoles={[ROLES.CUSTOMER]}>
              <CustomerAccountsPage />
            </ProtectedRoute>
          }
        />
        <Route
          path={APP_ROUTES.CUSTOMER_TRANSACTIONS}
          element={
            <ProtectedRoute allowedRoles={[ROLES.CUSTOMER]}>
              <CustomerTransactionsPage />
            </ProtectedRoute>
          }
        />
        <Route
          path={APP_ROUTES.CUSTOMER_BENEFICIARIES}
          element={
            <ProtectedRoute allowedRoles={[ROLES.CUSTOMER]}>
              <CustomerBeneficiariesPage />
            </ProtectedRoute>
          }
        />
        <Route
          path={APP_ROUTES.CUSTOMER_LOANS}
          element={
            <ProtectedRoute allowedRoles={[ROLES.CUSTOMER]}>
              <CustomerLoansPage />
            </ProtectedRoute>
          }
        />
        <Route
          path={APP_ROUTES.CUSTOMER_REPORTS}
          element={
            <ProtectedRoute allowedRoles={[ROLES.CUSTOMER]}>
              <CustomerReportsPage />
            </ProtectedRoute>
          }
        />
        <Route path="*" element={<NotFoundPage />} />
      </Routes>
    </BrowserRouter>
  );
}

export default AppRouter;
