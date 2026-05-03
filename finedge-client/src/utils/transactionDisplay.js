const normalizeText = (value = '') => String(value || '').trim().toLowerCase();

const pickFirstValue = (...values) =>
  values.find((value) => value !== null && value !== undefined && String(value).trim()) || '';

const getTransactionSourceAccount = (transaction = {}) =>
  pickFirstValue(
    transaction.fromAccountNumber,
    transaction.debitAccountNumber,
    transaction.debitAccount,
    transaction.senderAccountNumber,
    transaction.senderAccount,
    transaction.sourceAccountNumber,
    transaction.sourceAccount,
    transaction.fromAccount
  );

const getTransactionDestinationAccount = (transaction = {}) =>
  pickFirstValue(
    transaction.toAccountNumber,
    transaction.creditAccountNumber,
    transaction.creditAccount,
    transaction.receiverAccountNumber,
    transaction.receiverAccount,
    transaction.destinationAccountNumber,
    transaction.destinationAccount,
    transaction.toAccount
  );

const getTransactionBeneficiary = (transaction = {}) =>
  pickFirstValue(
    transaction.beneficiaryName,
    transaction.receiverName,
    transaction.payeeName,
    transaction.counterpartyName,
    transaction.counterPartyName
  );

export const formatTransactionTypeLabel = (value = '') =>
  String(value || '')
    .replace(/([a-z])([A-Z])/g, '$1 $2')
    .replace(/[_-]+/g, ' ')
    .trim() || 'Transaction';

export const getTransactionDirection = (transaction = {}, ownAccountNumbers = new Set()) => {
  const type = normalizeText(transaction.transactionType);
  const fromAccount = getTransactionSourceAccount(transaction);
  const toAccount = getTransactionDestinationAccount(transaction);

  if (type === 'deposit' || type === 'loandisbursement') {
    return 'credit';
  }

  if (
    type === 'loanrepayment' ||
    type === 'withdrawal' ||
    type === 'withdrawalrequest' ||
    type === 'beneficiarytransfer' ||
    type === 'accounttransfer'
  ) {
    return 'debit';
  }

  if (type === 'selftransfer') {
    return 'internal';
  }

  if (toAccount && ownAccountNumbers.has(toAccount) && (!fromAccount || !ownAccountNumbers.has(fromAccount))) {
    return 'credit';
  }

  if (fromAccount && ownAccountNumbers.has(fromAccount) && (!toAccount || !ownAccountNumbers.has(toAccount))) {
    return 'debit';
  }

  return 'neutral';
};

export const getTransactionFlowEntries = (transaction = {}) => {
  const type = normalizeText(transaction.transactionType);
  const fromAccount = getTransactionSourceAccount(transaction);
  const toAccount = getTransactionDestinationAccount(transaction);
  const beneficiary = getTransactionBeneficiary(transaction);

  if (type === 'selftransfer') {
    return [
      { label: 'From', value: fromAccount },
      { label: 'To', value: toAccount },
    ].filter((entry) => entry.value);
  }

  if (type === 'beneficiarytransfer') {
    return [
      { label: 'From', value: fromAccount },
      { label: 'Beneficiary', value: beneficiary || toAccount },
    ].filter((entry) => entry.value);
  }

  if (type === 'accounttransfer') {
    return [
      { label: 'From', value: fromAccount },
      { label: 'To', value: toAccount },
    ].filter((entry) => entry.value);
  }

  if (type === 'deposit' || type === 'loandisbursement') {
    return [{ label: 'Credited To', value: toAccount || fromAccount }].filter((entry) => entry.value);
  }

  if (type === 'loanrepayment' || type === 'withdrawal' || type === 'withdrawalrequest') {
    return [{ label: 'Debited From', value: fromAccount || toAccount }].filter((entry) => entry.value);
  }

  if (fromAccount && toAccount) {
    return [
      { label: 'From', value: fromAccount },
      { label: 'To', value: toAccount },
    ];
  }

  if (beneficiary) {
    return [{ label: 'Beneficiary', value: beneficiary }];
  }

  if (toAccount) {
    return [{ label: 'Account', value: toAccount }];
  }

  if (fromAccount) {
    return [{ label: 'Account', value: fromAccount }];
  }

  return [{ label: 'Account', value: 'N/A' }];
};

export const getTransactionFlowText = (transaction = {}, separator = ' | ') =>
  getTransactionFlowEntries(transaction)
    .map((entry) => `${entry.label}: ${entry.value}`)
    .join(separator);

export const getTransactionPrimarySource = (transaction = {}, fallback = 'N/A') =>
  getTransactionFlowEntries(transaction).find((entry) => entry.label.toLowerCase().includes('from'))?.value ||
  getTransactionSourceAccount(transaction) ||
  getTransactionDestinationAccount(transaction) ||
  fallback;

export const getTransactionPrimaryDestination = (transaction = {}, fallback = 'N/A') => {
  const type = normalizeText(transaction.transactionType);
  const toAccount = getTransactionDestinationAccount(transaction);
  const fromAccount = getTransactionSourceAccount(transaction);
  const beneficiary = getTransactionBeneficiary(transaction);

  if (type === 'beneficiarytransfer') {
    return beneficiary || toAccount || fallback;
  }

  if (type === 'selftransfer' || type === 'accounttransfer') {
    return toAccount || fallback;
  }

  if (type === 'deposit' || type === 'loandisbursement') {
    return toAccount || fromAccount || fallback;
  }

  if (type === 'loanrepayment' || type === 'withdrawal' || type === 'withdrawalrequest') {
    return toAccount || beneficiary || 'Bank settlement';
  }

  return toAccount || beneficiary || fallback;
};
