import { useEffect, useState } from 'react';

import AppHeader from 'components/navigation/AppHeader';
import AppNavigation from 'components/navigation/AppNavigation';

function AppShellLayout({ children }) {
  const [isMobileNavigationOpen, setIsMobileNavigationOpen] = useState(false);

  useEffect(() => {
    const { body, documentElement } = document;
    const previousBodyOverflow = body.style.overflow;
    const previousBodyHeight = body.style.height;
    const previousHtmlOverflow = documentElement.style.overflow;
    const previousHtmlHeight = documentElement.style.height;

    body.style.overflow = 'hidden';
    body.style.height = '100%';
    documentElement.style.overflow = 'hidden';
    documentElement.style.height = '100%';

    return () => {
      body.style.overflow = previousBodyOverflow;
      body.style.height = previousBodyHeight;
      documentElement.style.overflow = previousHtmlOverflow;
      documentElement.style.height = previousHtmlHeight;
    };
  }, []);

  return (
    <div className="d-flex overflow-hidden bg-body-tertiary" style={{ height: '100dvh' }}>
      <AppNavigation />
      <AppNavigation
        variant="mobile"
        isOpen={isMobileNavigationOpen}
        onClose={() => setIsMobileNavigationOpen(false)}
      />
      <div
        className="flex-grow-1 d-flex flex-column overflow-hidden"
        style={{ minWidth: 0, minHeight: 0 }}
      >
        <AppHeader onOpenNavigation={() => setIsMobileNavigationOpen(true)} />
        <main className="flex-grow-1 overflow-auto px-3 px-md-4 px-lg-5 py-3 py-lg-5" style={{ minHeight: 0 }}>
          {children}
        </main>
      </div>
    </div>
  );
}

export default AppShellLayout;
