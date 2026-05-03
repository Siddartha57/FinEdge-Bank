import BrandLogo from 'components/common/BrandLogo';

function PageHeader({ title, description, action }) {
  return (
    <div className="page-header">
      <div>
        <div className="mb-3">
          <BrandLogo size="sm" />
        </div>
        <h1>{title}</h1>
        {description ? <p className="muted-text">{description}</p> : null}
      </div>
      {action ? <div>{action}</div> : null}
    </div>
  );
}

export default PageHeader;
