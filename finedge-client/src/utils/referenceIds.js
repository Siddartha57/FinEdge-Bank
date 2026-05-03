export const formatReferenceId = (...referenceIds) => {
  const resolvedReference = referenceIds.find((value) => value !== null && value !== undefined && String(value).trim());

  if (resolvedReference === null || resolvedReference === undefined) {
    return '';
  }

  return String(resolvedReference).trim();
};

export const getCustomerDisplayId = (item = {}) =>
  formatReferenceId(
    item.customerRefId,
    item.customerReferenceId,
    item.customerReference,
    item.customerRef,
    item.customer?.customerRefId,
    item.customer?.customerReferenceId,
    item.customer?.customerReference,
    item.customer?.customerRef,
    item.user?.customerRefId,
    item.user?.customerReferenceId
  );

export const getTransactionDisplayId = (item = {}) =>
  formatReferenceId(
    item.transactionRefId,
    item.transactionReferenceId,
    item.transactionReference,
    item.referenceToken,
    item.referenceId,
    item.reference,
    item.transactionId
  );

export const getLoanDisplayId = (item = {}) =>
  formatReferenceId(item.loanRefId, item.loanId);

export const getRepaymentDisplayId = (item = {}) =>
  formatReferenceId(item.repaymentRefId, item.loanRepaymentId);

export const getBeneficiaryDisplayId = (item = {}) =>
  formatReferenceId(item.beneficiaryRefId, item.beneficiaryId);

export const getAuditDisplayId = (item = {}) =>
  formatReferenceId(item.auditRefId, item.auditLogId);

export const getBranchDisplayId = (item = {}) =>
  formatReferenceId(item.branchRefId, item.branchId);

export const getBankDisplayId = (item = {}) =>
  formatReferenceId(item.bankRefId, item.bankId);

export const getLoanTypeDisplayCode = (item = {}) =>
  formatReferenceId(item.loanTypeCode, item.loanTypeId);
