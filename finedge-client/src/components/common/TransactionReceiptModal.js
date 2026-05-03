import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';

import { formatCurrency } from 'utils/formatters';
import { getTransactionDisplayId } from 'utils/referenceIds';
import {
  formatTransactionTypeLabel,
  getTransactionFlowEntries,
  getTransactionPrimaryDestination,
  getTransactionPrimarySource,
} from 'utils/transactionDisplay';

const LOGO_SRC = '/assets/branding/finedge-logo.png';

const formatPdfCurrency = (value) => {
  const numericValue = Number(value || 0);

  return `INR ${numericValue.toLocaleString('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
};

export const formatTransactionDateTime = (value, fallback = 'N/A') => {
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

export const getTransactionStatusBadgeClass = (status = '') => {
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

export const downloadTransactionReceiptPdf = async (transaction) => {
  if (!transaction) {
    return;
  }

  const routingEntries = getTransactionFlowEntries(transaction);
  const logoDataUrl = await loadImageAsDataUrl(LOGO_SRC);
  const doc = new jsPDF();

  doc.setFillColor(15, 34, 74);
  doc.rect(0, 0, 210, 30, 'F');
  doc.addImage(logoDataUrl, 'PNG', 14, 7, 44, 14);
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(18);
  doc.text('Transaction Receipt', 140, 14, { align: 'center' });
  doc.setFontSize(9);
  doc.text(`Generated ${formatTransactionDateTime(new Date())}`, 140, 21, { align: 'center' });
  doc.text(`Reference ${getTransactionDisplayId(transaction) || 'Not available'}`, 140, 26, {
    align: 'center',
  });

  doc.setTextColor(22, 28, 45);

  autoTable(doc, {
    startY: 40,
    head: [['Field', 'Value', 'Field', 'Value']],
    body: [
      ['Type', formatTransactionTypeLabel(transaction.transactionType), 'Status', transaction.status || 'N/A'],
      ['Amount', formatPdfCurrency(transaction.amount), 'Posted At', formatTransactionDateTime(transaction.transactionDate)],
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
    body: (routingEntries.length ? routingEntries : [{ label: 'Account', value: 'N/A' }]).map((entry) => [
      entry.label,
      entry.value,
    ]),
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

function TransactionReceiptModal({ transaction, isOpen, onClose, onDownload }) {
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
                {formatTransactionTypeLabel(transaction.transactionType)} | {getTransactionDisplayId(transaction) || 'Reference pending'}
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
                      <div className="text-white-50">Generated on {formatTransactionDateTime(new Date())}</div>
                    </div>
                  </div>
                  <div className="text-lg-end text-white">
                    <div className="small text-uppercase text-white-50 mb-2">Transaction Status</div>
                    <div className="h3 fw-bold mb-1">{transaction.status}</div>
                    <div className="text-white-50">{formatTransactionDateTime(transaction.transactionDate)}</div>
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
                        {(flowEntries.length ? flowEntries : [{ label: 'Account', value: 'N/A' }]).map((entry, index) => (
                          <div key={`${getTransactionDisplayId(transaction) || transaction.transactionId || 'transaction'}-${entry.label}-${index}`} className="d-flex justify-content-between gap-3 border-bottom pb-3">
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
                          <div className="fw-semibold text-dark">{formatTransactionDateTime(transaction.transactionDate)}</div>
                        </div>
                        <div>
                          <div className="small text-secondary mb-1">Status</div>
                          <span className={`badge rounded-pill px-3 py-2 ${getTransactionStatusBadgeClass(transaction.status)}`}>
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
}

export default TransactionReceiptModal;
