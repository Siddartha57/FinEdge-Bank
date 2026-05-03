const LOGO_SRC = '/assets/branding/finedge-logo.png';

function BrandLogo({ size = 'md', boxed = false, className = '', style = {} }) {
  const sizes = {
    sm: {
      width: '170px',
      padding: '0.35rem 0.45rem',
    },
    md: {
      width: '230px',
      padding: '0.45rem 0.55rem',
    },
    lg: {
      width: '300px',
      padding: '0.55rem 0.7rem',
    },
  };

  const currentSize = sizes[size] || sizes.md;

  return (
    <div
      className={`d-inline-flex align-items-center ${className}`.trim()}
      style={{
        backgroundColor: boxed ? '#FFFFFF' : 'transparent',
        borderRadius: boxed ? '8px' : undefined,
        boxShadow: boxed ? '0 12px 24px rgba(17, 31, 68, 0.12)' : undefined,
        padding: boxed ? currentSize.padding : 0,
        ...style,
      }}
    >
      <img
        src={LOGO_SRC}
        alt="FinEdge Bank"
        style={{
          width: currentSize.width,
          height: 'auto',
          display: 'block',
        }}
      />
    </div>
  );
}

export default BrandLogo;
