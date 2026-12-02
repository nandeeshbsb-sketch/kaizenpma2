import React, { useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  Activity,
  BarChart3,
  Bell,
  Briefcase,
  Building2,
  CalendarClock,
  ClipboardCheck,
  FileSignature,
  FileSpreadsheet,
  FileText,
  Globe,
  Heart,
  Home,
  LayoutDashboard,
  LogOut,
  Map as MapIcon,
  MapPin,
  Megaphone,
  Menu,
  PanelLeftClose,
  PanelLeftOpen,
  Scale,
  Settings,
  ShieldCheck,
  Sliders,
  Sparkles,
  Star,
  TrendingDown,
  TrendingUp,
  Users,
  Wrench,
  X,
} from 'lucide-react';
import { useApp } from '../../contexts/AppContext';
import { ROLE_LABELS } from '../../i18n/translations';
import { pageVariants } from '../../motion/variants';
import { canAccessModule } from '../../services/pmaRepository';
import { AdminAIIntelligence } from '../ai/AdminAIIntelligence';
import { MaintenanceTechAIWorkspace } from '../ai/AITicketAssessmentPanel';
import { ContextualAIAssistant } from '../ai/ContextualAIAssistant';
import { OwnerAIAdvisor } from '../ai/OwnerAIAdvisor';
import { BrokerDirectory } from '../brokers/BrokerDirectory';
import { RoleDashboard } from '../dashboards/RoleDashboards';
import { PropertyDetailModal } from '../explorer/PropertyDetailModal';
import { PropertyExplorer } from '../explorer/PropertyExplorer';
import { AdminGovernanceHub } from '../modules/AdminGovernanceHub';
import { BuildingHealthAndVacancy } from '../modules/BuildingHealthAndVacancy';
import { ComplianceRegister } from '../modules/ComplianceAndAI';
import { ConditionPassport } from '../modules/ConditionPassport';
import { DocumentsLibrary } from '../modules/DocumentsLibrary';
import { FinancialsAndProfitability } from '../modules/FinancialsAndProfitability';
import { LeasingAndOnboarding } from '../modules/LeasingAndOnboarding';
import { MaintenanceAndVendors } from '../modules/MaintenanceAndVendors';
import { NotificationsAndFeedback } from '../modules/NotificationsAndFeedback';
import { PropertiesAndWizard } from '../modules/PropertiesAndWizard';
import { StatementsCenter } from '../modules/StatementsCenter';
import { PermissionDeniedScreen } from '../ui/Primitives';
import type { PrimaryRole } from '../../types/pma';

interface NavItem {
  id: string;
  labelKey: string;
  icon: React.ReactNode;
}

export const WorkspaceShell: React.FC = () => {
  const {
    currentUser,
    switchDemoRole,
    signOut,
    language,
    setLanguage,
    isRtl,
    t,
    activeModule,
    navigateTo,
    isCrmEnabledForCurrentUser,
    notifications,
    aiDrawerOpen,
    setAiDrawerOpen,
  } = useApp();

  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);

  const navItems: NavItem[] = useMemo(() => {
    const role = currentUser.role;
    const base: Record<PrimaryRole, NavItem[]> = {
      company_admin: [
        { id: 'dashboard', labelKey: 'dashboard', icon: <LayoutDashboard className="w-4 h-4" /> },
        { id: 'propertyExplorer', labelKey: 'propertyExplorer', icon: <MapIcon className="w-4 h-4" /> },
        { id: 'properties', labelKey: 'properties', icon: <Building2 className="w-4 h-4" /> },
        { id: 'leasing', labelKey: 'leasing', icon: <FileSignature className="w-4 h-4" /> },
        { id: 'maintenance', labelKey: 'maintenance', icon: <Wrench className="w-4 h-4" /> },
        { id: 'inspections', labelKey: 'inspections', icon: <ClipboardCheck className="w-4 h-4" /> },
        { id: 'financials', labelKey: 'financials', icon: <BarChart3 className="w-4 h-4" /> },
        { id: 'documents', labelKey: 'documents', icon: <FileText className="w-4 h-4" /> },
        { id: 'buildingHealth', labelKey: 'buildingHealth', icon: <Activity className="w-4 h-4" /> },
        { id: 'vacancyEngine', labelKey: 'vacancyEngine', icon: <TrendingDown className="w-4 h-4" /> },
        { id: 'compliance', labelKey: 'compliance', icon: <Scale className="w-4 h-4" /> },
        { id: 'aiBusinessIntel', labelKey: 'aiBusinessIntel', icon: <TrendingUp className="w-4 h-4" /> },
        { id: 'aiMarketing', labelKey: 'aiMarketing', icon: <Megaphone className="w-4 h-4" /> },
        { id: 'crmEntitlements', labelKey: 'crmEntitlements', icon: <Sliders className="w-4 h-4" /> },
        { id: 'softwareHealth', labelKey: 'softwareHealth', icon: <ShieldCheck className="w-4 h-4" /> },
        { id: 'companySettings', labelKey: 'companySettings', icon: <Settings className="w-4 h-4" /> },
        { id: 'notifications', labelKey: 'notifications', icon: <Bell className="w-4 h-4" /> },
      ],
      property_agent: [
        { id: 'dashboard', labelKey: 'dashboard', icon: <LayoutDashboard className="w-4 h-4" /> },
        { id: 'propertyExplorer', labelKey: 'propertyExplorer', icon: <MapIcon className="w-4 h-4" /> },
        { id: 'brokerDirectory', labelKey: 'brokerDirectory', icon: <Briefcase className="w-4 h-4" /> },
        { id: 'properties', labelKey: 'properties', icon: <Building2 className="w-4 h-4" /> },
        { id: 'leasing', labelKey: 'leasing', icon: <FileSignature className="w-4 h-4" /> },
        { id: 'vacancyEngine', labelKey: 'vacancyEngine', icon: <TrendingDown className="w-4 h-4" /> },
        { id: 'maintenance', labelKey: 'maintenance', icon: <Wrench className="w-4 h-4" /> },
        { id: 'financials', labelKey: 'financials', icon: <BarChart3 className="w-4 h-4" /> },
        { id: 'documents', labelKey: 'documents', icon: <FileText className="w-4 h-4" /> },
        { id: 'buildingHealth', labelKey: 'buildingHealth', icon: <Activity className="w-4 h-4" /> },
        { id: 'compliance', labelKey: 'compliance', icon: <Scale className="w-4 h-4" /> },
        ...(isCrmEnabledForCurrentUser
          ? [{ id: 'crm', labelKey: 'crm', icon: <Users className="w-4 h-4" /> }]
          : []),
        { id: 'notifications', labelKey: 'notifications', icon: <Bell className="w-4 h-4" /> },
      ],
      owner: [
        { id: 'dashboard', labelKey: 'dashboard', icon: <LayoutDashboard className="w-4 h-4" /> },
        { id: 'properties', labelKey: 'properties', icon: <Building2 className="w-4 h-4" /> },
        { id: 'aiOwnerAdvisor', labelKey: 'aiOwnerAdvisor', icon: <Sparkles className="w-4 h-4" /> },
        { id: 'propertyAgents', labelKey: 'propertyAgents', icon: <Briefcase className="w-4 h-4" /> },
        { id: 'leasing', labelKey: 'leasing', icon: <FileSignature className="w-4 h-4" /> },
        { id: 'maintenance', labelKey: 'maintenance', icon: <Wrench className="w-4 h-4" /> },
        { id: 'inspections', labelKey: 'inspections', icon: <ClipboardCheck className="w-4 h-4" /> },
        { id: 'financials', labelKey: 'financials', icon: <BarChart3 className="w-4 h-4" /> },
        { id: 'statements', labelKey: 'statements', icon: <FileSpreadsheet className="w-4 h-4" /> },
        { id: 'documents', labelKey: 'documents', icon: <FileText className="w-4 h-4" /> },
        { id: 'buildingHealth', labelKey: 'buildingHealth', icon: <Activity className="w-4 h-4" /> },
        { id: 'vacancyEngine', labelKey: 'vacancyEngine', icon: <TrendingDown className="w-4 h-4" /> },
        { id: 'compliance', labelKey: 'compliance', icon: <Scale className="w-4 h-4" /> },
        ...(isCrmEnabledForCurrentUser
          ? [{ id: 'crm', labelKey: 'crm', icon: <Users className="w-4 h-4" /> }]
          : []),
        { id: 'notifications', labelKey: 'notifications', icon: <Bell className="w-4 h-4" /> },
      ],
      tenant: [
        { id: 'dashboard', labelKey: 'dashboard', icon: <Home className="w-4 h-4" /> },
        { id: 'discovery', labelKey: 'discovery', icon: <MapPin className="w-4 h-4" /> },
        { id: 'propertyAgents', labelKey: 'propertyAgents', icon: <Briefcase className="w-4 h-4" /> },
        { id: 'leasing', labelKey: 'leasing', icon: <FileSignature className="w-4 h-4" /> },
        { id: 'statements', labelKey: 'statements', icon: <FileSpreadsheet className="w-4 h-4" /> },
        { id: 'documents', labelKey: 'documents', icon: <FileText className="w-4 h-4" /> },
        { id: 'wishlist', labelKey: 'wishlist', icon: <Heart className="w-4 h-4" /> },
        { id: 'maintenance', labelKey: 'maintenance', icon: <Wrench className="w-4 h-4" /> },
        { id: 'inspections', labelKey: 'inspections', icon: <ClipboardCheck className="w-4 h-4" /> },
        { id: 'feedback', labelKey: 'feedback', icon: <Star className="w-4 h-4" /> },
        { id: 'notifications', labelKey: 'notifications', icon: <Bell className="w-4 h-4" /> },
      ],
      maintenance_provider: [
        { id: 'dashboard', labelKey: 'dashboard', icon: <LayoutDashboard className="w-4 h-4" /> },
        { id: 'workOrders', labelKey: 'workOrders', icon: <Wrench className="w-4 h-4" /> },
        { id: 'aiTechAssistant', labelKey: 'aiTechAssistant', icon: <Sparkles className="w-4 h-4" /> },
        { id: 'schedule', labelKey: 'schedule', icon: <CalendarClock className="w-4 h-4" /> },
        { id: 'invoices', labelKey: 'invoices', icon: <FileSpreadsheet className="w-4 h-4" /> },
        { id: 'documents', labelKey: 'documents', icon: <FileText className="w-4 h-4" /> },
        { id: 'notifications', labelKey: 'notifications', icon: <Bell className="w-4 h-4" /> },
      ],
    };

    return base[role] ?? [];
  }, [currentUser.role, isCrmEnabledForCurrentUser]);

  const unreadCount = notifications.filter((n) => n.roles.includes(currentUser.role) && !n.read).length;

  const renderModule = () => {
    if (!canAccessModule(currentUser.role, activeModule, isCrmEnabledForCurrentUser)) {
      return <PermissionDeniedScreen moduleName={t(activeModule)} />;
    }

    switch (activeModule) {
      case 'dashboard':
        return <RoleDashboard />;
      case 'propertyExplorer':
        return <PropertyExplorer />;
      case 'brokerDirectory':
      case 'propertyAgents':
        return <BrokerDirectory />;
      case 'properties':
        return <PropertiesAndWizard />;
      case 'leasing':
        return <LeasingAndOnboarding initialSubTab="leases" />;
      case 'discovery':
        return <LeasingAndOnboarding initialSubTab="discovery" />;
      case 'wishlist':
        return <LeasingAndOnboarding initialSubTab="reservations" />;
      case 'maintenance':
      case 'workOrders':
      case 'schedule':
      case 'invoices':
        return <MaintenanceAndVendors />;
      case 'inspections':
        return <ConditionPassport />;
      case 'financials':
        return <FinancialsAndProfitability />;
      case 'statements':
        return <StatementsCenter />;
      case 'documents':
        return <DocumentsLibrary />;
      case 'buildingHealth':
        return <BuildingHealthAndVacancy mode="buildingHealth" />;
      case 'vacancyEngine':
        return <BuildingHealthAndVacancy mode="vacancyEngine" />;
      case 'compliance':
        return <ComplianceRegister />;
      case 'aiBusinessIntel':
        return <AdminAIIntelligence mode="bi" />;
      case 'aiMarketing':
        return <AdminAIIntelligence mode="marketing" />;
      case 'aiOwnerAdvisor':
        return <OwnerAIAdvisor />;
      case 'aiTechAssistant':
        return <MaintenanceTechAIWorkspace />;
      case 'crm':
      case 'crmEntitlements':
      case 'companySettings':
      case 'softwareHealth':
        return <AdminGovernanceHub section={activeModule} />;
      case 'notifications':
        return <NotificationsAndFeedback mode="notifications" />;
      case 'feedback':
        return <NotificationsAndFeedback mode="feedback" />;
      default:
        return <RoleDashboard />;
    }
  };

  const SidebarContent = (
    <div className="flex flex-col h-full bg-[#142B49] text-white">
      {/* Brand + Collapse */}
      <div className="h-16 px-4 flex items-center justify-between border-b border-white/10 shrink-0">
        {!sidebarCollapsed && (
          <div className="min-w-0">
            <div className="font-display font-bold text-base tracking-tight truncate">
              {t('brandName')}
            </div>
            <div className="text-[11px] text-[#C5A46D] truncate">
              {ROLE_LABELS[currentUser.role][language]}
            </div>
          </div>
        )}
        <button
          type="button"
          onClick={() => setSidebarCollapsed((c) => !c)}
          className="hidden lg:inline-flex p-1.5 rounded-lg text-white/75 hover:text-white hover:bg-white/10"
          aria-label="Toggle sidebar width"
        >
          {sidebarCollapsed ? <PanelLeftOpen className="w-4 h-4" /> : <PanelLeftClose className="w-4 h-4" />}
        </button>
        <button
          type="button"
          onClick={() => setMobileDrawerOpen(false)}
          className="lg:hidden p-1.5 rounded-lg text-white/75 hover:text-white"
          aria-label="Close menu"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Navigation List */}
      <nav className="flex-1 overflow-y-auto px-2.5 py-3 space-y-1">
        {navItems.map((item) => {
          const active = activeModule === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                navigateTo(item.id);
                setMobileDrawerOpen(false);
              }}
              className={`relative w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-xs font-medium transition-colors ${
                active ? 'text-white' : 'text-white/70 hover:text-white hover:bg-white/5'
              }`}
            >
              {active && (
                <motion.span
                  layoutId="activeNavIndicator"
                  transition={{ duration: 0.2 }}
                  className="absolute inset-0 bg-[#203B5C] rounded-xl border border-[#C5A46D]/40 -z-0"
                />
              )}
              <span className="relative z-10 shrink-0">{item.icon}</span>
              {!sidebarCollapsed && (
                <span className="relative z-10 truncate">{t(item.labelKey)}</span>
              )}
            </button>
          );
        })}
      </nav>

      {/* Bottom User & Sign Out */}
      <div className="p-3 border-t border-white/10 space-y-2 shrink-0">
        {!sidebarCollapsed && (
          <div className="px-2 py-1.5 text-[11px] text-white/75 truncate">
            <div className="font-semibold text-white truncate">
              {language === 'ar' ? currentUser.nameAr : currentUser.name}
            </div>
            <div dir="ltr" className="truncate font-mono-data opacity-75">
              {currentUser.email}
            </div>
          </div>
        )}
        <button
          type="button"
          onClick={signOut}
          className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-xl text-xs font-semibold text-white/80 hover:text-white hover:bg-white/10 transition-colors"
        >
          <LogOut className="w-3.5 h-3.5 shrink-0" />
          {!sidebarCollapsed && <span>{t('logout')}</span>}
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex bg-[#F5F6F8] text-[#17283F]">
      {/* Desktop Sidebar */}
      <aside
        className={`hidden lg:block shrink-0 transition-all duration-200 ${
          sidebarCollapsed ? 'w-[72px]' : 'w-[256px]'
        }`}
      >
        <div className="sticky top-0 h-screen">{SidebarContent}</div>
      </aside>

      {/* Mobile Drawer */}
      <AnimatePresence>
        {mobileDrawerOpen && (
          <div className="fixed inset-0 z-50 lg:hidden flex">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setMobileDrawerOpen(false)}
              className="fixed inset-0 bg-[#142B49]/50"
            />
            <motion.div
              initial={{ x: isRtl ? '100%' : '-100%' }}
              animate={{ x: 0 }}
              exit={{ x: isRtl ? '100%' : '-100%' }}
              transition={{ duration: 0.24 }}
              className="relative z-10 w-72 h-full"
            >
              {SidebarContent}
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Workspace Top Header */}
        <header className="sticky top-0 z-30 h-16 bg-white/95 backdrop-blur-md border-b border-[#E5EAF0] px-4 sm:px-6 flex items-center justify-between gap-4 no-print">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileDrawerOpen(true)}
              className="lg:hidden p-2 rounded-xl border border-[#E5EAF0] text-[#17283F]"
              aria-label="Open navigation menu"
            >
              <Menu className="w-4 h-4" />
            </button>
            <div className="min-w-0 text-xs">
              <div className="text-[#68778B] truncate">
                {ROLE_LABELS[currentUser.role][language]} / <span className="text-[#17283F] font-semibold">{t(activeModule)}</span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            {/* 5-Role Quick Switcher for Seamless Demo Verification */}
            <select
              aria-label="Switch demo role"
              value={currentUser.role}
              onChange={(e) => switchDemoRole(e.target.value as PrimaryRole)}
              className="px-2.5 py-1.5 text-xs font-semibold bg-[#F5F6F8] border border-[#E5EAF0] rounded-xl text-[#142B49] focus:outline-none focus:border-[#142B49]"
            >
              {(
                ['company_admin', 'property_agent', 'owner', 'tenant', 'maintenance_provider'] as PrimaryRole[]
              ).map((r) => (
                <option key={r} value={r}>
                  {language === 'ar' ? `الدور: ${ROLE_LABELS[r].ar}` : `Role: ${ROLE_LABELS[r].en}`}
                </option>
              ))}
            </select>

            <button
              type="button"
              onClick={() => setAiDrawerOpen(!aiDrawerOpen)}
              className={`px-3 py-1.5 text-xs font-semibold rounded-xl border inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors ${
                aiDrawerOpen
                  ? 'bg-[#142B49] text-white border-[#142B49]'
                  : 'bg-[#F5F6F8] text-[#142B49] border-[#E5EAF0] hover:border-[#142B49]'
              }`}
              aria-label="Toggle Contextual AI Assistant"
            >
              <Sparkles className="w-3.5 h-3.5 text-[#C5A46D]" />
              <span className="hidden sm:inline">{language === 'ar' ? 'المساعد الذكي' : 'AI Assistant'}</span>
            </button>

            <button
              type="button"
              onClick={() => navigateTo('notifications')}
              aria-label="Notifications"
              className="relative p-2 rounded-xl border border-[#E5EAF0] hover:bg-[#F5F6F8] text-[#17283F]"
            >
              <Bell className="w-4 h-4" />
              {unreadCount > 0 && (
                <span className="absolute -top-1 -end-1 px-1.5 py-0.2 bg-[#D94B4B] text-white text-[10px] font-bold rounded-full tabular-nums">
                  {unreadCount}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={() => setLanguage(language === 'en' ? 'ar' : 'en')}
              className="px-3 py-1.5 text-xs font-semibold border border-[#E5EAF0] rounded-xl hover:bg-[#F5F6F8] inline-flex items-center gap-1.5 whitespace-nowrap"
            >
              <Globe className="w-3.5 h-3.5 text-[#68778B]" />
              <span>{language === 'en' ? 'العربية' : 'EN'}</span>
            </button>
          </div>
        </header>

        {/* Smooth Page Transitions */}
        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-[1440px] w-full mx-auto">
          <AnimatePresence mode="wait">
            <motion.div
              key={`${currentUser.role}-${activeModule}`}
              variants={pageVariants}
              initial="initial"
              animate="animate"
              exit="exit"
            >
              {renderModule()}
            </motion.div>
          </AnimatePresence>
        </main>
      </div>

      {/* Shared Property Detail Gallery Modal */}
      <PropertyDetailModal />

      {/* Expandable Role-Scoped Contextual AI Assistant Drawer */}
      <ContextualAIAssistant key={`${currentUser.id}-${currentUser.role}`} />
    </div>
  );
};
