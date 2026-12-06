import {
  Briefcase,
  CalendarClock,
  CheckSquare,
  FileSpreadsheet,
  FileText,
  FolderKanban,
  GitBranch,
  HeartHandshake,
  History,
  Inbox,
  LayoutDashboard,
  LogOut,
  Megaphone,
  ShieldCheck,
  TrendingUp,
  Users,
  X,
} from 'lucide-react';
import type { DashboardView } from '../types/inquiry';

interface SidebarProps {
  activeView: DashboardView;
  onNavigate: (view: DashboardView) => void;
  userEmail: string | null;
  userUid: string;
  pendingCount: number;
  totalCount: number;
  openFollowUpsCount: number;
  clientsCount: number;
  activeProjectsCount: number;
  invoicesCount: number;
  openTasksCount: number;
  activitiesCount: number;
  servicesCount: number;
  openPipelineCount: number;
  quotationsCount: number;
  inactiveClientsCount: number;
  campaignsCount: number;
  onLogout: () => void;
  isLoggingOut: boolean;
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

export function Sidebar({
  activeView,
  onNavigate,
  userEmail,
  userUid,
  pendingCount,
  totalCount,
  openFollowUpsCount,
  clientsCount,
  activeProjectsCount,
  invoicesCount,
  openTasksCount,
  activitiesCount,
  servicesCount,
  openPipelineCount,
  quotationsCount,
  inactiveClientsCount,
  campaignsCount,
  onLogout,
  isLoggingOut,
  mobileOpen,
  onCloseMobile,
}: SidebarProps) {
  const handleSelect = (view: DashboardView) => {
    onNavigate(view);
    onCloseMobile();
  };

  const navItems: Array<{
    id: DashboardView;
    label: string;
    icon: typeof LayoutDashboard;
    count?: number;
  }> = [
    {
      id: 'overview',
      label: 'Overview',
      icon: LayoutDashboard,
    },
    {
      id: 'inquiries',
      label: 'Inquiries',
      icon: Inbox,
      count: pendingCount > 0 ? pendingCount : totalCount,
    },
    {
      id: 'follow-ups',
      label: 'Follow-Up Center',
      icon: CalendarClock,
      count: openFollowUpsCount,
    },
    {
      id: 'clients',
      label: 'Clients',
      icon: Users,
      count: clientsCount,
    },
    {
      id: 'projects',
      label: 'Projects',
      icon: FolderKanban,
      count: activeProjectsCount,
    },
    {
      id: 'invoices',
      label: 'Invoices',
      icon: FileText,
      count: invoicesCount,
    },
    {
      id: 'tasks',
      label: 'Tasks',
      icon: CheckSquare,
      count: openTasksCount,
    },
    {
      id: 'activity',
      label: 'Activity History',
      icon: History,
      count: activitiesCount,
    },
  ];

  const growthItems: Array<{
    id: DashboardView;
    label: string;
    icon: typeof LayoutDashboard;
    count?: number;
  }> = [
    {
      id: 'services',
      label: 'Services & Packages',
      icon: Briefcase,
      count: servicesCount,
    },
    {
      id: 'pipeline',
      label: 'Sales Pipeline',
      icon: GitBranch,
      count: openPipelineCount,
    },
    {
      id: 'quotations',
      label: 'Quotations',
      icon: FileSpreadsheet,
      count: quotationsCount,
    },
    {
      id: 'forecasting',
      label: 'Forecasting',
      icon: TrendingUp,
    },
    {
      id: 'retention',
      label: 'Client Retention',
      icon: HeartHandshake,
      count: inactiveClientsCount,
    },
    {
      id: 'marketing',
      label: 'Marketing',
      icon: Megaphone,
      count: campaignsCount,
    },
  ];

  const renderNavButton = (item: {
    id: DashboardView;
    label: string;
    icon: typeof LayoutDashboard;
    count?: number;
  }) => {
    const Icon = item.icon;
    const isActive = activeView === item.id;
    return (
      <button
        key={item.id}
        type="button"
        onClick={() => handleSelect(item.id)}
        aria-current={isActive ? 'page' : undefined}
        className={`flex w-full items-center justify-between rounded-xl px-3 py-2 text-sm font-medium transition-colors whitespace-nowrap focus:outline-none focus-visible:ring-2 focus-visible:ring-violet-500 ${
          isActive
            ? 'bg-gradient-to-r from-violet-600/20 to-purple-600/10 text-white ring-1 ring-inset ring-violet-500/35'
            : 'text-slate-400 hover:bg-slate-800/50 hover:text-slate-100'
        }`}
      >
        <span className="flex items-center gap-3 min-w-0">
          <Icon
            className={`h-4 w-4 shrink-0 ${
              isActive ? 'text-violet-400' : 'text-slate-500'
            }`}
            aria-hidden="true"
          />
          <span className="truncate">{item.label}</span>
        </span>
        {typeof item.count === 'number' && item.count > 0 && (
          <span
            className={`font-mono text-xs tabular-nums ${
              isActive ? 'text-violet-300' : 'text-slate-500'
            }`}
          >
            {item.count}
          </span>
        )}
      </button>
    );
  };

  const sidebarContent = (
    <div className="flex h-full flex-col justify-between bg-[#0D1120] border-r border-slate-800/80">
      <div className="flex min-h-0 flex-1 flex-col">
        {/* Brand Header */}
        <div className="flex h-16 shrink-0 items-center justify-between border-b border-slate-800/80 px-5">
          <div className="flex items-center gap-3 min-w-0">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-gradient-to-br from-violet-600 to-purple-700 shadow-md shadow-violet-950/50">
              <ShieldCheck className="h-4.5 w-4.5 text-white" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <div className="text-sm font-bold tracking-tight text-slate-50 truncate">
                ELEVATE
              </div>
              <div className="text-xs text-slate-400 truncate">Admin Portal</div>
            </div>
          </div>
          <button
            type="button"
            onClick={onCloseMobile}
            aria-label="Close navigation menu"
            className="flex h-9 w-9 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-800/80 hover:text-slate-100 lg:hidden"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        {/* Primary & Growth Navigation */}
        <nav
          aria-label="Primary Sidebar Navigation"
          className="flex-1 overflow-y-auto px-3 py-4 space-y-5"
        >
          <div>
            <p className="mb-2 px-3 text-xs font-medium text-slate-500">
              Workspace
            </p>
            <div className="space-y-1">{navItems.map(renderNavButton)}</div>
          </div>

          <div className="border-t border-slate-800/70 pt-4">
            <p className="mb-2 px-3 text-xs font-medium text-slate-500">
              Sales &amp; Growth
            </p>
            <div className="space-y-1">{growthItems.map(renderNavButton)}</div>
          </div>
        </nav>
      </div>

      {/* Account & Logout Footer */}
      <div className="border-t border-slate-800/80 p-4">
        <div className="mb-3 px-1">
          <p className="text-xs font-medium text-slate-200 truncate" title={userEmail ?? ''}>
            {userEmail ?? 'Administrator'}
          </p>
          <p
            className="mt-0.5 font-mono text-[11px] text-slate-500 truncate tabular-nums"
            title={userUid}
          >
            UID: {userUid}
          </p>
        </div>

        <button
          type="button"
          onClick={onLogout}
          disabled={isLoggingOut}
          className="flex h-10 w-full items-center justify-center gap-2 rounded-xl border border-slate-800 bg-[#070913] px-3 text-sm font-medium text-slate-300 transition-colors hover:border-slate-700 hover:bg-slate-900 hover:text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-violet-500 disabled:opacity-60"
        >
          <LogOut className="h-4 w-4 shrink-0 text-slate-400" aria-hidden="true" />
          <span>{isLoggingOut ? 'Signing out...' : 'Sign Out'}</span>
        </button>
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop persistent sidebar */}
      <aside className="no-print hidden lg:fixed lg:inset-y-0 lg:left-0 lg:z-30 lg:block lg:w-64">
        {sidebarContent}
      </aside>

      {/* Mobile & Tablet drawer */}
      {mobileOpen && (
        <div
          className="no-print fixed inset-0 z-50 lg:hidden"
          role="dialog"
          aria-modal="true"
          aria-label="Navigation menu"
        >
          <div
            className="fixed inset-0 bg-black/70 backdrop-blur-xs"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <aside className="relative flex h-full w-72 max-w-[85vw] flex-col">
            {sidebarContent}
          </aside>
        </div>
      )}
    </>
  );
}
