export const isClosedAccount = (account = {}) =>
  Boolean(account?.closeRequestedDate) && !account?.isCloseRequested && !account?.isActive;

export const isVisibleAccount = (account = {}) => !isClosedAccount(account);

export const filterVisibleAccounts = (accounts = []) => accounts.filter(isVisibleAccount);
