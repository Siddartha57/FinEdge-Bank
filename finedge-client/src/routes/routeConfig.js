import { ROLES } from 'constants/roles';
import { APP_ROUTES } from 'constants/routes';

export const dashboardRoutes = [
  {
    path: APP_ROUTES.ADMIN_DASHBOARD,
    label: 'Admin',
    title: 'Admin workspace',
    description: 'Platform administration, approvals, access control, and operational reporting.',
    roles: [ROLES.ADMIN],
  },
  {
    path: APP_ROUTES.EMPLOYEE_DASHBOARD,
    label: 'Employee',
    title: 'Employee workspace',
    description: 'Internal workflows, customer support queues, and day-to-day banking operations.',
    roles: [ROLES.EMPLOYEE],
  },
  {
    path: APP_ROUTES.CUSTOMER_DASHBOARD,
    label: 'Customer',
    title: 'Customer workspace',
    description: 'Account activity, payments, cards, beneficiary management, and personal settings.',
    roles: [ROLES.CUSTOMER],
  },
];
