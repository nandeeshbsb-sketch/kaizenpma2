/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */
import React, { useEffect, useState } from 'react';
import { MotionConfig } from 'motion/react';
import { AuthPortal } from './components/auth/AuthPortal';
import { ContactPage } from './components/contact/ContactPage';
import { LandingPage } from './components/landing/LandingPage';
import { WorkspaceShell } from './components/layout/WorkspaceShell';
import { ToastContainer } from './components/ui/Primitives';
import { AppProvider, useApp } from './contexts/AppContext';

const AppRouter: React.FC = () => {
  const { viewMode } = useApp();

  return (
    <>
      {viewMode === 'landing' && <LandingPage />}
      {viewMode === 'auth' && <AuthPortal />}
      {viewMode === 'contact' && <ContactPage />}
      {viewMode === 'workspace' && <WorkspaceShell />}
      <ToastContainer />
    </>
  );
};

export default function App() {
  const [mapsQuotaExceeded, setMapsQuotaExceeded] = useState(false);

  useEffect(() => {
    const handleQuotaExceeded = () => setMapsQuotaExceeded(true);
    window.addEventListener('gmp-quota-exceeded', handleQuotaExceeded);
    return () => window.removeEventListener('gmp-quota-exceeded', handleQuotaExceeded);
  }, []);

  return (
    <MotionConfig reducedMotion="user">
      <AppProvider>
        {mapsQuotaExceeded && (
          <div className="bg-amber-50 border-b border-amber-200 text-amber-900 px-4 py-2.5 text-xs md:text-sm text-center sticky top-0 z-50 shadow-sm">
            <span>
              Google Maps Platform quota reached. If you are the app owner, visit{' '}
              <a
                href="https://developers.google.com/maps/ai/ai-studio?utm_campaign=gmp_mcp_codeassist_v1_aistudio#quota_exceeded_errors"
                target="_blank"
                rel="noopener noreferrer"
                className="underline font-semibold text-amber-950 hover:text-amber-800"
              >
                maps developer site
              </a>{' '}
              for instructions to update your account.
            </span>
          </div>
        )}
        <AppRouter />
      </AppProvider>
    </MotionConfig>
  );
}
