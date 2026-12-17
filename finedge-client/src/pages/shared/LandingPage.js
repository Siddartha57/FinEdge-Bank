import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';

import BrandLogo from 'components/common/BrandLogo';
import { APP_ROUTES } from 'constants/routes';
import { useAuth } from 'hooks/useAuth';
import { feedbackService } from 'services/feedbackService';
import { getDefaultRouteForRoles } from 'utils/routeHelpers';

const navigationItems = [
  { label: 'Features', href: '#features' },
  { label: 'Services', href: '#services' },
  { label: 'About', href: '#about' },
  { label: 'Feedback', href: '#feedback' },
  { label: 'Contact', href: '#contact' },
];

const stats = [
  { icon: 'bi-bank', value: '4', label: 'Core Banking Services', note: 'Accounts, transfers, statements, and loans in one place' },
  { icon: 'bi-arrow-left-right', value: '3', label: 'Transfer Routes', note: 'Self, account, and beneficiary transfers' },
  { icon: 'bi-file-earmark-pdf', value: 'PDF', label: 'Report Outputs', note: 'Statements, receipts, audits, and summaries' },
  { icon: 'bi-shield-check', value: '24/7', label: 'Digital Access', note: 'Secure banking access across customer workflows' },
];

const featureCards = [
  {
    icon: 'bi-shield-lock',
    title: 'Bank-Grade Security',
    description: 'Protected routes, password re-verification, and role-aware access across every workspace.',
  },
  {
    icon: 'bi-receipt-cutoff',
    title: 'Receipt And Statement Workflows',
    description: 'Transaction receipts, PDF exports, account statements, and financial performance reports in one system.',
  },
  {
    icon: 'bi-phone',
    title: 'Customer Self-Service',
    description: 'Customers can manage beneficiaries, transfers, accounts, loans, and personal profile actions directly.',
  },
  {
    icon: 'bi-bank',
    title: 'Branch Operations',
    description: 'Employees can review pending accounts, process transactions, and access report-style customer overviews.',
  },
  {
    icon: 'bi-bar-chart-line',
    title: 'Operational Reporting',
    description: 'Daily summaries, loan disbursement reports, transaction reporting, and performance PDFs support oversight.',
  },
  {
    icon: 'bi-person-badge',
    title: 'Relationship Review',
    description: 'Customer 360 views, account lifecycle controls, and structured identity reporting support real bank operations.',
  },
];

const services = [
  {
    title: 'Personal Banking',
    items: [
      'Savings and current account access',
      'Beneficiary management and transfers',
      'Transaction history, receipts, and statements',
      'Loan applications and repayment tracking',
    ],
  },
  {
    title: 'Operations Desk',
    items: [
      'Pending account review and approvals',
      'Deposit and withdrawal handling workflows',
      'Customer lookup with profile reports',
      'Employee-side financial report access',
    ],
  },
  {
    title: 'Administrative Control',
    items: [
      'User management and access governance',
      'Branch supervision and reporting views',
      'Audit-style oversight across workflows',
      'System-wide operational visibility',
    ],
  },
];

const contactCards = [
  {
    icon: 'bi-telephone',
    title: 'Call Us',
    lineOne: '1-800-FINEDGE',
    lineTwo: 'Support for banking and servicing queries',
  },
  {
    icon: 'bi-envelope',
    title: 'Email Us',
    lineOne: 'support@finedge.bank',
    lineTwo: 'Response support for customer and branch teams',
  },
  {
    icon: 'bi-building',
    title: 'Visit Our Portals',
    lineOne: 'Customer, Employee, Admin',
    lineTwo: 'Role-based digital access from one platform',
  },
];

const landingPalette = {
  navBackground: 'linear-gradient(180deg, #f4f8ff 0%, #edf4ff 100%)',
  navBorder: '#cfe0f3',
  navMuted: '#556579',
  navStrong: '#22337b',
  heroBackground: 'radial-gradient(circle at top right, rgba(24, 182, 221, 0.16), transparent 28%), linear-gradient(135deg, #17366a 0%, #123c5a 38%, #272f91 100%)',
  ctaBackground: 'linear-gradient(135deg, #1c3478 0%, #143c5c 100%)',
  footerBackground: '#292f93',
  primaryGradient: 'linear-gradient(90deg, #18b3da 0%, #0f9fc6 100%)',
  accentGradient: 'linear-gradient(135deg, #18b3da 0%, #476df1 100%)',
  summaryBackground: 'linear-gradient(135deg, #20397e 0%, #18466e 100%)',
  lightPrimaryBg: '#eaf5ff',
  lightPrimaryText: '#24358e',
  lightBlueBg: '#e4f0ff',
  lightBlueText: '#2563eb',
  lightIndigoBg: '#eaebff',
  lightIndigoText: '#3f51d7',
  accentText: '#10b7df',
  accentBright: '#0fd1ff',
  statsSectionBackground: 'linear-gradient(180deg, #fbfdff 0%, #f4f8ff 100%)',
  statsCardBorder: '#e3ebf5',
  statsCardShadow: '0 18px 40px rgba(15, 42, 89, 0.08)',
};

const FEEDBACK_BATCH_SIZE = 4;
const INITIAL_FEEDBACK_FORM = Object.freeze({
  emailOrPhoneNumber: '',
  rating: '5',
  comments: '',
});

const formatFeedbackDate = (value, fallback = 'Recent') => {
  if (!value) {
    return fallback;
  }

  return new Intl.DateTimeFormat('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(new Date(value));
};

const getStarArray = (rating) =>
  Array.from({ length: 5 }, (_, index) => index < Number(rating || 0));

const normalizeFeedbackContact = (value = '') => {
  const normalizedValue = value.trim();

  if (normalizedValue.includes('@')) {
    return normalizedValue;
  }

  return normalizedValue.replace(/\D/g, '');
};

const validateFeedbackForm = (form) => {
  const errors = {};
  const normalizedContact = normalizeFeedbackContact(form.emailOrPhoneNumber);

  if (!normalizedContact) {
    errors.emailOrPhoneNumber = 'Enter your registered email address or 10-digit phone number.';
  } else if (normalizedContact.includes('@')) {
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedContact)) {
      errors.emailOrPhoneNumber = 'Enter a valid email address.';
    }
  } else if (!/^\d{10}$/.test(normalizedContact)) {
    errors.emailOrPhoneNumber = 'Enter a valid 10-digit phone number or email address.';
  }

  if (!Number.isInteger(Number(form.rating)) || Number(form.rating) < 1 || Number(form.rating) > 5) {
    errors.rating = 'Select a rating between 1 and 5.';
  }

  if (!form.comments.trim()) {
    errors.comments = 'Share a short note about your banking experience.';
  } else if (form.comments.trim().length < 5) {
    errors.comments = 'Please enter at least 5 characters.';
  }

  return errors;
};

function LandingPage() {
  const { isAuthenticated, roles } = useAuth();
  const dashboardRoute = isAuthenticated ? getDefaultRouteForRoles(roles) : APP_ROUTES.LOGIN;
  const [feedbackModalState, setFeedbackModalState] = useState({
    isOpen: false,
    isSubmitting: false,
    successMessage: '',
    errorMessage: '',
    form: INITIAL_FEEDBACK_FORM,
  });
  const [feedbackErrors, setFeedbackErrors] = useState({});
  const [feedbackTouched, setFeedbackTouched] = useState({});
  const [recentFeedbackState, setRecentFeedbackState] = useState({
    isLoading: true,
    errorMessage: '',
    items: [],
  });
  const [requestedFeedbackCount, setRequestedFeedbackCount] = useState(FEEDBACK_BATCH_SIZE);

  useEffect(() => {
    let isMounted = true;

    const loadRecentFeedbacks = async () => {
      setRecentFeedbackState({
        isLoading: true,
        errorMessage: '',
        items: [],
      });

      try {
        const response = await feedbackService.getRecentFeedbacks({
          count: requestedFeedbackCount,
        });

        if (!isMounted) {
          return;
        }

        setRecentFeedbackState({
          isLoading: false,
          errorMessage: '',
          items: Array.isArray(response) ? response : [],
        });
      } catch (error) {
        if (!isMounted) {
          return;
        }

        setRecentFeedbackState({
          isLoading: false,
          errorMessage: error.message || 'Unable to load recent customer feedback.',
          items: [],
        });
      }
    };

    loadRecentFeedbacks();

    return () => {
      isMounted = false;
    };
  }, [requestedFeedbackCount]);

  const feedbackSummary = useMemo(() => {
    const totalFeedback = recentFeedbackState.items.length;
    const averageRating = totalFeedback
      ? (
          recentFeedbackState.items.reduce(
            (sum, item) => sum + Number(item.rating || 0),
            0
          ) / totalFeedback
        ).toFixed(1)
      : '0.0';
    const positiveFeedback = recentFeedbackState.items.filter(
      (item) => Number(item.rating || 0) >= 4
    ).length;

    return [
      {
        label: 'Average Recent Rating',
        value: `${averageRating}/5`,
        note: 'Based on the latest service feedback received',
      },
      {
        label: 'Recent Entries',
        value: String(totalFeedback),
        note: 'Live customer comments shown on this page',
      },
      {
        label: 'Positive Feedback',
        value: `${positiveFeedback}/${totalFeedback || 0}`,
        note: 'Ratings with 4 stars or higher',
      },
    ];
  }, [recentFeedbackState.items]);
  const canShowMoreFeedback = useMemo(
    () =>
      !recentFeedbackState.isLoading &&
      !recentFeedbackState.errorMessage &&
      recentFeedbackState.items.length >= requestedFeedbackCount,
    [recentFeedbackState.errorMessage, recentFeedbackState.isLoading, recentFeedbackState.items.length, requestedFeedbackCount]
  );

  const visibleFeedbackErrors = Object.fromEntries(
    Object.entries(feedbackErrors).map(([field, value]) => [field, feedbackTouched[field] ? value : ''])
  );

  const openFeedbackModal = () => {
    setFeedbackModalState({
      isOpen: true,
      isSubmitting: false,
      successMessage: '',
      errorMessage: '',
      form: INITIAL_FEEDBACK_FORM,
    });
    setFeedbackErrors({});
    setFeedbackTouched({});
  };

  const closeFeedbackModal = () => {
    setFeedbackModalState({
      isOpen: false,
      isSubmitting: false,
      successMessage: '',
      errorMessage: '',
      form: INITIAL_FEEDBACK_FORM,
    });
    setFeedbackErrors({});
    setFeedbackTouched({});
  };

  const handleFeedbackFieldChange = (field, value) => {
    const nextForm = {
      ...feedbackModalState.form,
      [field]: value,
    };

    setFeedbackModalState((current) => ({
      ...current,
      successMessage: '',
      errorMessage: '',
      form: nextForm,
    }));
    setFeedbackErrors(validateFeedbackForm(nextForm));
  };

  const handleFeedbackFieldBlur = (field) => {
    setFeedbackTouched((current) => ({
      ...current,
      [field]: true,
    }));
    setFeedbackErrors(validateFeedbackForm(feedbackModalState.form));
  };

  const handleFeedbackSubmit = async (event) => {
    event.preventDefault();

    const validationErrors = validateFeedbackForm(feedbackModalState.form);

    if (Object.keys(validationErrors).length) {
      setFeedbackTouched(
        Object.keys(validationErrors).reduce(
          (accumulator, field) => ({ ...accumulator, [field]: true }),
          {}
        )
      );
      setFeedbackErrors(validationErrors);
      setFeedbackModalState((current) => ({
        ...current,
        errorMessage: Object.values(validationErrors).find(Boolean) || '',
      }));
      return;
    }

    setFeedbackModalState((current) => ({
      ...current,
      isSubmitting: true,
      successMessage: '',
      errorMessage: '',
    }));

    try {
      const response = await feedbackService.createFeedback({
        emailOrPhoneNumber: normalizeFeedbackContact(feedbackModalState.form.emailOrPhoneNumber),
        rating: Number(feedbackModalState.form.rating),
        comments: feedbackModalState.form.comments.trim(),
      });

      setFeedbackModalState({
        isOpen: true,
        isSubmitting: false,
        successMessage: 'Thank you. Your feedback has been recorded by FinEdge Bank.',
        errorMessage: '',
        form: INITIAL_FEEDBACK_FORM,
      });
      setFeedbackErrors({});
      setFeedbackTouched({});
      setRecentFeedbackState((current) => ({
        ...current,
        items: [response, ...current.items.filter((item) => item.feedbackId !== response.feedbackId)].slice(0, requestedFeedbackCount),
      }));
    } catch (error) {
      setFeedbackModalState((current) => ({
        ...current,
        isSubmitting: false,
        errorMessage: error.message || 'Unable to submit feedback right now.',
      }));
    }
  };

  return (
    <div className="bg-white min-vh-100">
      <header
        className="sticky-top border-bottom shadow-sm"
        style={{ background: landingPalette.navBackground, borderBottomColor: landingPalette.navBorder }}
      >
        <div className="container-fluid px-2 px-sm-3 px-xl-4">
          <div className="d-flex flex-column flex-lg-row align-items-lg-center justify-content-between gap-3 py-2">
            <Link to={APP_ROUTES.ROOT} className="d-inline-flex align-items-center">
              <BrandLogo
                size="sm"
                boxed
                style={{
                  borderRadius: '18px',
                  boxShadow: '0 14px 32px rgba(17, 31, 68, 0.12)',
                }}
              />
            </Link>

            <nav className="d-flex flex-wrap align-items-center justify-content-center gap-3 gap-lg-4 flex-grow-1">
              {navigationItems.map((item) => (
                <a
                  key={item.href}
                  href={item.href}
                  className="text-decoration-none fw-semibold"
                  style={{ color: landingPalette.navMuted }}
                >
                  {item.label}
                </a>
              ))}
            </nav>

            <div className="d-flex flex-wrap align-items-center gap-2">
              <Link
                to={APP_ROUTES.LOGIN}
                className="btn btn-link text-decoration-none fw-semibold px-2"
                style={{ color: landingPalette.navStrong }}
              >
                Login
              </Link>
              <Link
                to={APP_ROUTES.REGISTER}
                className="btn rounded-pill px-4 fw-semibold border-0 text-white"
                style={{ background: landingPalette.accentGradient }}
              >
                Open Account
              </Link>
            </div>
          </div>
        </div>
      </header>

      <main>
        <section className="text-white" style={{ background: landingPalette.heroBackground }}>
          <div className="container-fluid px-2 px-sm-3 px-xl-4 py-4 py-lg-5">
            <div className="row justify-content-center">
              <div className="col-12 col-xl-10">
                <div className="py-3 py-lg-5 text-center">
                  <div className="small text-uppercase fw-bold mb-3" style={{ color: 'rgba(255, 255, 255, 0.72)' }}>
                    FinEdge Bank Digital Platform
                  </div>
                  <h1 className="display-2 fw-bold lh-1 mb-4">
                    Banking made secure, connected, and operationally simple
                  </h1>
                  <p className="lead text-white-50 mb-4 mx-auto" style={{ maxWidth: '980px' }}>
                    Experience modern banking with customer self-service, employee operations, and administrative oversight connected through one FinEdge platform with statements, receipts, reporting, transfers, and lending workflows.
                  </p>

                  <div className="d-flex flex-wrap justify-content-center gap-2 mb-4">
                    <Link
                      to={APP_ROUTES.REGISTER}
                      className="btn text-white rounded-pill px-4 py-3 fw-semibold border-0"
                      style={{ background: landingPalette.primaryGradient }}
                    >
                      Open Account Now<i className="bi bi-arrow-right ms-1" />
                    </Link>
                    <Link to={APP_ROUTES.LOGIN} className="btn btn-outline-light rounded-pill px-4 py-3 fw-semibold">
                      Sign In
                    </Link>
                    <Link to={dashboardRoute} className="btn btn-outline-light rounded-pill px-4 py-3 fw-semibold">
                      {isAuthenticated ? 'Open Dashboard' : 'Dashboard Access'}
                    </Link>
                    <button
                      type="button"
                      className="btn btn-outline-light rounded-pill px-4 py-3 fw-semibold"
                      onClick={openFeedbackModal}
                    >
                      Share Feedback
                    </button>
                  </div>

                  <div className="d-flex flex-wrap justify-content-center gap-3 gap-lg-4 small">
                    <span className="d-inline-flex align-items-center gap-2"><i className="bi bi-check-circle" style={{ color: landingPalette.accentBright }} /> Secure role-based access</span>
                    <span className="d-inline-flex align-items-center gap-2"><i className="bi bi-check-circle" style={{ color: landingPalette.accentBright }} /> PDF-ready reports and receipts</span>
                    <span className="d-inline-flex align-items-center gap-2"><i className="bi bi-check-circle" style={{ color: landingPalette.accentBright }} /> Transfers, accounts, and loan workflows</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        <section className="py-5" style={{ background: landingPalette.statsSectionBackground }}>
          <div className="container-fluid px-2 px-sm-3 px-xl-4">
            <div className="row g-3 g-lg-4 text-center">
              {stats.map((stat) => (
                <div className="col-6 col-xl-3" key={stat.label}>
                  <div
                    className="card border-0 rounded-5 h-100 text-center"
                    style={{
                      boxShadow: landingPalette.statsCardShadow,
                      border: `1px solid ${landingPalette.statsCardBorder}`,
                    }}
                  >
                    <div className="card-body py-4 px-3 px-lg-4">
                      <div
                        className="rounded-4 d-inline-flex align-items-center justify-content-center mb-4"
                        style={{
                          width: '68px',
                          height: '68px',
                          backgroundColor: landingPalette.lightPrimaryBg,
                          color: landingPalette.lightPrimaryText,
                        }}
                      >
                        <i className={`bi ${stat.icon} fs-3`} />
                      </div>
                      <div className="display-5 fw-bold mb-1" style={{ color: landingPalette.lightPrimaryText }}>{stat.value}</div>
                      <div className="fs-4 fw-semibold text-dark">{stat.label}</div>
                      <div className="text-secondary mt-3">{stat.note}</div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section className="py-5 bg-light" id="features">
          <div className="container-fluid px-2 px-sm-3 px-xl-4">
            <div className="row justify-content-center mb-5">
              <div className="col-12 col-xl-8 text-center">
                <h2 className="display-5 fw-bold text-dark mb-3">Why Choose FinEdge Bank?</h2>
                <p className="fs-5 text-secondary mb-0">
                  Experience a banking platform designed around customers, branch teams, and administrative control with practical workflows that match real operations.
                </p>
              </div>
            </div>

            <div className="row g-3 g-lg-4">
              {featureCards.map((feature) => (
                <div className="col-12 col-md-6 col-xl-4" key={feature.title}>
                  <div className="card h-100 border-0 shadow-sm rounded-5">
                    <div className="card-body p-4">
                      <div
                        className="text-white rounded-4 d-inline-flex align-items-center justify-content-center p-3 mb-4"
                        style={{ background: landingPalette.accentGradient }}
                      >
                        <i className={`bi ${feature.icon} fs-4`} />
                      </div>
                      <h3 className="h3 fw-bold text-dark mb-3">{feature.title}</h3>
                      <p className="text-secondary mb-0">{feature.description}</p>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section className="py-5" id="services">
          <div className="container-fluid px-2 px-sm-3 px-xl-4">
            <div className="row justify-content-center mb-5">
              <div className="col-12 col-xl-8 text-center">
                <h2 className="display-5 fw-bold text-dark mb-3">Our Services</h2>
                <p className="fs-5 text-secondary mb-0">
                  Comprehensive banking and operational workflows tailored to the way FinEdge serves customers and teams.
                </p>
              </div>
            </div>

            <div className="row g-3 g-lg-4">
              {services.map((service) => (
                <div className="col-12 col-xl-4" key={service.title}>
                  <div className="card h-100 border-0 bg-light rounded-5 shadow-sm">
                    <div className="card-body p-4">
                      <h3 className="h2 fw-bold mb-4" style={{ color: landingPalette.lightPrimaryText }}>{service.title}</h3>
                      <div className="d-grid gap-3">
                        {service.items.map((item) => (
                          <div className="d-flex align-items-start gap-2" key={item}>
                            <i className="bi bi-check2-circle mt-1" style={{ color: landingPalette.accentText }} />
                            <span className="text-secondary">{item}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section className="py-5" id="about">
          <div className="container-fluid px-2 px-sm-3 px-xl-4">
            <div className="row justify-content-center mb-5">
              <div className="col-12 col-xl-8 text-center">
                <h2 className="display-5 fw-bold text-dark mb-3">Built For Real Banking Work</h2>
                <p className="fs-5 text-secondary mb-0">
                  FinEdge Bank combines customer-facing banking journeys with employee operations and administrative supervision using one connected product flow.
                </p>
              </div>
            </div>

            <div className="row g-3 g-lg-4">
              <div className="col-12 col-lg-6">
                <div className="card h-100 border-0 shadow-sm rounded-5">
                  <div className="card-body p-4">
                    <div className="small text-uppercase fw-bold mb-3" style={{ color: landingPalette.lightPrimaryText }}>Customer Experience</div>
                    <h3 className="h2 fw-bold text-dark mb-3">Everyday banking with clarity</h3>
                    <p className="text-secondary mb-0">
                      Accounts, transfer workflows, beneficiary management, transaction history, statements, and loan visibility are available in one secure workspace.
                    </p>
                  </div>
                </div>
              </div>

              <div className="col-12 col-lg-6">
                <div className="card h-100 border-0 shadow-sm rounded-5">
                  <div className="card-body p-4">
                    <div className="small text-uppercase fw-bold mb-3" style={{ color: landingPalette.lightPrimaryText }}>Internal Operations</div>
                    <h3 className="h2 fw-bold text-dark mb-3">Branch and servicing controls</h3>
                    <p className="text-secondary mb-0">
                      Employees can review pending requests, process operational tasks, access customer 360 reports, and generate financial documents for oversight.
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        <section className="py-5 bg-light" id="feedback">
          <div className="container-fluid px-2 px-sm-3 px-xl-4">
            <div className="row align-items-start g-4 g-xl-5">
              <div className="col-12 col-xl-4">
                <div className="card border-0 shadow-sm rounded-5">
                  <div className="card-body p-4 p-lg-4 text-center">
                    <div
                      className="small text-uppercase fw-bold mb-3"
                      style={{ color: landingPalette.lightPrimaryText }}
                    >
                      Service Feedback Desk
                    </div>
                    <h2 className="display-6 fw-bold text-dark mb-3">Tell us how the banking experience felt</h2>
                    <p className="text-secondary fs-5 mb-4 mx-auto" style={{ maxWidth: '460px' }}>
                      FinEdge collects service feedback the way a real bank would: structured ratings,
                      customer comments, and recent feedback visibility for service improvement.
                    </p>

                    <div className="row g-2 mb-3">
                      {feedbackSummary.map((item) => (
                        <div className="col-12 col-md-4" key={item.label}>
                          <div className="rounded-4 border bg-white p-3 h-100">
                            <div className="small text-secondary mb-1">{item.label}</div>
                            <div className="fw-bold text-dark fs-4">{item.value}</div>
                            <div className="text-secondary small mt-1">{item.note}</div>
                          </div>
                        </div>
                      ))}
                    </div>

                    <div className="d-flex flex-column flex-lg-row align-items-stretch gap-3">
                      <div
                        className="rounded-4 p-3 text-white flex-grow-1"
                        style={{ background: landingPalette.summaryBackground }}
                      >
                        <div className="fw-bold fs-6 mb-1">Feedback reviewed by service teams</div>
                        <div className="text-white-50 small mb-0">
                          Share compliments, issues, or branch experience notes using your registered
                          email address or mobile number.
                        </div>
                      </div>

                      <button
                        type="button"
                        className="btn text-white rounded-pill px-4 py-3 fw-semibold border-0 align-self-center"
                        style={{ background: landingPalette.primaryGradient, minWidth: '180px' }}
                        onClick={openFeedbackModal}
                      >
                        Post Feedback <i className="bi bi-chat-square-dots ms-2" />
                      </button>
                    </div>
                  </div>
                </div>
              </div>

              <div className="col-12 col-xl-8 d-flex flex-column">
                <div className="d-flex flex-column flex-lg-row align-items-lg-center justify-content-between gap-3 mb-4">
                  <div>
                    <h2 className="display-6 fw-bold text-dark mb-2">Recent Customer Feedback</h2>
                    <p className="text-secondary fs-5 mb-0">
                      Recent service notes from customers and visitors, shown in the style of a
                      monitored banking service desk.
                    </p>
                  </div>
                  <button
                    type="button"
                    className="btn btn-outline-primary rounded-pill px-4 py-2 fw-semibold"
                    onClick={openFeedbackModal}
                  >
                    Share Your Experience
                  </button>
                </div>

                {recentFeedbackState.errorMessage ? (
                  <div className="alert alert-warning rounded-4 border-0 mb-0">
                    {recentFeedbackState.errorMessage}
                  </div>
                ) : recentFeedbackState.isLoading ? (
                  <div className="card border-0 shadow-sm rounded-5">
                    <div className="card-body d-flex justify-content-center py-5">
                      <div className="spinner-border text-primary" role="status" />
                    </div>
                  </div>
                ) : recentFeedbackState.items.length ? (
                  <>
                    <div className="row g-3 g-lg-4">
                      {recentFeedbackState.items.map((item) => (
                        <div className="col-12 col-lg-6" key={item.feedbackId}>
                          <article className="card h-100 border-0 shadow-sm rounded-5">
                            <div className="card-body p-4">
                              <div className="d-flex align-items-start justify-content-between gap-3 mb-3">
                                <div>
                                  <div className="small text-uppercase fw-semibold text-secondary mb-1">
                                    Customer Feedback
                                  </div>
                                  <div className="h4 fw-bold text-dark mb-1">
                                    {item.customerName || 'FinEdge Customer'}
                                  </div>
                                  <div className="text-secondary small">
                                    Logged on {formatFeedbackDate(item.createdAt)}
                                  </div>
                                </div>
                                <div className="text-end">
                                  <div className="fw-bold fs-4" style={{ color: landingPalette.lightPrimaryText }}>
                                    {Number(item.rating || 0)}/5
                                  </div>
                                  <div className="d-flex align-items-center gap-1 justify-content-end">
                                    {getStarArray(item.rating).map((isFilled, index) => (
                                      <i
                                        key={`${item.feedbackId}-star-${index}`}
                                        className={`bi ${isFilled ? 'bi-star-fill' : 'bi-star'}`}
                                        style={{ color: isFilled ? '#f4b400' : '#c7d2e1' }}
                                      />
                                    ))}
                                  </div>
                                </div>
                              </div>
                              <div className="rounded-4 border bg-body-tertiary p-3 text-dark">
                                {item.comments || 'No additional comments provided.'}
                              </div>
                            </div>
                          </article>
                        </div>
                      ))}
                    </div>

                    <div className="d-flex flex-column flex-sm-row align-items-sm-center justify-content-between gap-3 pt-4 mt-auto">
                      <div className="text-secondary">
                        Showing {recentFeedbackState.items.length} most recent feedback entr{recentFeedbackState.items.length === 1 ? 'y' : 'ies'}.
                      </div>
                      {canShowMoreFeedback ? (
                        <button
                          type="button"
                          className="btn btn-outline-primary rounded-pill px-4 py-2 fw-semibold"
                          onClick={() =>
                            setRequestedFeedbackCount((current) => current + FEEDBACK_BATCH_SIZE)
                          }
                        >
                          Show More
                        </button>
                      ) : null}
                    </div>
                  </>
                ) : (
                  <div className="card border-0 shadow-sm rounded-5">
                    <div className="card-body p-5 text-center">
                      <div
                        className="rounded-circle d-inline-flex align-items-center justify-content-center mb-4"
                        style={{
                          width: '74px',
                          height: '74px',
                          backgroundColor: landingPalette.lightPrimaryBg,
                          color: landingPalette.lightPrimaryText,
                        }}
                      >
                        <i className="bi bi-chat-heart fs-2" />
                      </div>
                      <h3 className="h2 fw-bold text-dark mb-2">No feedback posted yet</h3>
                      <p className="text-secondary fs-5 mb-4">
                        Be the first to share your experience with FinEdge Bank.
                      </p>
                      <button
                        type="button"
                        className="btn btn-outline-primary rounded-pill px-4 py-2 fw-semibold"
                        onClick={openFeedbackModal}
                      >
                        Post First Feedback
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        </section>

        <section className="py-5 text-white" style={{ background: landingPalette.ctaBackground }}>
          <div className="container-fluid px-2 px-sm-3 px-xl-4 text-center">
            <h2 className="display-4 fw-bold mb-3">Ready to Get Started?</h2>
            <p className="fs-4 text-white-50 mb-4">Open your account, access your portal, or continue into the FinEdge dashboard experience.</p>
            <div className="d-flex flex-wrap justify-content-center gap-2">
              <Link
                to={APP_ROUTES.REGISTER}
                className="btn text-white rounded-pill px-4 py-3 fw-semibold border-0"
                style={{ background: landingPalette.primaryGradient }}
              >
                Open Account Now <i className="bi bi-arrow-right ms-1" />
              </Link>
              <Link to={APP_ROUTES.LOGIN} className="btn btn-outline-light rounded-pill px-4 py-3 fw-semibold">
                Existing Customer
              </Link>
            </div>
          </div>
        </section>

        <section className="py-5" id="contact">
          <div className="container-fluid px-2 px-sm-3 px-xl-4">
            <div className="row justify-content-center mb-5">
              <div className="col-12 col-xl-8 text-center">
                <h2 className="display-5 fw-bold text-dark mb-3">Get in Touch</h2>
                <p className="fs-5 text-secondary mb-0">
                  We&apos;re here to support customers, employees, and banking operations with connected digital access.
                </p>
              </div>
            </div>

            <div className="row g-3 g-lg-4">
              {contactCards.map((card) => (
                <div className="col-12 col-lg-4" key={card.title}>
                  <div className="card h-100 border-0 shadow-sm rounded-5 text-center">
                    <div className="card-body p-4">
                      <div
                        className="text-white rounded-4 d-inline-flex align-items-center justify-content-center p-3 mb-4"
                        style={{ background: landingPalette.accentGradient }}
                      >
                        <i className={`bi ${card.icon} fs-4`} />
                      </div>
                      <h3 className="h2 fw-bold text-dark mb-3">{card.title}</h3>
                      <div className="fs-4 text-secondary">{card.lineOne}</div>
                      <div className="text-secondary mt-2">{card.lineTwo}</div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>
      </main>

      <footer className="text-white py-5" style={{ backgroundColor: landingPalette.footerBackground }}>
        <div className="container-fluid px-2 px-sm-3 px-xl-4">
          <div className="row g-4">
            <div className="col-12 col-lg-4">
              <BrandLogo
                size="sm"
                boxed
                style={{
                  borderRadius: '18px',
                  boxShadow: '0 14px 32px rgba(11, 19, 56, 0.22)',
                }}
              />
              <p className="text-white-50 mt-3 mb-0">
                Your trusted digital banking partner for secure customer servicing, operational workflows, and report-ready financial experiences.
              </p>
            </div>

            <div className="col-6 col-lg-2">
              <h4 className="h5 fw-bold mb-3">Products</h4>
              <div className="d-grid gap-2">
                <a href="#services" className="text-white-50 text-decoration-none">Accounts</a>
                <a href="#services" className="text-white-50 text-decoration-none">Transfers</a>
                <a href="#services" className="text-white-50 text-decoration-none">Statements</a>
                <a href="#services" className="text-white-50 text-decoration-none">Loans</a>
              </div>
            </div>

            <div className="col-6 col-lg-3">
              <h4 className="h5 fw-bold mb-3">Platform</h4>
              <div className="d-grid gap-2">
                <a href="#features" className="text-white-50 text-decoration-none">Features</a>
                <a href="#about" className="text-white-50 text-decoration-none">About</a>
                <a href="#contact" className="text-white-50 text-decoration-none">Contact</a>
                <Link to={dashboardRoute} className="text-white-50 text-decoration-none">Dashboard</Link>
              </div>
            </div>

            <div className="col-12 col-lg-3">
              <h4 className="h5 fw-bold mb-3">Access</h4>
              <div className="d-grid gap-2">
                <Link to={APP_ROUTES.LOGIN} className="text-white-50 text-decoration-none">Login</Link>
                <Link to={APP_ROUTES.REGISTER} className="text-white-50 text-decoration-none">Open Account</Link>
                <Link to={dashboardRoute} className="text-white-50 text-decoration-none">Portal Access</Link>
              </div>
            </div>
          </div>

          <div className="border-top border-white border-opacity-25 mt-4 pt-4 text-center text-white-50">
            {'\u00A9'} 2026 FinEdge Bank. All rights reserved. Secure digital banking for customers, employees, and administrators.
          </div>
        </div>
      </footer>

      <div
        className={`modal fade ${feedbackModalState.isOpen ? 'show d-block' : ''}`}
        tabIndex="-1"
        role="dialog"
        aria-modal={feedbackModalState.isOpen ? 'true' : 'false'}
        style={{ backgroundColor: feedbackModalState.isOpen ? 'rgba(12, 23, 43, 0.45)' : 'transparent' }}
      >
        <div className="modal-dialog modal-lg modal-dialog-centered">
          <div className="modal-content rounded-5 border-0 shadow">
            <div className="modal-header border-bottom-0 pb-0">
              <div>
                <div
                  className="small text-uppercase fw-bold mb-2"
                  style={{ color: landingPalette.lightPrimaryText }}
                >
                  FinEdge Feedback Desk
                </div>
                <h2 className="modal-title h3 fw-bold text-dark mb-1">Post Your Feedback</h2>
                <p className="mb-0 text-secondary">
                  Rate your experience and help us improve the banking journey.
                </p>
              </div>
              <button
                type="button"
                className="btn-close"
                aria-label="Close"
                onClick={closeFeedbackModal}
                disabled={feedbackModalState.isSubmitting}
              />
            </div>

            <div className="modal-body pt-4">
              {feedbackModalState.successMessage ? (
                <div className="alert alert-success rounded-4 border-0">
                  {feedbackModalState.successMessage}
                </div>
              ) : null}

              {feedbackModalState.errorMessage ? (
                <div className="alert alert-danger rounded-4 border-0">
                  {feedbackModalState.errorMessage}
                </div>
              ) : null}

              <form className="row g-4" onSubmit={handleFeedbackSubmit}>
                <div className="col-12">
                  <label className="form-label fw-semibold text-dark">Registered Email Or Phone Number</label>
                  <input
                    type="text"
                    className={`form-control form-control-lg rounded-4 ${
                      visibleFeedbackErrors.emailOrPhoneNumber ? 'is-invalid' : ''
                    }`}
                    value={feedbackModalState.form.emailOrPhoneNumber}
                    onChange={(event) =>
                      handleFeedbackFieldChange('emailOrPhoneNumber', event.target.value)
                    }
                    onBlur={() => handleFeedbackFieldBlur('emailOrPhoneNumber')}
                    placeholder="Enter your registered email or 10-digit mobile number"
                  />
                  {visibleFeedbackErrors.emailOrPhoneNumber ? (
                    <div className="invalid-feedback d-block">
                      {visibleFeedbackErrors.emailOrPhoneNumber}
                    </div>
                  ) : null}
                </div>

                <div className="col-12">
                  <label className="form-label fw-semibold text-dark">Rate Your Experience</label>
                  <div className="row g-2">
                    {[5, 4, 3, 2, 1].map((rating) => (
                      <div className="col-6 col-md" key={rating}>
                        <button
                          type="button"
                          className={`btn w-100 rounded-4 border p-3 ${
                            String(rating) === String(feedbackModalState.form.rating)
                              ? 'border-primary bg-primary-subtle'
                              : 'bg-white'
                          }`}
                          onClick={() => handleFeedbackFieldChange('rating', String(rating))}
                        >
                          <div className="fw-bold text-dark">{rating} Star{rating > 1 ? 's' : ''}</div>
                          <div className="small text-secondary">
                            {rating === 5
                              ? 'Excellent'
                              : rating === 4
                                ? 'Very Good'
                                : rating === 3
                                  ? 'Good'
                                  : rating === 2
                                    ? 'Fair'
                                    : 'Needs Attention'}
                          </div>
                        </button>
                      </div>
                    ))}
                  </div>
                  {visibleFeedbackErrors.rating ? (
                    <div className="invalid-feedback d-block">{visibleFeedbackErrors.rating}</div>
                  ) : null}
                </div>

                <div className="col-12">
                  <label className="form-label fw-semibold text-dark">Comments</label>
                  <textarea
                    className={`form-control rounded-4 ${visibleFeedbackErrors.comments ? 'is-invalid' : ''}`}
                    rows="5"
                    value={feedbackModalState.form.comments}
                    onChange={(event) => handleFeedbackFieldChange('comments', event.target.value)}
                    onBlur={() => handleFeedbackFieldBlur('comments')}
                    placeholder="Tell us about the branch support, digital banking flow, or service quality"
                  />
                  {visibleFeedbackErrors.comments ? (
                    <div className="invalid-feedback d-block">{visibleFeedbackErrors.comments}</div>
                  ) : null}
                </div>

                <div className="col-12">
                  <div className="rounded-4 border bg-body-tertiary p-3 text-secondary">
                    Feedback is reviewed for service improvement and customer experience quality across the FinEdge digital banking platform.
                  </div>
                </div>

                <div className="col-12 d-flex justify-content-end gap-2">
                  <button
                    type="button"
                    className="btn btn-outline-secondary rounded-pill px-4"
                    onClick={closeFeedbackModal}
                    disabled={feedbackModalState.isSubmitting}
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="btn text-white rounded-pill px-4 border-0"
                    style={{ background: landingPalette.primaryGradient }}
                    disabled={feedbackModalState.isSubmitting}
                  >
                    {feedbackModalState.isSubmitting ? 'Submitting...' : 'Submit Feedback'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export default LandingPage;
