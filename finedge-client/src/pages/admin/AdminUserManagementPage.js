import { useEffect, useMemo, useState } from 'react';
import axios from 'axios';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';

import PasswordField from 'components/common/PasswordField';
import AppShellLayout from 'layouts/AppShellLayout';
import { adminUserService } from 'services/adminUserService';
import { filterVisibleAccounts } from 'utils/accountVisibility';
import { formatCurrency, formatNumber, getInitials } from 'utils/formatters';
import { validateEmployeeForm } from 'utils/formValidation';
import {
  getBeneficiaryDisplayId,
  getCustomerDisplayId,
  getLoanDisplayId,
  getTransactionDisplayId,
} from 'utils/referenceIds';
import {
  formatTransactionTypeLabel,
  getTransactionFlowEntries,
  getTransactionFlowText,
} from 'utils/transactionDisplay';

const TAB_CONFIG = {
  employees: {
    key: 'employees',
    label: 'Employees',
    emptyMessage: 'No employees found for the current filters.',
  },
  customers: {
    key: 'customers',
    label: 'Customers',
    emptyMessage: 'No customers found for the current filters.',
  },
};

const DEFAULT_PAGE_SIZE = 5;
const INITIAL_EMPLOYEE_FORM = {
  firstName: '',
  lastName: '',
  email: '',
  password: '',
  phoneNumber: '',
  gender: '',
  dateOfBirth: '',
};

const SORT_OPTIONS = [
  { value: 'fullName-asc', label: 'Name A-Z' },
  { value: 'fullName-desc', label: 'Name Z-A' },
  { value: 'email-asc', label: 'Email A-Z' },
  { value: 'email-desc', label: 'Email Z-A' },
  { value: 'createdAt-desc', label: 'Newest Joined' },
  { value: 'createdAt-asc', label: 'Oldest Joined' },
  { value: 'lastLoginAt-desc', label: 'Latest Login' },
  { value: 'lastLoginAt-asc', label: 'Oldest Login' },
];

const createListState = () => ({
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

const formatJoinedDate = (value) => {
  if (!value) {
    return 'N/A';
  }

  return new Intl.DateTimeFormat('en-CA', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date(value));
};

const formatDateTime = (value) => {
  if (!value) {
    return 'No login yet';
  }

  return new Intl.DateTimeFormat('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(new Date(value));
};

const formatReportCurrency = (value = 0) =>
  `INR ${new Intl.NumberFormat('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(Number(value || 0))}`;

const formatDateInputValue = (value) => {
  if (!value) {
    return '';
  }

  const date = new Date(value);
  const year = date.getFullYear();
  const month = `${date.getMonth() + 1}`.padStart(2, '0');
  const day = `${date.getDate()}`.padStart(2, '0');

  return `${year}-${month}-${day}`;
};

const getTodayDateInputValue = () => formatDateInputValue(new Date());

const getDaysAgoDateInputValue = (days) => {
  const date = new Date();
  date.setDate(date.getDate() - days);
  return formatDateInputValue(date);
};

const isTransactionWithinRange = (transactionDate, fromDate, toDate) => {
  if (!transactionDate) {
    return false;
  }

  const transaction = new Date(transactionDate);

  if (fromDate) {
    const from = new Date(fromDate);
    from.setHours(0, 0, 0, 0);

    if (transaction < from) {
      return false;
    }
  }

  if (toDate) {
    const to = new Date(toDate);
    to.setHours(23, 59, 59, 999);

    if (transaction > to) {
      return false;
    }
  }

  return true;
};

const getStatusBadgeClass = (status = '') => {
  const normalizedStatus = status.toLowerCase();

  if (
    normalizedStatus.includes('active') ||
    normalizedStatus.includes('completed') ||
    normalizedStatus.includes('disbursed')
  ) {
    return 'text-success bg-success-subtle';
  }

  if (normalizedStatus.includes('pending')) {
    return 'text-warning bg-warning-subtle';
  }

  if (
    normalizedStatus.includes('inactive') ||
    normalizedStatus.includes('rejected') ||
    normalizedStatus.includes('failed')
  ) {
    return 'text-danger bg-danger-subtle';
  }

  return 'text-primary bg-primary-subtle';
};

const sanitizeDisplayText = (value = '') =>
  String(value || '')
    .replace(/\u20B9/g, 'INR ')
    .replace(/[–—]/g, '-')
    .replace(/\bLoan\s*#\d+\b/gi, 'Loan')
    .replace(/#\d+/g, '')
    .replace(/[^\x20-\x7E]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

const getTransactionDescription = (transaction) => {
  if (!transaction) {
    return 'No remarks';
  }

  if (transaction.transactionType === 'LoanDisbursement') {
    return 'Loan disbursement credited to account';
  }

  return sanitizeDisplayText(transaction.remarks || '') || 'No remarks';
};

const loadImageAsDataUrl = async (src) => {
  const response = await axios.get(src, { responseType: 'blob' });
  const blob = response.data;

  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => resolve(reader.result);
    reader.onerror = reject;
    reader.readAsDataURL(blob);
  });
};

const compareValues = (aValue, bValue, direction) => {
  if (aValue === bValue) {
    return 0;
  }

  if (aValue === null || aValue === undefined || aValue === '') {
    return 1;
  }

  if (bValue === null || bValue === undefined || bValue === '') {
    return -1;
  }

  const normalizedA = typeof aValue === 'string' ? aValue.toLowerCase() : aValue;
  const normalizedB = typeof bValue === 'string' ? bValue.toLowerCase() : bValue;

  if (normalizedA > normalizedB) {
    return direction === 'asc' ? 1 : -1;
  }

  return direction === 'asc' ? -1 : 1;
};

function AdminUserManagementPage() {
  const [activeTab, setActiveTab] = useState(TAB_CONFIG.employees.key);
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState('active');
  const [sortValue, setSortValue] = useState('createdAt-desc');
  const [employeeReloadToken, setEmployeeReloadToken] = useState(0);
  const [flashMessage, setFlashMessage] = useState({ type: '', text: '' });
  const [employeeState, setEmployeeState] = useState(createListState);
  const [customerState, setCustomerState] = useState(createListState);
  const [employeeModalState, setEmployeeModalState] = useState({
    isOpen: false,
    isSubmitting: false,
    errorMessage: '',
  });
  const [employeeForm, setEmployeeForm] = useState(INITIAL_EMPLOYEE_FORM);
  const [employeeFormErrors, setEmployeeFormErrors] = useState({});
  const [employeeFormTouched, setEmployeeFormTouched] = useState({});
  const [statusToggleUserId, setStatusToggleUserId] = useState(null);
  const [detailsState, setDetailsState] = useState({
    isLoading: false,
    errorMessage: '',
    user: null,
    isOpen: false,
    userId: null,
    transactionPage: 1,
    transactionPageSize: 10,
    isExporting: false,
  });
  const [transactionFilterState, setTransactionFilterState] = useState({
    fromDate: '',
    toDate: '',
  });

  const currentState = activeTab === TAB_CONFIG.employees.key ? employeeState : customerState;

  const normalizedSearch = searchTerm.trim().toLowerCase();
  const [sortField, sortDirection] = sortValue.split('-');

  useEffect(() => {
    let isMounted = true;

    const loadEmployees = async () => {
      setEmployeeState((current) => ({
        ...current,
        isLoading: true,
        errorMessage: '',
      }));

      try {
        const response = await adminUserService.getEmployees({
          page: employeeState.page,
          pageSize: employeeState.pageSize,
          isActive: statusFilter === 'all' ? undefined : statusFilter === 'active',
        });

        if (!isMounted) {
          return;
        }

        setEmployeeState((current) => ({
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
        if (!isMounted) {
          return;
        }

        setEmployeeState((current) => ({
          ...current,
          isLoading: false,
          errorMessage: error.message || 'Unable to load employees.',
        }));
      }
    };

    loadEmployees();

    return () => {
      isMounted = false;
    };
  }, [employeeReloadToken, employeeState.page, employeeState.pageSize, statusFilter]);

  useEffect(() => {
    let isMounted = true;

    const loadCustomers = async () => {
      setCustomerState((current) => ({
        ...current,
        isLoading: true,
        errorMessage: '',
      }));

      try {
        const response = await adminUserService.getCustomers({
          page: customerState.page,
          pageSize: customerState.pageSize,
          isActive: statusFilter === 'all' ? undefined : statusFilter === 'active',
        });

        if (!isMounted) {
          return;
        }

        setCustomerState((current) => ({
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
        if (!isMounted) {
          return;
        }

        setCustomerState((current) => ({
          ...current,
          isLoading: false,
          errorMessage: error.message || 'Unable to load customers.',
        }));
      }
    };

    loadCustomers();

    return () => {
      isMounted = false;
    };
  }, [customerState.page, customerState.pageSize, statusFilter]);

  useEffect(() => {
    if (!flashMessage.text) {
      return undefined;
    }

    const timeoutId = window.setTimeout(() => {
      setFlashMessage({ type: '', text: '' });
    }, 4000);

    return () => window.clearTimeout(timeoutId);
  }, [flashMessage]);

  const displayedItems = useMemo(() => {
    const filtered = currentState.items.filter((item) => {
      if (statusFilter === 'active' && !item.isActive) {
        return false;
      }

      if (statusFilter === 'inactive' && item.isActive) {
        return false;
      }

      if (!normalizedSearch) {
        return true;
      }

      return [item.fullName, item.email, item.phoneNumber, item.role, getCustomerDisplayId(item)]
        .filter(Boolean)
        .some((value) => String(value).toLowerCase().includes(normalizedSearch));
    });

    return [...filtered].sort((a, b) => {
      if (sortField === 'createdAt' || sortField === 'lastLoginAt') {
        return compareValues(
          a[sortField] ? new Date(a[sortField]).getTime() : null,
          b[sortField] ? new Date(b[sortField]).getTime() : null,
          sortDirection
        );
      }

      return compareValues(a[sortField], b[sortField], sortDirection);
    });
  }, [currentState.items, normalizedSearch, sortDirection, sortField, statusFilter]);

  const setPageForTab = (nextPage) => {
    if (activeTab === TAB_CONFIG.employees.key) {
      setEmployeeState((current) => ({ ...current, page: nextPage }));
      return;
    }

    setCustomerState((current) => ({ ...current, page: nextPage }));
  };

  const handleTabChange = (tabKey) => {
    setActiveTab(tabKey);
    setSearchTerm('');
    setFlashMessage({ type: '', text: '' });
  };

  const closeEmployeeModal = () => {
    setEmployeeModalState({
      isOpen: false,
      isSubmitting: false,
      errorMessage: '',
    });
    setEmployeeForm(INITIAL_EMPLOYEE_FORM);
    setEmployeeFormErrors({});
    setEmployeeFormTouched({});
  };

  const handleOpenEmployeeModal = () => {
    setEmployeeModalState({
      isOpen: true,
      isSubmitting: false,
      errorMessage: '',
    });
    setEmployeeForm(INITIAL_EMPLOYEE_FORM);
    setEmployeeFormErrors({});
    setEmployeeFormTouched({});
  };

  const handleEmployeeFormChange = (field, value) => {
    const nextEmployeeForm = {
      ...employeeForm,
      [field]: value,
    };

    setEmployeeForm(nextEmployeeForm);
    setEmployeeFormErrors(validateEmployeeForm(nextEmployeeForm));
  };

  const handleEmployeeFormBlur = (field) => {
    setEmployeeFormTouched((current) => ({
      ...current,
      [field]: true,
    }));
    setEmployeeFormErrors(validateEmployeeForm(employeeForm));
  };

  const handleCreateEmployee = async () => {
    const trimmedPayload = {
      firstName: employeeForm.firstName.trim(),
      lastName: employeeForm.lastName.trim(),
      email: employeeForm.email.trim(),
      password: employeeForm.password,
      phoneNumber: employeeForm.phoneNumber.trim(),
      gender: employeeForm.gender,
      dateOfBirth: employeeForm.dateOfBirth,
    };

    const validationErrors = validateEmployeeForm(trimmedPayload);

    if (Object.keys(validationErrors).length) {
      setEmployeeFormTouched(
        Object.keys(validationErrors).reduce(
          (accumulator, field) => ({ ...accumulator, [field]: true }),
          {}
        )
      );
      setEmployeeFormErrors(validationErrors);
      return;
    }

    setEmployeeModalState((current) => ({
      ...current,
      isSubmitting: true,
      errorMessage: '',
    }));

    try {
      await adminUserService.createEmployee(trimmedPayload);

      closeEmployeeModal();
      setActiveTab(TAB_CONFIG.employees.key);
      setStatusFilter('active');
      setSearchTerm('');
      setEmployeeState((current) => ({
        ...current,
        page: 1,
      }));
      setEmployeeReloadToken((current) => current + 1);
      setFlashMessage({
        type: 'success',
        text: `${trimmedPayload.firstName} ${trimmedPayload.lastName} was added successfully.`,
      });
    } catch (error) {
      setEmployeeModalState((current) => ({
        ...current,
        isSubmitting: false,
        errorMessage: error.message || 'Unable to create employee.',
      }));
    }
  };

  const handleStatusToggle = async (user) => {
    setStatusToggleUserId(user.userId);

    try {
      if (activeTab === TAB_CONFIG.employees.key) {
        await adminUserService.toggleEmployeeStatus(user.userId);
        setEmployeeState((current) => ({
          ...current,
          items: current.items.map((item) =>
            item.userId === user.userId ? { ...item, isActive: !item.isActive } : item
          ),
        }));
      } else {
        await adminUserService.toggleCustomerStatus(user.userId);
        setCustomerState((current) => ({
          ...current,
          items: current.items.map((item) =>
            item.userId === user.userId ? { ...item, isActive: !item.isActive } : item
          ),
        }));
      }

      setFlashMessage({
        type: 'success',
        text: `${user.fullName} is now ${user.isActive ? 'inactive' : 'active'}.`,
      });
    } catch (error) {
      setFlashMessage({
        type: 'danger',
        text: error.message || 'Unable to update user status.',
      });
    } finally {
      setStatusToggleUserId(null);
    }
  };

  const visibleEmployeeFormErrors = Object.fromEntries(
    Object.entries(employeeFormErrors).map(([field, value]) => [field, employeeFormTouched[field] ? value : ''])
  );

  const loadCustomerOverview = async (userId, page = 1, filters = transactionFilterState) => {
    setDetailsState((current) => ({
      ...current,
      isLoading: true,
      errorMessage: '',
      user: current.userId === userId && current.user ? current.user : null,
      isOpen: true,
      userId,
      transactionPage: page,
    }));

    try {
      const response = await adminUserService.getComprehensiveCustomerDetails(userId, {
        page,
        pageSize: detailsState.transactionPageSize,
        sortBy: 'date',
        sortDescending: true,
        fromDate: filters.fromDate || undefined,
        toDate: filters.toDate || undefined,
      });

      setDetailsState((current) => ({
        ...current,
        isLoading: false,
        errorMessage: '',
        user: response,
        isOpen: true,
        userId,
        transactionPage: response.transactions?.page || page,
        transactionPageSize: response.transactions?.pageSize || current.transactionPageSize,
      }));
    } catch (error) {
      setDetailsState((current) => ({
        ...current,
        isLoading: false,
        errorMessage: error.message || 'Unable to load user details.',
        user: null,
        isOpen: true,
        userId,
        transactionPage: page,
      }));
    }
  };

  const handleViewDetails = async (user) => {
    if (activeTab !== TAB_CONFIG.customers.key) {
      return;
    }

    const nextFilters = {
      fromDate: '',
      toDate: '',
    };

    setTransactionFilterState(nextFilters);
    await loadCustomerOverview(user.userId, 1, nextFilters);
  };

  const filteredTransactions = useMemo(() => {
    const items = detailsState.user?.transactions?.items || [];

    if (!transactionFilterState.fromDate && !transactionFilterState.toDate) {
      return items;
    }

    return items.filter((transaction) =>
      isTransactionWithinRange(
        transaction.transactionDate,
        transactionFilterState.fromDate,
        transactionFilterState.toDate
      )
    );
  }, [detailsState.user, transactionFilterState.fromDate, transactionFilterState.toDate]);

  const getExportTransactions = async (userId) => {
    const hasCustomRange =
      Boolean(transactionFilterState.fromDate) || Boolean(transactionFilterState.toDate);

    if (!hasCustomRange) {
      const response = await adminUserService.getComprehensiveCustomerDetails(userId, {
        page: 1,
        pageSize: 15,
        sortBy: 'date',
        sortDescending: true,
      });

      return {
        transactions: response.transactions?.items || [],
        loans: response.loans || [],
        accounts: response.accounts || [],
        beneficiaries: response.beneficiaries || [],
        customer: response,
        filterLabel: 'Latest 15 transactions',
      };
    }

    const firstPage = await adminUserService.getComprehensiveCustomerDetails(userId, {
      page: 1,
      pageSize: 100,
      sortBy: 'date',
      sortDescending: true,
      fromDate: transactionFilterState.fromDate || undefined,
      toDate: transactionFilterState.toDate || undefined,
    });

    const totalPages = firstPage.transactions?.totalPages || 1;
    const pageRequests = [];

    for (let page = 2; page <= totalPages; page += 1) {
      pageRequests.push(
        adminUserService.getComprehensiveCustomerDetails(userId, {
          page,
          pageSize: 100,
          sortBy: 'date',
          sortDescending: true,
          fromDate: transactionFilterState.fromDate || undefined,
          toDate: transactionFilterState.toDate || undefined,
        })
      );
    }

    const extraPages = pageRequests.length ? await Promise.all(pageRequests) : [];
    const transactions = [firstPage, ...extraPages].flatMap(
      (response) => response.transactions?.items || []
    );

    return {
      transactions,
      loans: firstPage.loans || [],
      accounts: firstPage.accounts || [],
      beneficiaries: firstPage.beneficiaries || [],
      customer: firstPage,
      filterLabel: `${transactionFilterState.fromDate || 'Start'} to ${
        transactionFilterState.toDate || 'Today'
      }`,
    };
  };

  const handleDownloadCustomerReport = async () => {
    if (!detailsState.userId) {
      return;
    }

    setDetailsState((current) => ({
      ...current,
      isExporting: true,
    }));

    try {
      const { customer, accounts, loans, transactions, filterLabel } =
        await getExportTransactions(detailsState.userId);
      const visibleAccounts = filterVisibleAccounts(accounts);
      const logoDataUrl = await loadImageAsDataUrl('/assets/branding/finedge-logo.png');
      const doc = new jsPDF();
      const customerName =
        `${customer.firstName || ''} ${customer.lastName || ''}`.trim() || customer.fullName;
      const reportDate = new Intl.DateTimeFormat('en-IN', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      }).format(new Date());

      doc.setFillColor(15, 34, 74);
      doc.rect(0, 0, 210, 30, 'F');
      doc.addImage(logoDataUrl, 'PNG', 14, 7, 44, 14);
      doc.setTextColor(255, 255, 255);
      doc.setFontSize(18);
      doc.text('Customer Financial Report', 140, 14, { align: 'center' });
      doc.setFontSize(9);
      doc.text(`Generated ${reportDate}`, 140, 21, { align: 'center' });

      doc.setTextColor(22, 28, 45);
      doc.setFillColor(244, 247, 252);
      doc.roundedRect(14, 36, 182, 34, 4, 4, 'F');
      doc.setFontSize(13);
      doc.text(customerName || 'Customer', 18, 46);
      doc.setFontSize(10);
      doc.text(`Email: ${customer.email || 'N/A'}`, 18, 56);
      doc.text(`Phone: ${customer.phoneNumber || 'N/A'}`, 18, 63);
      doc.text(`Customer ID: ${getCustomerDisplayId(customer) || 'N/A'}`, 110, 49);
      doc.text(`Transaction Range: ${filterLabel}`, 110, 56);
      doc.text(`Accounts: ${formatNumber(visibleAccounts.length)}`, 110, 63);

      doc.setFontSize(12);
      doc.setTextColor(15, 34, 74);
      doc.text('Customer Profile Summary', 14, 78);
      autoTable(doc, {
        startY: 82,
        head: [['Profile', 'Value', 'KYC', 'Value']],
        body: [
          ['Full Name', customerName || 'N/A', 'PAN Number', customer.customerDetail?.panNumber || 'N/A'],
          ['Gender', customer.gender || 'N/A', 'Aadhaar Number', customer.customerDetail?.aadhaarNumber || 'N/A'],
          ['Date of Birth', formatDateTime(customer.dateOfBirth), 'Nationality', customer.customerDetail?.nationality || 'N/A'],
          ['Address', customer.customerDetail?.address || 'N/A', 'City / State', customer.customerDetail ? `${customer.customerDetail.city}, ${customer.customerDetail.state}` : 'N/A'],
        ],
        theme: 'grid',
        styles: { fontSize: 9, cellPadding: 3 },
        headStyles: { fillColor: [15, 34, 74] },
      });

      doc.setFontSize(12);
      doc.setTextColor(18, 113, 166);
      doc.text('Account Portfolio', 14, doc.lastAutoTable.finalY + 8);
      autoTable(doc, {
        startY: doc.lastAutoTable.finalY + 11,
        head: [['Account Number', 'Type', 'Branch', 'Balance', 'Available', 'Status']],
        body: visibleAccounts.length
          ? visibleAccounts.map((account) => [
              account.accountNumber,
              account.accountType,
              `${account.branchName}\n${account.ifscCode}`,
              formatReportCurrency(account.balance),
              formatReportCurrency(account.availableBalance),
              account.isActive ? 'Active' : 'Inactive',
            ])
          : [['No accounts found', '', '', '', '', '']],
        theme: 'striped',
        styles: { fontSize: 9, cellPadding: 3, overflow: 'linebreak' },
        headStyles: { fillColor: [18, 113, 166] },
      });

      doc.setFontSize(12);
      doc.setTextColor(180, 83, 9);
      doc.text('Loan Portfolio', 14, doc.lastAutoTable.finalY + 8);
      autoTable(doc, {
        startY: doc.lastAutoTable.finalY + 11,
        head: [['Loan', 'Reference', 'Account', 'Amount', 'EMI', 'Status', 'Applied']],
        body: loans.length
          ? loans.map((loan) => [
              loan.loanTypeName,
              getLoanDisplayId(loan) || 'N/A',
              loan.accountNumber,
              formatReportCurrency(loan.loanAmount),
              formatReportCurrency(loan.emi),
              loan.rejectionReason ? `${loan.status}\n${loan.rejectionReason}` : loan.status,
              formatDateTime(loan.appliedDate),
            ])
          : [['No loans found', '', '', '', '', '', '']],
        theme: 'striped',
        styles: { fontSize: 9, cellPadding: 3, overflow: 'linebreak' },
        headStyles: { fillColor: [180, 83, 9] },
      });

      doc.setFontSize(12);
      doc.setTextColor(4, 120, 87);
      doc.text('Transaction History', 14, doc.lastAutoTable.finalY + 8);
      autoTable(doc, {
        startY: doc.lastAutoTable.finalY + 11,
        head: [['Reference', 'Type', 'Amount', 'Status', 'From / To', 'Date']],
        body: transactions.length
          ? transactions.map((transaction) => [
              getTransactionDisplayId(transaction) || 'N/A',
              `${formatTransactionTypeLabel(transaction.transactionType)}\n${getTransactionDescription(transaction)}`.trim(),
              formatReportCurrency(transaction.amount),
              transaction.status,
              getTransactionFlowText(transaction, '\n'),
              formatDateTime(transaction.transactionDate),
            ])
          : [['No transactions found', '', '', '', '', '']],
        theme: 'striped',
        styles: { fontSize: 8.5, cellPadding: 3, overflow: 'linebreak' },
        headStyles: { fillColor: [4, 120, 87] },
      });

      const pageCount = doc.getNumberOfPages();
      for (let page = 1; page <= pageCount; page += 1) {
        doc.setPage(page);
        doc.setFontSize(8);
        doc.setTextColor(107, 114, 128);
        doc.text('FinEdge Bank | Confidential customer report', 14, 288);
        doc.text(`Page ${page} of ${pageCount}`, 196, 288, { align: 'right' });
      }

      doc.save(`${customerName || 'customer'}-report.pdf`);
    } catch (error) {
      setFlashMessage({
        type: 'danger',
        text: error.message || 'Unable to generate customer PDF report.',
      });
    } finally {
      setDetailsState((current) => ({
        ...current,
        isExporting: false,
      }));
    }
  };

  const visibleCustomerAccounts = filterVisibleAccounts(detailsState.user?.accounts || []);

  return (
    <AppShellLayout>
      <div className="d-flex flex-column gap-4">
        <section className="d-flex flex-column flex-lg-row align-items-lg-center justify-content-between gap-3">
          <div>
            <h1 className="fw-bold mb-2 text-dark">User Management</h1>
            <p className="mb-0 text-secondary fs-5">Manage employees and customers</p>
          </div>

          <button
            type="button"
            className="btn btn-info text-white rounded-4 px-4 py-3 fw-semibold"
            onClick={handleOpenEmployeeModal}
          >
            <i className="bi bi-plus-lg me-2" />
            Add Employee
          </button>
        </section>

        {flashMessage.text ? (
          <div className={`alert alert-${flashMessage.type} rounded-4 border-0 mb-0`}>
            {flashMessage.text}
          </div>
        ) : null}

        <section className="card border-0 shadow-sm rounded-4 overflow-hidden">
          <div className="card-header bg-white border-bottom-0 px-0 pt-0">
            <ul className="nav nav-tabs nav-fill border-0" role="tablist">
              {Object.values(TAB_CONFIG).map((tab) => {
                const tabState = tab.key === TAB_CONFIG.employees.key ? employeeState : customerState;

                return (
                  <li className="nav-item" role="presentation" key={tab.key}>
                    <button
                      type="button"
                      className={`nav-link rounded-0 py-3 fw-semibold ${
                        activeTab === tab.key ? 'active text-info border-info border-0 border-bottom border-2' : 'text-secondary border-0'
                      }`}
                      onClick={() => handleTabChange(tab.key)}
                    >
                      {tab.label} ({tabState.totalCount})
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>

          <div className="card-body p-4">
            <div className="row g-3 mb-4">
              <div className="col-12 col-xl-6">
                <div className="input-group input-group-lg">
                  <span className="input-group-text bg-white border-end-0 rounded-start-pill">
                    <i className="bi bi-search text-secondary" />
                  </span>
                  <input
                    type="search"
                    className="form-control border-start-0 rounded-end-pill"
                    placeholder={`Search ${activeTab}...`}
                    value={searchTerm}
                    onChange={(event) => setSearchTerm(event.target.value)}
                  />
                </div>
              </div>

              <div className="col-12 col-md-6 col-xl-3">
                <select
                  className="form-select form-select-lg rounded-pill"
                  value={statusFilter}
                  onChange={(event) => {
                    setStatusFilter(event.target.value);
                    setEmployeeState((current) => ({ ...current, page: 1 }));
                    setCustomerState((current) => ({ ...current, page: 1 }));
                  }}
                >
                  <option value="active">Active</option>
                  <option value="inactive">Inactive</option>
                  <option value="all">All Status</option>
                </select>
              </div>

              <div className="col-12 col-md-6 col-xl-3">
                <select
                  className="form-select form-select-lg rounded-pill"
                  value={sortValue}
                  onChange={(event) => setSortValue(event.target.value)}
                >
                  {SORT_OPTIONS.map((option) => (
                    <option value={option.value} key={option.value}>
                      {option.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {currentState.errorMessage ? (
              <div className="alert alert-danger rounded-4 border-0 mb-0">{currentState.errorMessage}</div>
            ) : currentState.isLoading ? (
              <div className="d-flex justify-content-center py-5">
                <div className="spinner-border text-primary" role="status" />
              </div>
            ) : (
              <>
                <div className="table-responsive">
                  <table className="table align-middle mb-0">
                    <thead className="table-light">
                      <tr>
                        <th className="py-3 fw-medium text-secondary fs-5">Name</th>
                        <th className="py-3 fw-medium text-secondary fs-5">Email</th>
                        <th className="py-3 fw-medium text-secondary fs-5">Phone</th>
                        <th className="py-3 fw-medium text-secondary fs-5">Status</th>
                        <th className="py-3 fw-medium text-secondary fs-5">Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {displayedItems.length ? (
                        displayedItems.map((user) => (
                          <tr key={user.userId}>
                            <td className="py-3">
                              <div className="d-flex align-items-center gap-3">
                                <div className="rounded-circle bg-primary bg-gradient text-white d-flex align-items-center justify-content-center fw-bold flex-shrink-0" style={{ width: '40px', height: '40px' }}>
                                  {getInitials(user.fullName)}
                                </div>
                                <div>
                                  <div className="fw-semibold text-dark fs-5">{user.fullName}</div>
                                  <div className="text-secondary">{getCustomerDisplayId(user) || 'N/A'}</div>
                                  <div className="text-secondary">
                                    Joined: {formatJoinedDate(user.createdAt)}
                                  </div>
                                  <div className="text-secondary">
                                    Last Login: {formatDateTime(user.lastLoginAt)}
                                  </div>
                                </div>
                              </div>
                            </td>
                            <td className="py-3 text-dark fs-5">{user.email}</td>
                            <td className="py-3 text-dark fs-5">{user.phoneNumber || 'N/A'}</td>
                            <td className="py-3">
                              <span className={`badge rounded-pill px-3 py-2 fs-6 ${user.isActive ? 'text-success bg-success-subtle' : 'text-danger bg-danger-subtle'}`}>
                                {user.isActive ? 'Active' : 'Suspended'}
                              </span>
                            </td>
                            <td className="py-3">
                              <div className="d-flex align-items-center gap-3">
                                {activeTab === TAB_CONFIG.customers.key ? (
                                  <button
                                    type="button"
                                    className="btn btn-outline-primary btn-sm rounded-pill"
                                    onClick={() => handleViewDetails(user)}
                                  >
                                    <i className="bi bi-eye me-1" />
                                    View
                                  </button>
                                ) : null}

                                <button
                                  type="button"
                                  className={`admin-status-toggle ${user.isActive ? 'is-active' : ''}`}
                                  onClick={() => handleStatusToggle(user)}
                                  disabled={statusToggleUserId === user.userId}
                                  aria-pressed={user.isActive}
                                  aria-label={`Set ${user.fullName} as ${user.isActive ? 'inactive' : 'active'}`}
                                >
                                  <span className="admin-status-toggle__track">
                                    <span className="admin-status-toggle__thumb" />
                                  </span>
                                  <span className="admin-status-toggle__label">
                                    {statusToggleUserId === user.userId
                                      ? 'Updating...'
                                      : user.isActive
                                        ? 'On'
                                        : 'Off'}
                                  </span>
                                </button>
                              </div>
                            </td>
                          </tr>
                        ))
                      ) : (
                        <tr>
                          <td colSpan="5" className="text-center py-5 text-secondary">
                            {TAB_CONFIG[activeTab].emptyMessage}
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>

                <div className="d-flex flex-column flex-md-row align-items-md-center justify-content-between gap-3 pt-4">
                  <div className="text-secondary fs-5">
                    Page {currentState.page} of {currentState.totalPages} | Total Users:{' '}
                    {currentState.totalCount}
                  </div>

                  <div className="btn-group" role="group" aria-label="Pagination">
                    <button
                      type="button"
                      className="btn btn-outline-secondary"
                      onClick={() => setPageForTab(currentState.page - 1)}
                      disabled={!currentState.hasPreviousPage}
                    >
                      <i className="bi bi-chevron-left me-1" />
                      Previous
                    </button>
                    <button type="button" className="btn btn-outline-secondary" disabled>
                      {currentState.page}
                    </button>
                    <button
                      type="button"
                      className="btn btn-outline-secondary"
                      onClick={() => setPageForTab(currentState.page + 1)}
                      disabled={!currentState.hasNextPage}
                    >
                      Next
                      <i className="bi bi-chevron-right ms-1" />
                    </button>
                  </div>
                </div>
              </>
            )}
          </div>
        </section>
      </div>

      <div
        className={`modal fade ${employeeModalState.isOpen ? 'show d-block' : ''}`}
        tabIndex="-1"
        role="dialog"
        aria-modal={employeeModalState.isOpen ? 'true' : 'false'}
        style={{
          backgroundColor: employeeModalState.isOpen ? 'rgba(12, 23, 43, 0.45)' : 'transparent',
        }}
      >
        <div className="modal-dialog modal-lg modal-dialog-centered">
          <div className="modal-content rounded-4 border-0 shadow">
            <div className="modal-header border-bottom-0 pb-0">
              <div>
                <h2 className="modal-title h4 fw-bold mb-1 text-dark">Add Employee</h2>
                <p className="mb-0 text-secondary">
                  Create a new employee profile with login credentials.
                </p>
              </div>
              <button
                type="button"
                className="btn-close"
                aria-label="Close"
                onClick={closeEmployeeModal}
                disabled={employeeModalState.isSubmitting}
              />
            </div>

            <div className="modal-body pt-4">
              {employeeModalState.errorMessage ? (
                <div className="alert alert-danger rounded-4 border-0">
                  {employeeModalState.errorMessage}
                </div>
              ) : null}

              <div className="row g-3">
                <div className="col-md-6">
                  <label className="form-label fw-medium text-dark">First Name</label>
                  <input
                    type="text"
                    className={`form-control rounded-4 py-3 ${
                      visibleEmployeeFormErrors.firstName ? 'is-invalid' : ''
                    }`}
                    value={employeeForm.firstName}
                    onChange={(event) => handleEmployeeFormChange('firstName', event.target.value)}
                    onBlur={() => handleEmployeeFormBlur('firstName')}
                    placeholder="Enter first name"
                  />
                  {visibleEmployeeFormErrors.firstName ? (
                    <div className="invalid-feedback">{visibleEmployeeFormErrors.firstName}</div>
                  ) : null}
                </div>

                <div className="col-md-6">
                  <label className="form-label fw-medium text-dark">Last Name</label>
                  <input
                    type="text"
                    className={`form-control rounded-4 py-3 ${
                      visibleEmployeeFormErrors.lastName ? 'is-invalid' : ''
                    }`}
                    value={employeeForm.lastName}
                    onChange={(event) => handleEmployeeFormChange('lastName', event.target.value)}
                    onBlur={() => handleEmployeeFormBlur('lastName')}
                    placeholder="Enter last name"
                  />
                  {visibleEmployeeFormErrors.lastName ? (
                    <div className="invalid-feedback">{visibleEmployeeFormErrors.lastName}</div>
                  ) : null}
                </div>

                <div className="col-md-6">
                  <label className="form-label fw-medium text-dark">Email</label>
                  <input
                    type="email"
                    className={`form-control rounded-4 py-3 ${
                      visibleEmployeeFormErrors.email ? 'is-invalid' : ''
                    }`}
                    value={employeeForm.email}
                    onChange={(event) => handleEmployeeFormChange('email', event.target.value)}
                    onBlur={() => handleEmployeeFormBlur('email')}
                    placeholder="employee@finedgebank.com"
                  />
                  {visibleEmployeeFormErrors.email ? (
                    <div className="invalid-feedback">{visibleEmployeeFormErrors.email}</div>
                  ) : null}
                </div>

                <div className="col-md-6">
                  <label className="form-label fw-medium text-dark">Password</label>
                  <PasswordField
                    className={`form-control rounded-4 py-3 ${
                      visibleEmployeeFormErrors.password ? 'is-invalid' : ''
                    }`}
                    value={employeeForm.password}
                    onChange={(event) => handleEmployeeFormChange('password', event.target.value)}
                    onBlur={() => handleEmployeeFormBlur('password')}
                    placeholder="Set a secure password"
                    autoComplete="new-password"
                  />
                  {visibleEmployeeFormErrors.password ? (
                    <div className="invalid-feedback d-block">{visibleEmployeeFormErrors.password}</div>
                  ) : null}
                </div>

                <div className="col-md-6">
                  <label className="form-label fw-medium text-dark">Phone Number</label>
                  <input
                    type="tel"
                    className={`form-control rounded-4 py-3 ${
                      visibleEmployeeFormErrors.phoneNumber ? 'is-invalid' : ''
                    }`}
                    value={employeeForm.phoneNumber}
                    onChange={(event) =>
                      handleEmployeeFormChange('phoneNumber', event.target.value.replace(/\D/g, '').slice(0, 15))
                    }
                    onBlur={() => handleEmployeeFormBlur('phoneNumber')}
                    placeholder="Enter 10 to 15 digit phone number"
                  />
                  {visibleEmployeeFormErrors.phoneNumber ? (
                    <div className="invalid-feedback">{visibleEmployeeFormErrors.phoneNumber}</div>
                  ) : null}
                </div>

                <div className="col-md-6">
                  <label className="form-label fw-medium text-dark">Gender</label>
                  <select
                    className={`form-select rounded-4 py-3 ${
                      visibleEmployeeFormErrors.gender ? 'is-invalid' : ''
                    }`}
                    value={employeeForm.gender}
                    onChange={(event) => handleEmployeeFormChange('gender', event.target.value)}
                    onBlur={() => handleEmployeeFormBlur('gender')}
                  >
                    <option value="">Select gender</option>
                    <option value="Male">Male</option>
                    <option value="Female">Female</option>
                    <option value="Other">Other</option>
                  </select>
                  {visibleEmployeeFormErrors.gender ? (
                    <div className="invalid-feedback">{visibleEmployeeFormErrors.gender}</div>
                  ) : null}
                </div>

                <div className="col-md-6">
                  <label className="form-label fw-medium text-dark">Date of Birth</label>
                  <input
                    type="date"
                    className={`form-control rounded-4 py-3 ${
                      visibleEmployeeFormErrors.dateOfBirth ? 'is-invalid' : ''
                    }`}
                    value={employeeForm.dateOfBirth}
                    max={getTodayDateInputValue()}
                    onChange={(event) =>
                      handleEmployeeFormChange('dateOfBirth', event.target.value)
                    }
                    onBlur={() => handleEmployeeFormBlur('dateOfBirth')}
                  />
                  {visibleEmployeeFormErrors.dateOfBirth ? (
                    <div className="invalid-feedback">{visibleEmployeeFormErrors.dateOfBirth}</div>
                  ) : null}
                </div>
              </div>
            </div>

            <div className="modal-footer border-top-0 pt-0">
              <button
                type="button"
                className="btn btn-light border rounded-4 px-4 py-2"
                onClick={closeEmployeeModal}
                disabled={employeeModalState.isSubmitting}
              >
                Cancel
              </button>
              <button
                type="button"
                className="btn btn-info text-white rounded-4 px-4 py-2 fw-semibold"
                onClick={handleCreateEmployee}
                disabled={employeeModalState.isSubmitting}
              >
                <i
                  className={`bi ${
                    employeeModalState.isSubmitting ? 'bi-arrow-repeat' : 'bi-person-plus'
                  } me-2`}
                />
                {employeeModalState.isSubmitting ? 'Creating Employee...' : 'Create Employee'}
              </button>
            </div>
          </div>
        </div>
      </div>

      <div
        className={`modal fade ${detailsState.isOpen ? 'show d-block' : ''}`}
        tabIndex="-1"
        role="dialog"
        aria-modal={detailsState.isOpen ? 'true' : 'false'}
        style={{ backgroundColor: detailsState.isOpen ? 'rgba(12, 23, 43, 0.45)' : 'transparent' }}
      >
        <div className="modal-dialog modal-xl modal-dialog-centered">
          <div className="modal-content rounded-4 border-0 shadow">
            <div className="modal-header border-bottom-0 pb-0 d-flex flex-wrap align-items-start justify-content-between gap-3">
              <div>
                <h2 className="modal-title h4 fw-bold mb-1 text-dark">Customer Overview</h2>
                <p className="mb-0 text-secondary">
                  {detailsState.user?.fullName || detailsState.user?.firstName || 'Selected user'}
                </p>
              </div>
              <div className="d-flex align-items-center gap-3 flex-shrink-0 ms-md-auto">
                <button
                  type="button"
                  className="btn btn-primary rounded-4 px-3 px-md-4 py-2 fw-semibold text-nowrap"
                  onClick={handleDownloadCustomerReport}
                  disabled={detailsState.isLoading || detailsState.isExporting || !detailsState.user}
                >
                  <i className={`bi ${detailsState.isExporting ? 'bi-arrow-repeat' : 'bi-download'} me-2`} />
                  {detailsState.isExporting ? 'Generating PDF...' : 'Download PDF'}
                </button>
                <button
                  type="button"
                  className="btn-close"
                  aria-label="Close"
                  onClick={() => {
                    setTransactionFilterState({ fromDate: '', toDate: '' });
                    setDetailsState({
                      isLoading: false,
                      errorMessage: '',
                      user: null,
                      isOpen: false,
                      userId: null,
                      transactionPage: 1,
                      transactionPageSize: 10,
                      isExporting: false,
                    });
                  }}
                />
              </div>
            </div>

            <div className="modal-body pt-4">
              {detailsState.isLoading ? (
                <div className="d-flex justify-content-center py-5">
                  <div className="spinner-border text-primary" role="status" />
                </div>
              ) : detailsState.errorMessage ? (
                <div className="alert alert-info rounded-4 border-0 mb-0">
                  {detailsState.errorMessage}
                </div>
              ) : detailsState.user ? (
                <div className="row g-3">
                  <div className="col-md-6">
                    <div className="border rounded-4 p-3 h-100 bg-body-tertiary">
                      <div className="small text-secondary mb-1">Full Name</div>
                      <div className="fw-semibold text-dark">
                        {`${detailsState.user.firstName || ''} ${detailsState.user.lastName || ''}`.trim() ||
                          detailsState.user.fullName}
                      </div>
                    </div>
                  </div>
                  <div className="col-md-6">
                    <div className="border rounded-4 p-3 h-100 bg-body-tertiary">
                      <div className="small text-secondary mb-1">Customer ID</div>
                      <div className="fw-semibold text-dark">
                        {getCustomerDisplayId(detailsState.user) || 'N/A'}
                      </div>
                    </div>
                  </div>
                  <div className="col-md-6">
                    <div className="border rounded-4 p-3 h-100 bg-body-tertiary">
                      <div className="small text-secondary mb-1">Email</div>
                      <div className="fw-semibold text-dark">{detailsState.user.email}</div>
                    </div>
                  </div>
                  <div className="col-md-6">
                    <div className="border rounded-4 p-3 h-100 bg-body-tertiary">
                      <div className="small text-secondary mb-1">Phone Number</div>
                      <div className="fw-semibold text-dark">
                        {detailsState.user.phoneNumber || 'N/A'}
                      </div>
                    </div>
                  </div>
                  <div className="col-md-6">
                    <div className="border rounded-4 p-3 h-100 bg-body-tertiary">
                      <div className="small text-secondary mb-1">Role</div>
                      <div className="fw-semibold text-dark">{detailsState.user.role || 'N/A'}</div>
                    </div>
                  </div>
                  <div className="col-md-6">
                    <div className="border rounded-4 p-3 h-100 bg-body-tertiary">
                      <div className="small text-secondary mb-1">Gender</div>
                      <div className="fw-semibold text-dark">
                        {detailsState.user.gender || 'N/A'}
                      </div>
                    </div>
                  </div>
                  <div className="col-md-6">
                    <div className="border rounded-4 p-3 h-100 bg-body-tertiary">
                      <div className="small text-secondary mb-1">Date of Birth</div>
                      <div className="fw-semibold text-dark">
                        {detailsState.user.dateOfBirth
                          ? new Intl.DateTimeFormat('en-IN', {
                              day: '2-digit',
                              month: 'long',
                              year: 'numeric',
                            }).format(new Date(detailsState.user.dateOfBirth))
                          : 'N/A'}
                      </div>
                    </div>
                  </div>
                  <div className="col-md-6">
                    <div className="border rounded-4 p-3 h-100 bg-body-tertiary">
                      <div className="small text-secondary mb-1">PAN Number</div>
                      <div className="fw-semibold text-dark">
                        {detailsState.user.customerDetail?.panNumber || 'N/A'}
                      </div>
                    </div>
                  </div>
                  <div className="col-md-6">
                    <div className="border rounded-4 p-3 h-100 bg-body-tertiary">
                      <div className="small text-secondary mb-1">Aadhaar Number</div>
                      <div className="fw-semibold text-dark">
                        {detailsState.user.customerDetail?.aadhaarNumber || 'N/A'}
                      </div>
                    </div>
                  </div>
                  <div className="col-md-6">
                    <div className="border rounded-4 p-3 h-100 bg-body-tertiary">
                      <div className="small text-secondary mb-1">Address</div>
                      <div className="fw-semibold text-dark">
                        {detailsState.user.customerDetail?.address || 'N/A'}
                      </div>
                    </div>
                  </div>
                  <div className="col-md-6">
                    <div className="border rounded-4 p-3 h-100 bg-body-tertiary">
                      <div className="small text-secondary mb-1">City / State</div>
                      <div className="fw-semibold text-dark">
                        {detailsState.user.customerDetail
                          ? `${detailsState.user.customerDetail.city}, ${detailsState.user.customerDetail.state}`
                          : 'N/A'}
                      </div>
                    </div>
                  </div>
                  <div className="col-md-6">
                    <div className="border rounded-4 p-3 h-100 bg-body-tertiary">
                      <div className="small text-secondary mb-1">Pincode</div>
                      <div className="fw-semibold text-dark">
                        {detailsState.user.customerDetail?.pincode || 'N/A'}
                      </div>
                    </div>
                  </div>
                  <div className="col-md-6">
                    <div className="border rounded-4 p-3 h-100 bg-body-tertiary">
                      <div className="small text-secondary mb-1">Nationality</div>
                      <div className="fw-semibold text-dark">
                        {detailsState.user.customerDetail?.nationality || 'N/A'}
                      </div>
                    </div>
                  </div>

                  <div className="col-12 pt-2">
                    <div className="border-top" />
                  </div>

                  <div className="col-12">
                    <div className="d-flex align-items-center justify-content-between mb-3">
                      <h3 className="h5 fw-bold text-dark mb-0">Accounts</h3>
                      <span className="text-secondary">
                        {formatNumber(visibleCustomerAccounts.length)} accounts
                      </span>
                    </div>
                    <div className="table-responsive border rounded-4 overflow-hidden">
                      <table className="table align-middle mb-0">
                        <thead className="table-light">
                          <tr>
                            <th>Account Number</th>
                            <th>Type</th>
                            <th>Branch</th>
                            <th className="text-end">Balance</th>
                            <th className="text-end">Available</th>
                            <th className="text-end">Blocked</th>
                            <th>Status</th>
                          </tr>
                        </thead>
                        <tbody>
                          {visibleCustomerAccounts.length ? (
                            visibleCustomerAccounts.map((account) => (
                              <tr key={account.accountId}>
                                <td>
                                  <div className="fw-semibold text-dark">{account.accountNumber}</div>
                                  <div className="small text-secondary">
                                    Created: {formatDateTime(account.createdAt)}
                                  </div>
                                </td>
                                <td>{account.accountType}</td>
                                <td>
                                  <div>{account.branchName}</div>
                                  <div className="small text-secondary">{account.ifscCode}</div>
                                </td>
                                <td className="text-end">{formatCurrency(account.balance)}</td>
                                <td className="text-end">{formatCurrency(account.availableBalance)}</td>
                                <td className="text-end">{formatCurrency(account.blockedBalance)}</td>
                                <td>
                                  <span className={`badge rounded-pill px-3 py-2 ${getStatusBadgeClass(account.isActive ? 'Active' : 'Inactive')}`}>
                                    {account.isActive ? 'Active' : 'Inactive'}
                                  </span>
                                </td>
                              </tr>
                            ))
                          ) : (
                            <tr>
                              <td colSpan="7" className="text-center py-4 text-secondary">
                                No accounts found.
                              </td>
                            </tr>
                          )}
                        </tbody>
                      </table>
                    </div>
                  </div>

                  <div className="col-12">
                    <div className="d-flex align-items-center justify-content-between mb-3">
                      <h3 className="h5 fw-bold text-dark mb-0">Loans</h3>
                      <span className="text-secondary">
                        {formatNumber(detailsState.user.loans?.length || 0)} loans
                      </span>
                    </div>
                    <div className="table-responsive border rounded-4 overflow-hidden">
                      <table className="table align-middle mb-0">
                        <thead className="table-light">
                          <tr>
                            <th>Loan</th>
                            <th>Account</th>
                            <th className="text-end">Amount</th>
                            <th className="text-end">EMI</th>
                            <th>Status</th>
                            <th>Applied</th>
                          </tr>
                        </thead>
                        <tbody>
                          {detailsState.user.loans?.length ? (
                            detailsState.user.loans.map((loan) => (
                              <tr key={loan.loanId}>
                                <td>
                                  <div className="fw-semibold text-dark">{loan.loanTypeName}</div>
                                  {getLoanDisplayId(loan) ? (
                                    <div className="small text-secondary">{getLoanDisplayId(loan)}</div>
                                  ) : null}
                                  <div className="small text-secondary">
                                    {loan.tenureMonths} months at {loan.interestRate}%
                                  </div>
                                </td>
                                <td>{loan.accountNumber}</td>
                                <td className="text-end">{formatCurrency(loan.loanAmount)}</td>
                                <td className="text-end">{formatCurrency(loan.emi)}</td>
                                <td>
                                  <span className={`badge rounded-pill px-3 py-2 ${getStatusBadgeClass(loan.status)}`}>
                                    {loan.status}
                                  </span>
                                  {loan.rejectionReason ? (
                                    <div className="small text-danger pt-2">{loan.rejectionReason}</div>
                                  ) : null}
                                </td>
                                <td>{formatDateTime(loan.appliedDate)}</td>
                              </tr>
                            ))
                          ) : (
                            <tr>
                              <td colSpan="6" className="text-center py-4 text-secondary">
                                No loans found.
                              </td>
                            </tr>
                          )}
                        </tbody>
                      </table>
                    </div>
                  </div>

                  <div className="col-12">
                    <div className="d-flex align-items-center justify-content-between mb-3">
                      <h3 className="h5 fw-bold text-dark mb-0">Beneficiaries</h3>
                      <span className="text-secondary">
                        {formatNumber(detailsState.user.beneficiaries?.length || 0)} beneficiaries
                      </span>
                    </div>
                    <div className="table-responsive border rounded-4 overflow-hidden">
                      <table className="table align-middle mb-0">
                        <thead className="table-light">
                          <tr>
                            <th>Name</th>
                            <th>Account Number</th>
                            <th>Bank</th>
                            <th>Branch</th>
                            <th>IFSC</th>
                            <th>Added</th>
                          </tr>
                        </thead>
                        <tbody>
                          {detailsState.user.beneficiaries?.length ? (
                            detailsState.user.beneficiaries.map((beneficiary) => (
                              <tr key={beneficiary.beneficiaryId}>
                                <td>
                                  <div className="fw-semibold text-dark">{beneficiary.beneficiaryName}</div>
                                  {getBeneficiaryDisplayId(beneficiary) ? (
                                    <div className="small text-secondary">{getBeneficiaryDisplayId(beneficiary)}</div>
                                  ) : null}
                                </td>
                                <td>{beneficiary.accountNumber}</td>
                                <td>{beneficiary.bankName}</td>
                                <td>{beneficiary.branchName}</td>
                                <td>{beneficiary.ifscCode}</td>
                                <td>{formatDateTime(beneficiary.addedAt)}</td>
                              </tr>
                            ))
                          ) : (
                            <tr>
                              <td colSpan="6" className="text-center py-4 text-secondary">
                                No beneficiaries found.
                              </td>
                            </tr>
                          )}
                        </tbody>
                      </table>
                    </div>
                  </div>

                  <div className="col-12">
                    <div className="d-flex flex-column flex-lg-row align-items-lg-center justify-content-between gap-3 mb-3">
                      <div>
                        <h3 className="h5 fw-bold text-dark mb-1">Transactions</h3>
                        <div className="text-secondary">
                          {formatNumber(filteredTransactions.length)} shown of{' '}
                          {formatNumber(detailsState.user.transactions?.totalCount || 0)} total transactions
                        </div>
                      </div>
                      <div className="text-secondary">
                        Page {detailsState.user.transactions?.page || 1} of {detailsState.user.transactions?.totalPages || 1}
                      </div>
                    </div>

                    <div className="row g-3 mb-3">
                      <div className="col-12 col-lg-4">
                        <button
                          type="button"
                          className="btn btn-outline-primary w-100 rounded-4 py-3 fw-medium"
                          onClick={async () => {
                            const nextFilters = {
                              fromDate: getDaysAgoDateInputValue(30),
                              toDate: getTodayDateInputValue(),
                            };

                            setTransactionFilterState(nextFilters);
                            await loadCustomerOverview(detailsState.userId, 1, nextFilters);
                          }}
                          disabled={detailsState.isLoading}
                        >
                          Last 30 Days
                        </button>
                      </div>
                      <div className="col-12 col-md-6 col-lg-3">
                        <input
                          type="date"
                          className="form-control rounded-4 py-3"
                          value={transactionFilterState.fromDate}
                          max={transactionFilterState.toDate || undefined}
                          onChange={(event) =>
                            setTransactionFilterState((current) => ({
                              ...current,
                              fromDate: event.target.value,
                            }))
                          }
                        />
                      </div>
                      <div className="col-12 col-md-6 col-lg-3">
                        <input
                          type="date"
                          className="form-control rounded-4 py-3"
                          value={transactionFilterState.toDate}
                          min={transactionFilterState.fromDate || undefined}
                          onChange={(event) =>
                            setTransactionFilterState((current) => ({
                              ...current,
                              toDate: event.target.value,
                            }))
                          }
                        />
                      </div>
                      <div className="col-6 col-lg-1">
                        <button
                          type="button"
                          className="btn btn-primary w-100 rounded-4 py-3 fw-medium"
                          onClick={() => loadCustomerOverview(detailsState.userId, 1, transactionFilterState)}
                          disabled={detailsState.isLoading}
                        >
                          Apply
                        </button>
                      </div>
                      <div className="col-6 col-lg-1">
                        <button
                          type="button"
                          className="btn btn-light border w-100 rounded-4 py-3 fw-medium"
                          onClick={async () => {
                            const nextFilters = { fromDate: '', toDate: '' };
                            setTransactionFilterState(nextFilters);
                            await loadCustomerOverview(detailsState.userId, 1, nextFilters);
                          }}
                          disabled={detailsState.isLoading}
                        >
                          Reset
                        </button>
                      </div>
                    </div>

                    <div className="table-responsive border rounded-4 overflow-hidden">
                      <table className="table align-middle mb-0">
                        <thead className="table-light">
                          <tr>
                            <th>Type</th>
                            <th className="text-end">Amount</th>
                            <th>Status</th>
                            <th>Routing</th>
                            <th>Date</th>
                          </tr>
                        </thead>
                        <tbody>
                          {filteredTransactions.length ? (
                            filteredTransactions.map((transaction) => (
                              <tr key={transaction.transactionId}>
                                <td>
                                  <div className="fw-semibold text-dark">{formatTransactionTypeLabel(transaction.transactionType)}</div>
                                  {getTransactionDisplayId(transaction) ? (
                                    <div className="small text-secondary">{getTransactionDisplayId(transaction)}</div>
                                  ) : null}
                                  <div className="small text-secondary">
                                    {getTransactionDescription(transaction)}
                                  </div>
                                </td>
                                <td className="text-end">{formatCurrency(transaction.amount)}</td>
                                <td>
                                  <span className={`badge rounded-pill px-3 py-2 ${getStatusBadgeClass(transaction.status)}`}>
                                    {transaction.status}
                                  </span>
                                </td>
                                <td>
                                  {getTransactionFlowEntries(transaction).map((entry) => (
                                    <div key={`${transaction.transactionId}-${entry.label}`}>{entry.label}: {entry.value}</div>
                                  ))}
                                </td>
                                <td>{formatDateTime(transaction.transactionDate)}</td>
                              </tr>
                            ))
                          ) : (
                            <tr>
                              <td colSpan="5" className="text-center py-4 text-secondary">
                                No transactions found for the selected range.
                              </td>
                            </tr>
                          )}
                        </tbody>
                      </table>
                    </div>

                    {detailsState.user.transactions?.totalPages > 1 ? (
                      <div className="d-flex flex-column flex-md-row align-items-md-center justify-content-between gap-3 pt-3">
                        <div className="text-secondary">
                          Showing page {detailsState.user.transactions.page} of {detailsState.user.transactions.totalPages}
                        </div>
                        <div className="btn-group" role="group" aria-label="Customer transaction pagination">
                          <button
                            type="button"
                            className="btn btn-outline-secondary"
                            onClick={() => loadCustomerOverview(detailsState.userId, detailsState.transactionPage - 1)}
                            disabled={
                              detailsState.isLoading ||
                              !detailsState.user.transactions?.hasPreviousPage
                            }
                          >
                            Previous
                          </button>
                          <button type="button" className="btn btn-outline-secondary" disabled>
                            {detailsState.transactionPage}
                          </button>
                          <button
                            type="button"
                            className="btn btn-outline-secondary"
                            onClick={() => loadCustomerOverview(detailsState.userId, detailsState.transactionPage + 1)}
                            disabled={
                              detailsState.isLoading || !detailsState.user.transactions?.hasNextPage
                            }
                          >
                            Next
                          </button>
                        </div>
                      </div>
                    ) : null}
                  </div>
                </div>
              ) : (
                <div className="alert alert-info rounded-4 border-0 mb-0">
                  Select a user to view details.
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </AppShellLayout>
  );
}

export default AdminUserManagementPage;
