import { useCallback, useEffect, useMemo, useState } from 'react';
import axios from 'axios';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';

import AppShellLayout from 'layouts/AppShellLayout';
import { reportService } from 'services/reportService';
import { systemService } from 'services/systemService';
import { formatCurrency, formatNumber } from 'utils/formatters';
import { getLoanDisplayId, getTransactionDisplayId } from 'utils/referenceIds';

const TAB_CONFIG = {
  account: { key: 'account', label: 'Customer Transactions' },
  daily: { key: 'daily', label: 'Daily Summary' },
  loans: { key: 'loans', label: 'Loan Disbursements' },
  financial: { key: 'financial', label: 'Financial Performance' },
};

const DEFAULT_PAGE_SIZE = 10;
const LOGO_SRC = '/assets/branding/finedge-logo.png';

const createLoanReportState = () => ({
  isLoading: true,
  isExporting: false,
  errorMessage: '',
  items: [],
  page: 1,
  pageSize: DEFAULT_PAGE_SIZE,
  totalCount: 0,
  totalPages: 1,
  hasPreviousPage: false,
  hasNextPage: false,
});

const createFinancialReportState = () => ({
  isLoading: false,
  isDownloading: false,
  errorMessage: '',
  previewUrl: '',
  blob: null,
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

const formatDateInputValue = (value) => {
  const date = value ? new Date(value) : new Date();
  const year = date.getFullYear();
  const month = `${date.getMonth() + 1}`.padStart(2, '0');
  const day = `${date.getDate()}`.padStart(2, '0');
  return `${year}-${month}-${day}`;
};

const formatReportCurrency = (value = 0) =>
  `INR ${new Intl.NumberFormat('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(Number(value || 0))}`;

const sanitizeDisplayText = (value = '') =>
  String(value || '')
    .replace(/\u20B9/g, 'INR ')
    .replace(/[â€“â€”]/g, '-')
    .replace(/\bLoan\s*#\d+\b/gi, 'Loan')
    .replace(/#\d+/g, '')
    .replace(/[^\x20-\x7E]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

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

const buildPdfHeader = async (doc, title, subtitle) => {
  const logoDataUrl = await loadImageAsDataUrl(LOGO_SRC);

  doc.setFillColor(15, 34, 74);
  doc.rect(0, 0, 210, 30, 'F');
  doc.addImage(logoDataUrl, 'PNG', 14, 7, 44, 14);
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(18);
  doc.text(title, 140, 14, { align: 'center' });
  doc.setFontSize(9);
  doc.text(subtitle, 140, 20, { align: 'center' });
  doc.text(`Generated ${formatDateTime(new Date())}`, 140, 25, { align: 'center' });
  doc.setTextColor(22, 28, 45);
};

const addPdfFooter = (doc) => {
  const pageCount = doc.getNumberOfPages();
  for (let page = 1; page <= pageCount; page += 1) {
    doc.setPage(page);
    doc.setFontSize(8);
    doc.setTextColor(107, 114, 128);
    doc.text('FinEdge Bank | Confidential internal report', 14, 288);
    doc.text(`Page ${page} of ${pageCount}`, 196, 288, { align: 'right' });
  }
};

const PaginationControls = ({ page, totalPages, hasPreviousPage, hasNextPage, onPrevious, onNext }) => (
  <div className="d-flex flex-column flex-md-row align-items-md-center justify-content-between gap-3">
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

function EmployeeReportsPage() {
  const [activeTab, setActiveTab] = useState(TAB_CONFIG.account.key);
  const [flashMessage, setFlashMessage] = useState({ type: '', text: '' });
  const [accountLookupInput, setAccountLookupInput] = useState('');
  const [accountReportState, setAccountReportState] = useState({
    accountId: '',
    isLoading: false,
    isExporting: false,
    errorMessage: '',
    report: null,
    page: 1,
    pageSize: DEFAULT_PAGE_SIZE,
    fullSummary: null,
  });
  const [dailyReportState, setDailyReportState] = useState({
    date: formatDateInputValue(new Date()),
    isLoading: false,
    isExporting: false,
    errorMessage: '',
    report: null,
  });
  const [loanReportState, setLoanReportState] = useState(createLoanReportState);
  const [financialReportState, setFinancialReportState] = useState(createFinancialReportState);

  const loadAllAccountTransactions = useCallback(async (accountId) => {
    const firstPage = await reportService.getAccountTransactionsReport({ accountId, page: 1, pageSize: 100 });
    const totalPages = firstPage.transactions?.totalPages || 1;
    const requests = [];
    for (let page = 2; page <= totalPages; page += 1) {
      requests.push(reportService.getAccountTransactionsReport({ accountId, page, pageSize: 100 }));
    }
    const extraPages = requests.length ? await Promise.all(requests) : [];
    return {
      ...firstPage,
      transactions: {
        ...(firstPage.transactions || {}),
        items: [firstPage, ...extraPages].flatMap((response) => response.transactions?.items || []),
      },
    };
  }, []);

  const loadAllLoanDisbursements = useCallback(async () => {
    const firstPage = await reportService.getLoanDisbursementReport({ page: 1, pageSize: 100 });
    const totalPages = firstPage.totalPages || 1;
    const requests = [];
    for (let page = 2; page <= totalPages; page += 1) {
      requests.push(reportService.getLoanDisbursementReport({ page, pageSize: 100 }));
    }
    const extraPages = requests.length ? await Promise.all(requests) : [];
    return [firstPage, ...extraPages].flatMap((response) => response.items || []);
  }, []);

  const loadAccountFlowSummary = useCallback(async (accountId) => {
    const report = await loadAllAccountTransactions(accountId);
    const transactions = report.transactions?.items || [];
    const inboundAmount = transactions
      .filter((item) => item.isCredit)
      .reduce((sum, item) => sum + Number(item.amount || 0), 0);
    const outboundAmount = transactions
      .filter((item) => !item.isCredit)
      .reduce((sum, item) => sum + Number(item.amount || 0), 0);

    return {
      totalTransactions: transactions.length,
      inboundTransactions: transactions.filter((item) => item.isCredit).length,
      outboundTransactions: transactions.filter((item) => !item.isCredit).length,
      inboundAmount,
      outboundAmount,
      netMovement: inboundAmount - outboundAmount,
    };
  }, [loadAllAccountTransactions]);

  useEffect(() => {
    if (!flashMessage.text) return undefined;
    const timeoutId = window.setTimeout(() => setFlashMessage({ type: '', text: '' }), 4000);
    return () => window.clearTimeout(timeoutId);
  }, [flashMessage]);

  useEffect(() => () => {
    if (financialReportState.previewUrl) {
      window.URL.revokeObjectURL(financialReportState.previewUrl);
    }
  }, [financialReportState.previewUrl]);

  useEffect(() => {
    if (!accountReportState.accountId) return undefined;
    let isMounted = true;

    const loadAccountReport = async () => {
      setAccountReportState((current) => ({ ...current, isLoading: true, errorMessage: '' }));
      try {
        const response = await reportService.getAccountTransactionsReport({
          accountId: accountReportState.accountId,
          page: accountReportState.page,
          pageSize: accountReportState.pageSize,
        });

        if (!isMounted) return;
        setAccountReportState((current) => ({ ...current, isLoading: false, report: response }));
      } catch (error) {
        if (!isMounted) return;
        setAccountReportState((current) => ({
          ...current,
          isLoading: false,
          errorMessage: error.message || 'Unable to load the account transaction report.',
          report: null,
        }));
      }
    };

    loadAccountReport();
    return () => {
      isMounted = false;
    };
  }, [accountReportState.accountId, accountReportState.page, accountReportState.pageSize]);

  useEffect(() => {
    if (!accountReportState.accountId) return undefined;
    let isMounted = true;

    const loadSummary = async () => {
      try {
        const fullSummary = await loadAccountFlowSummary(accountReportState.accountId);
        if (!isMounted) {
          return;
        }

        setAccountReportState((current) => ({
          ...current,
          fullSummary,
        }));
      } catch {
        if (!isMounted) {
          return;
        }

        setAccountReportState((current) => ({
          ...current,
          fullSummary: null,
        }));
      }
    };

    loadSummary();

    return () => {
      isMounted = false;
    };
  }, [accountReportState.accountId, loadAccountFlowSummary]);

  useEffect(() => {
    let isMounted = true;

    const loadLoanReport = async () => {
      setLoanReportState((current) => ({ ...current, isLoading: true, errorMessage: '' }));
      try {
        const response = await reportService.getLoanDisbursementReport({
          page: loanReportState.page,
          pageSize: loanReportState.pageSize,
        });

        if (!isMounted) return;
        setLoanReportState((current) => ({
          ...current,
          isLoading: false,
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
        setLoanReportState((current) => ({
          ...current,
          isLoading: false,
          errorMessage: error.message || 'Unable to load the loan disbursement report.',
        }));
      }
    };

    loadLoanReport();
    return () => {
      isMounted = false;
    };
  }, [loanReportState.page, loanReportState.pageSize]);

  const accountTransactions = useMemo(
    () => accountReportState.report?.transactions?.items || [],
    [accountReportState.report]
  );
  const accountTransactionMeta = useMemo(
    () => accountReportState.report?.transactions || {},
    [accountReportState.report]
  );

  const accountCreditsOnPage = useMemo(
    () => accountTransactions.filter((item) => item.isCredit).reduce((sum, item) => sum + Number(item.amount || 0), 0),
    [accountTransactions]
  );

  const accountDebitsOnPage = useMemo(
    () => accountTransactions.filter((item) => !item.isCredit).reduce((sum, item) => sum + Number(item.amount || 0), 0),
    [accountTransactions]
  );

  const loanAmountOnPage = useMemo(
    () => loanReportState.items.reduce((sum, item) => sum + Number(item.disbursedAmount || 0), 0),
    [loanReportState.items]
  );

  const handleAccountLookup = async (event) => {
    event.preventDefault();
    const accountLookupValue = accountLookupInput.trim();

    if (!accountLookupValue) {
      setAccountReportState((current) => ({
        ...current,
        errorMessage: 'Enter an account ID or account reference ID to load the customer transaction report.',
        report: null,
        fullSummary: null,
      }));
      return;
    }

    try {
      const accountId = await systemService.resolveInternalId(accountLookupValue);

      setAccountReportState((current) => ({
        ...current,
        accountId,
        page: 1,
        errorMessage: '',
        report: null,
        fullSummary: null,
      }));
    } catch (error) {
      setAccountReportState((current) => ({
        ...current,
        accountId: '',
        errorMessage: error.message || 'Unable to resolve the account ID for this report lookup.',
        report: null,
        fullSummary: null,
      }));
    }
  };

  const loadDailySummary = async (event) => {
    event.preventDefault();
    setDailyReportState((current) => ({ ...current, isLoading: true, errorMessage: '' }));

    try {
      const response = await reportService.getDailyTransactionsReport(dailyReportState.date);
      setDailyReportState((current) => ({ ...current, isLoading: false, report: response }));
    } catch (error) {
      setDailyReportState((current) => ({
        ...current,
        isLoading: false,
        errorMessage: error.message || 'Unable to load the daily summary.',
        report: null,
      }));
    }
  };

  const handleGenerateFinancialReport = async () => {
    setFinancialReportState((current) => ({
      ...current,
      isLoading: true,
      errorMessage: '',
    }));

    try {
      const blob = await reportService.downloadEmployeeFinancialPerformanceReport();
      const previewUrl = window.URL.createObjectURL(blob);

      setFinancialReportState((current) => {
        if (current.previewUrl) {
          window.URL.revokeObjectURL(current.previewUrl);
        }

        return {
          ...current,
          isLoading: false,
          errorMessage: '',
          previewUrl,
          blob,
        };
      });
    } catch (error) {
      setFinancialReportState((current) => ({
        ...current,
        isLoading: false,
        errorMessage: error.message || 'Unable to generate the financial performance report.',
      }));
    }
  };

  const handleDownloadFinancialReport = async () => {
    setFinancialReportState((current) => ({
      ...current,
      isDownloading: true,
      errorMessage: '',
    }));

    try {
      const blob =
        financialReportState.blob || (await reportService.downloadEmployeeFinancialPerformanceReport());
      const downloadUrl = window.URL.createObjectURL(blob);
      const link = document.createElement('a');

      link.href = downloadUrl;
      link.download = `financial-performance-report-${formatDateInputValue(new Date())}.pdf`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(downloadUrl);
    } catch (error) {
      setFinancialReportState((current) => ({
        ...current,
        errorMessage: error.message || 'Unable to download the financial performance report.',
      }));
    } finally {
      setFinancialReportState((current) => ({
        ...current,
        isDownloading: false,
      }));
    }
  };

  const downloadAccountTransactionsPdf = async () => {
    if (!accountReportState.accountId) return;
    setAccountReportState((current) => ({ ...current, isExporting: true }));

    try {
      const report = await loadAllAccountTransactions(accountReportState.accountId);
      const transactions = report.transactions?.items || [];
      const credits = transactions.filter((item) => item.isCredit).reduce((sum, item) => sum + Number(item.amount || 0), 0);
      const debits = transactions.filter((item) => !item.isCredit).reduce((sum, item) => sum + Number(item.amount || 0), 0);
      const doc = new jsPDF();

      await buildPdfHeader(doc, 'Customer Transaction Report', report.accountNumber || 'Account Statement');
      autoTable(doc, {
        startY: 38,
        head: [['Account', 'Type', 'Current Balance', 'Statement Period']],
        body: [[
          report.accountNumber || 'N/A',
          report.accountType || 'N/A',
          formatReportCurrency(report.currentBalance),
          report.statementPeriod || 'All Transactions',
        ]],
        theme: 'grid',
        styles: { fontSize: 9, cellPadding: 3 },
        headStyles: { fillColor: [15, 34, 74] },
      });

      autoTable(doc, {
        startY: doc.lastAutoTable.finalY + 8,
        head: [['Customer / Branch', 'Value', 'Metric', 'Value']],
        body: [
          ['Customer Name', report.customerName || 'N/A', 'Generated At', formatDateTime(report.generatedAt)],
          ['Customer Email', report.customerEmail || 'N/A', 'Branch Name', report.branchName || 'N/A'],
          ['IFSC Code', report.ifscCode || 'N/A', 'Current Balance', formatReportCurrency(report.currentBalance)],
          ['Total Credits', formatReportCurrency(credits), 'Total Debits', formatReportCurrency(debits)],
        ],
        theme: 'grid',
        styles: { fontSize: 9, cellPadding: 3 },
        headStyles: { fillColor: [18, 113, 166] },
      });

      autoTable(doc, {
        startY: doc.lastAutoTable.finalY + 8,
        head: [['Date', 'Reference', 'Type', 'Credit', 'Debit', 'Status', 'Remarks']],
        body: transactions.length
          ? transactions.map((item) => [
              formatDateTime(item.transactionDate),
              getTransactionDisplayId(item) || 'N/A',
              item.transactionType,
              item.isCredit ? formatReportCurrency(item.amount) : '-',
              item.isCredit ? '-' : formatReportCurrency(item.amount),
              item.status,
              sanitizeDisplayText(item.remarks) || 'No remarks',
            ])
          : [['No transactions found', '', '', '', '', '', '']],
        theme: 'striped',
        styles: { fontSize: 8.5, cellPadding: 3, overflow: 'linebreak' },
        headStyles: { fillColor: [4, 120, 87] },
      });

      addPdfFooter(doc);
      doc.save(`${report.accountNumber || 'account'}-transactions-report.pdf`);
    } catch (error) {
      setFlashMessage({ type: 'danger', text: error.message || 'Unable to generate the account transaction PDF.' });
    } finally {
      setAccountReportState((current) => ({ ...current, isExporting: false }));
    }
  };

  const downloadDailySummaryPdf = async () => {
    if (!dailyReportState.report) return;
    setDailyReportState((current) => ({ ...current, isExporting: true }));

    try {
      const report = dailyReportState.report;
      const doc = new jsPDF();
      await buildPdfHeader(doc, 'Daily Financial Summary', formatDateTime(report.date, dailyReportState.date));

      autoTable(doc, {
        startY: 42,
        head: [['Metric', 'Value']],
        body: [
          ['Total Deposits', formatReportCurrency(report.totalDeposits)],
          ['Total Withdrawals', formatReportCurrency(report.totalWithdrawals)],
          ['Total Transfers', formatReportCurrency(report.totalTransfers)],
          ['Total Transaction Amount', formatReportCurrency(report.totalTransactionAmount)],
          ['Total Transaction Count', formatNumber(report.totalTransactionCount)],
          ['Deposit Count', formatNumber(report.depositCount)],
          ['Withdrawal Count', formatNumber(report.withdrawalCount)],
          ['Transfer Count', formatNumber(report.transferCount)],
        ],
        theme: 'grid',
        styles: { fontSize: 10, cellPadding: 4 },
        headStyles: { fillColor: [15, 34, 74] },
      });

      addPdfFooter(doc);
      doc.save(`daily-financial-summary-${dailyReportState.date}.pdf`);
    } catch (error) {
      setFlashMessage({ type: 'danger', text: error.message || 'Unable to generate the daily summary PDF.' });
    } finally {
      setDailyReportState((current) => ({ ...current, isExporting: false }));
    }
  };

  const downloadLoanDisbursementPdf = async () => {
    setLoanReportState((current) => ({ ...current, isExporting: true }));

    try {
      const items = await loadAllLoanDisbursements();
      const totalAmount = items.reduce((sum, item) => sum + Number(item.disbursedAmount || 0), 0);
      const doc = new jsPDF();

      await buildPdfHeader(doc, 'Loan Disbursement Report', `${formatNumber(items.length)} disbursed loans`);
      autoTable(doc, {
        startY: 42,
        head: [['Metric', 'Value', 'Metric', 'Value']],
        body: [
          ['Disbursement Count', formatNumber(items.length), 'Total Amount', formatReportCurrency(totalAmount)],
          ['Latest Disbursement', formatDateTime(items[0]?.disbursementDate), 'Generated At', formatDateTime(new Date())],
        ],
        theme: 'grid',
        styles: { fontSize: 9, cellPadding: 3 },
        headStyles: { fillColor: [15, 34, 74] },
      });

      autoTable(doc, {
        startY: doc.lastAutoTable.finalY + 8,
        head: [['Customer', 'Loan Reference', 'Loan Type', 'Disbursed Amount', 'Disbursement Date', 'Account Number', 'EMI']],
        body: items.length
          ? items.map((item) => [
              item.customerName || 'N/A',
              getLoanDisplayId(item) || 'N/A',
              item.loanType,
              formatReportCurrency(item.disbursedAmount),
              formatDateTime(item.disbursementDate),
              item.accountNumber,
              formatReportCurrency(item.emi),
            ])
          : [['No disbursements found', '', '', '', '', '', '']],
        theme: 'striped',
        styles: { fontSize: 8.5, cellPadding: 3, overflow: 'linebreak' },
        headStyles: { fillColor: [4, 120, 87] },
      });

      addPdfFooter(doc);
      doc.save('loan-disbursement-report.pdf');
    } catch (error) {
      setFlashMessage({ type: 'danger', text: error.message || 'Unable to generate the loan disbursement PDF.' });
    } finally {
      setLoanReportState((current) => ({ ...current, isExporting: false }));
    }
  };

  return (
    <AppShellLayout>
      <div className="d-flex flex-column gap-4">
        <section className="bg-white rounded-4 shadow-sm border p-4 p-lg-5">
          <h1 className="fw-bold mb-2 text-dark">Reports</h1>
          <p className="mb-0 text-secondary fs-5">
            Generate customer transaction, daily financial, loan disbursement, and financial performance reports from the employee desk.
          </p>
        </section>

        {flashMessage.text ? (
          <div className={`alert alert-${flashMessage.type} rounded-4 border-0 mb-0`}>{flashMessage.text}</div>
        ) : null}

        <section className="card border-0 shadow-sm rounded-4 overflow-hidden">
          <div className="card-header bg-white border-bottom-0 px-0 pt-0">
            <ul className="nav nav-tabs nav-fill border-0" role="tablist">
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
            {activeTab === TAB_CONFIG.account.key ? (
              <div className="d-grid gap-4">
                <div className="rounded-4 border bg-white p-3 p-lg-4">
                  <div className="d-flex flex-column flex-lg-row align-items-lg-center justify-content-between gap-3 mb-3">
                    <div>
                      <h2 className="h5 fw-bold mb-1 text-dark">Customer Transaction Report</h2>
                      <p className="mb-0 text-secondary">Enter the account ID to review statement-style transaction activity and reference numbers.</p>
                    </div>
                    <button type="button" className="btn btn-primary rounded-4 px-4" onClick={downloadAccountTransactionsPdf} disabled={!accountReportState.report || accountReportState.isExporting}>
                      {accountReportState.isExporting ? 'Generating PDF...' : 'Download PDF'}
                    </button>
                  </div>

                  <form className="row g-3" onSubmit={handleAccountLookup}>
                    <div className="col-12 col-lg-8">
                      <label className="form-label text-secondary">Account ID or Reference ID</label>
                      <input type="text" className="form-control form-control-lg" value={accountLookupInput} onChange={(event) => setAccountLookupInput(event.target.value)} placeholder="Enter account ID or account reference ID" />
                    </div>
                    <div className="col-12 col-lg-4 d-flex align-items-end">
                      <button type="submit" className="btn btn-info text-white w-100 py-3 fw-semibold rounded-4">Load Report</button>
                    </div>
                  </form>
                </div>

                {accountReportState.errorMessage ? <div className="alert alert-danger rounded-4 border-0 mb-0">{accountReportState.errorMessage}</div> : null}
                {accountReportState.accountId && accountReportState.isLoading ? <div className="d-flex justify-content-center py-5"><div className="spinner-border text-primary" role="status" /></div> : null}

                {accountReportState.report ? (
                  <>
                    <div className="row g-3">
                      <div className="col-12 col-md-4"><div className="rounded-4 border bg-body-tertiary p-3 h-100"><div className="small text-secondary mb-1">Current Balance</div><div className="fw-bold text-dark fs-2">{formatCurrency(accountReportState.report.currentBalance)}</div></div></div>
                      <div className="col-12 col-md-4"><div className="rounded-4 border bg-body-tertiary p-3 h-100"><div className="small text-secondary mb-1">Credits On Page</div><div className="fw-bold text-dark fs-2">{formatCurrency(accountCreditsOnPage)}</div></div></div>
                      <div className="col-12 col-md-4"><div className="rounded-4 border bg-body-tertiary p-3 h-100"><div className="small text-secondary mb-1">Debits On Page</div><div className="fw-bold text-dark fs-2">{formatCurrency(accountDebitsOnPage)}</div></div></div>
                    </div>

                    {accountReportState.fullSummary ? (
                      <div className="row g-3">
                        <div className="col-12 col-md-4"><div className="rounded-4 border bg-white p-3 h-100"><div className="small text-secondary mb-1">Total Inbound</div><div className="fw-bold text-dark fs-3">{formatCurrency(accountReportState.fullSummary.inboundAmount)}</div><div className="text-secondary">{formatNumber(accountReportState.fullSummary.inboundTransactions)} credit transactions</div></div></div>
                        <div className="col-12 col-md-4"><div className="rounded-4 border bg-white p-3 h-100"><div className="small text-secondary mb-1">Total Outbound</div><div className="fw-bold text-dark fs-3">{formatCurrency(accountReportState.fullSummary.outboundAmount)}</div><div className="text-secondary">{formatNumber(accountReportState.fullSummary.outboundTransactions)} debit transactions</div></div></div>
                        <div className="col-12 col-md-4"><div className="rounded-4 border bg-white p-3 h-100"><div className="small text-secondary mb-1">Net Movement</div><div className="fw-bold text-dark fs-3">{formatCurrency(accountReportState.fullSummary.netMovement)}</div><div className="text-secondary">{formatNumber(accountReportState.fullSummary.totalTransactions)} total transactions</div></div></div>
                      </div>
                    ) : null}

                    <div className="rounded-4 border bg-white p-3 p-lg-4">
                      <div className="row g-3">
                        <div className="col-md-6"><div className="border rounded-4 p-3 h-100 bg-body-tertiary"><div className="small text-secondary mb-1">Account Number</div><div className="fw-semibold text-dark">{accountReportState.report.accountNumber}</div></div></div>
                        <div className="col-md-6"><div className="border rounded-4 p-3 h-100 bg-body-tertiary"><div className="small text-secondary mb-1">Account Type</div><div className="fw-semibold text-dark">{accountReportState.report.accountType}</div></div></div>
                        <div className="col-md-6"><div className="border rounded-4 p-3 h-100 bg-body-tertiary"><div className="small text-secondary mb-1">Statement Period</div><div className="fw-semibold text-dark">{accountReportState.report.statementPeriod}</div></div></div>
                        <div className="col-md-6"><div className="border rounded-4 p-3 h-100 bg-body-tertiary"><div className="small text-secondary mb-1">Generated At</div><div className="fw-semibold text-dark">{formatDateTime(accountReportState.report.generatedAt)}</div></div></div>
                      </div>
                    </div>

                    <div className="table-responsive">
                      <table className="table align-middle mb-0">
                        <thead className="table-light">
                          <tr>
                            <th className="py-3 fw-medium text-secondary">Date</th>
                            <th className="py-3 fw-medium text-secondary">Type</th>
                            <th className="py-3 fw-medium text-secondary text-end">Credit</th>
                            <th className="py-3 fw-medium text-secondary text-end pe-4">Debit</th>
                            <th className="py-3 fw-medium text-secondary ps-3">Status</th>
                            <th className="py-3 fw-medium text-secondary">Remarks</th>
                          </tr>
                        </thead>
                        <tbody>
                          {accountTransactions.length ? accountTransactions.map((item, index) => (
                            <tr key={`${item.transactionDate}-${index}`}>
                              <td className="py-3 text-dark">{formatDateTime(item.transactionDate)}</td>
                            <td className="py-3 text-dark">
                              <div className="fw-semibold">{item.transactionType}</div>
                              {getTransactionDisplayId(item) ? (
                                <div className="small text-secondary">{getTransactionDisplayId(item)}</div>
                              ) : null}
                            </td>
                              <td className="py-3 text-end fw-semibold text-success">{item.isCredit ? formatCurrency(item.amount) : '-'}</td>
                              <td className="py-3 text-end fw-semibold text-danger pe-4">{item.isCredit ? '-' : formatCurrency(item.amount)}</td>
                              <td className="py-3 text-dark ps-3">{item.status}</td>
                              <td className="py-3 text-dark">{sanitizeDisplayText(item.remarks) || 'No remarks'}</td>
                            </tr>
                          )) : <tr><td colSpan="6" className="py-5 text-center text-secondary">No transactions found for this account.</td></tr>}
                        </tbody>
                      </table>
                    </div>

                    <PaginationControls
                      page={accountTransactionMeta.page || 1}
                      totalPages={accountTransactionMeta.totalPages || 1}
                      hasPreviousPage={Boolean(accountTransactionMeta.hasPreviousPage)}
                      hasNextPage={Boolean(accountTransactionMeta.hasNextPage)}
                      onPrevious={() => setAccountReportState((current) => ({ ...current, page: current.page - 1 }))}
                      onNext={() => setAccountReportState((current) => ({ ...current, page: current.page + 1 }))}
                    />
                  </>
                ) : null}
              </div>
            ) : null}

            {activeTab === TAB_CONFIG.daily.key ? (
              <div className="d-grid gap-4">
                <div className="rounded-4 border bg-white p-3 p-lg-4">
                  <div className="d-flex flex-column flex-lg-row align-items-lg-center justify-content-between gap-3 mb-3">
                    <div>
                      <h2 className="h5 fw-bold mb-1 text-dark">Daily Financial Summary</h2>
                      <p className="mb-0 text-secondary">Choose a business date to review daily deposits, withdrawals, and transfers.</p>
                    </div>
                    <button type="button" className="btn btn-primary rounded-4 px-4" onClick={downloadDailySummaryPdf} disabled={!dailyReportState.report || dailyReportState.isExporting}>
                      {dailyReportState.isExporting ? 'Generating PDF...' : 'Download PDF'}
                    </button>
                  </div>

                  <form className="row g-3" onSubmit={loadDailySummary}>
                    <div className="col-12 col-lg-8">
                      <label className="form-label text-secondary">Report Date</label>
                      <input type="date" className="form-control form-control-lg" value={dailyReportState.date} onChange={(event) => setDailyReportState((current) => ({ ...current, date: event.target.value }))} />
                    </div>
                    <div className="col-12 col-lg-4 d-flex align-items-end">
                      <button type="submit" className="btn btn-info text-white w-100 py-3 fw-semibold rounded-4">Generate Summary</button>
                    </div>
                  </form>
                </div>

                {dailyReportState.errorMessage ? <div className="alert alert-danger rounded-4 border-0 mb-0">{dailyReportState.errorMessage}</div> : null}
                {dailyReportState.isLoading ? <div className="d-flex justify-content-center py-5"><div className="spinner-border text-primary" role="status" /></div> : null}
                {dailyReportState.report ? (
                  <div className="row g-3">
                    <div className="col-12 col-md-4"><div className="rounded-4 border bg-body-tertiary p-3 h-100"><div className="small text-secondary mb-1">Total Deposits</div><div className="fw-bold text-dark fs-2">{formatCurrency(dailyReportState.report.totalDeposits)}</div></div></div>
                    <div className="col-12 col-md-4"><div className="rounded-4 border bg-body-tertiary p-3 h-100"><div className="small text-secondary mb-1">Total Withdrawals</div><div className="fw-bold text-dark fs-2">{formatCurrency(dailyReportState.report.totalWithdrawals)}</div></div></div>
                    <div className="col-12 col-md-4"><div className="rounded-4 border bg-body-tertiary p-3 h-100"><div className="small text-secondary mb-1">Total Transfers</div><div className="fw-bold text-dark fs-2">{formatCurrency(dailyReportState.report.totalTransfers)}</div></div></div>
                    <div className="col-12 col-md-4"><div className="rounded-4 border bg-body-tertiary p-3 h-100"><div className="small text-secondary mb-1">Total Transaction Amount</div><div className="fw-bold text-dark fs-2">{formatCurrency(dailyReportState.report.totalTransactionAmount)}</div></div></div>
                    <div className="col-12 col-md-4"><div className="rounded-4 border bg-body-tertiary p-3 h-100"><div className="small text-secondary mb-1">Transaction Count</div><div className="fw-bold text-dark fs-2">{formatNumber(dailyReportState.report.totalTransactionCount)}</div></div></div>
                    <div className="col-12 col-md-4"><div className="rounded-4 border bg-body-tertiary p-3 h-100"><div className="small text-secondary mb-1">Mix</div><div className="fw-semibold text-dark">{formatNumber(dailyReportState.report.depositCount)} deposits | {formatNumber(dailyReportState.report.withdrawalCount)} withdrawals | {formatNumber(dailyReportState.report.transferCount)} transfers</div></div></div>
                  </div>
                ) : null}
              </div>
            ) : null}

            {activeTab === TAB_CONFIG.loans.key ? (
              <div className="d-grid gap-4">
                <div className="d-flex flex-column flex-lg-row align-items-lg-center justify-content-between gap-3">
                  <div>
                    <h2 className="h5 fw-bold mb-1 text-dark">Loan Disbursement Report</h2>
                    <p className="mb-0 text-secondary">Track every disbursed loan with customer, amount, account, and EMI details.</p>
                  </div>
                  <button type="button" className="btn btn-primary rounded-4 px-4" onClick={downloadLoanDisbursementPdf} disabled={loanReportState.isLoading || loanReportState.isExporting}>
                    {loanReportState.isExporting ? 'Generating PDF...' : 'Download PDF'}
                  </button>
                </div>

                {loanReportState.errorMessage ? <div className="alert alert-danger rounded-4 border-0 mb-0">{loanReportState.errorMessage}</div> : null}
                {loanReportState.isLoading ? (
                  <div className="d-flex justify-content-center py-5"><div className="spinner-border text-primary" role="status" /></div>
                ) : (
                  <>
                    <div className="row g-3">
                      <div className="col-12 col-md-4"><div className="rounded-4 border bg-body-tertiary p-3 h-100"><div className="small text-secondary mb-1">Disbursements On Page</div><div className="fw-bold text-dark fs-2">{formatNumber(loanReportState.items.length)}</div></div></div>
                      <div className="col-12 col-md-4"><div className="rounded-4 border bg-body-tertiary p-3 h-100"><div className="small text-secondary mb-1">Amount On Page</div><div className="fw-bold text-dark fs-2">{formatCurrency(loanAmountOnPage)}</div></div></div>
                      <div className="col-12 col-md-4"><div className="rounded-4 border bg-body-tertiary p-3 h-100"><div className="small text-secondary mb-1">Total Disbursed Loans</div><div className="fw-bold text-dark fs-2">{formatNumber(loanReportState.totalCount)}</div></div></div>
                    </div>

                    <div className="table-responsive">
                      <table className="table align-middle mb-0">
                        <thead className="table-light">
                          <tr>
                            <th className="py-3 fw-medium text-secondary">Customer</th>
                            <th className="py-3 fw-medium text-secondary">Loan Type</th>
                            <th className="py-3 fw-medium text-secondary text-end">Disbursed Amount</th>
                            <th className="py-3 fw-medium text-secondary">Disbursement Date</th>
                            <th className="py-3 fw-medium text-secondary">Account Number</th>
                            <th className="py-3 fw-medium text-secondary text-end">EMI</th>
                          </tr>
                        </thead>
                        <tbody>
                          {loanReportState.items.length ? loanReportState.items.map((item) => (
                            <tr key={`${item.loanId}-${item.disbursementDate}`}>
                              <td className="py-3 text-dark">{item.customerName || 'N/A'}</td>
                              <td className="py-3 text-dark">
                                <div>{item.loanType}</div>
                                {getLoanDisplayId(item) ? (
                                  <div className="small text-secondary">{getLoanDisplayId(item)}</div>
                                ) : null}
                              </td>
                              <td className="py-3 text-end fw-semibold text-dark">{formatCurrency(item.disbursedAmount)}</td>
                              <td className="py-3 text-dark">{formatDateTime(item.disbursementDate)}</td>
                              <td className="py-3 text-dark">{item.accountNumber}</td>
                              <td className="py-3 text-end text-dark">{formatCurrency(item.emi)}</td>
                            </tr>
                          )) : <tr><td colSpan="6" className="py-5 text-center text-secondary">No loan disbursements found.</td></tr>}
                        </tbody>
                      </table>
                    </div>

                    <PaginationControls
                      page={loanReportState.page}
                      totalPages={loanReportState.totalPages}
                      hasPreviousPage={loanReportState.hasPreviousPage}
                      hasNextPage={loanReportState.hasNextPage}
                      onPrevious={() => setLoanReportState((current) => ({ ...current, page: current.page - 1 }))}
                      onNext={() => setLoanReportState((current) => ({ ...current, page: current.page + 1 }))}
                    />
                  </>
                )}
              </div>
            ) : null}

            {activeTab === TAB_CONFIG.financial.key ? (
              <div className="d-grid gap-4">
                <div className="rounded-4 border bg-white p-3 p-lg-4">
                  <div className="d-flex flex-column flex-lg-row align-items-lg-center justify-content-between gap-3 mb-3">
                    <div>
                      <h2 className="h5 fw-bold mb-1 text-dark">Financial Performance Report</h2>
                      <p className="mb-0 text-secondary">
                        Generate the latest system financial performance PDF, review it inside the employee desk, and download it when needed.
                      </p>
                    </div>
                    <div className="d-flex flex-wrap gap-2">
                      <button
                        type="button"
                        className="btn btn-info text-white rounded-4 px-4"
                        onClick={handleGenerateFinancialReport}
                        disabled={financialReportState.isLoading}
                      >
                        {financialReportState.isLoading ? 'Generating...' : 'Generate Report'}
                      </button>
                      <button
                        type="button"
                        className="btn btn-primary rounded-4 px-4"
                        onClick={handleDownloadFinancialReport}
                        disabled={
                          financialReportState.isDownloading ||
                          (!financialReportState.previewUrl && !financialReportState.blob)
                        }
                      >
                        {financialReportState.isDownloading ? 'Downloading...' : 'Download Report'}
                      </button>
                    </div>
                  </div>

                  <div className="row g-3">
                    <div className="col-12 col-lg-4">
                      <div className="rounded-4 border bg-body-tertiary p-3 h-100">
                        <div className="small text-secondary mb-1">Report Source</div>
                        <div className="fw-semibold text-dark">Employee Financial Performance Endpoint</div>
                        <div className="small text-secondary pt-2">
                          Includes system overview, transaction performance, and loan asset-book sections in bank PDF format.
                        </div>
                      </div>
                    </div>
                    <div className="col-12 col-lg-4">
                      <div className="rounded-4 border bg-body-tertiary p-3 h-100">
                        <div className="small text-secondary mb-1">Preview</div>
                        <div className="fw-semibold text-dark">
                          {financialReportState.previewUrl ? 'Ready inside workspace' : 'Generate to preview'}
                        </div>
                        <div className="small text-secondary pt-2">
                          The PDF opens directly below after generation, similar to the document preview shown in Postman/browser viewers.
                        </div>
                      </div>
                    </div>
                    <div className="col-12 col-lg-4">
                      <div className="rounded-4 border bg-body-tertiary p-3 h-100">
                        <div className="small text-secondary mb-1">Download</div>
                        <div className="fw-semibold text-dark">
                          {financialReportState.blob ? 'Ready to download' : 'Available after generation'}
                        </div>
                        <div className="small text-secondary pt-2">
                          Download keeps the original bank-formatted PDF exactly as returned by the API.
                        </div>
                      </div>
                    </div>
                  </div>
                </div>

                {financialReportState.errorMessage ? (
                  <div className="alert alert-danger rounded-4 border-0 mb-0">
                    {financialReportState.errorMessage}
                  </div>
                ) : null}

                {financialReportState.isLoading ? (
                  <div className="d-flex justify-content-center py-5">
                    <div className="spinner-border text-primary" role="status" />
                  </div>
                ) : null}

                {financialReportState.previewUrl ? (
                  <div className="card border-0 shadow-sm rounded-4 overflow-hidden">
                    <div className="card-body p-0">
                      <div className="d-flex flex-column flex-lg-row align-items-lg-center justify-content-between gap-3 border-bottom p-4">
                        <div>
                          <h3 className="h5 fw-bold text-dark mb-1">Report Preview</h3>
                          <p className="mb-0 text-secondary">
                            Review the generated financial performance PDF directly in the employee workspace.
                          </p>
                        </div>
                        <a
                          href={financialReportState.previewUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="btn btn-outline-primary rounded-4 px-4"
                        >
                          Open In New Tab
                        </a>
                      </div>
                      <div className="employee-report-pdf-preview">
                        <iframe
                          title="Financial performance report preview"
                          src={financialReportState.previewUrl}
                          className="employee-report-pdf-preview__frame"
                        />
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="rounded-4 border bg-body-tertiary p-4 text-secondary">
                    Generate the report to preview the financial performance PDF here.
                  </div>
                )}
              </div>
            ) : null}
          </div>
        </section>
      </div>
    </AppShellLayout>
  );
}

export default EmployeeReportsPage;
