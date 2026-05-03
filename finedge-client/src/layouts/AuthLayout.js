import BrandLogo from 'components/common/BrandLogo';

function AuthLayout({ children }) {
  return (
    <div className="auth-layout">
      <section className="auth-panel">
        <BrandLogo boxed size="sm" />
        <h1>Modern React foundation for secure banking workflows.</h1>
        <p className="muted-text">
          This starter includes JWT authentication, role-aware routing, API integration helpers,
          and a scalable folder layout for Admin, Employee, and Customer experiences.
        </p>
      </section>

      <section className="auth-content">{children}</section>
    </div>
  );
}

export default AuthLayout;
