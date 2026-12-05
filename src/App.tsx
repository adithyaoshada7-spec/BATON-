import React, { useState } from 'react';
import { BrowserRouter, Route, Routes } from 'react-router-dom';
import { Menu, X } from 'lucide-react';
import { BatonLogo } from './components/BrandLogos';
import { ClientPortalLayout } from './components/ClientPortalLayout';
import { PieceDetailModal } from './components/PieceDetailModal';
import { Sidebar } from './components/Sidebar';
import { BatonProvider, useBaton } from './context/BatonContext';
import { AgencySetupPage } from './pages/AgencySetupPage';
import { AuthPage } from './pages/AuthPage';
import { CampaignReportsPage } from './pages/CampaignReportsPage';
import { ClientsPage } from './pages/ClientsPage';
import { ContentPipelinePage } from './pages/ContentPipelinePage';
import { ContentPlansPage } from './pages/ContentPlansPage';
import { DailyRemindersPage } from './pages/DailyRemindersPage';
import { EfficiencyPage } from './pages/EfficiencyPage';
import { InvoicesReceiptsPage } from './pages/InvoicesReceiptsPage';
import { PublicReviewPage } from './pages/PublicReviewPage';
import { TeamAccessPage } from './pages/TeamAccessPage';
import { TodayPage } from './pages/TodayPage';
import { AppPage, ContentPiece } from './types/baton';

const ToastBanner: React.FC = () => {
  const { toast, clearToast } = useBaton();
  if (!toast) return null;

  const colors =
    toast.type === 'error'
      ? 'bg-[#D9232E] text-white'
      : toast.type === 'info'
      ? 'bg-[#0B3B70] text-white'
      : 'bg-emerald-700 text-white';

  return (
    <div className="no-print fixed bottom-5 right-5 z-[60] max-w-sm">
      <div
        className={`flex items-center justify-between gap-3 rounded-xl px-4 py-3 text-xs font-semibold shadow-lg ${colors}`}
      >
        <span>{toast.message}</span>
        <button
          type="button"
          onClick={clearToast}
          className="p-0.5 rounded hover:bg-white/15"
          aria-label="Dismiss notification"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
};

const WorkspaceShell: React.FC = () => {
  const { state, currentUser, activeRole, authLoading } = useBaton();
  const [currentPage, setCurrentPage] = useState<AppPage>('today');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [selectedPieceId, setSelectedPieceId] = useState<string | null>(null);

  if (authLoading) {
    return (
      <div className="min-h-screen bg-[#0B3B70] flex items-center justify-center p-6 text-white">
        <div className="text-center space-y-3">
          <BatonLogo variant="light" />
          <p className="text-xs text-blue-200 font-medium">
            Loading Faith &amp; Hope BATON workspace...
          </p>
        </div>
      </div>
    );
  }

  if (!currentUser) {
    return <AuthPage />;
  }

  if (activeRole === 'client') {
    return <ClientPortalLayout />;
  }

  const activePiece = selectedPieceId
    ? state.pieces.find((p) => p.id === selectedPieceId) || null
    : null;

  const handleSelectPiece = (piece: ContentPiece) => {
    setSelectedPieceId(piece.id);
  };

  return (
    <div className="min-h-screen flex bg-[#F8FAFC] text-slate-900">
      <Sidebar
        currentPage={currentPage}
        onNavigate={setCurrentPage}
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
      />

      <div className="flex-1 min-w-0 flex flex-col">
        {/* Mobile Top Bar */}
        <header className="lg:hidden sticky top-0 z-30 bg-white border-b border-slate-200 px-4 py-3 flex items-center justify-between">
          <button
            type="button"
            onClick={() => setMobileMenuOpen(true)}
            className="p-1.5 rounded-lg text-slate-600 hover:bg-slate-100"
            aria-label="Open menu"
          >
            <Menu className="w-5 h-5" />
          </button>
          <BatonLogo compact />
          <span className="text-[11px] font-semibold text-slate-500">
            {state.agencySettings.agencyName}
          </span>
        </header>

        <main className="flex-1 p-5 sm:p-8 max-w-[1280px] w-full mx-auto">
          {currentPage === 'today' && (
            <TodayPage
              onSelectPiece={handleSelectPiece}
              onNavigate={setCurrentPage}
            />
          )}
          {currentPage === 'pipeline' && (
            <ContentPipelinePage onSelectPiece={handleSelectPiece} />
          )}
          {currentPage === 'plans' && (
            <ContentPlansPage onNavigate={setCurrentPage} />
          )}
          {currentPage === 'clients' && (
            <ClientsPage onSelectPiece={handleSelectPiece} />
          )}
          {currentPage === 'invoices' && <InvoicesReceiptsPage />}
          {currentPage === 'efficiency' && <EfficiencyPage />}
          {currentPage === 'reports' && <CampaignReportsPage />}
          {currentPage === 'reminders' && (
            <DailyRemindersPage onSelectPiece={handleSelectPiece} />
          )}
          {currentPage === 'team' && <TeamAccessPage />}
          {currentPage === 'setup' && <AgencySetupPage />}
        </main>
      </div>

      {activePiece && (
        <PieceDetailModal
          piece={activePiece}
          onClose={() => setSelectedPieceId(null)}
        />
      )}
    </div>
  );
};

export function App() {
  return (
    <BatonProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/review/:token" element={<PublicReviewPage />} />
          <Route path="*" element={<WorkspaceShell />} />
        </Routes>
        <ToastBanner />
      </BrowserRouter>
    </BatonProvider>
  );
}

export default App;
