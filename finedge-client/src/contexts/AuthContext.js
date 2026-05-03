import { createContext, useEffect, useState } from 'react';

import { registerUnauthorizedHandler } from 'api/apiClient';
import { authService } from 'services/authService';
import { tokenService } from 'services/tokenService';
import { buildUserFromToken, isTokenExpired } from 'utils/jwt';

const defaultState = {
  accessToken: '',
  refreshToken: '',
  user: null,
  roles: [],
  isAuthenticated: false,
  isInitializing: true,
};

export const AuthContext = createContext(undefined);

export function AuthProvider({ children }) {
  const [authState, setAuthState] = useState(defaultState);

  const clearSession = () => {
    tokenService.clearSession();
    setAuthState({
      ...defaultState,
      isInitializing: false,
    });
  };

  const applySession = (session) => {
    const user = session.user || buildUserFromToken(session.accessToken);
    const nextState = {
      accessToken: session.accessToken,
      refreshToken: session.refreshToken || '',
      user,
      roles: user.roles || [],
      isAuthenticated: true,
      isInitializing: false,
    };

    tokenService.saveSession({
      accessToken: nextState.accessToken,
      refreshToken: nextState.refreshToken,
      user: nextState.user,
    });
    setAuthState(nextState);

    return nextState;
  };

  useEffect(() => {
    const accessToken = tokenService.getAccessToken();
    const refreshToken = tokenService.getRefreshToken();
    const storedUser = tokenService.getStoredUser();

    if (accessToken && !isTokenExpired(accessToken)) {
      applySession({
        accessToken,
        refreshToken,
        user: buildUserFromToken(accessToken, storedUser || {}),
      });
      return;
    }

    clearSession();
  }, []);

  useEffect(() => registerUnauthorizedHandler(clearSession), []);

  const login = async (credentials) => {
    const session = await authService.login(credentials);

    if (credentials.role && !session.user?.roles?.includes(credentials.role)) {
      throw new Error('Invalid email or password');
    }

    return applySession(session);
  };

  const logout = async () => {
    clearSession();
  };

  const hasRole = (role) => authState.roles.includes(role);
  const hasAnyRole = (roles = []) => roles.some((role) => authState.roles.includes(role));

  return (
    <AuthContext.Provider
      value={{
        ...authState,
        login,
        logout,
        hasRole,
        hasAnyRole,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}
