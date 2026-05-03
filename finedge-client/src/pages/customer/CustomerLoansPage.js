import { useEffect, useMemo, useState } from 'react';

import PasswordField from 'components/common/PasswordField';
import AppShellLayout from 'layouts/AppShellLayout';
import { customerAccountService } from 'services/customerAccountService';
import { customerLoanService } from 'services/customerLoanService';
import { filterVisibleAccounts } from 'utils/accountVisibility';
import { formatCurrency, formatNumber } from 'utils/formatters';
import {
  validateLoanApplicationForm,
  validateLoanPaymentPassword,
} from 'utils/formValidation';
import {
  getLoanDisplayId,
  getLoanTypeDisplayCode,
  getRepaymentDisplayId,
} from 'utils/referenceIds';

const DEFAULT_PAGE_SIZE = 5;

const INITIAL_APPLY_FORM = {
  loanTypeId: '',
  accountId: '',
  loanAmount: '',
  tenureMonths: '',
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

const createModalState = () => ({
  isOpen: false,
  isLoading: false,
  errorMessage: '',
  loan: null,
});

const createEmiPaymentState = () => ({
  isOpen: false,
  isSubmitting: false,
  errorMessage: '',
  password: '',
  loan: null,
  emiNumber: null,
  source: '',
});

const formatDateTime = (value, fallback = 'N/A') => {
  if (!value) {
    return fallback;
  }

  return new Intl.DateTimeFormat('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(new Date(value));
};

const getLoanStatusBadge = (status = '') => {
  const normalizedStatus = String(status || '').toLowerCase();

  if (normalizedStatus.includes('disbursed') || normalizedStatus.includes('approved')) {
    return 'bg-success-subtle text-success-emphasis';
  }

  if (normalizedStatus.includes('pending')) {
    return 'bg-warning-subtle text-warning-emphasis';
  }

  if (normalizedStatus.includes('rejected') || normalizedStatus.includes('failed')) {
    return 'bg-danger-subtle text-danger-emphasis';
  }

  return 'bg-primary-subtle text-primary-emphasis';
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
      <button
        type="button"
        className="btn btn-outline-secondary"
        onClick={onPrevious}
        disabled={!hasPreviousPage}
      >
        Previous
      </button>
      <button type="button" className="btn btn-outline-secondary" disabled>
        {page}
      </button>
      <button
        type="button"
        className="btn btn-outline-secondary"
        onClick={onNext}
        disabled={!hasNextPage}
      >
        Next
      </button>
    </div>
  </div>
);

const calculateEmiEstimate = (principal, annualRate, tenureMonths) => {
  const amount = Number(principal);
  const rate = Number(annualRate);
  const tenure = Number(tenureMonths);

  if (!amount || !rate || !tenure) {
    return 0;
  }

  const monthlyRate = rate / 12 / 100;

  if (monthlyRate === 0) {
    return amount / tenure;
  }

  const power = Math.pow(1 + monthlyRate, tenure);
  return (amount * monthlyRate * power) / (power - 1);
};

function CustomerLoansPage() {
  const [flashMessage, setFlashMessage] = useState({ type: '', text: '' });
  const [isLoanExplorerOpen, setIsLoanExplorerOpen] = useState(false);
  const [loanTypesState, setLoanTypesState] = useState({
    isLoading: true,
    errorMessage: '',
    items: [],
  });
  const [accountsState, setAccountsState] = useState({
    isLoading: true,
    errorMessage: '',
    items: [],
  });
  const [loansState, setLoansState] = useState(createPagedState);
  const [applyLoanState, setApplyLoanState] = useState({
    form: INITIAL_APPLY_FORM,
    isSubmitting: false,
    errorMessage: '',
  });
  const [applyLoanErrors, setApplyLoanErrors] = useState({});
  const [applyLoanTouched, setApplyLoanTouched] = useState({});
  const [summaryModalState, setSummaryModalState] = useState({
    ...createModalState(),
    summary: null,
    isPayingEmi: false,
  });
  const [repaymentModalState, setRepaymentModalState] = useState({
    ...createModalState(),
    repayments: createPagedState(),
    isPayingEmiNumber: null,
  });
  const [emiPaymentState, setEmiPaymentState] = useState(createEmiPaymentState);
  const [emiPaymentError, setEmiPaymentError] = useState('');
  const [emiPaymentTouched, setEmiPaymentTouched] = useState(false);

  useEffect(() => {
    let isMounted = true;

    const loadLoanTypes = async () => {
      setLoanTypesState({
        isLoading: true,
        errorMessage: '',
        items: [],
      });

      try {
        const response = await customerLoanService.getLoanTypes();

        if (!isMounted) {
          return;
        }

        setLoanTypesState({
          isLoading: false,
          errorMessage: '',
          items: Array.isArray(response) ? response : [],
        });
      } catch (error) {
        if (!isMounted) {
          return;
        }

        setLoanTypesState({
          isLoading: false,
          errorMessage: error.message || 'Unable to load loan products.',
          items: [],
        });
      }
    };

    loadLoanTypes();

    return () => {
      isMounted = false;
    };
  }, []);

  useEffect(() => {
    let isMounted = true;

    const loadAccounts = async () => {
      setAccountsState({
        isLoading: true,
        errorMessage: '',
        items: [],
      });

      try {
        const response = await customerAccountService.getMyAccounts({ page: 1, pageSize: 100 });

        if (!isMounted) {
          return;
        }

        setAccountsState({
          isLoading: false,
          errorMessage: '',
          items: filterVisibleAccounts(response.items || []),
        });
      } catch (error) {
        if (!isMounted) {
          return;
        }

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

  const loadMyLoans = async ({ page, pageSize } = {}) => {
    const targetPage = page ?? loansState.page;
    const targetPageSize = pageSize ?? loansState.pageSize;

    setLoansState((current) => ({
      ...current,
      isLoading: true,
      errorMessage: '',
    }));

    try {
      const response = await customerLoanService.getMyLoans({
        page: targetPage,
        pageSize: targetPageSize,
      });

      setLoansState((current) => ({
        ...current,
        isLoading: false,
        errorMessage: '',
        items: response.items || [],
        page: response.page || targetPage,
        pageSize: response.pageSize || targetPageSize,
        totalCount: response.totalCount || 0,
        totalPages: response.totalPages || 1,
        hasPreviousPage: Boolean(response.hasPreviousPage),
        hasNextPage: Boolean(response.hasNextPage),
      }));
    } catch (error) {
      setLoansState((current) => ({
        ...current,
        isLoading: false,
        errorMessage: error.message || 'Unable to load your loans.',
      }));
    }
  };

  useEffect(() => {
    loadMyLoans();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loansState.page, loansState.pageSize]);

  useEffect(() => {
    if (!flashMessage.text) {
      return undefined;
    }

    const timeoutId = window.setTimeout(() => {
      setFlashMessage({ type: '', text: '' });
    }, 4000);

    return () => window.clearTimeout(timeoutId);
  }, [flashMessage]);

  const activeAccounts = useMemo(
    () =>
      accountsState.items.filter((account) => account.isActive && !account.isCloseRequested),
    [accountsState.items]
  );

  const selectedAccount = useMemo(
    () =>
      activeAccounts.find(
        (account) => account.accountId === Number(applyLoanState.form.accountId)
      ) || null,
    [activeAccounts, applyLoanState.form.accountId]
  );

  const selectedLoanType = useMemo(
    () =>
      loanTypesState.items.find(
        (loanType) => loanType.loanTypeId === Number(applyLoanState.form.loanTypeId)
      ) || null,
    [applyLoanState.form.loanTypeId, loanTypesState.items]
  );

  const summaryLoanType = useMemo(() => {
    const targetLoanTypeName =
      summaryModalState.loan?.loanTypeName || summaryModalState.summary?.loanType || '';

    return (
      loanTypesState.items.find(
        (loanType) =>
          String(loanType.loanName || '').toLowerCase() ===
          String(targetLoanTypeName || '').toLowerCase()
      ) || null
    );
  }, [loanTypesState.items, summaryModalState.loan, summaryModalState.summary]);

  const featuredLoans = useMemo(
    () =>
      [...loansState.items]
        .sort((left, right) => {
          const leftPriority =
            left.status === 'Disbursed' ? 0 : left.status === 'Approved' ? 1 : 2;
          const rightPriority =
            right.status === 'Disbursed' ? 0 : right.status === 'Approved' ? 1 : 2;

          if (leftPriority !== rightPriority) {
            return leftPriority - rightPriority;
          }

          return new Date(right.appliedDate || 0).getTime() - new Date(left.appliedDate || 0).getTime();
        })
        .slice(0, 2),
    [loansState.items]
  );

  const loanOverviewCards = useMemo(() => {
    const disbursedCount = loansState.items.filter((loan) => loan.status === 'Disbursed').length;
    const pendingCount = loansState.items.filter((loan) => loan.status === 'Pending').length;
    const totalPortfolioOnPage = loansState.items.reduce(
      (sum, loan) => sum + Number(loan.loanAmount || 0),
      0
    );

    return [
      {
        label: 'Loan Products',
        value: formatNumber(loanTypesState.items.length),
        note: 'Available products you can apply for',
      },
      {
        label: 'My Loans',
        value: formatNumber(loansState.totalCount),
        note: 'Your complete loan portfolio',
      },
      {
        label: 'Pending Loans On Page',
        value: formatNumber(pendingCount),
        note: 'Applications waiting for employee action',
      },
      {
        label: 'Disbursed Loans On Page',
        value: formatNumber(disbursedCount),
        note: 'Loans already credited to your account',
      },
      {
        label: 'Loan Amount On Page',
        value: formatCurrency(totalPortfolioOnPage),
        note: 'Combined principal value of visible loans',
      },
    ];
  }, [loanTypesState.items.length, loansState.items, loansState.totalCount]);

  const emiEstimate = useMemo(() => {
    if (!selectedLoanType) {
      return 0;
    }

    return calculateEmiEstimate(
      applyLoanState.form.loanAmount,
      selectedLoanType.interestRate,
      applyLoanState.form.tenureMonths
    );
  }, [applyLoanState.form.loanAmount, applyLoanState.form.tenureMonths, selectedLoanType]);

  const handleApplyFormChange = (field, value) => {
    const nextForm = {
      ...applyLoanState.form,
      [field]: value,
    };

    setApplyLoanState((current) => ({
      ...current,
      errorMessage: '',
      form: nextForm,
    }));
    setApplyLoanErrors(validateLoanApplicationForm(nextForm, selectedLoanType));
  };

  const handleApplyFormBlur = (field) => {
    setApplyLoanTouched((current) => ({
      ...current,
      [field]: true,
    }));
    setApplyLoanErrors(validateLoanApplicationForm(applyLoanState.form, selectedLoanType));
  };

  const handleSelectLoanType = (loanType) => {
    const minAmount = Number(loanType.minLoanAmount) || '';
    const suggestedTenure = Number(loanType.maxTenureMonths)
      ? String(Math.min(12, Number(loanType.maxTenureMonths)))
      : '';

    const nextForm = {
      ...applyLoanState.form,
      loanTypeId: String(loanType.loanTypeId),
      loanAmount: applyLoanState.form.loanAmount || String(minAmount),
      tenureMonths: applyLoanState.form.tenureMonths || suggestedTenure,
    };

    setApplyLoanState((current) => ({
      ...current,
      errorMessage: '',
      form: nextForm,
    }));
    setApplyLoanErrors(validateLoanApplicationForm(nextForm, loanType));

    setIsLoanExplorerOpen(false);
  };

  const refreshLoanData = async () => {
    await Promise.all([
      loadMyLoans({ page: loansState.page, pageSize: loansState.pageSize }),
      customerAccountService
        .getMyAccounts({ page: 1, pageSize: 100 })
        .then((response) =>
          setAccountsState({
            isLoading: false,
            errorMessage: '',
            items: filterVisibleAccounts(response.items || []),
          })
        )
        .catch(() => null),
    ]);
  };

  const handleApplyLoan = async (event) => {
    event.preventDefault();

    const payload = {
      loanTypeId: Number(applyLoanState.form.loanTypeId),
      accountId: Number(applyLoanState.form.accountId),
      loanAmount: Number(applyLoanState.form.loanAmount),
      tenureMonths: Number(applyLoanState.form.tenureMonths),
    };

    const validationErrors = validateLoanApplicationForm(applyLoanState.form, selectedLoanType);

    if (Object.keys(validationErrors).length) {
      setApplyLoanTouched(
        Object.keys(validationErrors).reduce(
          (accumulator, field) => ({ ...accumulator, [field]: true }),
          {}
        )
      );
      setApplyLoanErrors(validationErrors);
      setApplyLoanState((current) => ({
        ...current,
        errorMessage: Object.values(validationErrors).find(Boolean) || '',
      }));
      return;
    }

    if (selectedLoanType) {
      if (payload.loanAmount < Number(selectedLoanType.minLoanAmount)) {
        setApplyLoanState((current) => ({
          ...current,
          errorMessage: `Minimum amount for ${selectedLoanType.loanName} is ${formatCurrency(
            selectedLoanType.minLoanAmount
          )}.`,
        }));
        return;
      }

      if (payload.loanAmount > Number(selectedLoanType.maxLoanAmount)) {
        setApplyLoanState((current) => ({
          ...current,
          errorMessage: `Maximum amount for ${selectedLoanType.loanName} is ${formatCurrency(
            selectedLoanType.maxLoanAmount
          )}.`,
        }));
        return;
      }

      if (payload.tenureMonths > Number(selectedLoanType.maxTenureMonths)) {
        setApplyLoanState((current) => ({
          ...current,
          errorMessage: `Tenure cannot exceed ${selectedLoanType.maxTenureMonths} months for ${selectedLoanType.loanName}.`,
        }));
        return;
      }
    }

    setApplyLoanState((current) => ({
      ...current,
      isSubmitting: true,
      errorMessage: '',
    }));

    try {
      const response = await customerLoanService.applyLoan(payload);
      const loanDisplayId = getLoanDisplayId(response);

      setApplyLoanState({
        form: INITIAL_APPLY_FORM,
        isSubmitting: false,
        errorMessage: '',
      });
      setApplyLoanErrors({});
      setApplyLoanTouched({});

      setFlashMessage({
        type: 'success',
        text: loanDisplayId
          ? `${response.loanTypeName} application submitted successfully. Reference: ${loanDisplayId}. Current status: ${response.status}.`
          : `${response.loanTypeName} application submitted successfully. Current status: ${response.status}.`,
      });

      setLoansState((current) => ({
        ...current,
        page: 1,
      }));

      await loadMyLoans({ page: 1, pageSize: loansState.pageSize });
    } catch (error) {
      setApplyLoanState((current) => ({
        ...current,
        isSubmitting: false,
        errorMessage: error.message || 'Unable to submit the loan application.',
      }));
    }
  };

  const openSummaryModal = async (loan) => {
    setSummaryModalState({
      isOpen: true,
      isLoading: true,
      isPayingEmi: false,
      errorMessage: '',
      loan,
      summary: null,
    });

    try {
      const response = await customerLoanService.getLoanSummary(loan.loanId);

      setSummaryModalState({
        isOpen: true,
        isLoading: false,
        isPayingEmi: false,
        errorMessage: '',
        loan,
        summary: response,
      });
    } catch (error) {
      setSummaryModalState({
        isOpen: true,
        isLoading: false,
        isPayingEmi: false,
        errorMessage: error.message || 'Unable to load loan summary.',
        loan,
        summary: null,
      });
    }
  };

  const loadRepayments = async (loan, { page, pageSize } = {}) => {
    const targetPage = page ?? repaymentModalState.repayments.page;
    const targetPageSize = pageSize ?? repaymentModalState.repayments.pageSize;

    setRepaymentModalState((current) => ({
      ...current,
      isOpen: true,
      isLoading: true,
      errorMessage: '',
      loan,
      repayments: {
        ...current.repayments,
        page: targetPage,
        pageSize: targetPageSize,
      },
    }));

    try {
      const response = await customerLoanService.getLoanRepayments(loan.loanId, {
        page: targetPage,
        pageSize: targetPageSize,
      });

      setRepaymentModalState((current) => ({
        ...current,
        isOpen: true,
        isLoading: false,
        errorMessage: '',
        loan,
        repayments: {
          ...current.repayments,
          isLoading: false,
          errorMessage: '',
          items: response.items || [],
          page: response.page || targetPage,
          pageSize: response.pageSize || targetPageSize,
          totalCount: response.totalCount || 0,
          totalPages: response.totalPages || 1,
          hasPreviousPage: Boolean(response.hasPreviousPage),
          hasNextPage: Boolean(response.hasNextPage),
        },
      }));
    } catch (error) {
      setRepaymentModalState((current) => ({
        ...current,
        isOpen: true,
        isLoading: false,
        errorMessage: error.message || 'Unable to load EMI schedule.',
        loan,
      }));
    }
  };

  const handleOpenRepayments = async (loan) => {
    await loadRepayments(loan, { page: 1, pageSize: repaymentModalState.repayments.pageSize });
  };

  const closeEmiPaymentModal = () => {
    setEmiPaymentState(createEmiPaymentState());
  };

  const openEmiPaymentModal = ({ loan, emiNumber, source }) => {
    setEmiPaymentState({
      isOpen: true,
      isSubmitting: false,
      errorMessage: '',
      password: '',
      loan,
      emiNumber,
      source,
    });
    setEmiPaymentError('');
    setEmiPaymentTouched(false);
  };

  const handlePayEmi = async ({ loanId, emiNumber, password, successMessage }) => {
    const response = await customerLoanService.payEmi(loanId, emiNumber, { password });
    const repaymentReference = getRepaymentDisplayId(response?.repayment || {});

    setFlashMessage({
      type: 'success',
      text:
        successMessage && repaymentReference
          ? `${successMessage} Reference: ${repaymentReference}.`
          : successMessage || `${repaymentReference} paid successfully.`,
    });

    await refreshLoanData();
    return response;
  };

  const handlePayNextEmi = () => {
    const loanId = summaryModalState.loan?.loanId;
    const emiNumber = summaryModalState.summary?.nextEMI?.emI_Number;

    if (!loanId || !emiNumber) {
      return;
    }

    setSummaryModalState((current) => ({
      ...current,
      errorMessage: '',
    }));

    openEmiPaymentModal({
      loan: summaryModalState.loan,
      emiNumber,
      source: 'summary',
    });
  };

  const handlePayRepayment = (repayment) => {
    if (!repaymentModalState.loan) {
      return;
    }

    setRepaymentModalState((current) => ({
      ...current,
      errorMessage: '',
    }));

    openEmiPaymentModal({
      loan: repaymentModalState.loan,
      emiNumber: repayment.emI_Number,
      source: 'repayment',
    });
  };

  const handleEmiPasswordChange = (value) => {
    setEmiPaymentState((current) => ({
      ...current,
      password: value,
      errorMessage: '',
    }));
    setEmiPaymentError(validateLoanPaymentPassword(value));
  };

  const handleEmiPasswordBlur = () => {
    setEmiPaymentTouched(true);
    setEmiPaymentError(validateLoanPaymentPassword(emiPaymentState.password));
  };

  const handleConfirmEmiPayment = async (event) => {
    event.preventDefault();

    const password = emiPaymentState.password.trim();
    const loanId = emiPaymentState.loan?.loanId;
    const emiNumber = emiPaymentState.emiNumber;

    if (!loanId || !emiNumber) {
      setEmiPaymentState((current) => ({
        ...current,
        errorMessage: 'Select a valid EMI before continuing.',
      }));
      return;
    }

    const passwordError = validateLoanPaymentPassword(password);

    if (passwordError) {
      setEmiPaymentTouched(true);
      setEmiPaymentError(passwordError);
      setEmiPaymentState((current) => ({
        ...current,
        errorMessage: passwordError,
      }));
      return;
    }

    setEmiPaymentState((current) => ({
      ...current,
      isSubmitting: true,
      errorMessage: '',
    }));

    if (emiPaymentState.source === 'summary') {
      setSummaryModalState((current) => ({
        ...current,
        isPayingEmi: true,
        errorMessage: '',
      }));
    }

    if (emiPaymentState.source === 'repayment') {
      setRepaymentModalState((current) => ({
        ...current,
        isPayingEmiNumber: emiNumber,
        errorMessage: '',
      }));
    }

    try {
      await handlePayEmi({
        loanId,
        emiNumber,
        password,
        successMessage: `EMI #${emiNumber} paid successfully.`,
      });

      if (emiPaymentState.source === 'summary') {
        const summary = await customerLoanService.getLoanSummary(loanId);
        setSummaryModalState((current) => ({
          ...current,
          isPayingEmi: false,
          errorMessage: '',
          summary,
        }));
      }

      if (emiPaymentState.source === 'repayment' && repaymentModalState.loan) {
        await loadRepayments(repaymentModalState.loan, {
          page: repaymentModalState.repayments.page,
          pageSize: repaymentModalState.repayments.pageSize,
        });

        if (
          summaryModalState.isOpen &&
          summaryModalState.loan?.loanId === repaymentModalState.loan.loanId
        ) {
          const summary = await customerLoanService.getLoanSummary(
            repaymentModalState.loan.loanId
          );
          setSummaryModalState((current) => ({
            ...current,
            summary,
          }));
        }

        setRepaymentModalState((current) => ({
          ...current,
          isPayingEmiNumber: null,
        }));
      }

      closeEmiPaymentModal();
    } catch (error) {
      setEmiPaymentState((current) => ({
        ...current,
        isSubmitting: false,
        errorMessage: error.message || 'Unable to pay this EMI.',
      }));

      if (emiPaymentState.source === 'summary') {
        setSummaryModalState((current) => ({
          ...current,
          isPayingEmi: false,
        }));
      }

      if (emiPaymentState.source === 'repayment') {
        setRepaymentModalState((current) => ({
          ...current,
          isPayingEmiNumber: null,
        }));
      }
    }
  };

  const closeSummaryModal = () => {
    setSummaryModalState({
      ...createModalState(),
      summary: null,
      isPayingEmi: false,
    });
    closeEmiPaymentModal();
  };

  const closeRepaymentModal = () => {
    setRepaymentModalState({
      ...createModalState(),
      repayments: createPagedState(),
      isPayingEmiNumber: null,
    });
    closeEmiPaymentModal();
  };

  const visibleApplyLoanErrors = Object.fromEntries(
    Object.entries(applyLoanErrors).map(([field, value]) => [field, applyLoanTouched[field] ? value : ''])
  );

  const heroSection = (
    <section className="bg-white rounded-4 shadow-sm border p-4 p-lg-5">
      <div className="d-flex flex-column gap-4">
        <div className="d-flex flex-column flex-xl-row align-items-xl-start justify-content-between gap-4">
          <div>
            <div className="small text-uppercase fw-semibold text-primary mb-2">
              Loans Dashboard
            </div>
            <h1 className="fw-bold mb-2 text-dark">Loans</h1>
            <p className="mb-0 text-secondary fs-5">
              Review your current facilities, explore products in one place, and apply with a guided flow.
            </p>
          </div>

          <div className="d-flex flex-wrap gap-2">
            <button
              type="button"
              className="btn btn-primary rounded-pill px-4 py-2 fw-semibold"
              onClick={() => setIsLoanExplorerOpen(true)}
            >
              <i className="bi bi-search me-2" />
              Explore Loans
            </button>
            <button
              type="button"
              className="btn btn-outline-secondary rounded-pill px-4 py-2 fw-semibold"
              onClick={() => loadMyLoans({ page: loansState.page, pageSize: loansState.pageSize })}
            >
              Refresh Portfolio
            </button>
          </div>
        </div>

        <div className="row g-3">
          {loanOverviewCards.map((item) => (
            <div className="col-12 col-sm-6 col-xl" key={item.label}>
              <div className="h-100 bg-body-tertiary border rounded-4 p-3 p-lg-4">
                <div className="small text-uppercase fw-semibold text-secondary mb-2">
                  {item.label}
                </div>
                <div className="fw-bold text-dark fs-3 mb-2">{item.value}</div>
                <div className="text-secondary">{item.note}</div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );

  const activeLoansSection = (
    <section className="bg-white rounded-4 shadow-sm border p-4">
      <div className="d-flex flex-column flex-lg-row align-items-lg-center justify-content-between gap-3 mb-4">
        <div>
          <h2 className="h4 fw-bold text-dark mb-1">Active Loans Overview</h2>
          <p className="mb-0 text-secondary">
            Your most relevant loans are highlighted here with quick access to summary and repayment actions.
          </p>
        </div>
        <span className="badge text-bg-light rounded-pill px-3 py-2">
          {formatNumber(loansState.totalCount)} loans
        </span>
      </div>

      {loansState.isLoading ? (
        <div className="d-flex justify-content-center py-5">
          <div className="spinner-border text-primary" role="status" />
        </div>
      ) : (
        <div className="row g-4">
          {featuredLoans.map((loan, index) => (
            <div className="col-12 col-xl-4" key={loan.loanId}>
              <div
                className={`h-100 rounded-4 shadow-sm p-4 d-flex flex-column ${
                  index === 0 ? 'bg-primary text-white border-0' : 'bg-white border'
                }`}
              >
                <div className="d-flex align-items-start justify-content-between gap-3 mb-4">
                  <div>
                    <div className={`small mb-2 ${index === 0 ? 'text-white-50' : 'text-secondary'}`}>
                      {getLoanDisplayId(loan) || 'Loan reference pending'}
                    </div>
                    <h3 className="h2 fw-bold mb-0">{loan.loanTypeName}</h3>
                  </div>
                  <span className={`badge rounded-pill px-3 py-2 ${getLoanStatusBadge(loan.status)}`}>
                    {loan.status}
                  </span>
                </div>

                <div className="row g-3 mb-4">
                  <div className="col-6">
                    <div className={`small mb-1 ${index === 0 ? 'text-white-50' : 'text-secondary'}`}>
                      Loan Amount
                    </div>
                    <div className="fw-bold fs-4">{formatCurrency(loan.loanAmount)}</div>
                  </div>
                  <div className="col-6">
                    <div className={`small mb-1 ${index === 0 ? 'text-white-50' : 'text-secondary'}`}>
                      Monthly EMI
                    </div>
                    <div className="fw-bold fs-4">{formatCurrency(loan.emi)}</div>
                  </div>
                  <div className="col-6">
                    <div className={`small mb-1 ${index === 0 ? 'text-white-50' : 'text-secondary'}`}>
                      Interest Rate
                    </div>
                    <div className="fw-semibold">{loan.interestRate}%</div>
                  </div>
                  <div className="col-6">
                    <div className={`small mb-1 ${index === 0 ? 'text-white-50' : 'text-secondary'}`}>
                      Tenure
                    </div>
                    <div className="fw-semibold">{loan.tenureMonths} months</div>
                  </div>
                  <div className="col-12">
                    <div className={`small mb-1 ${index === 0 ? 'text-white-50' : 'text-secondary'}`}>
                      Linked Account
                    </div>
                    <div className="fw-semibold">{loan.accountNumber || 'N/A'}</div>
                  </div>
                  <div className="col-12">
                    <div className={`small mb-1 ${index === 0 ? 'text-white-50' : 'text-secondary'}`}>
                      Timeline
                    </div>
                    <div className="fw-semibold">Applied: {formatDateTime(loan.appliedDate)}</div>
                    <div className={`${index === 0 ? 'text-white-50' : 'text-secondary'} small`}>
                      Disbursed: {formatDateTime(loan.disbursedDate)}
                    </div>
                  </div>
                  {loan.rejectionReason ? (
                    <div className="col-12">
                      <div className="small text-warning-emphasis">{loan.rejectionReason}</div>
                    </div>
                  ) : null}
                </div>

                <div className="d-flex flex-wrap gap-2 mt-auto">
                  <button
                    type="button"
                    className={`btn btn-sm rounded-pill px-3 py-2 fw-semibold ${
                      index === 0 ? 'btn-light' : 'btn-outline-primary'
                    }`}
                    onClick={() => openSummaryModal(loan)}
                  >
                    View Summary
                  </button>
                  <button
                    type="button"
                    className={`btn btn-sm rounded-pill px-3 py-2 fw-semibold ${
                      index === 0 ? 'btn-outline-light' : 'btn-outline-secondary'
                    }`}
                    onClick={() => handleOpenRepayments(loan)}
                    disabled={loan.status !== 'Disbursed'}
                  >
                    Repayments
                  </button>
                </div>
              </div>
            </div>
          ))}

          <div className="col-12 col-xl-4">
            <div className="h-100 rounded-4 bg-body-tertiary border p-4 d-flex flex-column justify-content-between">
              <div>
                <div className="badge bg-primary-subtle text-primary-emphasis rounded-pill px-3 py-2 mb-3">
                  Selected Product
                </div>
                <h3 className="h2 fw-bold text-dark">
                  {selectedLoanType ? selectedLoanType.loanName : 'Explore Loan Products'}
                </h3>
                <p className="text-secondary mb-4">
                  {selectedLoanType
                    ? selectedLoanType.description
                    : 'Open the product explorer to compare interest rate, amount range, tenure, and product code before applying.'}
                </p>
              </div>

              <div className="d-grid gap-2">
                {selectedLoanType ? (
                  <div className="small text-secondary">
                    {getLoanTypeDisplayCode(selectedLoanType) || 'Product code pending'} | {selectedLoanType.interestRate}% | Up to {selectedLoanType.maxTenureMonths} months
                  </div>
                ) : null}
                <button
                  type="button"
                  className="btn btn-primary rounded-pill py-3 fw-semibold"
                  onClick={() => setIsLoanExplorerOpen(true)}
                >
                  {selectedLoanType ? 'Change Loan Product' : 'Explore Loans'}
                </button>
              </div>
            </div>
          </div>

          {!featuredLoans.length ? (
            <div className="col-12">
              <div className="rounded-4 border bg-body-tertiary p-4 text-center text-secondary">
                No loans are available in your profile yet. You can still explore products and start a fresh application.
              </div>
            </div>
          ) : null}
        </div>
      )}
    </section>
  );

  const applySection = (
    <section className="bg-white rounded-4 shadow-sm border p-4 p-lg-5">
      <div className="d-flex flex-column flex-xl-row align-items-xl-center justify-content-between gap-3 mb-4">
        <div>
          <h2 className="h4 fw-bold text-dark mb-1">Apply For A New Loan</h2>
          <p className="mb-0 text-secondary">
            Start by selecting a product from the explorer. The chosen product details then flow into this form automatically.
          </p>
        </div>
        <button
          type="button"
          className="btn btn-outline-primary rounded-pill px-4 py-2 fw-semibold"
          onClick={() => setIsLoanExplorerOpen(true)}
        >
          <i className="bi bi-grid me-2" />
          Explore Loans
        </button>
      </div>

      {applyLoanState.errorMessage ? (
        <div className="alert alert-danger rounded-4 border-0">
          {applyLoanState.errorMessage}
        </div>
      ) : null}

      <div className="row g-4">
        <div className="col-12 col-xl-8">
          <form className="d-grid gap-4" onSubmit={handleApplyLoan}>
            <div className="row g-3">
              <div className="col-12 col-lg-6">
                <label className="form-label fw-semibold text-dark">Step 1: Loan Product</label>
                <div className="input-group">
                  <input
                    type="text"
                    className={`form-control form-control-lg ${
                      visibleApplyLoanErrors.loanTypeId ? 'is-invalid' : ''
                    }`}
                    value={
                      selectedLoanType
                        ? `${selectedLoanType.loanName}${getLoanTypeDisplayCode(selectedLoanType) ? ` | ${getLoanTypeDisplayCode(selectedLoanType)}` : ''}`
                        : ''
                    }
                    placeholder="Select a loan product from explorer"
                    readOnly
                  />
                  {visibleApplyLoanErrors.loanTypeId ? (
                    <div className="invalid-feedback d-block">{visibleApplyLoanErrors.loanTypeId}</div>
                  ) : null}
                  <button
                    type="button"
                    className="btn btn-outline-secondary"
                    onClick={() => setIsLoanExplorerOpen(true)}
                  >
                    Browse
                  </button>
                </div>
                <div className="form-text">
                  {selectedLoanType
                    ? 'You can reopen the explorer anytime to compare and switch to a different product.'
                    : 'Open the explorer to review all available products and pick one.'}
                </div>
              </div>

              <div className="col-12 col-lg-6">
                <label className="form-label fw-semibold text-dark">Step 2: Link Account</label>
                <select
                  className={`form-select form-select-lg ${
                    visibleApplyLoanErrors.accountId ? 'is-invalid' : ''
                  }`}
                  value={applyLoanState.form.accountId}
                  onChange={(event) => handleApplyFormChange('accountId', event.target.value)}
                  onBlur={() => handleApplyFormBlur('accountId')}
                  disabled={!activeAccounts.length}
                >
                  <option value="">Select account</option>
                  {activeAccounts.map((account) => (
                    <option value={account.accountId} key={account.accountId}>
                      {account.accountType} | {account.accountNumber}
                    </option>
                  ))}
                </select>
                {visibleApplyLoanErrors.accountId ? (
                  <div className="invalid-feedback d-block">{visibleApplyLoanErrors.accountId}</div>
                ) : null}
                <div className="form-text">
                  {selectedAccount
                    ? `${selectedAccount.accountType} account selected with available balance ${formatCurrency(selectedAccount.availableBalance)}.`
                    : 'Choose the active account that should be linked to the loan.'}
                </div>
              </div>

              <div className="col-12 col-lg-6">
                <label className="form-label fw-semibold text-dark">Step 3: Loan Amount</label>
                <div className="input-group input-group-lg">
                  <span className="input-group-text bg-white">Rs</span>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    className={`form-control ${visibleApplyLoanErrors.loanAmount ? 'is-invalid' : ''}`}
                    value={applyLoanState.form.loanAmount}
                    onChange={(event) => handleApplyFormChange('loanAmount', event.target.value)}
                    onBlur={() => handleApplyFormBlur('loanAmount')}
                    placeholder="Enter loan amount"
                  />
                </div>
                {visibleApplyLoanErrors.loanAmount ? (
                  <div className="invalid-feedback d-block">{visibleApplyLoanErrors.loanAmount}</div>
                ) : null}
                <div className="form-text">
                  {selectedLoanType
                    ? `Allowed range: ${formatCurrency(selectedLoanType.minLoanAmount)} to ${formatCurrency(selectedLoanType.maxLoanAmount)}.`
                    : 'Choose a product first to see its allowed amount range.'}
                </div>
              </div>

              <div className="col-12 col-lg-6">
                <label className="form-label fw-semibold text-dark">Step 4: Tenure</label>
                <div className="input-group input-group-lg">
                  <input
                    type="number"
                    min="1"
                    className={`form-control ${
                      visibleApplyLoanErrors.tenureMonths ? 'is-invalid' : ''
                    }`}
                    value={applyLoanState.form.tenureMonths}
                    onChange={(event) => handleApplyFormChange('tenureMonths', event.target.value)}
                    onBlur={() => handleApplyFormBlur('tenureMonths')}
                    placeholder="Enter tenure in months"
                  />
                  <span className="input-group-text bg-white">Months</span>
                </div>
                {visibleApplyLoanErrors.tenureMonths ? (
                  <div className="invalid-feedback d-block">{visibleApplyLoanErrors.tenureMonths}</div>
                ) : null}
                <div className="form-text">
                  {selectedLoanType
                    ? `Maximum tenure for ${selectedLoanType.loanName} is ${selectedLoanType.maxTenureMonths} months.`
                    : 'Choose a product first to see the tenure rules.'}
                </div>
              </div>
            </div>

            {!activeAccounts.length ? (
              <div className="alert alert-warning rounded-4 border-0 mb-0">
                You need at least one active account before applying for a loan.
              </div>
            ) : null}

            <button
              type="submit"
              className="btn btn-primary btn-lg rounded-pill py-3 fw-semibold"
              disabled={applyLoanState.isSubmitting || !activeAccounts.length}
            >
              {applyLoanState.isSubmitting ? 'Submitting Loan Application...' : 'Submit Loan Application'}
            </button>
          </form>
        </div>

        <div className="col-12 col-xl-4">
          <div className="d-grid gap-3">
            <div className="rounded-4 border bg-body-tertiary p-4">
              <div className="small text-uppercase fw-semibold text-secondary mb-2">
                Selected Loan Details
              </div>
              {selectedLoanType ? (
                <div className="d-grid gap-3">
                  <div>
                    <div className="h4 fw-bold text-dark mb-1">{selectedLoanType.loanName}</div>
                    <div className="text-secondary">{selectedLoanType.description}</div>
                  </div>
                  <div className="row g-3">
                    <div className="col-6">
                      <div className="small text-secondary mb-1">Product Code</div>
                      <div className="fw-semibold text-dark">
                        {getLoanTypeDisplayCode(selectedLoanType) || 'N/A'}
                      </div>
                    </div>
                    <div className="col-6">
                      <div className="small text-secondary mb-1">Interest</div>
                      <div className="fw-semibold text-dark">{selectedLoanType.interestRate}%</div>
                    </div>
                    <div className="col-6">
                      <div className="small text-secondary mb-1">Minimum</div>
                      <div className="fw-semibold text-dark">
                        {formatCurrency(selectedLoanType.minLoanAmount)}
                      </div>
                    </div>
                    <div className="col-6">
                      <div className="small text-secondary mb-1">Maximum</div>
                      <div className="fw-semibold text-dark">
                        {formatCurrency(selectedLoanType.maxLoanAmount)}
                      </div>
                    </div>
                    <div className="col-12">
                      <div className="small text-secondary mb-1">Tenure Limit</div>
                      <div className="fw-semibold text-dark">
                        Up to {selectedLoanType.maxTenureMonths} months
                      </div>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="text-secondary">
                  No product selected yet. Use the explorer to compare all available loan products and pull one into the form.
                </div>
              )}
            </div>

            <div className="rounded-4 border bg-white p-4">
              <div className="small text-uppercase fw-semibold text-secondary mb-2">
                EMI Estimate
              </div>
              <div className="display-5 fw-bold text-dark mb-3">
                {emiEstimate ? formatCurrency(emiEstimate) : 'Rs 0.00'}
              </div>
              <div className="row g-3">
                <div className="col-12">
                  <div className="small text-secondary mb-1">Linked Account</div>
                  <div className="fw-semibold text-dark">
                    {selectedAccount ? selectedAccount.accountNumber : 'Select account'}
                  </div>
                </div>
                <div className="col-6">
                  <div className="small text-secondary mb-1">Amount</div>
                  <div className="fw-semibold text-dark">
                    {applyLoanState.form.loanAmount
                      ? formatCurrency(applyLoanState.form.loanAmount)
                      : 'Rs 0.00'}
                  </div>
                </div>
                <div className="col-6">
                  <div className="small text-secondary mb-1">Tenure</div>
                  <div className="fw-semibold text-dark">
                    {applyLoanState.form.tenureMonths
                      ? `${applyLoanState.form.tenureMonths} months`
                      : 'Not set'}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );

  const portfolioSection = (
    <section className="bg-white rounded-4 shadow-sm border p-4">
      <div className="d-flex flex-column flex-lg-row align-items-lg-center justify-content-between gap-3 mb-4">
        <div>
          <h2 className="h4 fw-bold text-dark mb-1">My Loan Portfolio</h2>
          <p className="mb-0 text-secondary">
            Full loan history with amount, EMI, rate, tenure, timeline, approval state, and detailed actions.
          </p>
        </div>
        <span className="badge text-bg-light rounded-pill px-3 py-2">
          {loansState.totalCount} loans
        </span>
      </div>

      {loansState.errorMessage ? (
        <div className="alert alert-danger rounded-4 border-0 mb-4">
          {loansState.errorMessage}
        </div>
      ) : null}

      {loansState.isLoading ? (
        <div className="d-flex justify-content-center py-5">
          <div className="spinner-border text-primary" role="status" />
        </div>
      ) : (
        <>
          <div className="table-responsive">
            <table className="table align-middle mb-0">
              <thead className="table-light">
                <tr>
                  <th className="py-3 fw-medium text-secondary">Loan</th>
                  <th className="py-3 fw-medium text-secondary">Account</th>
                  <th className="py-3 fw-medium text-secondary text-end">Amount</th>
                  <th className="py-3 fw-medium text-secondary text-end">EMI</th>
                  <th className="py-3 fw-medium text-secondary">Status</th>
                  <th className="py-3 fw-medium text-secondary">Timeline</th>
                  <th className="py-3 fw-medium text-secondary text-end">Actions</th>
                </tr>
              </thead>
              <tbody>
                {loansState.items.length ? (
                  loansState.items.map((loan) => (
                    <tr key={loan.loanId}>
                      <td className="py-3">
                        <div className="fw-semibold text-dark">{loan.loanTypeName}</div>
                        <div className="text-secondary">
                          {loan.tenureMonths} months at {loan.interestRate}%
                        </div>
                        {getLoanDisplayId(loan) ? (
                          <div className="small text-secondary">{getLoanDisplayId(loan)}</div>
                        ) : null}
                        {loan.rejectionReason ? (
                          <div className="small text-danger pt-1">{loan.rejectionReason}</div>
                        ) : null}
                      </td>
                      <td className="py-3 text-dark">{loan.accountNumber}</td>
                      <td className="py-3 text-end fw-semibold text-dark">
                        {formatCurrency(loan.loanAmount)}
                      </td>
                      <td className="py-3 text-end text-dark">{formatCurrency(loan.emi)}</td>
                      <td className="py-3">
                        <span
                          className={`badge rounded-pill px-3 py-2 ${getLoanStatusBadge(
                            loan.status
                          )}`}
                        >
                          {loan.status}
                        </span>
                      </td>
                      <td className="py-3 text-dark">
                        <div>Applied: {formatDateTime(loan.appliedDate)}</div>
                        <div className="small text-secondary">
                          Disbursed: {formatDateTime(loan.disbursedDate)}
                        </div>
                      </td>
                      <td className="py-3">
                        <div className="d-flex flex-wrap justify-content-end gap-2">
                          <button
                            type="button"
                            className="btn btn-outline-primary btn-sm rounded-pill px-3"
                            onClick={() => openSummaryModal(loan)}
                          >
                            View Summary
                          </button>
                          <button
                            type="button"
                            className="btn btn-outline-secondary btn-sm rounded-pill px-3"
                            onClick={() => handleOpenRepayments(loan)}
                            disabled={loan.status !== 'Disbursed'}
                          >
                            Repayments
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan="7" className="py-5 text-center text-secondary">
                      No loans found in your profile yet.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>

          <PaginationControls
            page={loansState.page}
            totalPages={loansState.totalPages}
            hasPreviousPage={loansState.hasPreviousPage}
            hasNextPage={loansState.hasNextPage}
            onPrevious={() =>
              setLoansState((current) => ({ ...current, page: current.page - 1 }))
            }
            onNext={() =>
              setLoansState((current) => ({ ...current, page: current.page + 1 }))
            }
          />
        </>
      )}
    </section>
  );

  return (
    <AppShellLayout>
      <div className="d-flex flex-column gap-4">
        {heroSection}

        {flashMessage.text ? (
          <div className={`alert alert-${flashMessage.type} rounded-4 border-0 mb-0`}>
            {flashMessage.text}
          </div>
        ) : null}

        {loanTypesState.errorMessage ? (
          <div className="alert alert-danger rounded-4 border-0 mb-0">
            {loanTypesState.errorMessage}
          </div>
        ) : null}

        {accountsState.errorMessage ? (
          <div className="alert alert-danger rounded-4 border-0 mb-0">
            {accountsState.errorMessage}
          </div>
        ) : null}

        {activeLoansSection}
        {applySection}
        {portfolioSection}
      </div>

      <div
        className={`modal fade ${isLoanExplorerOpen ? 'show d-block' : ''}`}
        tabIndex="-1"
        role="dialog"
        aria-modal={isLoanExplorerOpen ? 'true' : 'false'}
        style={{
          backgroundColor: isLoanExplorerOpen ? 'rgba(12, 23, 43, 0.45)' : 'transparent',
        }}
      >
        <div className="modal-dialog modal-xl modal-dialog-centered">
          <div className="modal-content rounded-4 border-0 shadow">
            <div className="modal-header border-bottom-0 pb-0">
              <div>
                <h2 className="modal-title h4 fw-bold mb-1 text-dark">Explore Loan Products</h2>
                <p className="mb-0 text-secondary">
                  Review all available loan products, compare their full rules, and choose one to fill the application form.
                </p>
              </div>
              <button
                type="button"
                className="btn-close"
                aria-label="Close"
                onClick={() => setIsLoanExplorerOpen(false)}
              />
            </div>

            <div className="modal-body pt-4">
              {loanTypesState.isLoading ? (
                <div className="d-flex justify-content-center py-5">
                  <div className="spinner-border text-primary" role="status" />
                </div>
              ) : (
                <div className="row g-3">
                  {loanTypesState.items.map((loanType) => {
                    const isSelected = Number(applyLoanState.form.loanTypeId) === loanType.loanTypeId;

                    return (
                      <div className="col-12 col-lg-6" key={loanType.loanTypeId}>
                        <div
                          className={`h-100 rounded-4 border p-4 ${
                            isSelected ? 'border-primary bg-primary-subtle' : 'bg-white'
                          }`}
                        >
                          <div className="d-flex flex-column flex-md-row align-items-md-start justify-content-between gap-3 mb-3">
                            <div>
                              <div className="small text-uppercase fw-semibold text-secondary mb-2">
                                {getLoanTypeDisplayCode(loanType) || 'Product code pending'}
                              </div>
                              <h3 className="h4 fw-bold text-dark mb-1">{loanType.loanName}</h3>
                              <p className="mb-0 text-secondary">{loanType.description}</p>
                            </div>
                            <button
                              type="button"
                              className={`btn rounded-pill px-4 py-2 fw-semibold flex-shrink-0 text-nowrap ${
                                isSelected ? 'btn-primary' : 'btn-outline-primary'
                              }`}
                              onClick={() => handleSelectLoanType(loanType)}
                              style={{ minWidth: '124px' }}
                            >
                              {isSelected ? 'Selected' : 'Select Loan'}
                            </button>
                          </div>

                          <div className="row g-3">
                            <div className="col-6">
                              <div className="small text-secondary mb-1">Interest Rate</div>
                              <div className="fw-semibold text-dark">{loanType.interestRate}%</div>
                            </div>
                            <div className="col-6">
                              <div className="small text-secondary mb-1">Max Tenure</div>
                              <div className="fw-semibold text-dark">{loanType.maxTenureMonths} months</div>
                            </div>
                            <div className="col-6">
                              <div className="small text-secondary mb-1">Minimum Amount</div>
                              <div className="fw-semibold text-dark">
                                {formatCurrency(loanType.minLoanAmount)}
                              </div>
                            </div>
                            <div className="col-6">
                              <div className="small text-secondary mb-1">Maximum Amount</div>
                              <div className="fw-semibold text-dark">
                                {formatCurrency(loanType.maxLoanAmount)}
                              </div>
                            </div>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      <div
        className={`modal fade ${summaryModalState.isOpen ? 'show d-block' : ''}`}
        tabIndex="-1"
        role="dialog"
        aria-modal={summaryModalState.isOpen ? 'true' : 'false'}
        style={{
          backgroundColor: summaryModalState.isOpen ? 'rgba(12, 23, 43, 0.45)' : 'transparent',
        }}
      >
        <div className="modal-dialog modal-xl modal-dialog-centered">
          <div className="modal-content rounded-4 border-0 shadow">
            <div className="modal-header border-bottom-0 pb-0">
              <div>
                <h2 className="modal-title h4 fw-bold mb-1 text-dark">Loan Summary</h2>
                <p className="mb-0 text-secondary">
                  {summaryModalState.loan?.loanTypeName ||
                    summaryModalState.summary?.loanType ||
                    'Selected loan'}
                </p>
              </div>
              <button
                type="button"
                className="btn-close"
                aria-label="Close"
                onClick={closeSummaryModal}
              />
            </div>

            <div className="modal-body pt-4">
              {summaryModalState.isLoading ? (
                <div className="d-flex justify-content-center py-5">
                  <div className="spinner-border text-primary" role="status" />
                </div>
              ) : summaryModalState.errorMessage ? (
                <div className="alert alert-danger rounded-4 border-0 mb-0">
                  {summaryModalState.errorMessage}
                </div>
              ) : summaryModalState.summary ? (
                <div className="d-grid gap-4">
                  <div className="row g-3">
                    <div className="col-md-6">
                      <div className="rounded-4 border p-3 h-100">
                        <div className="small text-secondary mb-1">Loan Reference</div>
                        <div className="fw-semibold text-dark">
                          {getLoanDisplayId(summaryModalState.summary) || 'Not available'}
                        </div>
                      </div>
                    </div>
                    <div className="col-md-6">
                      <div className="rounded-4 border p-3 h-100">
                        <div className="small text-secondary mb-1">Loan Type Code</div>
                        <div className="fw-semibold text-dark">
                          {summaryLoanType ? getLoanTypeDisplayCode(summaryLoanType) || 'N/A' : 'N/A'}
                        </div>
                      </div>
                    </div>
                    <div className="col-md-4">
                      <div className="rounded-4 border p-3 h-100">
                        <div className="small text-secondary mb-1">Loan Amount</div>
                        <div className="fw-bold text-dark fs-4">
                          {formatCurrency(summaryModalState.summary.loanAmount)}
                        </div>
                      </div>
                    </div>
                    <div className="col-md-4">
                      <div className="rounded-4 border p-3 h-100">
                        <div className="small text-secondary mb-1">Paid EMIs</div>
                        <div className="fw-bold text-dark fs-4">
                          {formatNumber(summaryModalState.summary.paidEMIs)}
                        </div>
                      </div>
                    </div>
                    <div className="col-md-4">
                      <div className="rounded-4 border p-3 h-100">
                        <div className="small text-secondary mb-1">Remaining EMIs</div>
                        <div className="fw-bold text-dark fs-4">
                          {formatNumber(summaryModalState.summary.remainingEMIs)}
                        </div>
                      </div>
                    </div>
                    <div className="col-md-6">
                      <div className="rounded-4 border p-3 h-100 bg-body-tertiary">
                        <div className="small text-secondary mb-1">Total Amount Paid</div>
                        <div className="fw-bold text-dark fs-4">
                          {formatCurrency(summaryModalState.summary.totalAmountPaid)}
                        </div>
                      </div>
                    </div>
                    <div className="col-md-6">
                      <div className="rounded-4 border p-3 h-100 bg-body-tertiary">
                        <div className="small text-secondary mb-1">Amount Remaining</div>
                        <div className="fw-bold text-dark fs-4">
                          {formatCurrency(summaryModalState.summary.totalAmountRemaining)}
                        </div>
                      </div>
                    </div>
                  </div>

                  <div className="row g-3">
                    <div className="col-md-6">
                      <div className="rounded-4 border p-3 h-100">
                        <div className="small text-secondary mb-1">Account Number</div>
                        <div className="fw-semibold text-dark">
                          {summaryModalState.summary.accountNumber}
                        </div>
                        <div className="small text-secondary pt-2">
                          {summaryModalState.summary.status} | {summaryModalState.summary.interestRate}% |{' '}
                          {summaryModalState.summary.tenureMonths} months
                        </div>
                      </div>
                    </div>
                    <div className="col-md-6">
                      <div className="rounded-4 border p-3 h-100">
                        <div className="small text-secondary mb-1">Next EMI</div>
                        {summaryModalState.summary.nextEMI ? (
                          <>
                            <div className="fw-semibold text-dark">
                              EMI #{summaryModalState.summary.nextEMI.emI_Number}
                            </div>
                            <div className="small text-secondary pt-2">
                              Due {formatDateTime(summaryModalState.summary.nextEMI.dueDate)}
                            </div>
                            <div className="small text-secondary">
                              Amount {formatCurrency(summaryModalState.summary.nextEMI.amount)}
                            </div>
                          </>
                        ) : (
                          <div className="fw-semibold text-dark">All EMIs are completed.</div>
                        )}
                      </div>
                    </div>
                  </div>

                  {summaryModalState.summary.nextEMI &&
                  summaryModalState.summary.status === 'Disbursed' ? (
                    <div className="d-flex justify-content-end">
                      <button
                        type="button"
                        className="btn btn-primary rounded-4 px-4"
                        onClick={handlePayNextEmi}
                        disabled={summaryModalState.isPayingEmi || emiPaymentState.isSubmitting}
                      >
                        {summaryModalState.isPayingEmi
                          ? 'Paying...'
                          : `Pay EMI #${summaryModalState.summary.nextEMI.emI_Number}`}
                      </button>
                    </div>
                  ) : null}
                </div>
              ) : null}
            </div>
          </div>
        </div>
      </div>

      <div
        className={`modal fade ${repaymentModalState.isOpen ? 'show d-block' : ''}`}
        tabIndex="-1"
        role="dialog"
        aria-modal={repaymentModalState.isOpen ? 'true' : 'false'}
        style={{
          backgroundColor: repaymentModalState.isOpen ? 'rgba(12, 23, 43, 0.45)' : 'transparent',
        }}
      >
        <div className="modal-dialog modal-xl modal-dialog-centered">
          <div className="modal-content rounded-4 border-0 shadow">
            <div className="modal-header border-bottom-0 pb-0">
              <div>
                <h2 className="modal-title h4 fw-bold mb-1 text-dark">EMI Repayment Schedule</h2>
                <p className="mb-0 text-secondary">
                  {repaymentModalState.loan?.loanTypeName || 'Selected loan'}
                </p>
              </div>
              <button
                type="button"
                className="btn-close"
                aria-label="Close"
                onClick={closeRepaymentModal}
              />
            </div>

            <div className="modal-body pt-4">
              {repaymentModalState.errorMessage ? (
                <div className="alert alert-danger rounded-4 border-0">
                  {repaymentModalState.errorMessage}
                </div>
              ) : null}

              {repaymentModalState.isLoading ? (
                <div className="d-flex justify-content-center py-5">
                  <div className="spinner-border text-primary" role="status" />
                </div>
              ) : (
                <>
                  <div className="table-responsive">
                    <table className="table align-middle mb-0">
                      <thead className="table-light">
                        <tr>
                          <th className="py-3 fw-medium text-secondary">EMI Number</th>
                          <th className="py-3 fw-medium text-secondary">Due Date</th>
                          <th className="py-3 fw-medium text-secondary text-end">Amount</th>
                          <th className="py-3 fw-medium text-secondary">Status</th>
                          <th className="py-3 fw-medium text-secondary text-end">Action</th>
                        </tr>
                      </thead>
                      <tbody>
                        {repaymentModalState.repayments.items.length ? (
                          repaymentModalState.repayments.items.map((repayment) => (
                            <tr key={repayment.loanRepaymentId}>
                              <td className="py-3 fw-semibold text-dark">
                                {getRepaymentDisplayId(repayment) ? (
                                  <div>{getRepaymentDisplayId(repayment)}</div>
                                ) : null}
                                <div className="small text-secondary">EMI #{repayment.emI_Number}</div>
                              </td>
                              <td className="py-3 text-dark">
                                {formatDateTime(repayment.paymentDate)}
                              </td>
                              <td className="py-3 text-end fw-semibold text-dark">
                                {formatCurrency(repayment.amountPaid)}
                              </td>
                              <td className="py-3">
                                <span
                                  className={`badge rounded-pill px-3 py-2 ${
                                    repayment.isPaid
                                      ? 'bg-success-subtle text-success-emphasis'
                                      : 'bg-warning-subtle text-warning-emphasis'
                                  }`}
                                >
                                  {repayment.isPaid ? 'Paid' : 'Pending'}
                                </span>
                              </td>
                              <td className="py-3 text-end">
                                <button
                                  type="button"
                                  className="btn btn-outline-primary btn-sm rounded-4 px-3"
                                  onClick={() => handlePayRepayment(repayment)}
                                  disabled={
                                    repayment.isPaid ||
                                    repaymentModalState.isPayingEmiNumber === repayment.emI_Number ||
                                    emiPaymentState.isSubmitting
                                  }
                                >
                                  {repaymentModalState.isPayingEmiNumber === repayment.emI_Number
                                    ? 'Paying...'
                                    : 'Pay EMI'}
                                </button>
                              </td>
                            </tr>
                          ))
                        ) : (
                          <tr>
                            <td colSpan="5" className="py-5 text-center text-secondary">
                              No EMI schedule available for this loan.
                            </td>
                          </tr>
                        )}
                      </tbody>
                    </table>
                  </div>

                  <PaginationControls
                    page={repaymentModalState.repayments.page}
                    totalPages={repaymentModalState.repayments.totalPages}
                    hasPreviousPage={repaymentModalState.repayments.hasPreviousPage}
                    hasNextPage={repaymentModalState.repayments.hasNextPage}
                    onPrevious={() =>
                      loadRepayments(repaymentModalState.loan, {
                        page: repaymentModalState.repayments.page - 1,
                        pageSize: repaymentModalState.repayments.pageSize,
                      })
                    }
                    onNext={() =>
                      loadRepayments(repaymentModalState.loan, {
                        page: repaymentModalState.repayments.page + 1,
                        pageSize: repaymentModalState.repayments.pageSize,
                      })
                    }
                  />
                </>
              )}
            </div>
          </div>
        </div>
      </div>

      <div
        className={`modal fade ${emiPaymentState.isOpen ? 'show d-block' : ''}`}
        tabIndex="-1"
        role="dialog"
        aria-modal={emiPaymentState.isOpen ? 'true' : 'false'}
        style={{
          backgroundColor: emiPaymentState.isOpen ? 'rgba(12, 23, 43, 0.45)' : 'transparent',
        }}
      >
        <div className="modal-dialog modal-dialog-centered">
          <div className="modal-content rounded-4 border-0 shadow">
            <div className="modal-header border-bottom-0 pb-0">
              <div>
                <h2 className="modal-title h4 fw-bold mb-1 text-dark">Confirm EMI Payment</h2>
                <p className="mb-0 text-secondary">
                  Enter your account password before paying this EMI.
                </p>
              </div>
              <button
                type="button"
                className="btn-close"
                aria-label="Close"
                onClick={closeEmiPaymentModal}
                disabled={emiPaymentState.isSubmitting}
              />
            </div>

            <div className="modal-body pt-4">
              {emiPaymentState.errorMessage ? (
                <div className="alert alert-danger rounded-4 border-0">
                  {emiPaymentState.errorMessage}
                </div>
              ) : null}

              <form className="d-grid gap-3" onSubmit={handleConfirmEmiPayment}>
                <div className="rounded-4 border bg-body-tertiary p-3">
                  <div className="small text-secondary mb-1">Loan</div>
                  <div className="fw-semibold text-dark">
                    {emiPaymentState.loan
                      ? getLoanDisplayId(emiPaymentState.loan) || 'Not available'
                      : 'N/A'}
                  </div>
                  <div className="small text-secondary pt-2">
                    EMI #{emiPaymentState.emiNumber || 'N/A'}
                  </div>
                </div>

                <div>
                  <label className="form-label text-secondary">Account Password</label>
                  <PasswordField
                    className={`form-control form-control-lg rounded-4 ${
                      emiPaymentTouched && emiPaymentError ? 'is-invalid' : ''
                    }`}
                    value={emiPaymentState.password}
                    onChange={(event) => handleEmiPasswordChange(event.target.value)}
                    onBlur={handleEmiPasswordBlur}
                    placeholder="Enter your password"
                    autoComplete="current-password"
                  />
                  {emiPaymentTouched && emiPaymentError ? (
                    <div className="invalid-feedback d-block">{emiPaymentError}</div>
                  ) : null}
                </div>

                <div className="d-flex justify-content-end gap-2 pt-2">
                  <button
                    type="button"
                    className="btn btn-outline-secondary rounded-4 px-4"
                    onClick={closeEmiPaymentModal}
                    disabled={emiPaymentState.isSubmitting}
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="btn btn-primary rounded-4 px-4"
                    disabled={emiPaymentState.isSubmitting}
                  >
                    {emiPaymentState.isSubmitting ? 'Paying EMI...' : 'Confirm Payment'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      </div>
    </AppShellLayout>
  );
}

export default CustomerLoansPage;
