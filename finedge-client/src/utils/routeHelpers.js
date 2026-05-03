import { ROLES } from 'constants/roles';
import { APP_ROUTES } from 'constants/routes';

const roleRouteMap = {
  [ROLES.ADMIN]: APP_ROUTES.ADMIN_DASHBOARD,
  [ROLES.EMPLOYEE]: APP_ROUTES.EMPLOYEE_DASHBOARD,
  [ROLES.CUSTOMER]: APP_ROUTES.CUSTOMER_DASHBOARD,
};

export const getPrimaryRole = (roles = []) =>
  [ROLES.ADMIN, ROLES.EMPLOYEE, ROLES.CUSTOMER].find((role) => roles.includes(role)) || '';

export const getDefaultRouteForRoles = (roles = []) => {
  const primaryRole = getPrimaryRole(roles);
  return roleRouteMap[primaryRole] || APP_ROUTES.ROOT;
};
