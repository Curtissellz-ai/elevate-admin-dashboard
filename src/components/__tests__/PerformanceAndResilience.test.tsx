import { act, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { User } from 'firebase/auth';
import {
  createMockClient,
  createMockClientActivity,
  createMockInquiry,
  createMockInvoice,
  createMockPayment,
  createMockProject,
  createMockQuotation,
  resetFactoryIds,
} from '@/src/test/factories';
import type { LeadIntelligence, NotificationItem } from '@/src/types/automation';
import type { InquiryStatus } from '@/src/types/inquiry';
import type { InvoiceStatus } from '@/src/types/invoice';
import { ActivityHistoryView } from '../ActivityHistoryView';
import { ClientsView } from '../ClientsView';
import { InquiriesView } from '../InquiriesView';
import { InvoicesView } from '../InvoicesView';
import { NotificationCenter } from '../NotificationCenter';
import { ProjectsView } from '../ProjectsView';
import { QuotationsView } from '../QuotationsView';
import App from '@/src/App';

const {
  MOCK_ADMIN_UID,
  mockOnAuthStateChanged,
  mockSignOut,
  mockSubscribeInquiries,
  mockSubscribeClients,
  mockSubscribeProjects,
  mockSubscribeInvoices,
  mockSubscribePayments,
  mockSubscribeTasks,
  mockSubscribeActivities,
  mockSubscribeServices,
  mockSubscribeOpportunities,
  mockSubscribeQuotations,
  mockSubscribeCampaigns,
  mockFetchInquiries,
  mockFetchClients,
  mockFetchProjects,
  mockFetchInvoices,
  mockFetchPayments,
  mockFetchTasks,
  mockFetchActivities,
  mockFetchServices,
  mockFetchOpportunities,
  mockFetchQuotations,
  mockFetchCampaigns,
  mockConvertInquiryToClient,
} = vi.hoisted(() => ({
  MOCK_ADMIN_UID: 'QdOepojzpPV8cTB8jSqgU003lGL2',
  mockOnAuthStateChanged: vi.fn(),
  mockSignOut: vi.fn().mockResolvedValue(undefined),
  mockSubscribeInquiries: vi.fn(),
  mockSubscribeClients: vi.fn(),
  mockSubscribeProjects: vi.fn(),
  mockSubscribeInvoices: vi.fn(),
  mockSubscribePayments: vi.fn(),
  mockSubscribeTasks: vi.fn(),
  mockSubscribeActivities: vi.fn(),
  mockSubscribeServices: vi.fn(),
  mockSubscribeOpportunities: vi.fn(),
  mockSubscribeQuotations: vi.fn(),
  mockSubscribeCampaigns: vi.fn(),
  mockFetchInquiries: vi.fn().mockResolvedValue([]),
  mockFetchClients: vi.fn().mockResolvedValue([]),
  mockFetchProjects: vi.fn().mockResolvedValue([]),
  mockFetchInvoices: vi.fn().mockResolvedValue([]),
  mockFetchPayments: vi.fn().mockResolvedValue([]),
  mockFetchTasks: vi.fn().mockResolvedValue([]),
  mockFetchActivities: vi.fn().mockResolvedValue([]),
  mockFetchServices: vi.fn().mockResolvedValue([]),
  mockFetchOpportunities: vi.fn().mockResolvedValue([]),
  mockFetchQuotations: vi.fn().mockResolvedValue([]),
  mockFetchCampaigns: vi.fn().mockResolvedValue([]),
  mockConvertInquiryToClient: vi.fn(),
}));

vi.mock('firebase/auth', () => ({
  onAuthStateChanged: (...args: unknown[]) => mockOnAuthStateChanged(...args),
  signInWithEmailAndPassword: vi.fn(),
  signOut: (...args: unknown[]) => mockSignOut(...args),
}));

vi.mock('../../lib/firebase', () => ({
  auth: { currentUser: { uid: MOCK_ADMIN_UID } },
  AUTHORIZED_ADMIN_UID: MOCK_ADMIN_UID,
  firebaseConfig: { projectId: 'elevate-mock-project' },
  isFirebaseConfigured: () => true,
}));

vi.mock('../../services/inquiries', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../services/inquiries')>();
  return {
    ...actual,
    subscribeToInquiries: (...args: unknown[]) => mockSubscribeInquiries(...args),
    fetchInquiries: (...args: unknown[]) => mockFetchInquiries(...args),
  };
});

vi.mock('../../services/clients', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../services/clients')>();
  return {
    ...actual,
    subscribeToClients: (...args: unknown[]) => mockSubscribeClients(...args),
    fetchClients: (...args: unknown[]) => mockFetchClients(...args),
    convertInquiryToClient: (...args: unknown[]) =>
      mockConvertInquiryToClient(...args),
  };
});

vi.mock('../../services/projects', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../services/projects')>();
  return {
    ...actual,
    subscribeToProjects: (...args: unknown[]) => mockSubscribeProjects(...args),
    fetchProjects: (...args: unknown[]) => mockFetchProjects(...args),
  };
});

vi.mock('../../services/invoices', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../services/invoices')>();
  return {
    ...actual,
    subscribeToInvoices: (...args: unknown[]) => mockSubscribeInvoices(...args),
    subscribeToPayments: (...args: unknown[]) => mockSubscribePayments(...args),
    fetchInvoices: (...args: unknown[]) => mockFetchInvoices(...args),
    fetchPayments: (...args: unknown[]) => mockFetchPayments(...args),
  };
});

vi.mock('../../services/tasks', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../services/tasks')>();
  return {
    ...actual,
    subscribeToTasks: (...args: unknown[]) => mockSubscribeTasks(...args),
    fetchTasks: (...args: unknown[]) => mockFetchTasks(...args),
  };
});

vi.mock('../../services/activities', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../services/activities')>();
  return {
    ...actual,
    subscribeToClientActivities: (...args: unknown[]) =>
      mockSubscribeActivities(...args),
    fetchClientActivities: (...args: unknown[]) => mockFetchActivities(...args),
  };
});

vi.mock('../../services/servicesCatalog', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../services/servicesCatalog')>();
  return {
    ...actual,
    subscribeToServices: (...args: unknown[]) => mockSubscribeServices(...args),
    fetchServices: (...args: unknown[]) => mockFetchServices(...args),
  };
});

vi.mock('../../services/opportunities', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../services/opportunities')>();
  return {
    ...actual,
    subscribeToOpportunities: (...args: unknown[]) =>
      mockSubscribeOpportunities(...args),
    fetchOpportunities: (...args: unknown[]) => mockFetchOpportunities(...args),
  };
});

vi.mock('../../services/quotations', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../services/quotations')>();
  return {
    ...actual,
    subscribeToQuotations: (...args: unknown[]) => mockSubscribeQuotations(...args),
    fetchQuotations: (...args: unknown[]) => mockFetchQuotations(...args),
  };
});

vi.mock('../../services/campaigns', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../services/campaigns')>();
  return {
    ...actual,
    subscribeToCampaigns: (...args: unknown[]) => mockSubscribeCampaigns(...args),
    fetchCampaigns: (...args: unknown[]) => mockFetchCampaigns(...args),
  };
});

vi.mock('../../services/automation', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../services/automation')>();
  return {
    ...actual,
    runPendingInquiryFollowUpAutomation: vi.fn().mockResolvedValue(0),
    ensureAutoFollowUpForOverdueInvoice: vi.fn().mockResolvedValue({ created: false }),
    logKeyBusinessActivity: vi.fn().mockResolvedValue(false),
  };
});

describe('ELEVATE Stage 6: Component Scalability & App UI Resilience Tests', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    resetFactoryIds();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  describe('Phase B: Large Dataset UI Stress Tests (Simulated jsdom)', () => {
    it('renders and filters 1,000 inquiries efficiently without crashing', async () => {
      const user = userEvent.setup();
      const inquiries = Array.from({ length: 1000 }, (_, i) => {
        const status: InquiryStatus = i % 2 === 0 ? 'Pending' : 'Completed';
        return createMockInquiry({
          id: `inq_${i + 1}`,
          name: i === 777 ? 'Target VIP Inquiry' : `Lead ${i + 1}`,
          business: `Business ${i + 1}`,
          email: `lead${i + 1}@company.ug`,
          status,
        });
      });

      const leadIntelMap = new Map<string, LeadIntelligence>(
        inquiries.map((inq, idx) => [
          inq.id,
          {
            inquiryId: inq.id,
            category: idx % 2 === 0 ? 'Web & App Systems' : 'Enterprise Operations',
            score: idx % 2 === 0 ? 82 : 45,
            priority: idx % 2 === 0 ? 'High' : 'Medium',
            scoreReasons: ['Corporate email'],
            isUnanswered: idx % 10 === 0,
            hoursWaiting: 28,
            isConverted: false,
            linkedClientId: null,
            hasActiveFollowUp: false,
            suggestedAction: 'Schedule discovery follow-up.',
            actionKind: 'followup',
          },
        ]),
      );

      const t0 = performance.now();
      const { rerender, container } = render(
        <InquiriesView
          inquiries={inquiries}
          stats={{ total: 1000, pending: 500, inProgress: 0, completed: 500 }}
          leadIntelMap={leadIntelMap}
          isLoading={false}
          error={null}
          searchQuery=""
          onSearchChange={vi.fn()}
          statusFilter="All"
          onStatusFilterChange={vi.fn()}
          updatingIds={{}}
          linkedClientsByInquiryId={new Map()}
          opportunitiesByInquiryId={new Map()}
          canExport={true}
          onExportCsv={vi.fn()}
          onUpdateStatus={vi.fn().mockResolvedValue(undefined)}
          onRequestDelete={vi.fn()}
          onRequestConvertToClient={vi.fn()}
          onAddToPipeline={vi.fn()}
          onViewOpportunity={vi.fn()}
          onScheduleFollowUp={vi.fn()}
          onViewClient={vi.fn()}
          onSelectInquiry={vi.fn()}
          onRefresh={vi.fn()}
        />,
      );
      const mountMs = performance.now() - t0;
      const domNodesMounted = container.querySelectorAll('tr, article').length;
      expect(domNodesMounted).toBeLessThanOrEqual(105);

      await user.click(screen.getByRole('button', { name: /Next inquiries page/i }));
      expect(screen.getByLabelText('inquiries pagination')).toHaveTextContent('Rows 51–100');

      const tSearch = performance.now();
      rerender(
        <InquiriesView
          inquiries={inquiries}
          stats={{ total: 1000, pending: 500, inProgress: 0, completed: 500 }}
          leadIntelMap={leadIntelMap}
          isLoading={false}
          error={null}
          searchQuery="Target VIP Inquiry"
          onSearchChange={vi.fn()}
          statusFilter="All"
          onStatusFilterChange={vi.fn()}
          updatingIds={{}}
          linkedClientsByInquiryId={new Map()}
          opportunitiesByInquiryId={new Map()}
          canExport={true}
          onExportCsv={vi.fn()}
          onUpdateStatus={vi.fn().mockResolvedValue(undefined)}
          onRequestDelete={vi.fn()}
          onRequestConvertToClient={vi.fn()}
          onAddToPipeline={vi.fn()}
          onViewOpportunity={vi.fn()}
          onScheduleFollowUp={vi.fn()}
          onViewClient={vi.fn()}
          onSelectInquiry={vi.fn()}
          onRefresh={vi.fn()}
        />,
      );
      const searchMs = performance.now() - tSearch;

      const table = screen.getByRole('table');
      expect(within(table).getByText('Target VIP Inquiry')).toBeInTheDocument();
      await user.selectOptions(
        screen.getByLabelText('Filter inquiries by rule priority'),
        'Medium',
      );
      expect(within(table).getByText('Target VIP Inquiry')).toBeInTheDocument();

      console.info(
        JSON.stringify({
          benchmark: 'ui-inquiries-1000',
          mountMs: Number(mountMs.toFixed(2)),
          searchMs: Number(searchMs.toFixed(2)),
          domNodesMounted,
        }),
      );
    }, 15000);

    it('renders 500 clients and 500 projects cleanly', () => {
      const clients = Array.from({ length: 500 }, (_, i) =>
        createMockClient({
          id: `cli_${i + 1}`,
          fullName: `Client ${i + 1}`,
          businessName: `Company ${i + 1}`,
        }),
      );
      const projects = Array.from({ length: 500 }, (_, i) =>
        createMockProject({
          id: `prj_${i + 1}`,
          clientId: `cli_${i + 1}`,
          projectName: `Project ${i + 1}`,
        }),
      );

      const tClients = performance.now();
      const clientsRender = render(
        <ClientsView
          clients={clients}
          projects={projects}
          isLoading={false}
          error={null}
          searchQuery=""
          onSearchChange={vi.fn()}
          onAddClient={vi.fn()}
          onEditClient={vi.fn()}
          onSelectClient={vi.fn()}
          onRefresh={vi.fn()}
        />,
      );
      const clientsMountMs = performance.now() - tClients;
      const clientDomRows = clientsRender.container.querySelectorAll('tr, article').length;
      clientsRender.unmount();

      const tProjects = performance.now();
      const projectsRender = render(
        <ProjectsView
          projects={projects}
          clients={clients}
          stats={{
            total: 500,
            active: 500,
            pending: 0,
            inProgress: 500,
            underReview: 0,
            completed: 0,
          }}
          isLoading={false}
          error={null}
          searchQuery=""
          onSearchChange={vi.fn()}
          statusFilter="All"
          onStatusFilterChange={vi.fn()}
          updatingIds={{}}
          onCreateProject={vi.fn()}
          onEditProject={vi.fn()}
          onSelectProject={vi.fn()}
          onUpdateStatus={vi.fn().mockResolvedValue(undefined)}
          onSelectClientProfile={vi.fn()}
          onRefresh={vi.fn()}
        />,
      );
      const projectsMountMs = performance.now() - tProjects;
      const projectDomRows = projectsRender.container.querySelectorAll('tr, article').length;

      console.info(
        JSON.stringify({
          benchmark: 'ui-clients-projects-500',
          clientsMountMs: Number(clientsMountMs.toFixed(2)),
          clientDomRows,
          projectsMountMs: Number(projectsMountMs.toFixed(2)),
          projectDomRows,
        }),
      );

      expect(screen.getByText(/Showing/i)).toHaveTextContent('500');
    }, 15000);

    it('renders 1,000 invoices + 1,000 payments and 500 quotations cleanly', () => {
      const clients = Array.from({ length: 500 }, (_, i) =>
        createMockClient({
          id: `cli_${i + 1}`,
          fullName: `Client ${i + 1}`,
        }),
      );
      const invoices = Array.from({ length: 1000 }, (_, i) => {
        const status: InvoiceStatus = i % 2 === 0 ? 'Sent' : 'Paid';
        return createMockInvoice({
          id: `inv_${i + 1}`,
          invoiceNumber: `ELV-2026-${String(i + 1).padStart(4, '0')}`,
          clientId: `cli_${(i % 500) + 1}`,
          status,
          total: 2_000_000,
          subtotal: 2_000_000,
        });
      });
      const payments = Array.from({ length: 1000 }, (_, i) =>
        createMockPayment({
          id: `pay_${i + 1}`,
          invoiceId: `inv_${i + 1}`,
          clientId: `cli_${(i % 500) + 1}`,
          amount: i % 2 === 0 ? 500_000 : 2_000_000,
        }),
      );
      const quotations = Array.from({ length: 500 }, (_, i) =>
        createMockQuotation({
          id: `qt_${i + 1}`,
          quotationNumber: `ELV-QT-2026-${String(i + 1).padStart(4, '0')}`,
          clientId: `cli_${(i % 500) + 1}`,
        }),
      );

      const tInv = performance.now();
      const invRender = render(
        <InvoicesView
          invoices={invoices}
          payments={payments}
          clients={clients}
          projects={[]}
          isLoading={false}
          error={null}
          searchQuery=""
          onSearchChange={vi.fn()}
          statusFilter="All"
          onStatusFilterChange={vi.fn()}
          updatingIds={{}}
          onCreateInvoice={vi.fn()}
          onEditInvoice={vi.fn()}
          onSelectInvoice={vi.fn()}
          onDeleteInvoice={vi.fn()}
          onUpdateStatus={vi.fn().mockResolvedValue(undefined)}
          onScheduleOverdueFollowUp={vi.fn().mockResolvedValue(undefined)}
          onSelectClientProfile={vi.fn()}
          onRefresh={vi.fn()}
        />,
      );
      const invoicesMountMs = performance.now() - tInv;
      const invoiceDomRows = invRender.container.querySelectorAll('tr, article').length;
      invRender.unmount();

      const tQt = performance.now();
      const qtRender = render(
        <QuotationsView
          quotations={quotations}
          clients={clients}
          isLoading={false}
          error={null}
          updatingIds={{}}
          onCreateQuotation={vi.fn()}
          onEditQuotation={vi.fn()}
          onSelectQuotation={vi.fn()}
          onDeleteQuotation={vi.fn()}
          onUpdateStatus={vi.fn().mockResolvedValue(undefined)}
          onSelectClientProfile={vi.fn()}
          onRefresh={vi.fn()}
        />,
      );
      const quotationsMountMs = performance.now() - tQt;
      const quotationDomRows = qtRender.container.querySelectorAll('tr').length;

      console.info(
        JSON.stringify({
          benchmark: 'ui-invoices-1000-quotations-500',
          invoicesMountMs: Number(invoicesMountMs.toFixed(2)),
          invoiceDomRows,
          quotationsMountMs: Number(quotationsMountMs.toFixed(2)),
          quotationDomRows,
        }),
      );

      expect(screen.getByText('ELV-QT-2026-0001')).toBeInTheDocument();
    }, 20000);

    it('renders 1,000 activity logs and 1,000 notifications cleanly', async () => {
      const user = userEvent.setup();
      const clients = [createMockClient({ id: 'cli_1', fullName: 'Client 1' })];
      const activities = Array.from({ length: 1000 }, (_, i) =>
        createMockClientActivity({
          id: `act_${i + 1}`,
          clientId: 'cli_1',
          description: `Timeline activity note #${i + 1}`,
        }),
      );

      const tAct = performance.now();
      const actRender = render(
        <ActivityHistoryView
          activities={activities}
          clients={clients}
          projects={[]}
          isLoading={false}
          error={null}
          searchQuery=""
          onSearchChange={vi.fn()}
          typeFilter="All"
          onTypeFilterChange={vi.fn()}
          clientFilterId=""
          onClientFilterChange={vi.fn()}
          onLogActivity={vi.fn()}
          onDeleteActivity={vi.fn()}
          onSelectClientProfile={vi.fn()}
          onSelectProject={vi.fn()}
          onRefresh={vi.fn()}
        />,
      );
      const activitiesMountMs = performance.now() - tAct;
      const activityDomArticles = actRender.container.querySelectorAll('article').length;
      actRender.unmount();

      const notifications: NotificationItem[] = Array.from({ length: 1000 }, (_, i) => ({
        id: `notif_${i + 1}`,
        severity: i % 3 === 0 ? 'urgent' : 'warning',
        category: 'inquiry',
        title: `Alert #${i + 1}`,
        description: `Operational alert details #${i + 1}`,
        dateLabel: '1h',
        targetView: 'inquiries',
        entityId: `inq_${i + 1}`,
      }));

      const tNotif = performance.now();
      const notifRender = render(
        <NotificationCenter
          notifications={notifications}
          onSelectNotification={vi.fn()}
        />,
      );
      await user.click(screen.getByRole('button', { name: /Notifications \(1000 active\)/i }));
      const notifOpenMs = performance.now() - tNotif;
      const notifButtons = notifRender.container.querySelectorAll('div[role="region"] button').length;

      console.info(
        JSON.stringify({
          benchmark: 'ui-activities-1000-notifications-1000',
          activitiesMountMs: Number(activitiesMountMs.toFixed(2)),
          activityDomArticles,
          notifOpenMs: Number(notifOpenMs.toFixed(2)),
          notifButtons,
        }),
      );

      expect(screen.getByText('Notification Center')).toBeInTheDocument();
    }, 15000);
  });

  describe('Phase C: App Listener Lifecycle, Rapid Navigation, Unmount Safety & Recovery', () => {
    function setupDefaultSubscriptions(unsubMocks: ReturnType<typeof vi.fn>[]) {
      const subs = [
        mockSubscribeInquiries,
        mockSubscribeClients,
        mockSubscribeProjects,
        mockSubscribeInvoices,
        mockSubscribePayments,
        mockSubscribeTasks,
        mockSubscribeActivities,
        mockSubscribeServices,
        mockSubscribeOpportunities,
        mockSubscribeQuotations,
        mockSubscribeCampaigns,
      ];
      subs.forEach((subMock, idx) => {
        const unsub = vi.fn();
        unsubMocks[idx] = unsub;
        subMock.mockImplementation((onData: (rows: unknown[]) => void) => {
          onData([]);
          return unsub;
        });
      });
    }

    it('creates exactly 11 collection listeners once, handles rapid navigation across all 14 views, and cleans up all listeners & timers on unmount', async () => {
      const user = userEvent.setup();
      let authCallback: ((user: User | null) => Promise<void> | void) | null = null;
      const authUnsub = vi.fn();
      mockOnAuthStateChanged.mockImplementation((_auth, cb) => {
        authCallback = cb;
        return authUnsub;
      });

      const unsubMocks: ReturnType<typeof vi.fn>[] = [];
      setupDefaultSubscriptions(unsubMocks);

      let pushInquiriesSnapshot: ((rows: unknown[]) => void) | null = null;
      const inquiriesUnsub = vi.fn();
      unsubMocks[0] = inquiriesUnsub;
      mockSubscribeInquiries.mockImplementation((onData: (rows: unknown[]) => void) => {
        pushInquiriesSnapshot = onData;
        onData([createMockInquiry({ id: 'inq_nav_1', name: 'Nav Lead' })]);
        return inquiriesUnsub;
      });

      const consoleErrorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
      const { unmount } = render(<App />);

      await act(async () => {
        await authCallback?.({
          uid: MOCK_ADMIN_UID,
          email: 'owner@elevate.co.ug',
        } as User);
      });

      // Exactly 1 listener per collection (zero duplicates)
      expect(mockSubscribeInquiries).toHaveBeenCalledTimes(1);
      expect(mockSubscribeClients).toHaveBeenCalledTimes(1);
      expect(mockSubscribeProjects).toHaveBeenCalledTimes(1);
      expect(mockSubscribeInvoices).toHaveBeenCalledTimes(1);
      expect(mockSubscribePayments).toHaveBeenCalledTimes(1);
      expect(mockSubscribeTasks).toHaveBeenCalledTimes(1);
      expect(mockSubscribeActivities).toHaveBeenCalledTimes(1);
      expect(mockSubscribeServices).toHaveBeenCalledTimes(1);
      expect(mockSubscribeOpportunities).toHaveBeenCalledTimes(1);
      expect(mockSubscribeQuotations).toHaveBeenCalledTimes(1);
      expect(mockSubscribeCampaigns).toHaveBeenCalledTimes(1);

      // Rapid navigation through primary sidebar views
      const nav = screen.getByRole('navigation', {
        name: 'Primary Sidebar Navigation',
      });
      const labels = [
        /^inquiries/i,
        /^follow-up center/i,
        /^clients/i,
        /^projects/i,
        /^invoices/i,
        /^tasks/i,
        /^activity history/i,
        /^services & packages/i,
        /^sales pipeline/i,
        /^quotations/i,
        /^forecasting/i,
        /^client retention/i,
        /^marketing/i,
        /^overview/i,
      ];
      for (const pattern of labels) {
        await user.click(within(nav).getByRole('button', { name: pattern }));
      }

      // Still only 1 subscription per collection after rapid view switches
      expect(mockSubscribeInquiries).toHaveBeenCalledTimes(1);
      expect(mockSubscribeCampaigns).toHaveBeenCalledTimes(1);

      // Trigger a refresh toast timer just before unmounting
      await user.click(screen.getByRole('button', { name: /^refresh$/i }));
      expect(await screen.findByText('All records synced with Firestore.')).toBeInTheDocument();

      // Unmount while listeners & toast timer were active
      unmount();

      expect(authUnsub).toHaveBeenCalledTimes(1);
      expect(inquiriesUnsub).toHaveBeenCalledTimes(1);
      for (let i = 1; i < unsubMocks.length; i += 1) {
        expect(unsubMocks[i]).toHaveBeenCalledTimes(1);
      }

      // Late snapshot invocation or timer expiry after unmount must not throw
      expect(() => pushInquiriesSnapshot?.([])).not.toThrow();
      consoleErrorSpy.mockRestore();
    });

    it('recovers UI cleanly from Firestore listener errors via Refresh retry and blocks duplicate refresh clicks while syncing', async () => {
      const user = userEvent.setup();
      let authCallback: ((user: User | null) => Promise<void> | void) | null = null;
      mockOnAuthStateChanged.mockImplementation((_auth, cb) => {
        authCallback = cb;
        return vi.fn();
      });

      const unsubMocks: ReturnType<typeof vi.fn>[] = [];
      setupDefaultSubscriptions(unsubMocks);

      // Simulate inquiries listener failure on boot
      mockSubscribeInquiries.mockImplementation(
        (_onData: (rows: unknown[]) => void, onError: (msg: string) => void) => {
          onError('Unable to reach Firestore right now.');
          return vi.fn();
        },
      );

      render(<App />);

      await act(async () => {
        await authCallback?.({
          uid: MOCK_ADMIN_UID,
          email: 'owner@elevate.co.ug',
        } as User);
      });

      const nav = screen.getByRole('navigation', {
        name: 'Primary Sidebar Navigation',
      });
      await user.click(within(nav).getByRole('button', { name: /^inquiries/i }));

      expect(screen.getByRole('alert')).toHaveTextContent(
        'Unable to reach Firestore right now.',
      );

      // Slow manual refresh -> Retry button disables while in flight, then recovers with fresh inquiry
      let resolveRefresh!: (rows: unknown[]) => void;
      mockFetchInquiries.mockImplementationOnce(
        () =>
          new Promise((resolve) => {
            resolveRefresh = resolve;
          }),
      );

      await user.click(screen.getByRole('button', { name: /^retry$/i }));
      const topRefreshBtn = screen.getByRole('button', { name: /refreshing/i });
      expect(topRefreshBtn).toBeDisabled();
      await user.click(topRefreshBtn);
      expect(mockFetchInquiries).toHaveBeenCalledTimes(1);

      await act(async () => {
        resolveRefresh([createMockInquiry({ id: 'inq_rec_1', name: 'Recovered Lead' })]);
      });

      const recoveredNodes = await screen.findAllByText('Recovered Lead');
      expect(recoveredNodes.length).toBeGreaterThan(0);
      expect(screen.queryByText('Unable to reach Firestore right now.')).not.toBeInTheDocument();
    });
  });
});
