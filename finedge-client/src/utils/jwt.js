const ROLE_CLAIM_KEYS = [
  'role',
  'roles',
  'http://schemas.microsoft.com/ws/2008/06/identity/claims/role',
];

const NAME_CLAIM_KEYS = [
  'name',
  'unique_name',
  'http://schemas.xmlsoap.org/ws/2005/05/identity/claims/name',
];

const EMAIL_CLAIM_KEYS = [
  'email',
  'preferred_username',
  'http://schemas.xmlsoap.org/ws/2005/05/identity/claims/emailaddress',
];

const ID_CLAIM_KEYS = [
  'sub',
  'nameid',
  'http://schemas.xmlsoap.org/ws/2005/05/identity/claims/nameidentifier',
];

const decodeBase64Url = (value) => {
  const normalized = value.replace(/-/g, '+').replace(/_/g, '/');
  const padding = normalized.length % 4;
  const padded = padding ? normalized.padEnd(normalized.length + (4 - padding), '=') : normalized;

  return window.atob(padded);
};

const readClaim = (payload, keys) => {
  for (const key of keys) {
    if (payload?.[key]) {
      return payload[key];
    }
  }

  return '';
};

const normalizeRoles = (value) => {
  if (Array.isArray(value)) {
    return value.filter(Boolean);
  }

  if (typeof value === 'string' && value.trim()) {
    return value
      .split(',')
      .map((item) => item.trim())
      .filter(Boolean);
  }

  return [];
};

export const decodeJwtPayload = (token) => {
  try {
    const [, payload] = token.split('.');
    if (!payload) {
      return null;
    }

    return JSON.parse(decodeBase64Url(payload));
  } catch {
    return null;
  }
};

export const getRolesFromToken = (tokenOrPayload) => {
  const payload =
    typeof tokenOrPayload === 'string' ? decodeJwtPayload(tokenOrPayload) : tokenOrPayload;

  if (!payload) {
    return [];
  }

  const roles = ROLE_CLAIM_KEYS.flatMap((key) => normalizeRoles(payload[key]));
  return [...new Set(roles)];
};

export const isTokenExpired = (tokenOrPayload) => {
  const payload =
    typeof tokenOrPayload === 'string' ? decodeJwtPayload(tokenOrPayload) : tokenOrPayload;

  if (!payload?.exp) {
    return false;
  }

  return payload.exp * 1000 <= Date.now();
};

export const buildUserFromToken = (token, fallbackUser = {}) => {
  const payload = decodeJwtPayload(token);
  const roles = getRolesFromToken(payload);

  return {
    ...fallbackUser,
    id: fallbackUser.id || readClaim(payload, ID_CLAIM_KEYS),
    name: fallbackUser.name || readClaim(payload, NAME_CLAIM_KEYS) || 'Authenticated User',
    email: fallbackUser.email || readClaim(payload, EMAIL_CLAIM_KEYS),
    roles: fallbackUser.roles?.length ? fallbackUser.roles : roles,
    claims: payload || {},
  };
};
