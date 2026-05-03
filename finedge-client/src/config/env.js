const parseTimeout = (value, fallback) => {
  const parsedValue = Number(value);

  if (!Number.isFinite(parsedValue) || parsedValue <= 0) {
    return fallback;
  }

  return parsedValue;
};

export const ENV = Object.freeze({
  appName: 'FinEdge Bank',
  apiBaseUrl: process.env.REACT_APP_API_BASE_URL || 'https://localhost:7093/api',
  apiTimeoutMs: parseTimeout(process.env.REACT_APP_API_TIMEOUT_MS, 45000),
});
