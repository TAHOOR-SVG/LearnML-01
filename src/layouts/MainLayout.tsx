import React, { useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import { Navbar } from '../components/Navbar';
import { MobileBottomNav } from '../components/MobileBottomNav';
import { Footer } from '../components/Footer';
import { ErrorBoundary } from '../components/ErrorBoundary';
import { PlatformBanner } from '../components/PlatformBanner';
import { useAuth } from '../services/AuthContext';
import { useMobileUI } from '../components/mobile/MobileUIContext';
import { shouldShowMobileBottomNav } from '../components/mobile/mobileRoutes';

interface MainLayoutProps {
  children: React.ReactNode;
}

export const MainLayout: React.FC<MainLayoutProps> = ({ children }) => {
  const { user } = useAuth();
  const { pathname } = useLocation();
  const { fullscreenOverlay, resetMobileHeader } = useMobileUI();

  useEffect(() => {
    resetMobileHeader();
  }, [pathname, resetMobileHeader]);

  const bottomNavVisible = shouldShowMobileBottomNav(
    pathname,
    Boolean(user),
    fullscreenOverlay,
  );

  if (pathname.startsWith('/admin')) {
    return <ErrorBoundary>{children}</ErrorBoundary>;
  }

  return (
    <div className="min-h-[100dvh] flex flex-col bg-[#FCFAF6] text-[#141329]">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:px-4 focus:py-2 focus:rounded-[10px] focus:bg-[#6842FA] focus:text-white focus:text-sm focus:font-semibold"
      >
        Skip to main content
      </a>
      <Navbar />
      <PlatformBanner />
      <main
        id="main-content"
        className={`flex-1 w-full max-w-[1200px] mx-auto px-4 sm:px-6 pt-4 md:pt-8 ${
          bottomNavVisible ? 'safe-bottom-nav-pad' : 'pb-6 safe-bottom-pad'
        } md:pb-14`}
      >
        <ErrorBoundary>{children}</ErrorBoundary>
      </main>
      <Footer />
      <MobileBottomNav />
    </div>
  );
};
