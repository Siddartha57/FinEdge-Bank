import { useEffect, useMemo, useState } from 'react';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';

import PasswordField from 'components/common/PasswordField';
import AppShellLayout from 'layouts/AppShellLayout';
import { customerAccountService } from 'services/customerAccountService';
import { customerBeneficiaryService } from 'services/customerBeneficiaryService';
import { customerTransactionService } from 'services/customerTransactionService';
import { filterVisibleAccounts } from 'utils/accountVisibility';
import { formatCurrency, formatNumber } from 'utils/formatters';
import {
  getFirstValidationError,
  validateAccountTransferForm,
  validateBeneficiaryTransferForm,
  validateSelfTransferForm,
  validateWithdrawalRequestForm,
} from 'utils/formValidation';
import { getTransactionDisplayId } from 'utils/referenceIds';
import {
  formatTransactionTypeLabel,
  getTransactionFlowEntries,
  getTransactionPrimaryDestination,
  getTransactionPrimarySource,
} from 'utils/transactionDisplay';

const TAB_CONFIG = {
  transfer: { key: 'transfer', label: 'Transfers' },
  withdrawal: { key: 'withdrawal', label: 'Withdrawal Requests' },
  history: { key: 'history', label: 'Transaction History' },
};

const TRANSFER_TYPE_CONFIG = {
  self: {
    key: 'self',
    label: 'Between My Accounts',
    note: 'Move money instantly between your FinEdge accounts.',
    icon: 'bi-arrow-left-right',
    accentClassName: 'bg-primary-subtle text-primary',
    buttonClassName: 'btn btn-primary',
    helperTitle: 'Internal transfer',
    helperText: 'Ideal for shifting balance between salary, savings, and other linked accounts.',
  },
  account: {
    key: 'account',
    label: 'Bank Account Transfer',
    note: 'Send money using account, branch, bank, and IFSC details.',
    icon: 'bi-bank2',
    accentClassName: 'bg-success-subtle text-success',
    buttonClassName: 'btn btn-success',
    helperTitle: 'Manual beneficiary-free transfer',
    helperText: 'Use this for one-time transfers when the receiver is not saved yet.',
  },
  beneficiary: {
    key: 'beneficiary',
    label: 'Saved Beneficiary',
    note: 'Transfer to one of your approved saved beneficiaries.',
    icon: 'bi-person-check',
    accentClassName: 'bg-info-subtle text-info',
    buttonClassName: 'btn btn-info text-white',
    helperTitle: 'Fastest repeat transfer',
    helperText: 'Best for frequent payments where beneficiary and bank details are already verified.',
  },
};

const DEFAULT_PAGE_SIZE = 5;
const LOGO_SRC = '/assets/branding/finedge-logo.png';

const INITIAL_WITHDRAWAL_FORM = { accountId: '', amount: '', password: '' };
const INITIAL_SELF_TRANSFER_FORM = {
  fromAccountId: '',
  toAccountId: '',
  amount: '',
  remarks: 'self transfer',
  password: '',
};
const INITIAL_ACCOUNT_TRANSFER_FORM = {
  fromAccountId: '',
  receiverAccountNumber: '',
  receiverName: '',
  bankName: 'FinEdge',
  branchName: 'Main Branch',
  ifscCode: '',
  amount: '',
  remarks: 'account transfer',
  password: '',
};
const INITIAL_BENEFICIARY_TRANSFER_FORM = {
  fromAccountId: '',
  beneficiaryId: '',
  amount: '',
  remarks: 'Beneficiary Transfer',
  password: '',
};

const createPagedState = () => ({
  isLoading: true,
  errorMessage: '',
  items: [],
  page: 1,
  pageSize: DEFAULT_PAGE_SIZE,
  totalCount: 0,
  totalPages: 1,
  hasPreviousPage: false,
  hasNextPage: false,
});

const formatDateTime = (value, fallback = 'N/A') => {
  if (!value) return fallback;

  return new Intl.DateTimeFormat('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(new Date(value));
};

const formatPdfCurrency = (value) => {
  const numericValue = Number(value || 0);

  return `INR ${numericValue.toLocaleString('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
};

const loadImageAsDataUrl = async (src) => {
  const response = await fetch(src);
  const blob = await response.blob();

  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => resolve(reader.result);
    reader.onerror = reject;
    reader.readAsDataURL(blob);
  });
};

const getStatusBadgeClass = (status = '') => {
  const normalizedStatus = String(status || '').toLowerCase();

  if (normalizedStatus.includes('completed') || normalizedStatus.includes('active')) {
    return 'text-success bg-success-subtle';
  }
  if (normalizedStatus.includes('pending')) {
    return 'text-warning bg-warning-subtle';
  }
  if (
    normalizedStatus.includes('expired') ||
    normalizedStatus.includes('failed') ||
    normalizedStatus.includes('rejected')
  ) {
    return 'text-danger bg-danger-subtle';
  }

  return 'text-primary bg-primary-subtle';
};

const PaginationControls = ({
  page,
  totalPages,
  hasPreviousPage,
  hasNextPage,
  onPrevious,
  onNext,
}) => (
  <div className="d-flex flex-column flex-md-row align-items-md-center justify-content-between gap-3 pt-4">
    <div className="text-secondary fs-5">
      Page {page} of {totalPages}
    </div>
    <div className="btn-group" role="group">
      <button type="button" className="btn btn-outline-secondary" onClick={onPrevious} disabled={!hasPreviousPage}>
        Previous
      </button>
      <button type="button" className="btn btn-outline-secondary" disabled>
        {page}
      </button>
      <button type="button" className="btn btn-outline-secondary" onClick={onNext} disabled={!hasNextPage}>
        Next
      </button>
    </div>
  </div>
);

const TransferTypeCard = ({ item, isActive, onSelect }) => (
  <button
    type="button"
    className={`transfer-type-card h-100 w-100 ${isActive ? 'is-active' : ''}`}
    onClick={onSelect}
  >
    <div className="d-flex align-items-start gap-3">
      <div className={`transfer-type-icon ${item.accentClassName}`}>
        <i className={`bi ${item.icon} fs-4`} aria-hidden="true" />
      </div>
      <div>
        <div className="fw-bold text-dark">{item.label}</div>
        <div className="small text-secondary mt-1">{item.note}</div>
      </div>
    </div>
  </button>
);

const TransferReceipt = ({ transaction }) => {
  if (!transaction) return null;
  const transactionDisplayId = getTransactionDisplayId(transaction);
  const routingEntries = getTransactionFlowEntries(transaction);

  return (
    <section className="card border-0 rounded-4 overflow-hidden">
      <div className="card-body p-4 p-lg-5">
        <div className="d-flex flex-column flex-lg-row align-items-lg-center justify-content-between gap-3 mb-4">
          <div>
            <div className="text-uppercase fw-semibold small text-info mb-2">Transfer Posted</div>
            <h2 className="h4 fw-bold text-dark mb-1">Latest Transfer Receipt</h2>
            <p className="mb-0 text-secondary">Keep this reference handy for support and reconciliation.</p>
          </div>
          <div className="text-lg-end">
            <div className="small text-secondary">Reference</div>
            <div className="fw-semibold text-dark">{transactionDisplayId || 'Not available'}</div>
          </div>
        </div>

        <div className="row g-3">
          <div className="col-12 col-md-6 col-xl-3">
            <div className="border rounded-4 bg-body-tertiary p-3 h-100">
              <div className="small text-secondary mb-1">Transfer Type</div>
              <div className="fw-semibold text-dark">{formatTransactionTypeLabel(transaction.transactionType)}</div>
            </div>
          </div>
          <div className="col-12 col-md-6 col-xl-3">
            <div className="border rounded-4 bg-body-tertiary p-3 h-100">
              <div className="small text-secondary mb-1">Amount</div>
              <div className="fw-semibold text-dark">{formatCurrency(transaction.amount)}</div>
            </div>
          </div>
          <div className="col-12 col-md-6 col-xl-3">
            <div className="border rounded-4 bg-body-tertiary p-3 h-100">
              <div className="small text-secondary mb-1">Status</div>
              <div className="fw-semibold text-dark">{transaction.status}</div>
            </div>
          </div>
          <div className="col-12 col-md-6 col-xl-3">
            <div className="border rounded-4 bg-body-tertiary p-3 h-100">
              <div className="small text-secondary mb-1">Processed At</div>
              <div className="fw-semibold text-dark">{formatDateTime(transaction.transactionDate)}</div>
            </div>
          </div>
          <div className="col-12 col-md-6">
            <div className="border rounded-4 bg-body-tertiary p-3 h-100">
              <div className="small text-secondary mb-1">Debit Account</div>
              <div className="fw-semibold text-dark">{getTransactionPrimarySource(transaction)}</div>
            </div>
          </div>
          <div className="col-12 col-md-6">
            <div className="border rounded-4 bg-body-tertiary p-3 h-100">
              <div className="small text-secondary mb-1">Credit Destination</div>
              <div className="fw-semibold text-dark">{getTransactionPrimaryDestination(transaction)}</div>
            </div>
          </div>
          <div className="col-12">
            <div className="border rounded-4 bg-body-tertiary p-3 h-100">
              <div className="small text-secondary mb-2">Transfer Route</div>
              <div className="d-flex flex-column gap-2">
                {routingEntries.map((entry) => (
                  <div key={`${transaction.transactionId}-${entry.label}`} className="d-flex justify-content-between gap-3">
                    <span className="text-secondary">{entry.label}</span>
                    <span className="fw-semibold text-dark text-end">{entry.value}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};

const TransactionReceiptModal = ({ transaction, isOpen, onClose, onDownload }) => {
  if (!isOpen || !transaction) {
    return null;
  }

  const flowEntries = getTransactionFlowEntries(transaction);

  return (
    <div
      className="modal fade show d-block"
      tabIndex="-1"
      role="dialog"
      aria-modal="true"
      style={{ backgroundColor: 'rgba(12, 23, 43, 0.55)' }}
    >
      <div className="modal-dialog modal-xl modal-dialog-centered modal-dialog-scrollable">
        <div className="modal-content rounded-4 border-0 shadow-lg overflow-hidden">
          <div className="modal-header border-0 bg-body-tertiary px-4 px-lg-5 py-4 transaction-receipt-modal__header">
            <div>
              <div className="small text-uppercase fw-semibold text-primary mb-2">Transaction Receipt</div>
              <h2 className="modal-title h3 fw-bold text-dark mb-1">FinEdge payment advice</h2>
              <p className="mb-0 text-secondary">
                {formatTransactionTypeLabel(transaction.transactionType)} • {getTransactionDisplayId(transaction) || 'Reference pending'}
              </p>
            </div>
            <div className="transaction-receipt-modal__actions">
              <button
                type="button"
                className="btn btn-outline-primary rounded-pill px-4 transaction-receipt-modal__download"
                onClick={onDownload}
              >
                <i className="bi bi-download me-2" />
                Download PDF
              </button>
              <button
                type="button"
                className="btn-close transaction-receipt-modal__close"
                aria-label="Close"
                onClick={onClose}
              />
            </div>
          </div>

          <div className="modal-body p-4 p-lg-5 bg-white">
            <div className="transaction-receipt-card rounded-4 overflow-hidden">
              <div className="transaction-receipt-card__header p-4 p-lg-5">
                <div className="d-flex flex-column flex-lg-row align-items-lg-center justify-content-between gap-4">
                  <div className="d-flex align-items-center gap-3">
                    <div className="transaction-receipt-card__logo bg-white rounded-4 p-3">
                      <img src={LOGO_SRC} alt="FinEdge Bank" style={{ width: '140px', maxWidth: '100%' }} />
                    </div>
                    <div className="text-white">
                      <div className="small text-uppercase fw-semibold text-white-50 mb-2">FinEdge Bank</div>
                      <div className="h4 fw-bold mb-1">Customer transaction receipt</div>
                      <div className="text-white-50">Generated on {formatDateTime(new Date())}</div>
                    </div>
                  </div>
                  <div className="text-lg-end text-white">
                    <div className="small text-uppercase text-white-50 mb-2">Transaction Status</div>
                    <div className="h3 fw-bold mb-1">{transaction.status}</div>
                    <div className="text-white-50">{formatDateTime(transaction.transactionDate)}</div>
                  </div>
                </div>
              </div>

              <div className="p-4 p-lg-5">
                <div className="row g-3 mb-4">
                  <div className="col-12 col-md-6 col-xl-3">
                    <div className="transaction-receipt-card__metric h-100 rounded-4 p-3">
                      <div className="small text-secondary mb-1">Reference Number</div>
                      <div className="fw-semibold text-dark">{getTransactionDisplayId(transaction) || 'Not available'}</div>
                    </div>
                  </div>
                  <div className="col-12 col-md-6 col-xl-3">
                    <div className="transaction-receipt-card__metric h-100 rounded-4 p-3">
                      <div className="small text-secondary mb-1">Transaction Type</div>
                      <div className="fw-semibold text-dark">{formatTransactionTypeLabel(transaction.transactionType)}</div>
                    </div>
                  </div>
                  <div className="col-12 col-md-6 col-xl-3">
                    <div className="transaction-receipt-card__metric h-100 rounded-4 p-3">
                      <div className="small text-secondary mb-1">Amount</div>
                      <div className="fw-bold text-dark fs-4">{formatCurrency(transaction.amount)}</div>
                    </div>
                  </div>
                  <div className="col-12 col-md-6 col-xl-3">
                    <div className="transaction-receipt-card__metric h-100 rounded-4 p-3">
                      <div className="small text-secondary mb-1">Remarks</div>
                      <div className="fw-semibold text-dark">{transaction.remarks || 'No remarks'}</div>
                    </div>
                  </div>
                </div>

                <div className="row g-4">
                  <div className="col-12 col-xl-7">
                    <div className="border rounded-4 p-4 h-100">
                      <div className="small text-uppercase fw-semibold text-primary mb-3">Routing Details</div>
                      <div className="d-grid gap-3">
                        {flowEntries.map((entry) => (
                          <div key={`${transaction.transactionId}-${entry.label}`} className="d-flex justify-content-between gap-3 border-bottom pb-3">
                            <span className="text-secondary">{entry.label}</span>
                            <span className="fw-semibold text-dark text-end">{entry.value}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                  <div className="col-12 col-xl-5">
                    <div className="transaction-receipt-card__summary rounded-4 p-4 h-100">
                      <div className="small text-uppercase fw-semibold text-primary mb-3">Settlement Summary</div>
                      <div className="d-grid gap-3">
                        <div>
                          <div className="small text-secondary mb-1">Debit Account</div>
                          <div className="fw-semibold text-dark">{getTransactionPrimarySource(transaction)}</div>
                        </div>
                        <div>
                          <div className="small text-secondary mb-1">Credit Destination</div>
                          <div className="fw-semibold text-dark">{getTransactionPrimaryDestination(transaction)}</div>
                        </div>
                        <div>
                          <div className="small text-secondary mb-1">Posted At</div>
                          <div className="fw-semibold text-dark">{formatDateTime(transaction.transactionDate)}</div>
                        </div>
                        <div>
                          <div className="small text-secondary mb-1">Status</div>
                          <span className={`badge rounded-pill px-3 py-2 ${getStatusBadgeClass(transaction.status)}`}>
                            {transaction.status}
                          </span>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

function CustomerTransactionsPage() {
  const [activeTab, setActiveTab] = useState(TAB_CONFIG.transfer.key);
  const [activeTransferType, setActiveTransferType] = useState(TRANSFER_TYPE_CONFIG.self.key);
  const [flashMessage, setFlashMessage] = useState({ type: '', text: '' });
  const [accountsState, setAccountsState] = useState({ isLoading: true, errorMessage: '', items: [] });
  const [withdrawalRequestsState, setWithdrawalRequestsState] = useState(createPagedState);
  const [historyState, setHistoryState] = useState(createPagedState);
  const [beneficiariesState, setBeneficiariesState] = useState({
    isLoading: true,
    errorMessage: '',
    items: [],
  });
  const [withdrawalForm, setWithdrawalForm] = useState(INITIAL_WITHDRAWAL_FORM);
  const [withdrawalErrors, setWithdrawalErrors] = useState({});
  const [withdrawalTouched, setWithdrawalTouched] = useState({});
  const [withdrawalActionState, setWithdrawalActionState] = useState({
    isSubmitting: false,
    errorMessage: '',
    successMessage: '',
    request: null,
  });
  const [selfTransferForm, setSelfTransferForm] = useState(INITIAL_SELF_TRANSFER_FORM);
  const [selfTransferErrors, setSelfTransferErrors] = useState({});
  const [selfTransferTouched, setSelfTransferTouched] = useState({});
  const [selfTransferState, setSelfTransferState] = useState({
    isSubmitting: false,
    errorMessage: '',
    successMessage: '',
    transaction: null,
  });
  const [accountTransferForm, setAccountTransferForm] = useState(INITIAL_ACCOUNT_TRANSFER_FORM);
  const [accountTransferErrors, setAccountTransferErrors] = useState({});
  const [accountTransferTouched, setAccountTransferTouched] = useState({});
  const [accountTransferState, setAccountTransferState] = useState({
    isSubmitting: false,
    errorMessage: '',
    successMessage: '',
    transaction: null,
  });
  const [beneficiaryTransferForm, setBeneficiaryTransferForm] = useState(INITIAL_BENEFICIARY_TRANSFER_FORM);
  const [beneficiaryTransferErrors, setBeneficiaryTransferErrors] = useState({});
  const [beneficiaryTransferTouched, setBeneficiaryTransferTouched] = useState({});
  const [beneficiaryTransferState, setBeneficiaryTransferState] = useState({
    isSubmitting: false,
    errorMessage: '',
    successMessage: '',
    transaction: null,
  });
  const [transactionReceiptState, setTransactionReceiptState] = useState({
    isOpen: false,
    transaction: null,
  });

  useEffect(() => {
    let isMounted = true;

    const loadAccounts = async () => {
      setAccountsState({ isLoading: true, errorMessage: '', items: [] });

      try {
        const response = await customerAccountService.getMyAccounts({ page: 1, pageSize: 100 });
        if (!isMounted) return;
        setAccountsState({ isLoading: false, errorMessage: '', items: filterVisibleAccounts(response.items || []) });
      } catch (error) {
        if (!isMounted) return;
        setAccountsState({
          isLoading: false,
          errorMessage: error.message || 'Unable to load your accounts.',
          items: [],
        });
      }
    };

    loadAccounts();
    return () => {
      isMounted = false;
    };
  }, []);

  useEffect(() => {
    let isMounted = true;

    const loadBeneficiaries = async () => {
      setBeneficiariesState({
        isLoading: true,
        errorMessage: '',
        items: [],
      });

      try {
        const response = await customerBeneficiaryService.getMyBeneficiaries({
          page: 1,
          pageSize: 100,
        });

        if (!isMounted) {
          return;
        }

        setBeneficiariesState({
          isLoading: false,
          errorMessage: '',
          items: response.items || [],
        });
      } catch (error) {
        if (!isMounted) {
          return;
        }

        setBeneficiariesState({
          isLoading: false,
          errorMessage: error.message || 'Unable to load beneficiaries.',
          items: [],
        });
      }
    };

    loadBeneficiaries();

    return () => {
      isMounted = false;
    };
  }, []);

  useEffect(() => {
    let isMounted = true;

    const loadWithdrawalRequests = async () => {
      setWithdrawalRequestsState((current) => ({ ...current, isLoading: true, errorMessage: '' }));

      try {
        const response = await customerTransactionService.getMyWithdrawalRequests({
          page: withdrawalRequestsState.page,
          pageSize: withdrawalRequestsState.pageSize,
        });
        if (!isMounted) return;
        setWithdrawalRequestsState((current) => ({
          ...current,
          isLoading: false,
          errorMessage: '',
          items: response.items || [],
          page: response.page || current.page,
          pageSize: response.pageSize || current.pageSize,
          totalCount: response.totalCount || 0,
          totalPages: response.totalPages || 1,
          hasPreviousPage: Boolean(response.hasPreviousPage),
          hasNextPage: Boolean(response.hasNextPage),
        }));
      } catch (error) {
        if (!isMounted) return;
        setWithdrawalRequestsState((current) => ({
          ...current,
          isLoading: false,
          errorMessage: error.message || 'Unable to load withdrawal requests.',
        }));
      }
    };

    loadWithdrawalRequests();
    return () => {
      isMounted = false;
    };
  }, [withdrawalRequestsState.page, withdrawalRequestsState.pageSize]);

  useEffect(() => {
    let isMounted = true;

    const loadHistory = async () => {
      setHistoryState((current) => ({ ...current, isLoading: true, errorMessage: '' }));

      try {
        const response = await customerTransactionService.getTransactionHistory({
          page: historyState.page,
          pageSize: historyState.pageSize,
        });
        if (!isMounted) return;
        setHistoryState((current) => ({
          ...current,
          isLoading: false,
          errorMessage: '',
          items: response.items || [],
          page: response.page || current.page,
          pageSize: response.pageSize || current.pageSize,
          totalCount: response.totalCount || 0,
          totalPages: response.totalPages || 1,
          hasPreviousPage: Boolean(response.hasPreviousPage),
          hasNextPage: Boolean(response.hasNextPage),
        }));
      } catch (error) {
        if (!isMounted) return;
        setHistoryState((current) => ({
          ...current,
          isLoading: false,
          errorMessage: error.message || 'Unable to load transaction history.',
        }));
      }
    };

    loadHistory();
    return () => {
      isMounted = false;
    };
  }, [historyState.page, historyState.pageSize]);

  useEffect(() => {
    if (!flashMessage.text) return undefined;
    const timeoutId = window.setTimeout(() => setFlashMessage({ type: '', text: '' }), 4000);
    return () => window.clearTimeout(timeoutId);
  }, [flashMessage]);

  const activeAccounts = useMemo(
    () => accountsState.items.filter((account) => account.isActive && !account.isCloseRequested),
    [accountsState.items]
  );

  const overviewCards = useMemo(() => {
    const totalAvailableBalance = activeAccounts.reduce(
      (sum, account) => sum + Number(account.availableBalance || 0),
      0
    );

    return [
      {
        label: 'Active Accounts',
        value: formatNumber(activeAccounts.length),
        note: 'Accounts ready for payments and transfers',
      },
      {
        label: 'Available Balance',
        value: formatCurrency(totalAvailableBalance),
        note: 'Combined available balance across active accounts',
      },
      {
        label: 'Withdrawal Requests',
        value: formatNumber(withdrawalRequestsState.totalCount),
        note: 'All recent withdrawal tokens and request statuses',
      },
      {
        label: 'Transactions Logged',
        value: formatNumber(historyState.totalCount),
        note: 'Entries visible in transaction history',
      },
    ];
  }, [activeAccounts, historyState.totalCount, withdrawalRequestsState.totalCount]);

  const selectedSelfTransferFromAccount = useMemo(
    () =>
      activeAccounts.find((account) => String(account.accountId) === String(selfTransferForm.fromAccountId)) || null,
    [activeAccounts, selfTransferForm.fromAccountId]
  );
  const selectedSelfTransferToAccount = useMemo(
    () =>
      activeAccounts.find((account) => String(account.accountId) === String(selfTransferForm.toAccountId)) || null,
    [activeAccounts, selfTransferForm.toAccountId]
  );
  const selectedAccountTransferFromAccount = useMemo(
    () =>
      activeAccounts.find((account) => String(account.accountId) === String(accountTransferForm.fromAccountId)) || null,
    [activeAccounts, accountTransferForm.fromAccountId]
  );
  const selectedBeneficiaryTransferFromAccount = useMemo(
    () =>
      activeAccounts.find((account) => String(account.accountId) === String(beneficiaryTransferForm.fromAccountId)) || null,
    [activeAccounts, beneficiaryTransferForm.fromAccountId]
  );
  const selectedBeneficiary = useMemo(
    () =>
      beneficiariesState.items.find(
        (beneficiary) => String(beneficiary.beneficiaryId) === String(beneficiaryTransferForm.beneficiaryId)
      ) || null,
    [beneficiariesState.items, beneficiaryTransferForm.beneficiaryId]
  );

  const activeTransferDetails = useMemo(() => {
    if (activeTransferType === TRANSFER_TYPE_CONFIG.account.key) {
      return {
        config: TRANSFER_TYPE_CONFIG.account,
        form: accountTransferForm,
        state: accountTransferState,
        sourceValue: selectedAccountTransferFromAccount
          ? `${selectedAccountTransferFromAccount.accountNumber} | ${formatCurrency(selectedAccountTransferFromAccount.availableBalance)}`
          : 'Select the source account',
        destinationValue:
          accountTransferForm.receiverAccountNumber.trim() || accountTransferForm.receiverName.trim()
            ? `${accountTransferForm.receiverName || 'Receiver'}${
                accountTransferForm.receiverAccountNumber ? ` | ${accountTransferForm.receiverAccountNumber}` : ''
              }`
            : 'Receiver account pending',
        settlementValue: accountTransferForm.ifscCode.trim()
          ? `${accountTransferForm.bankName || 'Bank'} | ${accountTransferForm.ifscCode}`
          : 'Enter bank and IFSC details',
      };
    }

    if (activeTransferType === TRANSFER_TYPE_CONFIG.beneficiary.key) {
      return {
        config: TRANSFER_TYPE_CONFIG.beneficiary,
        form: beneficiaryTransferForm,
        state: beneficiaryTransferState,
        sourceValue: selectedBeneficiaryTransferFromAccount
          ? `${selectedBeneficiaryTransferFromAccount.accountNumber} | ${formatCurrency(selectedBeneficiaryTransferFromAccount.availableBalance)}`
          : 'Select the source account',
        destinationValue: selectedBeneficiary
          ? `${selectedBeneficiary.beneficiaryName} | ${selectedBeneficiary.accountNumber}`
          : 'Select a saved beneficiary',
        settlementValue: selectedBeneficiary
          ? `${selectedBeneficiary.bankName} | ${selectedBeneficiary.ifscCode}`
          : 'Beneficiary bank details will appear here',
      };
    }

    return {
      config: TRANSFER_TYPE_CONFIG.self,
      form: selfTransferForm,
      state: selfTransferState,
      sourceValue: selectedSelfTransferFromAccount
        ? `${selectedSelfTransferFromAccount.accountNumber} | ${formatCurrency(selectedSelfTransferFromAccount.availableBalance)}`
        : 'Select the source account',
      destinationValue: selectedSelfTransferToAccount
        ? `${selectedSelfTransferToAccount.accountNumber} | ${formatCurrency(selectedSelfTransferToAccount.availableBalance)}`
        : 'Select the destination account',
      settlementValue: 'Instant internal transfer within FinEdge Bank',
    };
  }, [
    accountTransferForm,
    accountTransferState,
    activeTransferType,
    beneficiaryTransferForm,
    beneficiaryTransferState,
    selectedAccountTransferFromAccount,
    selectedBeneficiary,
    selectedBeneficiaryTransferFromAccount,
    selectedSelfTransferFromAccount,
    selectedSelfTransferToAccount,
    selfTransferForm,
    selfTransferState,
  ]);

  const latestTransferReceipt =
    beneficiaryTransferState.transaction || accountTransferState.transaction || selfTransferState.transaction;

  const handleWithdrawalFormChange = (field, value) => {
    const nextForm = {
      ...withdrawalForm,
      [field]: value,
    };

    setWithdrawalForm(nextForm);
    setWithdrawalErrors(validateWithdrawalRequestForm(nextForm));
    setWithdrawalActionState((current) => ({
      ...current,
      errorMessage: '',
      successMessage: '',
    }));
  };

  const handleWithdrawalFormBlur = (field) => {
    setWithdrawalTouched((current) => ({
      ...current,
      [field]: true,
    }));
    setWithdrawalErrors(validateWithdrawalRequestForm(withdrawalForm));
  };

  const handleSelfTransferFormChange = (field, value) => {
    const nextForm = {
      ...selfTransferForm,
      [field]: value,
    };

    setSelfTransferForm(nextForm);
    setSelfTransferErrors(validateSelfTransferForm(nextForm));
    setSelfTransferState((current) => ({
      ...current,
      errorMessage: '',
      successMessage: '',
    }));
  };

  const handleSelfTransferFormBlur = (field) => {
    setSelfTransferTouched((current) => ({
      ...current,
      [field]: true,
    }));
    setSelfTransferErrors(validateSelfTransferForm(selfTransferForm));
  };

  const handleAccountTransferFormChange = (field, value) => {
    const nextForm = {
      ...accountTransferForm,
      [field]: value,
    };

    setAccountTransferForm(nextForm);
    setAccountTransferErrors(validateAccountTransferForm(nextForm));
    setAccountTransferState((current) => ({
      ...current,
      errorMessage: '',
      successMessage: '',
    }));
  };

  const handleAccountTransferFormBlur = (field) => {
    setAccountTransferTouched((current) => ({
      ...current,
      [field]: true,
    }));
    setAccountTransferErrors(validateAccountTransferForm(accountTransferForm));
  };

  const handleBeneficiaryTransferFormChange = (field, value) => {
    const nextForm = {
      ...beneficiaryTransferForm,
      [field]: value,
    };

    setBeneficiaryTransferForm(nextForm);
    setBeneficiaryTransferErrors(validateBeneficiaryTransferForm(nextForm));
    setBeneficiaryTransferState((current) => ({
      ...current,
      errorMessage: '',
      successMessage: '',
    }));
  };

  const handleBeneficiaryTransferFormBlur = (field) => {
    setBeneficiaryTransferTouched((current) => ({
      ...current,
      [field]: true,
    }));
    setBeneficiaryTransferErrors(validateBeneficiaryTransferForm(beneficiaryTransferForm));
  };

  const refreshTransactionFeeds = async () => {
    try {
      const [withdrawalResponse, historyResponse, accountsResponse, beneficiaryResponse] = await Promise.all([
        customerTransactionService.getMyWithdrawalRequests({
          page: withdrawalRequestsState.page,
          pageSize: withdrawalRequestsState.pageSize,
        }),
        customerTransactionService.getTransactionHistory({
          page: historyState.page,
          pageSize: historyState.pageSize,
        }),
        customerAccountService.getMyAccounts({ page: 1, pageSize: 100 }),
        customerBeneficiaryService.getMyBeneficiaries({ page: 1, pageSize: 100 }),
      ]);

      setWithdrawalRequestsState((current) => ({
        ...current,
        isLoading: false,
        errorMessage: '',
        items: withdrawalResponse.items || [],
        page: withdrawalResponse.page || current.page,
        pageSize: withdrawalResponse.pageSize || current.pageSize,
        totalCount: withdrawalResponse.totalCount || 0,
        totalPages: withdrawalResponse.totalPages || 1,
        hasPreviousPage: Boolean(withdrawalResponse.hasPreviousPage),
        hasNextPage: Boolean(withdrawalResponse.hasNextPage),
      }));

      setHistoryState((current) => ({
        ...current,
        isLoading: false,
        errorMessage: '',
        items: historyResponse.items || [],
        page: historyResponse.page || current.page,
        pageSize: historyResponse.pageSize || current.pageSize,
        totalCount: historyResponse.totalCount || 0,
        totalPages: historyResponse.totalPages || 1,
        hasPreviousPage: Boolean(historyResponse.hasPreviousPage),
        hasNextPage: Boolean(historyResponse.hasNextPage),
      }));

      setAccountsState({ isLoading: false, errorMessage: '', items: filterVisibleAccounts(accountsResponse.items || []) });
      setBeneficiariesState({
        isLoading: false,
        errorMessage: '',
        items: beneficiaryResponse.items || [],
      });
    } catch {
      // Keep current data if refresh fails.
    }
  };

  const submitWithCommonValidation = async ({
    payload,
    validationErrors,
    setState,
    setErrors,
    setTouched,
    serviceCall,
    successText,
    resetForm,
    storeResultKey,
  }) => {
    if (Object.keys(validationErrors).length) {
      setErrors(validationErrors);
      setTouched(
        Object.keys(validationErrors).reduce(
          (accumulator, field) => ({ ...accumulator, [field]: true }),
          {}
        )
      );
      setState((current) => ({
        ...current,
        errorMessage: getFirstValidationError(validationErrors),
      }));
      return;
    }

    setState((current) => ({
      ...current,
      isSubmitting: true,
      errorMessage: '',
      successMessage: '',
    }));

    try {
      const response = await serviceCall(payload);
      setState({
        isSubmitting: false,
        errorMessage: '',
        successMessage: successText,
        [storeResultKey]: response,
      });
      setErrors({});
      setTouched({});
      resetForm();
      setFlashMessage({ type: 'success', text: successText });
      await refreshTransactionFeeds();
    } catch (error) {
      const errorText = error.message || 'The action failed and was rolled back securely.';
      setState((current) => ({
        ...current,
        isSubmitting: false,
        errorMessage: errorText,
        successMessage: '',
      }));
      setFlashMessage({ type: 'danger', text: errorText });
    }
  };

  const openTransactionReceipt = (transaction) => {
    setTransactionReceiptState({
      isOpen: true,
      transaction,
    });
  };

  const closeTransactionReceipt = () => {
    setTransactionReceiptState({
      isOpen: false,
      transaction: null,
    });
  };

  const visibleWithdrawalErrors = Object.fromEntries(
    Object.entries(withdrawalErrors).map(([field, value]) => [field, withdrawalTouched[field] ? value : ''])
  );
  const visibleSelfTransferErrors = Object.fromEntries(
    Object.entries(selfTransferErrors).map(([field, value]) => [field, selfTransferTouched[field] ? value : ''])
  );
  const visibleAccountTransferErrors = Object.fromEntries(
    Object.entries(accountTransferErrors).map(([field, value]) => [field, accountTransferTouched[field] ? value : ''])
  );
  const visibleBeneficiaryTransferErrors = Object.fromEntries(
    Object.entries(beneficiaryTransferErrors).map(([field, value]) => [field, beneficiaryTransferTouched[field] ? value : ''])
  );

  const handleDownloadTransactionReceipt = async () => {
    if (!transactionReceiptState.transaction) {
      return;
    }

    const transaction = transactionReceiptState.transaction;
    const logoDataUrl = await loadImageAsDataUrl(LOGO_SRC);
    const doc = new jsPDF();

    doc.setFillColor(15, 34, 74);
    doc.rect(0, 0, 210, 30, 'F');
    doc.addImage(logoDataUrl, 'PNG', 14, 7, 44, 14);
    doc.setTextColor(255, 255, 255);
    doc.setFontSize(18);
    doc.text('Transaction Receipt', 140, 14, { align: 'center' });
    doc.setFontSize(9);
    doc.text(`Generated ${formatDateTime(new Date())}`, 140, 21, { align: 'center' });
    doc.text(`Reference ${getTransactionDisplayId(transaction) || 'Not available'}`, 140, 26, {
      align: 'center',
    });

    doc.setTextColor(22, 28, 45);

    autoTable(doc, {
      startY: 40,
      head: [['Field', 'Value', 'Field', 'Value']],
      body: [
        ['Type', formatTransactionTypeLabel(transaction.transactionType), 'Status', transaction.status || 'N/A'],
        ['Amount', formatPdfCurrency(transaction.amount), 'Posted At', formatDateTime(transaction.transactionDate)],
        ['Debit Account', getTransactionPrimarySource(transaction), 'Credit Destination', getTransactionPrimaryDestination(transaction)],
        ['Remarks', transaction.remarks || 'No remarks', 'Reference', getTransactionDisplayId(transaction) || 'Not available'],
      ],
      theme: 'grid',
      styles: { fontSize: 9, cellPadding: 4, overflow: 'linebreak' },
      headStyles: { fillColor: [18, 113, 166] },
    });

    autoTable(doc, {
      startY: doc.lastAutoTable.finalY + 8,
      head: [['Routing Label', 'Value']],
      body: getTransactionFlowEntries(transaction).map((entry) => [entry.label, entry.value]),
      theme: 'striped',
      styles: { fontSize: 9, cellPadding: 4, overflow: 'linebreak' },
      headStyles: { fillColor: [15, 34, 74] },
    });

    doc.setFontSize(8);
    doc.setTextColor(107, 114, 128);
    doc.text('FinEdge Bank | Customer copy', 14, 288);
    doc.text('This is a system generated receipt.', 196, 288, { align: 'right' });
    doc.save(`${getTransactionDisplayId(transaction) || 'transaction-receipt'}.pdf`);
  };

  return (
    <AppShellLayout>
      <div className="d-flex flex-column gap-4">
        <section className="bg-white rounded-4 shadow-sm border p-4 p-lg-5">
          <h1 className="fw-bold mb-2 text-dark">Payments & Transactions</h1>
          <p className="mb-0 text-secondary fs-5">
            Create withdrawal tokens, move money between your accounts, transfer funds, and review transaction history.
          </p>
        </section>

        {flashMessage.text ? (
          <div className={`alert alert-${flashMessage.type} rounded-4 border-0 mb-0`}>
            {flashMessage.text}
          </div>
        ) : null}

        {accountsState.errorMessage ? (
          <div className="alert alert-danger rounded-4 border-0 mb-0">{accountsState.errorMessage}</div>
        ) : null}

        <section className="row g-4">
          {overviewCards.map((item) => (
            <div className="col-12 col-md-6 col-xl-3" key={item.label}>
              <article className="card border-0 shadow-sm rounded-4 h-100">
                <div className="card-body p-4">
                  <div className="small text-secondary mb-1">{item.label}</div>
                  <div className="fw-bold text-dark fs-2 mb-2">{item.value}</div>
                  <div className="text-secondary">{item.note}</div>
                </div>
              </article>
            </div>
          ))}
        </section>

        <section className="card border-0 shadow-sm rounded-4 overflow-hidden">
          <div className="card-header bg-white border-bottom-0 px-0 pt-0">
            <ul className="nav nav-tabs nav-fill border-0 bank-tabs" role="tablist">
              {Object.values(TAB_CONFIG).map((tab) => (
                <li className="nav-item" role="presentation" key={tab.key}>
                  <button
                    type="button"
                    className={`nav-link rounded-0 py-3 fw-semibold ${
                      activeTab === tab.key
                        ? 'active text-info border-info border-0 border-bottom border-2'
                        : 'text-secondary border-0'
                    }`}
                    onClick={() => setActiveTab(tab.key)}
                  >
                    {tab.label}
                  </button>
                </li>
              ))}
            </ul>
          </div>

          <div className="card-body p-4">
            {activeTab === TAB_CONFIG.withdrawal.key ? (
              <div className="row g-4">
                <div className="col-12 col-xl-5">
                  <article className="card border rounded-4 h-100">
                    <div className="card-body p-4">
                      <h2 className="h4 fw-bold text-dark mb-1">Withdrawal Request</h2>
                      <p className="mb-4 text-secondary">Generate a secure token to withdraw cash at the branch.</p>

                      <form
                        onSubmit={(event) => {
                          event.preventDefault();
                          const payload = {
                            accountId: Number(withdrawalForm.accountId),
                            amount: Number(withdrawalForm.amount),
                            password: withdrawalForm.password,
                          };

                          submitWithCommonValidation({
                            payload,
                            validationErrors: validateWithdrawalRequestForm(withdrawalForm),
                            setState: setWithdrawalActionState,
                            setErrors: setWithdrawalErrors,
                            setTouched: setWithdrawalTouched,
                            serviceCall: customerTransactionService.createWithdrawalRequest,
                            successText: 'Withdrawal request created successfully.',
                            resetForm: () => setWithdrawalForm(INITIAL_WITHDRAWAL_FORM),
                            storeResultKey: 'request',
                          });
                        }}
                        className="d-grid gap-3"
                      >
                        <select
                          className={`form-select form-select-lg rounded-4 ${
                            visibleWithdrawalErrors.accountId ? 'is-invalid' : ''
                          }`}
                          value={withdrawalForm.accountId}
                          onChange={(event) => handleWithdrawalFormChange('accountId', event.target.value)}
                          onBlur={() => handleWithdrawalFormBlur('accountId')}
                        >
                          <option value="">Select account</option>
                          {activeAccounts.map((account) => (
                            <option value={account.accountId} key={account.accountId}>
                              {account.accountNumber} | Available {formatCurrency(account.availableBalance)}
                            </option>
                          ))}
                        </select>
                        {visibleWithdrawalErrors.accountId ? (
                          <div className="invalid-feedback d-block">{visibleWithdrawalErrors.accountId}</div>
                        ) : null}
                        <input
                          type="number"
                          min="0"
                          step="0.01"
                          className={`form-control form-control-lg rounded-4 ${
                            visibleWithdrawalErrors.amount ? 'is-invalid' : ''
                          }`}
                          value={withdrawalForm.amount}
                          onChange={(event) => handleWithdrawalFormChange('amount', event.target.value)}
                          onBlur={() => handleWithdrawalFormBlur('amount')}
                          placeholder="Enter withdrawal amount"
                        />
                        {visibleWithdrawalErrors.amount ? (
                          <div className="invalid-feedback d-block">{visibleWithdrawalErrors.amount}</div>
                        ) : null}
                        <PasswordField
                          className={`form-control form-control-lg rounded-4 ${
                            visibleWithdrawalErrors.password ? 'is-invalid' : ''
                          }`}
                          value={withdrawalForm.password}
                          onChange={(event) => handleWithdrawalFormChange('password', event.target.value)}
                          onBlur={() => handleWithdrawalFormBlur('password')}
                          placeholder="Enter your password"
                          autoComplete="current-password"
                        />
                        {visibleWithdrawalErrors.password ? (
                          <div className="invalid-feedback d-block">{visibleWithdrawalErrors.password}</div>
                        ) : null}
                        <button
                          type="submit"
                          className="btn btn-warning text-dark rounded-4 py-3 fw-semibold"
                          disabled={withdrawalActionState.isSubmitting}
                        >
                          {withdrawalActionState.isSubmitting ? 'Creating Request...' : 'Generate Withdrawal Token'}
                        </button>
                      </form>

                      {withdrawalActionState.successMessage ? <div className="alert alert-success rounded-4 border-0 mt-4">{withdrawalActionState.successMessage}</div> : null}
                      {withdrawalActionState.errorMessage ? <div className="alert alert-danger rounded-4 border-0 mt-4">{withdrawalActionState.errorMessage}</div> : null}

                      {withdrawalActionState.request ? (
                        <div className="mt-4 rounded-4 border bg-body-tertiary p-4">
                          <div className="small text-secondary mb-1">Latest Withdrawal Token</div>
                          <div className="fw-bold text-dark fs-3 mb-2">{withdrawalActionState.request.token}</div>
                          <div className="row g-3">
                            <div className="col-6">
                              <div className="small text-secondary mb-1">Amount</div>
                              <div className="fw-semibold text-dark">{formatCurrency(withdrawalActionState.request.amount)}</div>
                            </div>
                            <div className="col-6">
                              <div className="small text-secondary mb-1">Account</div>
                              <div className="fw-semibold text-dark">{withdrawalActionState.request.accountNumber}</div>
                            </div>
                            <div className="col-6">
                              <div className="small text-secondary mb-1">Requested</div>
                              <div className="fw-semibold text-dark">{formatDateTime(withdrawalActionState.request.requestedAt)}</div>
                            </div>
                            <div className="col-6">
                              <div className="small text-secondary mb-1">Expires</div>
                              <div className="fw-semibold text-dark">{formatDateTime(withdrawalActionState.request.expiresAt)}</div>
                            </div>
                          </div>
                        </div>
                      ) : null}
                    </div>
                  </article>
                </div>

                <div className="col-12 col-xl-7">
                  <article className="card border rounded-4 h-100">
                    <div className="card-body p-4">
                      <div className="d-flex align-items-center justify-content-between gap-3 mb-4">
                        <div>
                          <h2 className="h4 fw-bold text-dark mb-1">My Withdrawal Requests</h2>
                          <p className="mb-0 text-secondary">Track token status, expiry, and branch completion.</p>
                        </div>
                        <span className="badge text-bg-light rounded-pill px-3 py-2">{withdrawalRequestsState.totalCount} requests</span>
                      </div>

                      {withdrawalRequestsState.errorMessage ? <div className="alert alert-danger rounded-4 border-0">{withdrawalRequestsState.errorMessage}</div> : null}

                      {withdrawalRequestsState.isLoading ? (
                        <div className="d-flex justify-content-center py-5"><div className="spinner-border text-primary" role="status" /></div>
                      ) : (
                        <>
                          <div className="table-responsive">
                            <table className="table align-middle mb-0">
                              <thead className="table-light">
                                <tr>
                                  <th className="py-3 fw-medium text-secondary">Token</th>
                                  <th className="py-3 fw-medium text-secondary">Account</th>
                                  <th className="py-3 fw-medium text-secondary text-end">Amount</th>
                                  <th className="py-3 fw-medium text-secondary">Expires</th>
                                  <th className="py-3 fw-medium text-secondary">Status</th>
                                </tr>
                              </thead>
                              <tbody>
                                {withdrawalRequestsState.items.length ? (
                                  withdrawalRequestsState.items.map((item) => (
                                    <tr key={item.withdrawalRequestId}>
                                      <td className="py-3">
                                        <div className="fw-semibold text-dark">{item.token}</div>
                                        <div className="small text-secondary">{formatDateTime(item.requestedAt)}</div>
                                      </td>
                                      <td className="py-3 text-dark">{item.accountNumber}</td>
                                      <td className="py-3 text-end fw-semibold text-dark">{formatCurrency(item.amount)}</td>
                                      <td className="py-3 text-dark">{formatDateTime(item.expiresAt)}</td>
                                      <td className="py-3">
                                        <span className={`badge rounded-pill px-3 py-2 ${getStatusBadgeClass(item.status)}`}>{item.status}</span>
                                      </td>
                                    </tr>
                                  ))
                                ) : (
                                  <tr><td colSpan="5" className="py-5 text-center text-secondary">No withdrawal requests found.</td></tr>
                                )}
                              </tbody>
                            </table>
                          </div>

                          <PaginationControls
                            page={withdrawalRequestsState.page}
                            totalPages={withdrawalRequestsState.totalPages}
                            hasPreviousPage={withdrawalRequestsState.hasPreviousPage}
                            hasNextPage={withdrawalRequestsState.hasNextPage}
                            onPrevious={() => setWithdrawalRequestsState((current) => ({ ...current, page: current.page - 1 }))}
                            onNext={() => setWithdrawalRequestsState((current) => ({ ...current, page: current.page + 1 }))}
                          />
                        </>
                      )}
                    </div>
                  </article>
                </div>
              </div>
            ) : null}
            {activeTab === TAB_CONFIG.transfer.key ? (
              <div className="d-grid gap-4">
                <section className="transfer-workspace rounded-4 border p-4 p-lg-5">
                  <div className="d-flex flex-column flex-xl-row align-items-xl-center justify-content-between gap-3 mb-4">
                    <div>
                      <div className="text-uppercase small fw-semibold text-info mb-2">Transfer Desk</div>
                      <h2 className="h3 fw-bold text-dark mb-1">Make a secure transfer</h2>
                      <p className="mb-0 text-secondary">
                        Choose the route that fits the payment, review the destination, then authorise securely.
                      </p>
                    </div>
                    <div className="d-flex flex-wrap gap-2">
                      <span className="badge text-bg-light rounded-pill px-3 py-2">
                        {activeAccounts.length} active accounts
                      </span>
                      <span className="badge text-bg-light rounded-pill px-3 py-2">
                        {beneficiariesState.items.length} saved beneficiaries
                      </span>
                    </div>
                  </div>

                  <div className="row g-3 mb-4">
                    {Object.values(TRANSFER_TYPE_CONFIG).map((item) => (
                      <div className="col-12 col-lg-4" key={item.key}>
                        <TransferTypeCard
                          item={item}
                          isActive={activeTransferType === item.key}
                          onSelect={() => setActiveTransferType(item.key)}
                        />
                      </div>
                    ))}
                  </div>

                  <div className="row g-4 align-items-start">
                  <div className="col-12 col-xl-8">
                    {activeTransferType === TRANSFER_TYPE_CONFIG.self.key ? (
                    <article className="card border-0 rounded-4 h-100">
                      <div className="card-body p-4">
                        <h2 className="h4 fw-bold text-dark mb-1">Self Transfer</h2>
                        <p className="mb-4 text-secondary">Move money between your own accounts.</p>
                        <form
                          onSubmit={(event) => {
                            event.preventDefault();
                            const payload = {
                              fromAccountId: Number(selfTransferForm.fromAccountId),
                              toAccountId: Number(selfTransferForm.toAccountId),
                              amount: Number(selfTransferForm.amount),
                              remarks: selfTransferForm.remarks.trim(),
                              password: selfTransferForm.password,
                            };
                            submitWithCommonValidation({
                              payload,
                              validationErrors: validateSelfTransferForm(selfTransferForm),
                              setState: setSelfTransferState,
                              setErrors: setSelfTransferErrors,
                              setTouched: setSelfTransferTouched,
                              serviceCall: customerTransactionService.selfTransfer,
                              successText: 'Self transfer completed successfully.',
                              resetForm: () => setSelfTransferForm(INITIAL_SELF_TRANSFER_FORM),
                              storeResultKey: 'transaction',
                            });
                          }}
                          className="d-grid gap-3"
                        >
                          <select className={`form-select rounded-4 ${visibleSelfTransferErrors.fromAccountId ? 'is-invalid' : ''}`} value={selfTransferForm.fromAccountId} onChange={(event) => handleSelfTransferFormChange('fromAccountId', event.target.value)} onBlur={() => handleSelfTransferFormBlur('fromAccountId')}>
                            <option value="">From account</option>
                            {activeAccounts.map((account) => <option value={account.accountId} key={`from-${account.accountId}`}>{account.accountNumber}</option>)}
                          </select>
                          {visibleSelfTransferErrors.fromAccountId ? <div className="invalid-feedback d-block">{visibleSelfTransferErrors.fromAccountId}</div> : null}
                          <select className={`form-select rounded-4 ${visibleSelfTransferErrors.toAccountId ? 'is-invalid' : ''}`} value={selfTransferForm.toAccountId} onChange={(event) => handleSelfTransferFormChange('toAccountId', event.target.value)} onBlur={() => handleSelfTransferFormBlur('toAccountId')}>
                            <option value="">To account</option>
                            {activeAccounts.map((account) => <option value={account.accountId} key={`to-${account.accountId}`}>{account.accountNumber}</option>)}
                          </select>
                          {visibleSelfTransferErrors.toAccountId ? <div className="invalid-feedback d-block">{visibleSelfTransferErrors.toAccountId}</div> : null}
                          <input type="number" min="0" step="0.01" className={`form-control rounded-4 ${visibleSelfTransferErrors.amount ? 'is-invalid' : ''}`} value={selfTransferForm.amount} onChange={(event) => handleSelfTransferFormChange('amount', event.target.value)} onBlur={() => handleSelfTransferFormBlur('amount')} placeholder="Amount" />
                          {visibleSelfTransferErrors.amount ? <div className="invalid-feedback d-block">{visibleSelfTransferErrors.amount}</div> : null}
                          <input type="text" className={`form-control rounded-4 ${visibleSelfTransferErrors.remarks ? 'is-invalid' : ''}`} value={selfTransferForm.remarks} onChange={(event) => handleSelfTransferFormChange('remarks', event.target.value)} onBlur={() => handleSelfTransferFormBlur('remarks')} placeholder="Remarks" />
                          {visibleSelfTransferErrors.remarks ? <div className="invalid-feedback d-block">{visibleSelfTransferErrors.remarks}</div> : null}
                          <PasswordField className={`form-control rounded-4 ${visibleSelfTransferErrors.password ? 'is-invalid' : ''}`} value={selfTransferForm.password} onChange={(event) => handleSelfTransferFormChange('password', event.target.value)} onBlur={() => handleSelfTransferFormBlur('password')} placeholder="Password" autoComplete="current-password" />
                          {visibleSelfTransferErrors.password ? <div className="invalid-feedback d-block">{visibleSelfTransferErrors.password}</div> : null}
                          <button type="submit" className="btn btn-primary rounded-4 py-3 fw-semibold" disabled={selfTransferState.isSubmitting}>
                            {selfTransferState.isSubmitting ? 'Transferring...' : 'Transfer Money'}
                          </button>
                        </form>
                        {selfTransferState.successMessage ? <div className="alert alert-success rounded-4 border-0 mt-4">{selfTransferState.successMessage}</div> : null}
                        {selfTransferState.errorMessage ? <div className="alert alert-danger rounded-4 border-0 mt-4">{selfTransferState.errorMessage}</div> : null}
                      </div>
                    </article>
                    ) : null}

                    {activeTransferType === TRANSFER_TYPE_CONFIG.account.key ? (
                    <article className="card border-0 rounded-4 h-100">
                      <div className="card-body p-4">
                        <h2 className="h4 fw-bold text-dark mb-1">Account Transfer</h2>
                        <p className="mb-4 text-secondary">Transfer using receiver account and bank details.</p>
                        <form
                          onSubmit={(event) => {
                            event.preventDefault();
                            const payload = {
                              fromAccountId: Number(accountTransferForm.fromAccountId),
                              receiverAccountNumber: accountTransferForm.receiverAccountNumber.trim().toUpperCase(),
                              receiverName: accountTransferForm.receiverName.trim(),
                              bankName: accountTransferForm.bankName.trim(),
                              branchName: accountTransferForm.branchName.trim(),
                              ifscCode: accountTransferForm.ifscCode.trim().toUpperCase(),
                              amount: Number(accountTransferForm.amount),
                              remarks: accountTransferForm.remarks.trim(),
                              password: accountTransferForm.password,
                            };
                            submitWithCommonValidation({
                              payload,
                              validationErrors: validateAccountTransferForm(accountTransferForm),
                              setState: setAccountTransferState,
                              setErrors: setAccountTransferErrors,
                              setTouched: setAccountTransferTouched,
                              serviceCall: customerTransactionService.accountTransfer,
                              successText: 'Account transfer completed successfully.',
                              resetForm: () => setAccountTransferForm(INITIAL_ACCOUNT_TRANSFER_FORM),
                              storeResultKey: 'transaction',
                            });
                          }}
                          className="d-grid gap-3"
                        >
                          <select className={`form-select rounded-4 ${visibleAccountTransferErrors.fromAccountId ? 'is-invalid' : ''}`} value={accountTransferForm.fromAccountId} onChange={(event) => handleAccountTransferFormChange('fromAccountId', event.target.value)} onBlur={() => handleAccountTransferFormBlur('fromAccountId')}>
                            <option value="">From account</option>
                            {activeAccounts.map((account) => <option value={account.accountId} key={`account-${account.accountId}`}>{account.accountNumber}</option>)}
                          </select>
                          {visibleAccountTransferErrors.fromAccountId ? <div className="invalid-feedback d-block">{visibleAccountTransferErrors.fromAccountId}</div> : null}
                          <input type="text" className={`form-control rounded-4 ${visibleAccountTransferErrors.receiverAccountNumber ? 'is-invalid' : ''}`} value={accountTransferForm.receiverAccountNumber} onChange={(event) => handleAccountTransferFormChange('receiverAccountNumber', event.target.value.toUpperCase())} onBlur={() => handleAccountTransferFormBlur('receiverAccountNumber')} placeholder="Receiver account number" />
                          {visibleAccountTransferErrors.receiverAccountNumber ? <div className="invalid-feedback d-block">{visibleAccountTransferErrors.receiverAccountNumber}</div> : null}
                          <input type="text" className={`form-control rounded-4 ${visibleAccountTransferErrors.receiverName ? 'is-invalid' : ''}`} value={accountTransferForm.receiverName} onChange={(event) => handleAccountTransferFormChange('receiverName', event.target.value)} onBlur={() => handleAccountTransferFormBlur('receiverName')} placeholder="Receiver name" />
                          {visibleAccountTransferErrors.receiverName ? <div className="invalid-feedback d-block">{visibleAccountTransferErrors.receiverName}</div> : null}
                          <input type="text" className={`form-control rounded-4 ${visibleAccountTransferErrors.bankName ? 'is-invalid' : ''}`} value={accountTransferForm.bankName} onChange={(event) => handleAccountTransferFormChange('bankName', event.target.value)} onBlur={() => handleAccountTransferFormBlur('bankName')} placeholder="Bank name" />
                          {visibleAccountTransferErrors.bankName ? <div className="invalid-feedback d-block">{visibleAccountTransferErrors.bankName}</div> : null}
                          <input type="text" className={`form-control rounded-4 ${visibleAccountTransferErrors.branchName ? 'is-invalid' : ''}`} value={accountTransferForm.branchName} onChange={(event) => handleAccountTransferFormChange('branchName', event.target.value)} onBlur={() => handleAccountTransferFormBlur('branchName')} placeholder="Branch name" />
                          {visibleAccountTransferErrors.branchName ? <div className="invalid-feedback d-block">{visibleAccountTransferErrors.branchName}</div> : null}
                          <input type="text" className={`form-control rounded-4 ${visibleAccountTransferErrors.ifscCode ? 'is-invalid' : ''}`} value={accountTransferForm.ifscCode} onChange={(event) => handleAccountTransferFormChange('ifscCode', event.target.value.toUpperCase())} onBlur={() => handleAccountTransferFormBlur('ifscCode')} placeholder="IFSC code" />
                          {visibleAccountTransferErrors.ifscCode ? <div className="invalid-feedback d-block">{visibleAccountTransferErrors.ifscCode}</div> : null}
                          <input type="number" min="0" step="0.01" className={`form-control rounded-4 ${visibleAccountTransferErrors.amount ? 'is-invalid' : ''}`} value={accountTransferForm.amount} onChange={(event) => handleAccountTransferFormChange('amount', event.target.value)} onBlur={() => handleAccountTransferFormBlur('amount')} placeholder="Amount" />
                          {visibleAccountTransferErrors.amount ? <div className="invalid-feedback d-block">{visibleAccountTransferErrors.amount}</div> : null}
                          <input type="text" className={`form-control rounded-4 ${visibleAccountTransferErrors.remarks ? 'is-invalid' : ''}`} value={accountTransferForm.remarks} onChange={(event) => handleAccountTransferFormChange('remarks', event.target.value)} onBlur={() => handleAccountTransferFormBlur('remarks')} placeholder="Remarks" />
                          {visibleAccountTransferErrors.remarks ? <div className="invalid-feedback d-block">{visibleAccountTransferErrors.remarks}</div> : null}
                          <PasswordField className={`form-control rounded-4 ${visibleAccountTransferErrors.password ? 'is-invalid' : ''}`} value={accountTransferForm.password} onChange={(event) => handleAccountTransferFormChange('password', event.target.value)} onBlur={() => handleAccountTransferFormBlur('password')} placeholder="Password" autoComplete="current-password" />
                          {visibleAccountTransferErrors.password ? <div className="invalid-feedback d-block">{visibleAccountTransferErrors.password}</div> : null}
                          <button type="submit" className="btn btn-success rounded-4 py-3 fw-semibold" disabled={accountTransferState.isSubmitting}>
                            {accountTransferState.isSubmitting ? 'Transferring...' : 'Send Transfer'}
                          </button>
                        </form>
                        {accountTransferState.successMessage ? <div className="alert alert-success rounded-4 border-0 mt-4">{accountTransferState.successMessage}</div> : null}
                        {accountTransferState.errorMessage ? <div className="alert alert-danger rounded-4 border-0 mt-4">{accountTransferState.errorMessage}</div> : null}
                      </div>
                    </article>
                    ) : null}

                    {activeTransferType === TRANSFER_TYPE_CONFIG.beneficiary.key ? (
                    <article className="card border-0 rounded-4 h-100">
                      <div className="card-body p-4">
                        <h2 className="h4 fw-bold text-dark mb-1">Beneficiary Transfer</h2>
                        <p className="mb-4 text-secondary">Transfer to one of your saved beneficiaries.</p>
                        <form
                          onSubmit={(event) => {
                            event.preventDefault();
                            const payload = {
                              fromAccountId: Number(beneficiaryTransferForm.fromAccountId),
                              beneficiaryId: Number(beneficiaryTransferForm.beneficiaryId),
                              amount: Number(beneficiaryTransferForm.amount),
                              remarks: beneficiaryTransferForm.remarks.trim(),
                              password: beneficiaryTransferForm.password,
                            };
                            submitWithCommonValidation({
                              payload,
                              validationErrors: validateBeneficiaryTransferForm(beneficiaryTransferForm),
                              setState: setBeneficiaryTransferState,
                              setErrors: setBeneficiaryTransferErrors,
                              setTouched: setBeneficiaryTransferTouched,
                              serviceCall: customerTransactionService.beneficiaryTransfer,
                              successText: 'Beneficiary transfer completed successfully.',
                              resetForm: () => setBeneficiaryTransferForm(INITIAL_BENEFICIARY_TRANSFER_FORM),
                              storeResultKey: 'transaction',
                            });
                          }}
                          className="d-grid gap-3"
                        >
                          <select className={`form-select rounded-4 ${visibleBeneficiaryTransferErrors.fromAccountId ? 'is-invalid' : ''}`} value={beneficiaryTransferForm.fromAccountId} onChange={(event) => handleBeneficiaryTransferFormChange('fromAccountId', event.target.value)} onBlur={() => handleBeneficiaryTransferFormBlur('fromAccountId')}>
                            <option value="">From account</option>
                            {activeAccounts.map((account) => <option value={account.accountId} key={`beneficiary-${account.accountId}`}>{account.accountNumber}</option>)}
                          </select>
                          {visibleBeneficiaryTransferErrors.fromAccountId ? <div className="invalid-feedback d-block">{visibleBeneficiaryTransferErrors.fromAccountId}</div> : null}
                          <select className={`form-select rounded-4 ${visibleBeneficiaryTransferErrors.beneficiaryId ? 'is-invalid' : ''}`} value={beneficiaryTransferForm.beneficiaryId} onChange={(event) => handleBeneficiaryTransferFormChange('beneficiaryId', event.target.value)} onBlur={() => handleBeneficiaryTransferFormBlur('beneficiaryId')}>
                            <option value="">Select beneficiary</option>
                            {beneficiariesState.items.map((beneficiary) => (
                              <option value={beneficiary.beneficiaryId} key={beneficiary.beneficiaryId}>
                                {beneficiary.beneficiaryName} | {beneficiary.bankName}
                              </option>
                            ))}
                          </select>
                          {visibleBeneficiaryTransferErrors.beneficiaryId ? <div className="invalid-feedback d-block">{visibleBeneficiaryTransferErrors.beneficiaryId}</div> : null}
                          <input type="number" min="0" step="0.01" className={`form-control rounded-4 ${visibleBeneficiaryTransferErrors.amount ? 'is-invalid' : ''}`} value={beneficiaryTransferForm.amount} onChange={(event) => handleBeneficiaryTransferFormChange('amount', event.target.value)} onBlur={() => handleBeneficiaryTransferFormBlur('amount')} placeholder="Amount" />
                          {visibleBeneficiaryTransferErrors.amount ? <div className="invalid-feedback d-block">{visibleBeneficiaryTransferErrors.amount}</div> : null}
                          <input type="text" className={`form-control rounded-4 ${visibleBeneficiaryTransferErrors.remarks ? 'is-invalid' : ''}`} value={beneficiaryTransferForm.remarks} onChange={(event) => handleBeneficiaryTransferFormChange('remarks', event.target.value)} onBlur={() => handleBeneficiaryTransferFormBlur('remarks')} placeholder="Remarks" />
                          {visibleBeneficiaryTransferErrors.remarks ? <div className="invalid-feedback d-block">{visibleBeneficiaryTransferErrors.remarks}</div> : null}
                          <PasswordField className={`form-control rounded-4 ${visibleBeneficiaryTransferErrors.password ? 'is-invalid' : ''}`} value={beneficiaryTransferForm.password} onChange={(event) => handleBeneficiaryTransferFormChange('password', event.target.value)} onBlur={() => handleBeneficiaryTransferFormBlur('password')} placeholder="Password" autoComplete="current-password" />
                          {visibleBeneficiaryTransferErrors.password ? <div className="invalid-feedback d-block">{visibleBeneficiaryTransferErrors.password}</div> : null}
                          <button type="submit" className="btn btn-info text-white rounded-4 py-3 fw-semibold" disabled={beneficiaryTransferState.isSubmitting}>
                            {beneficiaryTransferState.isSubmitting ? 'Transferring...' : 'Transfer To Beneficiary'}
                          </button>
                        </form>
                        {beneficiariesState.errorMessage ? (
                          <div className="alert alert-warning rounded-4 border-0 mt-4">
                            {beneficiariesState.errorMessage}
                          </div>
                        ) : null}
                        {!beneficiariesState.isLoading && !beneficiariesState.items.length ? (
                          <div className="rounded-4 border bg-body-tertiary p-3 text-secondary mt-4">
                            No beneficiaries saved yet. Add a beneficiary from the Beneficiaries page first.
                          </div>
                        ) : null}
                        {beneficiaryTransferState.successMessage ? <div className="alert alert-success rounded-4 border-0 mt-4">{beneficiaryTransferState.successMessage}</div> : null}
                        {beneficiaryTransferState.errorMessage ? <div className="alert alert-danger rounded-4 border-0 mt-4">{beneficiaryTransferState.errorMessage}</div> : null}
                      </div>
                    </article>
                    ) : null}
                  </div>

                  <div className="col-12 col-xl-4">
                    <div className="transfer-review-card rounded-4 p-4 p-lg-5 h-100">
                      <div className="small text-uppercase fw-semibold mb-2">Transfer Review</div>
                      <h3 className="h4 fw-bold mb-1">Ready to authorise</h3>
                      <p className="mb-4">Review the instruction before you submit it.</p>

                      <div className="d-grid gap-3">
                        <div className="rounded-4 border border-light border-opacity-25 p-3">
                          <div className="small mb-1">Route</div>
                          <div className="fw-semibold">{activeTransferDetails.config.label}</div>
                        </div>
                        <div className="rounded-4 border border-light border-opacity-25 p-3">
                          <div className="small mb-1">Amount</div>
                          <div className="fw-semibold">
                            {Number(activeTransferDetails.form.amount) > 0
                              ? formatCurrency(Number(activeTransferDetails.form.amount))
                              : 'Enter transfer amount'}
                          </div>
                        </div>
                        <div className="rounded-4 border border-light border-opacity-25 p-3">
                          <div className="small mb-1">Debit From</div>
                          <div className="fw-semibold">{activeTransferDetails.sourceValue}</div>
                        </div>
                        <div className="rounded-4 border border-light border-opacity-25 p-3">
                          <div className="small mb-1">Credit To</div>
                          <div className="fw-semibold">{activeTransferDetails.destinationValue}</div>
                        </div>
                        <div className="rounded-4 border border-light border-opacity-25 p-3">
                          <div className="small mb-1">Settlement</div>
                          <div className="fw-semibold">{activeTransferDetails.settlementValue}</div>
                        </div>
                        <div className="rounded-4 border border-light border-opacity-25 p-3">
                          <div className="small mb-1">Remarks</div>
                          <div className="fw-semibold">
                            {activeTransferDetails.form.remarks?.trim() || 'No remarks added yet'}
                          </div>
                        </div>
                      </div>

                      <div className="rounded-4 bg-white bg-opacity-10 p-3 mt-4">
                        <div className="fw-semibold mb-1">Security check</div>
                        <div className="small">
                          Every transfer requires password re-authentication before the instruction is sent.
                        </div>
                      </div>
                    </div>
                  </div>
                  </div>
                </section>

                <TransferReceipt transaction={latestTransferReceipt} />
              </div>
            ) : null}
            {activeTab === TAB_CONFIG.history.key ? (
              <div className="d-grid gap-4">
                <div className="d-flex flex-column flex-lg-row align-items-lg-center justify-content-between gap-3">
                  <div>
                    <h2 className="h4 fw-bold text-dark mb-1">Transaction History</h2>
                    <p className="mb-0 text-secondary">
                      Review your complete transaction trail with receiver and reference details.
                    </p>
                  </div>
                  <span className="badge text-bg-light rounded-pill px-3 py-2">{historyState.totalCount} transactions</span>
                </div>

                {historyState.errorMessage ? <div className="alert alert-danger rounded-4 border-0">{historyState.errorMessage}</div> : null}

                {historyState.isLoading ? (
                  <div className="d-flex justify-content-center py-5"><div className="spinner-border text-primary" role="status" /></div>
                ) : (
                  <>
                    <div className="table-responsive">
                      <table className="table align-middle mb-0">
                        <thead className="table-light">
                          <tr>
                            <th className="py-3 fw-medium text-secondary">Date</th>
                            <th className="py-3 fw-medium text-secondary">Type</th>
                            <th className="py-3 fw-medium text-secondary text-end">Amount</th>
                            <th className="py-3 fw-medium text-secondary">From / To</th>
                            <th className="py-3 fw-medium text-secondary">Status</th>
                            <th className="py-3 fw-medium text-secondary">Remarks</th>
                          </tr>
                        </thead>
                        <tbody>
                          {historyState.items.length ? (
                            historyState.items.map((item) => (
                              <tr
                                key={item.transactionId}
                                className="transaction-history-row"
                                role="button"
                                tabIndex={0}
                                onClick={() => openTransactionReceipt(item)}
                                onKeyDown={(event) => {
                                  if (event.key === 'Enter' || event.key === ' ') {
                                    event.preventDefault();
                                    openTransactionReceipt(item);
                                  }
                                }}
                              >
                                <td className="py-3 text-dark">{formatDateTime(item.transactionDate)}</td>
                                <td className="py-3 text-dark">
                                  <div className="fw-semibold">{formatTransactionTypeLabel(item.transactionType)}</div>
                                  {getTransactionDisplayId(item) ? (
                                    <div className="small text-secondary">{getTransactionDisplayId(item)}</div>
                                  ) : null}
                                  <div className="small text-primary pt-1">Click to view receipt</div>
                                </td>
                                <td className="py-3 text-end fw-semibold text-dark">{formatCurrency(item.amount)}</td>
                                <td className="py-3 text-dark">
                                  {getTransactionFlowEntries(item).map((entry) => (
                                    <div key={`${item.transactionId}-${entry.label}`} className={entry.label === 'From' ? '' : 'small text-secondary'}>
                                      {entry.label}: {entry.value}
                                    </div>
                                  ))}
                                </td>
                                <td className="py-3">
                                  <span className={`badge rounded-pill px-3 py-2 ${getStatusBadgeClass(item.status)}`}>{item.status}</span>
                                </td>
                                <td className="py-3 text-dark">{item.remarks || 'No remarks'}</td>
                              </tr>
                            ))
                          ) : (
                            <tr><td colSpan="6" className="py-5 text-center text-secondary">No transactions found.</td></tr>
                          )}
                        </tbody>
                      </table>
                    </div>

                    <PaginationControls
                      page={historyState.page}
                      totalPages={historyState.totalPages}
                      hasPreviousPage={historyState.hasPreviousPage}
                      hasNextPage={historyState.hasNextPage}
                      onPrevious={() => setHistoryState((current) => ({ ...current, page: current.page - 1 }))}
                      onNext={() => setHistoryState((current) => ({ ...current, page: current.page + 1 }))}
                    />
                  </>
                )}
              </div>
            ) : null}
          </div>
        </section>
      </div>
      <TransactionReceiptModal
        transaction={transactionReceiptState.transaction}
        isOpen={transactionReceiptState.isOpen}
        onClose={closeTransactionReceipt}
        onDownload={handleDownloadTransactionReceipt}
      />
    </AppShellLayout>
  );
}

export default CustomerTransactionsPage;
