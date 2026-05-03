import { Link } from 'react-router-dom';

import BrandLogo from 'components/common/BrandLogo';
import { APP_ROUTES } from 'constants/routes';

function UnauthorizedPage() {
  return (
    <div className="container py-5">
      <div className="alert alert-warning rounded-4 border-0 shadow-sm">
        <div className="mb-4">
          <BrandLogo size="sm" />
        </div>
        <h1 className="h3 fw-bold mb-3">Access denied</h1>
        <p className="mb-3">Your account does not have permission to open this route.</p>
        <Link className="btn btn-primary rounded-pill px-4" to={APP_ROUTES.LOGIN}>
          Back to login
        </Link>
      </div>
    </div>
  );
}

export default UnauthorizedPage;
