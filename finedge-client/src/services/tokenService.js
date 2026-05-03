import { STORAGE_KEYS } from 'constants/storageKeys';

const getStorage = () => {
  if (typeof window === 'undefined') {
    return null;
  }

  return window.localStorage;
};

const readJson = (key) => {
  try {
    const storage = getStorage();
    const value = storage?.getItem(key);
    return value ? JSON.parse(value) : null;
  } catch {
    return null;
  }
};

export const tokenService = {
  getAccessToken() {
    return getStorage()?.getItem(STORAGE_KEYS.accessToken) || '';
  },

  getRefreshToken() {
    return getStorage()?.getItem(STORAGE_KEYS.refreshToken) || '';
  },

  getStoredUser() {
    return readJson(STORAGE_KEYS.user);
  },

  saveSession(session) {
    const storage = getStorage();
    if (!storage) {
      return;
    }

    if (session.accessToken) {
      storage.setItem(STORAGE_KEYS.accessToken, session.accessToken);
    }

    if (session.refreshToken) {
      storage.setItem(STORAGE_KEYS.refreshToken, session.refreshToken);
    }

    if (session.user) {
      storage.setItem(STORAGE_KEYS.user, JSON.stringify(session.user));
    }
  },

  clearSession() {
    const storage = getStorage();
    if (!storage) {
      return;
    }

    storage.removeItem(STORAGE_KEYS.accessToken);
    storage.removeItem(STORAGE_KEYS.refreshToken);
    storage.removeItem(STORAGE_KEYS.user);
  },
};
