import { useCallback, useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';

import AppShellLayout from 'layouts/AppShellLayout';
import { useAuth } from 'hooks/useAuth';
import { staffService } from 'services/staffService';
import { filterVisibleAccounts } from 'utils/accountVisibility';
import { formatCurrency, formatNumber } from 'utils/formatters';
import {
  getBeneficiaryDisplayId,
  getBranchDisplayId,
  getCustomerDisplayId,
  getLoanDisplayId,
  getTransactionDisplayId,
} from 'utils/referenceIds';
import { formatTransactionTypeLabel, getTransactionFlowText } from 'utils/transactionDisplay';

const DEFAULT_TRANSACTION_PAGE_SIZE = 10;
const RELATIONSHIP_PAGE_SIZE = 5;
const DETAIL_PAGE_SIZE = 8;

const formatDate = (value, fallback = 'N/A') => {
  if (!value) {
    return fallback;
  }

  return new Intl.DateTimeFormat('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(new Date(value));
};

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

const getStatusBadgeClass = (status = '') => {
  const normalizedStatus = String(status || '').toLowerCase();

  if (
    normalizedStatus.includes('active') ||
    normalizedStatus.includes('completed') ||
    normalizedStatus.includes('disbursed') ||
    normalizedStatus.includes('approved')
  ) {
    return 'bg-success-subtle text-success-emphasis';
  }

  if (normalizedStatus.includes('pending')) {
    return 'bg-warning-subtle text-warning-emphasis';
  }

  if (
    normalizedStatus.includes('inactive') ||
    normalizedStatus.includes('rejected') ||
    normalizedStatus.includes('expired') ||
    normalizedStatus.includes('closed')
  ) {
    return 'bg-danger-subtle text-danger-emphasis';
  }

  return 'bg-primary-subtle text-primary-emphasis';
};

const getAddressLine = (customer) => {
  const customerDetail = customer?.customerDetail || {};

  return [
    customerDetail.address,
    customerDetail.city,
    customerDetail.state,
    customerDetail.pincode,
  ]
    .filter(Boolean)
    .join(', ') || 'N/A';
};

const formatFieldLabel = (key = '') =>
  String(key || '')
    .replace(/([a-z0-9])([A-Z])/g, '$1 $2')
    .replace(/[_-]+/g, ' ')
    .replace(/\b\w/g, (character) => character.toUpperCase())
    .trim();

const formatScalarValue = (key, value) => {
  if (value === null || value === undefined || value === '') {
    return 'N/A';
  }

  if (typeof value === 'boolean') {
    if (key === 'isActive') {
      return value ? 'Active' : 'Inactive';
    }

    return value ? 'Yes' : 'No';
  }

  const normalizedKey = String(key || '').toLowerCase();

  if (normalizedKey.includes('date') || normalizedKey.endsWith('at')) {
    return normalizedKey.includes('birth') ? formatDate(value) : formatDateTime(value);
  }

  return String(value);
};

const getScalarFieldRows = (source, excludedKeys = new Set()) =>
  Object.entries(source || {})
    .filter(([key, value]) => {
      if (excludedKeys.has(key)) {
        return false;
      }

      if (value === null || value === undefined || value === '') {
        return false;
      }

      return typeof value !== 'object';
    })
    .map(([key, value]) => ({
      label: formatFieldLabel(key),
      value: formatScalarValue(key, value),
    }));

const paginateItems = (items, page, pageSize) => {
  const safePageSize = Math.max(1, pageSize);
  const totalCount = items.length;
  const totalPages = Math.max(1, Math.ceil(totalCount / safePageSize));
  const currentPage = Math.min(Math.max(1, page), totalPages);
  const startIndex = (currentPage - 1) * safePageSize;

  return {
    items: items.slice(startIndex, startIndex + safePageSize),
    page: currentPage,
    totalCount,
    totalPages,
    hasPreviousPage: currentPage > 1,
    hasNextPage: currentPage < totalPages,
  };
};

const PaginationControls = ({
  page,
  totalPages,
  hasPreviousPage,
  hasNextPage,
  onPrevious,
  onNext,
  summaryLabel,
  disabled,
}) => {
  if (totalPages <= 1) {
    return null;
  }

  return (
    <div className="d-flex flex-column flex-md-row align-items-md-center justify-content-between gap-3 pt-3">
      <div className="text-secondary small">{summaryLabel}</div>
      <div className="btn-group" role="group">
        <button
          type="button"
          className="btn btn-outline-secondary"
          onClick={onPrevious}
          disabled={disabled || !hasPreviousPage}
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
          disabled={disabled || !hasNextPage}
        >
          Next
        </button>
      </div>
    </div>
  );
};

const DetailReportTable = ({ title, description, rows, fallbackMessage = 'No details available.' }) => (
  <article className="card border-0 shadow-sm rounded-4 h-100">
    <div className="card-body p-4">
      <div className="d-flex flex-column flex-lg-row align-items-lg-center justify-content-between gap-3 mb-3">
        <div>
          <h2 className="h4 fw-bold text-dark mb-1">{title}</h2>
          <p className="mb-0 text-secondary">{description}</p>
        </div>
        <span className="badge text-bg-light rounded-pill px-3 py-2">
          {formatNumber(rows.length)} fields
        </span>
      </div>

      <div className="table-responsive">
        <table className="table align-middle mb-0 staff-customer-report__table">
          <tbody>
            {rows.length ? (
              rows.map((row) => (
                <tr key={`${title}-${row.label}`}>
                  <th className="text-secondary fw-semibold py-3 staff-customer-report__key">{row.label}</th>
                  <td className="text-dark py-3">{row.value || 'N/A'}</td>
                </tr>
              ))
            ) : (
              <tr>
                <td className="text-secondary py-4" colSpan="2">
                  {fallbackMessage}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  </article>
);

function StaffCustomerLookupPage() {
  const { roles } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const [searchInput, setSearchInput] = useState(searchParams.get('q') || '');
  const [lookupState, setLookupState] = useState({
    isLoading: false,
    errorMessage: '',
    successMessage: '',
    customer: null,
    searchTerm: '',
    transactionPage: 1,
  });
  const [localPages, setLocalPages] = useState({
    accounts: 1,
    loans: 1,
    beneficiaries: 1,
    extendedFields: 1,
  });

  const searchTermFromUrl = searchParams.get('q') || '';
  const isAdminView = roles.includes('Admin');

  const runLookup = useCallback(async (searchTerm, page = 1) => {
    const normalizedSearchTerm = searchTerm.trim();

    if (!normalizedSearchTerm) {
      setLookupState({
        isLoading: false,
        errorMessage: '',
        successMessage: '',
        customer: null,
        searchTerm: '',
        transactionPage: 1,
      });
      return;
    }

    setLookupState((current) => ({
      ...current,
      isLoading: true,
      errorMessage: '',
      successMessage: '',
      searchTerm: normalizedSearchTerm,
      transactionPage: page,
    }));

    try {
      const response = await staffService.getCustomerOverview(normalizedSearchTerm, {
        page,
        pageSize: DEFAULT_TRANSACTION_PAGE_SIZE,
      });

      setLookupState({
        isLoading: false,
        errorMessage: '',
        successMessage: `Loaded customer relationship report for ${response.firstName || 'customer'}.`,
        customer: response,
        searchTerm: normalizedSearchTerm,
        transactionPage: response.transactions?.page || page,
      });
    } catch (error) {
      setLookupState({
        isLoading: false,
        errorMessage:
          error.status === 404
            ? 'No customer found matching the provided search criteria.'
            : error.message || 'Unable to load the customer overview.',
        successMessage: '',
        customer: null,
        searchTerm: normalizedSearchTerm,
        transactionPage: page,
      });
    }
  }, []);

  useEffect(() => {
    setSearchInput(searchTermFromUrl);

    if (!searchTermFromUrl.trim()) {
      setLookupState({
        isLoading: false,
        errorMessage: '',
        successMessage: '',
        customer: null,
        searchTerm: '',
        transactionPage: 1,
      });
      return;
    }

    runLookup(searchTermFromUrl, 1);
  }, [runLookup, searchTermFromUrl]);

  const handleSearchSubmit = async (event) => {
    event.preventDefault();

    const normalizedSearch = searchInput.trim();

    if (!normalizedSearch) {
      setSearchParams({});
      setLookupState((current) => ({
        ...current,
        errorMessage: 'Enter a customer reference, account, or identity value to search.',
        successMessage: '',
        customer: null,
        searchTerm: '',
      }));
      return;
    }

    setSearchParams({ q: normalizedSearch });
  };

  const customerRecordKey = useMemo(() => {
    if (!lookupState.customer) {
      return '';
    }

    return (
      getCustomerDisplayId(lookupState.customer) ||
      String(lookupState.customer.customerId || lookupState.customer.userId || lookupState.customer.email || '')
    );
  }, [lookupState.customer]);

  useEffect(() => {
    setLocalPages({
      accounts: 1,
      loans: 1,
      beneficiaries: 1,
      extendedFields: 1,
    });
  }, [customerRecordKey]);

  const accounts = useMemo(
    () => filterVisibleAccounts(lookupState.customer?.accounts || []),
    [lookupState.customer]
  );
  const activeLoans = useMemo(
    () =>
      (lookupState.customer?.loans || []).filter(
        (loan) => !String(loan.status || '').toLowerCase().includes('rejected')
      ),
    [lookupState.customer]
  );
  const beneficiaries = useMemo(
    () => lookupState.customer?.beneficiaries || [],
    [lookupState.customer]
  );
  const transactions = lookupState.customer?.transactions?.items || [];
  const transactionMeta = lookupState.customer?.transactions || {};

  const identityRows = useMemo(() => {
    if (!lookupState.customer) {
      return [];
    }

    return [
      {
        label: 'Full Name',
        value:
          `${lookupState.customer.firstName || ''} ${lookupState.customer.lastName || ''}`.trim() || 'N/A',
      },
      {
        label: 'Customer Reference',
        value: getCustomerDisplayId(lookupState.customer) || 'N/A',
      },
      {
        label: 'Internal User ID',
        value: lookupState.customer.userId || 'N/A',
      },
      {
        label: 'Role',
        value: lookupState.customer.role || 'N/A',
      },
      {
        label: 'Profile Status',
        value: lookupState.customer.isActive ? 'Active' : 'Inactive',
      },
      {
        label: 'Gender',
        value: lookupState.customer.gender || 'N/A',
      },
      {
        label: 'Date of Birth',
        value: formatDate(lookupState.customer.dateOfBirth),
      },
    ];
  }, [lookupState.customer]);

  const contactRows = useMemo(() => {
    if (!lookupState.customer) {
      return [];
    }

    const customerDetail = lookupState.customer.customerDetail || {};

    return [
      {
        label: 'Email',
        value: lookupState.customer.email || 'N/A',
      },
      {
        label: 'Phone Number',
        value: lookupState.customer.phoneNumber || 'N/A',
      },
      {
        label: 'Address Line',
        value: customerDetail.address || 'N/A',
      },
      {
        label: 'City',
        value: customerDetail.city || 'N/A',
      },
      {
        label: 'State',
        value: customerDetail.state || 'N/A',
      },
      {
        label: 'Pincode',
        value: customerDetail.pincode || 'N/A',
      },
      {
        label: 'Nationality',
        value: customerDetail.nationality || 'N/A',
      },
      {
        label: 'Registered Address',
        value: getAddressLine(lookupState.customer),
      },
    ];
  }, [lookupState.customer]);

  const complianceRows = useMemo(() => {
    if (!lookupState.customer) {
      return [];
    }

    const customerDetail = lookupState.customer.customerDetail || {};

    return [
      {
        label: 'PAN Number',
        value: customerDetail.panNumber || 'N/A',
      },
      {
        label: 'Aadhaar Number',
        value: customerDetail.aadhaarNumber || 'N/A',
      },
      {
        label: 'Profile Created',
        value: formatDateTime(lookupState.customer.createdAt),
      },
      {
        label: 'Last Login',
        value: formatDateTime(lookupState.customer.lastLoginAt, 'No login yet'),
      },
      {
        label: 'Accounts In Profile',
        value: formatNumber(accounts.length),
      },
      {
        label: 'Loans In Profile',
        value: formatNumber(activeLoans.length),
      },
      {
        label: 'Saved Beneficiaries',
        value: formatNumber(beneficiaries.length),
      },
      {
        label: 'Transaction Entries Returned',
        value: formatNumber(transactionMeta.totalCount || transactions.length),
      },
    ];
  }, [accounts.length, activeLoans.length, beneficiaries.length, lookupState.customer, transactionMeta.totalCount, transactions.length]);

  const extendedFieldRows = useMemo(() => {
    if (!lookupState.customer) {
      return [];
    }

    const rootExcludedKeys = new Set([
      'firstName',
      'lastName',
      'customerId',
      'userId',
      'role',
      'email',
      'phoneNumber',
      'gender',
      'dateOfBirth',
      'createdAt',
      'lastLoginAt',
      'isActive',
      'customerDetail',
      'accounts',
      'loans',
      'beneficiaries',
      'transactions',
    ]);
    const detailExcludedKeys = new Set([
      'panNumber',
      'aadhaarNumber',
      'nationality',
      'address',
      'city',
      'state',
      'pincode',
    ]);

    return [
      ...getScalarFieldRows(lookupState.customer, rootExcludedKeys),
      ...getScalarFieldRows(lookupState.customer.customerDetail || {}, detailExcludedKeys),
    ];
  }, [lookupState.customer]);

  const accountsPage = useMemo(
    () => paginateItems(accounts, localPages.accounts, RELATIONSHIP_PAGE_SIZE),
    [accounts, localPages.accounts]
  );
  const loansPage = useMemo(
    () => paginateItems(activeLoans, localPages.loans, RELATIONSHIP_PAGE_SIZE),
    [activeLoans, localPages.loans]
  );
  const beneficiariesPage = useMemo(
    () => paginateItems(beneficiaries, localPages.beneficiaries, RELATIONSHIP_PAGE_SIZE),
    [beneficiaries, localPages.beneficiaries]
  );
  const extendedFieldsPage = useMemo(
    () => paginateItems(extendedFieldRows, localPages.extendedFields, DETAIL_PAGE_SIZE),
    [extendedFieldRows, localPages.extendedFields]
  );

  const summaryCards = lookupState.customer
    ? [
        {
          label: 'Active Accounts',
          value: formatNumber(accounts.length),
          note: 'Visible customer banking relationships',
          icon: 'bi-wallet2',
        },
        {
          label: 'Loan Relationships',
          value: formatNumber(activeLoans.length),
          note: 'Approved and active lending products',
          icon: 'bi-bank',
        },
        {
          label: 'Saved Beneficiaries',
          value: formatNumber(beneficiaries.length),
          note: 'Registered payout destinations',
          icon: 'bi-person-lines-fill',
        },
        {
          label: 'Ledger Entries',
          value: formatNumber(transactionMeta.totalCount || transactions.length),
          note: 'Transaction rows returned by the current search',
          icon: 'bi-arrow-left-right',
        },
      ]
    : [];

  return (
    <AppShellLayout>
      <div className="d-flex flex-column gap-4">
        <section className="bg-white rounded-4 shadow-sm border p-4 p-lg-5">
          <div className="d-flex flex-column flex-xl-row align-items-xl-center justify-content-between gap-4">
            <div>
              <div className="small text-uppercase fw-semibold text-info mb-2">
                {isAdminView ? 'Admin Customer Lookup' : 'Employee Customer Lookup'}
              </div>
              <h1 className="fw-bold mb-2 text-dark">Customer Relationship Report</h1>
              <p className="mb-0 text-secondary fs-5">
                Search by customer reference, account number, identity details, or contact information to inspect a complete customer banking profile.
              </p>
            </div>

            <div className="rounded-4 border bg-body-tertiary px-4 py-3">
              <div className="small text-secondary">Supported search inputs</div>
              <div className="fw-semibold text-dark">
                Customer ID, Email, Phone, Aadhaar, PAN, or Account Number
              </div>
            </div>
          </div>
        </section>

        <section className="card border-0 shadow-sm rounded-4">
          <div className="card-body p-4">
            <form onSubmit={handleSearchSubmit} className="row g-3 align-items-end">
              <div className="col-12 col-xl-9">
                <label className="form-label text-secondary fw-medium">Global Customer Search</label>
                <input
                  type="text"
                  className="form-control form-control-lg rounded-4"
                  value={searchInput}
                  onChange={(event) => setSearchInput(event.target.value)}
                  placeholder="Search by Customer ID, Email, Phone, Aadhaar, PAN, or Account Number..."
                />
              </div>
              <div className="col-12 col-xl-3 d-grid">
                <button
                  type="submit"
                  className="btn btn-primary rounded-4 py-3 fw-semibold"
                  disabled={lookupState.isLoading}
                >
                  {lookupState.isLoading ? 'Searching...' : 'Search Customer'}
                </button>
              </div>
            </form>
          </div>
        </section>

        {lookupState.errorMessage ? (
          <div className="alert alert-danger rounded-4 border-0 mb-0">{lookupState.errorMessage}</div>
        ) : null}

        {lookupState.successMessage ? (
          <div className="alert alert-success rounded-4 border-0 mb-0">{lookupState.successMessage}</div>
        ) : null}

        {lookupState.isLoading && !lookupState.customer ? (
          <div className="bg-white rounded-4 shadow-sm border d-flex justify-content-center py-5">
            <div className="spinner-border text-primary" role="status" />
          </div>
        ) : null}

        {lookupState.customer ? (
          <>
            <section className="card border-0 shadow-sm rounded-4 overflow-hidden">
              <div className="card-body p-4 p-lg-5 staff-customer-report__hero text-white">
                <div className="row g-4 align-items-center">
                  <div className="col-12 col-xl-8">
                    <div className="small text-uppercase fw-semibold text-white text-opacity-75 mb-2">
                      Customer Profile Report
                    </div>
                    <h2 className="fw-bold mb-2 staff-customer-report__hero-name">
                      {`${lookupState.customer.firstName || ''} ${lookupState.customer.lastName || ''}`.trim() || 'Customer'}
                    </h2>
                    <div className="d-flex flex-wrap gap-2 mb-3">
                      <span className="badge rounded-pill px-3 py-2 bg-white bg-opacity-10">
                        Ref {getCustomerDisplayId(lookupState.customer) || 'N/A'}
                      </span>
                      <span className="badge rounded-pill px-3 py-2 bg-white bg-opacity-10">
                        Search: {lookupState.searchTerm}
                      </span>
                      <span
                        className={`badge rounded-pill px-3 py-2 ${
                          lookupState.customer.isActive
                            ? 'bg-success bg-opacity-25 text-white'
                            : 'bg-danger bg-opacity-25 text-white'
                        }`}
                      >
                        {lookupState.customer.isActive ? 'Active Profile' : 'Inactive Profile'}
                      </span>
                    </div>
                    <p className="mb-0 text-white text-opacity-75 fs-5">
                      Relationship summary prepared for branch review with identity, KYC, holdings, and ledger activity in a single report view.
                    </p>
                  </div>

                  <div className="col-12 col-xl-4">
                    <div className="rounded-4 border border-white border-opacity-10 bg-white bg-opacity-10 p-4">
                      <div className="small text-uppercase fw-semibold text-white text-opacity-75 mb-3">
                        Dossier Snapshot
                      </div>
                      <div className="d-grid gap-3">
                        <div className="d-flex justify-content-between gap-3">
                          <span className="text-white text-opacity-75">Email</span>
                          <span className="fw-semibold text-end">{lookupState.customer.email || 'N/A'}</span>
                        </div>
                        <div className="d-flex justify-content-between gap-3">
                          <span className="text-white text-opacity-75">Phone</span>
                          <span className="fw-semibold text-end">{lookupState.customer.phoneNumber || 'N/A'}</span>
                        </div>
                        <div className="d-flex justify-content-between gap-3">
                          <span className="text-white text-opacity-75">Last Login</span>
                          <span className="fw-semibold text-end">
                            {formatDateTime(lookupState.customer.lastLoginAt, 'No login yet')}
                          </span>
                        </div>
                        <div className="d-flex justify-content-between gap-3">
                          <span className="text-white text-opacity-75">Registered Address</span>
                          <span className="fw-semibold text-end">{getAddressLine(lookupState.customer)}</span>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </section>

            <section className="row g-4">
              {summaryCards.map((card) => (
                <div className="col-12 col-md-6 col-xl-3" key={card.label}>
                  <article className="card border-0 shadow-sm rounded-4 h-100">
                    <div className="card-body p-4">
                      <div className="d-flex align-items-start justify-content-between gap-3 mb-3">
                        <div>
                          <div className="small text-secondary mb-1">{card.label}</div>
                          <div className="fw-bold text-dark display-6 mb-2">{card.value}</div>
                          <div className="text-secondary">{card.note}</div>
                        </div>
                        <div className="rounded-4 d-inline-flex align-items-center justify-content-center bg-info-subtle text-info-emphasis staff-customer-report__metric-icon">
                          <i className={`bi ${card.icon} fs-3`} />
                        </div>
                      </div>
                    </div>
                  </article>
                </div>
              ))}
            </section>

            <section className="row g-4">
              <div className="col-12 col-xl-4">
                <DetailReportTable
                  title="Identity Report"
                  description="Verified core identity and profile status details."
                  rows={identityRows}
                />
              </div>
              <div className="col-12 col-xl-4">
                <DetailReportTable
                  title="Contact And Address"
                  description="Registered communication and residence details."
                  rows={contactRows}
                />
              </div>
              <div className="col-12 col-xl-4">
                <DetailReportTable
                  title="Compliance And Relationship"
                  description="KYC markers and profile lifecycle checkpoints."
                  rows={complianceRows}
                />
              </div>
            </section>

            <section className="card border-0 shadow-sm rounded-4">
              <div className="card-body p-4">
                <div className="d-flex flex-column flex-lg-row align-items-lg-center justify-content-between gap-3 mb-3">
                  <div>
                    <h2 className="h4 fw-bold text-dark mb-1">Extended Record Fields</h2>
                    <p className="mb-0 text-secondary">
                      Additional scalar fields returned by the lookup feed beyond the standard profile sections.
                    </p>
                  </div>
                  <span className="badge text-bg-light rounded-pill px-3 py-2">
                    {formatNumber(extendedFieldRows.length)} fields
                  </span>
                </div>

                <div className="table-responsive">
                  <table className="table align-middle mb-0 staff-customer-report__table">
                    <thead className="table-light">
                      <tr>
                        <th className="py-3 fw-semibold text-secondary">Field</th>
                        <th className="py-3 fw-semibold text-secondary">Value</th>
                      </tr>
                    </thead>
                    <tbody>
                      {extendedFieldsPage.items.length ? (
                        extendedFieldsPage.items.map((item) => (
                          <tr key={`extended-${item.label}`}>
                            <td className="py-3 fw-semibold text-secondary">{item.label}</td>
                            <td className="py-3 text-dark">{item.value}</td>
                          </tr>
                        ))
                      ) : (
                        <tr>
                          <td className="py-4 text-secondary" colSpan="2">
                            No additional fields were returned for this customer.
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>

                <PaginationControls
                  page={extendedFieldsPage.page}
                  totalPages={extendedFieldsPage.totalPages}
                  hasPreviousPage={extendedFieldsPage.hasPreviousPage}
                  hasNextPage={extendedFieldsPage.hasNextPage}
                  onPrevious={() =>
                    setLocalPages((current) => ({ ...current, extendedFields: current.extendedFields - 1 }))
                  }
                  onNext={() =>
                    setLocalPages((current) => ({ ...current, extendedFields: current.extendedFields + 1 }))
                  }
                  summaryLabel={`${formatNumber(extendedFieldsPage.totalCount)} total extended fields`}
                />
              </div>
            </section>

            <section className="card border-0 shadow-sm rounded-4">
              <div className="card-body p-4">
                <div className="d-flex flex-column flex-lg-row align-items-lg-center justify-content-between gap-3 mb-3">
                  <div>
                    <h2 className="h4 fw-bold text-dark mb-1">Account Portfolio</h2>
                    <p className="mb-0 text-secondary">
                      Full account-level banking relationship shown in report format.
                    </p>
                  </div>
                  <span className="badge text-bg-light rounded-pill px-3 py-2">
                    {formatNumber(accounts.length)} accounts
                  </span>
                </div>

                <div className="table-responsive">
                  <table className="table align-middle mb-0 staff-customer-report__table">
                    <thead className="table-light">
                      <tr>
                        <th className="py-3 fw-semibold text-secondary">Account</th>
                        <th className="py-3 fw-semibold text-secondary">Type / Branch</th>
                        <th className="py-3 fw-semibold text-secondary text-end">Balance</th>
                        <th className="py-3 fw-semibold text-secondary text-end">Available</th>
                        <th className="py-3 fw-semibold text-secondary text-end">Blocked</th>
                        <th className="py-3 fw-semibold text-secondary">Status</th>
                      </tr>
                    </thead>
                    <tbody>
                      {accountsPage.items.length ? (
                        accountsPage.items.map((account) => (
                          <tr key={account.accountId}>
                            <td className="py-3 text-dark">
                              <div className="fw-semibold">{account.accountNumber}</div>
                              {account.accountId ? (
                                <div className="small text-secondary">Account ID {account.accountId}</div>
                              ) : null}
                            </td>
                            <td className="py-3 text-dark">
                              <div>{account.accountType || 'N/A'}</div>
                              <div className="small text-secondary">
                                {account.branchName || 'N/A'}
                                {getBranchDisplayId(account) ? ` | ${getBranchDisplayId(account)}` : ''}
                              </div>
                            </td>
                            <td className="py-3 text-end fw-semibold text-dark">
                              {formatCurrency(account.balance)}
                            </td>
                            <td className="py-3 text-end text-dark">
                              {formatCurrency(account.availableBalance)}
                            </td>
                            <td className="py-3 text-end text-dark">
                              {formatCurrency(account.blockedBalance)}
                            </td>
                            <td className="py-3">
                              <span
                                className={`badge rounded-pill px-3 py-2 ${getStatusBadgeClass(
                                  account.isActive
                                    ? 'Active'
                                    : account.isCloseRequested
                                      ? 'Pending'
                                      : 'Inactive'
                                )}`}
                              >
                                {account.isActive
                                  ? 'Active'
                                  : account.isCloseRequested
                                    ? 'Closure Requested'
                                    : 'Pending / Inactive'}
                              </span>
                            </td>
                          </tr>
                        ))
                      ) : (
                        <tr>
                          <td className="py-5 text-center text-secondary" colSpan="6">
                            No linked accounts were returned for this customer.
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>

                <PaginationControls
                  page={accountsPage.page}
                  totalPages={accountsPage.totalPages}
                  hasPreviousPage={accountsPage.hasPreviousPage}
                  hasNextPage={accountsPage.hasNextPage}
                  onPrevious={() => setLocalPages((current) => ({ ...current, accounts: current.accounts - 1 }))}
                  onNext={() => setLocalPages((current) => ({ ...current, accounts: current.accounts + 1 }))}
                  summaryLabel={`${formatNumber(accountsPage.totalCount)} total account relationships`}
                />
              </div>
            </section>

            <section className="row g-4 align-items-start">
              <div className="col-12 col-xl-6">
                <article className="card border-0 shadow-sm rounded-4 h-100">
                  <div className="card-body p-4">
                    <div className="d-flex flex-column flex-lg-row align-items-lg-center justify-content-between gap-3 mb-3">
                      <div>
                        <h2 className="h4 fw-bold text-dark mb-1">Loan Relationships</h2>
                        <p className="mb-0 text-secondary">Loan exposure and repayment-linked account details.</p>
                      </div>
                      <span className="badge text-bg-light rounded-pill px-3 py-2">
                        {formatNumber(activeLoans.length)} loans
                      </span>
                    </div>

                    <div className="table-responsive">
                      <table className="table align-middle mb-0 staff-customer-report__table">
                        <thead className="table-light">
                          <tr>
                            <th className="py-3 fw-semibold text-secondary">Loan</th>
                            <th className="py-3 fw-semibold text-secondary">Account</th>
                            <th className="py-3 fw-semibold text-secondary text-end">Amount / EMI</th>
                            <th className="py-3 fw-semibold text-secondary">Rate / Tenure</th>
                            <th className="py-3 fw-semibold text-secondary">Status</th>
                          </tr>
                        </thead>
                        <tbody>
                          {loansPage.items.length ? (
                            loansPage.items.map((loan) => (
                              <tr key={loan.loanId}>
                                <td className="py-3 text-dark">
                                  <div className="fw-semibold">{loan.loanTypeName || 'Loan'}</div>
                                  <div className="small text-secondary">
                                    {getLoanDisplayId(loan) || `Loan ID ${loan.loanId || 'N/A'}`}
                                  </div>
                                </td>
                                <td className="py-3 text-dark">{loan.accountNumber || 'N/A'}</td>
                                <td className="py-3 text-end text-dark">
                                  <div className="fw-semibold">{formatCurrency(loan.loanAmount)}</div>
                                  <div className="small text-secondary">
                                    EMI {formatCurrency(loan.emi)}
                                  </div>
                                </td>
                                <td className="py-3 text-dark">
                                  <div>{loan.interestRate}%</div>
                                  <div className="small text-secondary">{loan.tenureMonths} months</div>
                                </td>
                                <td className="py-3">
                                  <span className={`badge rounded-pill px-3 py-2 ${getStatusBadgeClass(loan.status)}`}>
                                    {loan.status}
                                  </span>
                                </td>
                              </tr>
                            ))
                          ) : (
                            <tr>
                              <td className="py-5 text-center text-secondary" colSpan="5">
                                No active loans were returned for this customer.
                              </td>
                            </tr>
                          )}
                        </tbody>
                      </table>
                    </div>

                    <PaginationControls
                      page={loansPage.page}
                      totalPages={loansPage.totalPages}
                      hasPreviousPage={loansPage.hasPreviousPage}
                      hasNextPage={loansPage.hasNextPage}
                      onPrevious={() => setLocalPages((current) => ({ ...current, loans: current.loans - 1 }))}
                      onNext={() => setLocalPages((current) => ({ ...current, loans: current.loans + 1 }))}
                      summaryLabel={`${formatNumber(loansPage.totalCount)} total loan records`}
                    />
                  </div>
                </article>
              </div>

              <div className="col-12 col-xl-6">
                <article className="card border-0 shadow-sm rounded-4 h-100">
                  <div className="card-body p-4">
                    <div className="d-flex flex-column flex-lg-row align-items-lg-center justify-content-between gap-3 mb-3">
                      <div>
                        <h2 className="h4 fw-bold text-dark mb-1">Beneficiary Register</h2>
                        <p className="mb-0 text-secondary">Saved beneficiary details maintained by the customer.</p>
                      </div>
                      <span className="badge text-bg-light rounded-pill px-3 py-2">
                        {formatNumber(beneficiaries.length)} beneficiaries
                      </span>
                    </div>

                    <div className="table-responsive">
                      <table className="table align-middle mb-0 staff-customer-report__table">
                        <thead className="table-light">
                          <tr>
                            <th className="py-3 fw-semibold text-secondary">Beneficiary</th>
                            <th className="py-3 fw-semibold text-secondary">Bank</th>
                            <th className="py-3 fw-semibold text-secondary">Account</th>
                            <th className="py-3 fw-semibold text-secondary">Branch / IFSC</th>
                          </tr>
                        </thead>
                        <tbody>
                          {beneficiariesPage.items.length ? (
                            beneficiariesPage.items.map((beneficiary) => (
                              <tr key={beneficiary.beneficiaryId}>
                                <td className="py-3 text-dark">
                                  <div className="fw-semibold">{beneficiary.beneficiaryName || 'N/A'}</div>
                                  <div className="small text-secondary">
                                    {getBeneficiaryDisplayId(beneficiary) || `Beneficiary ID ${beneficiary.beneficiaryId || 'N/A'}`}
                                  </div>
                                </td>
                                <td className="py-3 text-dark">{beneficiary.bankName || 'N/A'}</td>
                                <td className="py-3 text-dark">{beneficiary.accountNumber || 'N/A'}</td>
                                <td className="py-3 text-dark">
                                  <div>{beneficiary.branchName || 'N/A'}</div>
                                  <div className="small text-secondary">{beneficiary.ifscCode || 'N/A'}</div>
                                </td>
                              </tr>
                            ))
                          ) : (
                            <tr>
                              <td className="py-5 text-center text-secondary" colSpan="4">
                                No beneficiaries saved for this customer yet.
                              </td>
                            </tr>
                          )}
                        </tbody>
                      </table>
                    </div>

                    <PaginationControls
                      page={beneficiariesPage.page}
                      totalPages={beneficiariesPage.totalPages}
                      hasPreviousPage={beneficiariesPage.hasPreviousPage}
                      hasNextPage={beneficiariesPage.hasNextPage}
                      onPrevious={() =>
                        setLocalPages((current) => ({ ...current, beneficiaries: current.beneficiaries - 1 }))
                      }
                      onNext={() =>
                        setLocalPages((current) => ({ ...current, beneficiaries: current.beneficiaries + 1 }))
                      }
                      summaryLabel={`${formatNumber(beneficiariesPage.totalCount)} total beneficiary records`}
                    />
                  </div>
                </article>
              </div>
            </section>

            <section className="card border-0 shadow-sm rounded-4">
              <div className="card-body p-4">
                <div className="d-flex flex-column flex-lg-row align-items-lg-center justify-content-between gap-3 mb-3">
                  <div>
                    <h2 className="h4 fw-bold text-dark mb-1">Transaction Ledger</h2>
                    <p className="mb-0 text-secondary">
                      Paginated ledger feed returned by the lookup endpoint for this customer.
                    </p>
                  </div>
                  <span className="text-secondary">
                    Page {transactionMeta.page || 1} of {transactionMeta.totalPages || 1}
                  </span>
                </div>

                <div className="table-responsive">
                  <table className="table align-middle mb-0 staff-customer-report__table">
                    <thead className="table-light">
                      <tr>
                        <th className="py-3 fw-semibold text-secondary">Date</th>
                        <th className="py-3 fw-semibold text-secondary">Reference</th>
                        <th className="py-3 fw-semibold text-secondary">Type</th>
                        <th className="py-3 fw-semibold text-secondary">Flow</th>
                        <th className="py-3 fw-semibold text-secondary text-end">Amount</th>
                        <th className="py-3 fw-semibold text-secondary">Status</th>
                        <th className="py-3 fw-semibold text-secondary">Remarks</th>
                      </tr>
                    </thead>
                    <tbody>
                      {transactions.length ? (
                        transactions.map((transaction, index) => (
                          <tr key={transaction.transactionId || `${transaction.transactionDate}-${index}`}>
                            <td className="py-3 text-dark">{formatDateTime(transaction.transactionDate)}</td>
                            <td className="py-3 text-dark">
                              {getTransactionDisplayId(transaction) || 'N/A'}
                            </td>
                            <td className="py-3 text-dark">
                              {formatTransactionTypeLabel(transaction.transactionType)}
                            </td>
                            <td className="py-3 text-dark">
                              {getTransactionFlowText(transaction)}
                            </td>
                            <td className="py-3 text-end fw-semibold text-dark">
                              {formatCurrency(transaction.amount)}
                            </td>
                            <td className="py-3">
                              <span className={`badge rounded-pill px-3 py-2 ${getStatusBadgeClass(transaction.status)}`}>
                                {transaction.status}
                              </span>
                            </td>
                            <td className="py-3 text-dark">{transaction.remarks || 'No remarks'}</td>
                          </tr>
                        ))
                      ) : (
                        <tr>
                          <td className="py-5 text-center text-secondary" colSpan="7">
                            No transactions were returned for this customer.
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>

                {(transactionMeta.hasPreviousPage || transactionMeta.hasNextPage) && lookupState.searchTerm ? (
                  <PaginationControls
                    page={transactionMeta.page || 1}
                    totalPages={transactionMeta.totalPages || 1}
                    hasPreviousPage={Boolean(transactionMeta.hasPreviousPage)}
                    hasNextPage={Boolean(transactionMeta.hasNextPage)}
                    onPrevious={() =>
                      runLookup(lookupState.searchTerm, Math.max(1, (transactionMeta.page || 1) - 1))
                    }
                    onNext={() => runLookup(lookupState.searchTerm, (transactionMeta.page || 1) + 1)}
                    summaryLabel={`${formatNumber(transactionMeta.totalCount || transactions.length)} total transaction entries`}
                    disabled={lookupState.isLoading}
                  />
                ) : null}
              </div>
            </section>
          </>
        ) : null}
      </div>
    </AppShellLayout>
  );
}

export default StaffCustomerLookupPage;
