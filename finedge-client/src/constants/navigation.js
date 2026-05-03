import { ROLES } from 'constants/roles';
import { APP_ROUTES } from 'constants/routes';

export const ROLE_NAVIGATION = {
  [ROLES.ADMIN]: {
    portalLabel: 'Admin Portal',
    items: [
      { label: 'Dashboard', icon: 'bi-grid', path: APP_ROUTES.ADMIN_DASHBOARD },
      { label: 'Customer Lookup', icon: 'bi-search', path: APP_ROUTES.STAFF_CUSTOMER_LOOKUP },
      { label: 'User Management', icon: 'bi-people', path: APP_ROUTES.ADMIN_USER_MANAGEMENT },
      { label: 'Branches', icon: 'bi-building', path: APP_ROUTES.ADMIN_BRANCHES },
      { label: 'Reports & Audit', icon: 'bi-file-earmark-text', path: APP_ROUTES.ADMIN_REPORTS_AUDIT },
    ],
  },
  [ROLES.EMPLOYEE]: {
    portalLabel: 'Employee Portal',
    items: [
      { label: 'Dashboard', icon: 'bi-grid', path: APP_ROUTES.EMPLOYEE_DASHBOARD },
      { label: 'Customer Lookup', icon: 'bi-search', path: APP_ROUTES.STAFF_CUSTOMER_LOOKUP },
      { label: 'Transactions', icon: 'bi-cash-stack', path: APP_ROUTES.EMPLOYEE_TRANSACTIONS },
      { label: 'Accounts', icon: 'bi-wallet2', path: APP_ROUTES.EMPLOYEE_ACCOUNTS },
      { label: 'Loans', icon: 'bi-bank', path: APP_ROUTES.EMPLOYEE_LOANS },
      { label: 'Reports', icon: 'bi-file-earmark-bar-graph', path: APP_ROUTES.EMPLOYEE_REPORTS },
    ],
  },
  [ROLES.CUSTOMER]: {
    portalLabel: 'Customer Portal',
    items: [
      { label: 'Dashboard', icon: 'bi-grid', path: APP_ROUTES.CUSTOMER_DASHBOARD },
      { label: 'Accounts', icon: 'bi-wallet2', path: APP_ROUTES.CUSTOMER_ACCOUNTS },
      { label: 'Payments', icon: 'bi-arrow-left-right', path: APP_ROUTES.CUSTOMER_TRANSACTIONS },
      { label: 'Beneficiaries', icon: 'bi-person-lines-fill', path: APP_ROUTES.CUSTOMER_BENEFICIARIES },
      { label: 'Loans', icon: 'bi-bank', path: APP_ROUTES.CUSTOMER_LOANS },
      { label: 'Statements', icon: 'bi-file-earmark-text', path: APP_ROUTES.CUSTOMER_REPORTS },
    ],
  },
};
