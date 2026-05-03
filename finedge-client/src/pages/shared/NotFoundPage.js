import { Link } from 'react-router-dom';

import BrandLogo from 'components/common/BrandLogo';
import { APP_ROUTES } from 'constants/routes';

function NotFoundPage() {
  return (
    <div className="container py-5">
      <div className="alert alert-light rounded-4 border shadow-sm">
        <div className="mb-4">
          <BrandLogo size="sm" />
        </div>
        <h1 className="h3 fw-bold mb-3">Page not found</h1>
        <p className="mb-3">The route you requested does not exist yet.</p>
        <Link className="btn btn-primary rounded-pill px-4" to={APP_ROUTES.LOGIN}>
          Go to login
        </Link>
      </div>
    </div>
  );
}

export default NotFoundPage;
