import { act, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { User } from 'firebase/auth';
import {
  createMockClient,
  createMockInquiry,
  createMockQuotation,
} from '@/src/test/factories';
import App from '@/src/App';

const {
  MOCK_ADMIN_UID,
  mockOnAuthStateChanged,
  mockSignInWithEmailAndPassword,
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
  mockUpdateInquiryStatus,
} = vi.hoisted(() => ({
  MOCK_ADMIN_UID: 'QdOepojzpPV8cTB8jSqgU003lGL2',
  mockOnAuthStateChanged: vi.fn(),
  mockSignInWithEmailAndPassword: vi.fn(),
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
  mockUpdateInquiryStatus: vi.fn().mockResolvedValue(undefined),
}));

vi.mock('firebase/auth', () => ({
  onAuthStateChanged: (...args: unknown[]) => mockOnAuthStateChanged(...args),
  signInWithEmailAndPassword: (...args: unknown[]) =>
    mockSignInWithEmailAndPassword(...args),
  signOut: (...args: unknown[]) => mockSignOut(...args),
}));

vi.mock('../../lib/firebase', () => ({
  auth: { currentUser: null },
  AUTHORIZED_ADMIN_UID: MOCK_ADMIN_UID,
  firebaseConfig: { projectId: 'elevate-mock-project' },
  isFirebaseConfigured: () => true,
}));

vi.mock('../../services/inquiries', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../services/inquiries')>();
  return {
    ...actual,
    subscribeToInquiries: (...args: unknown[]) => mockSubscribeInquiries(...args),
    fetchInquiries: vi.fn().mockResolvedValue([]),
    updateInquiryStatus: (...args: unknown[]) => mockUpdateInquiryStatus(...args),
    deleteInquiryRecord: vi.fn().mockResolvedValue(undefined),
  };
});

vi.mock('../../services/clients', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../services/clients')>();
  return {
    ...actual,
    subscribeToClients: (...args: unknown[]) => mockSubscribeClients(...args),
    fetchClients: vi.fn().mockResolvedValue([]),
  };
});

vi.mock('../../services/projects', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../services/projects')>();
  return {
    ...actual,
    subscribeToProjects: (...args: unknown[]) => mockSubscribeProjects(...args),
    fetchProjects: vi.fn().mockResolvedValue([]),
  };
});

vi.mock('../../services/invoices', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../services/invoices')>();
  return {
    ...actual,
    subscribeToInvoices: (...args: unknown[]) => mockSubscribeInvoices(...args),
    subscribeToPayments: (...args: unknown[]) => mockSubscribePayments(...args),
    fetchInvoices: vi.fn().mockResolvedValue([]),
    fetchPayments: vi.fn().mockResolvedValue([]),
  };
});

vi.mock('../../services/tasks', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../services/tasks')>();
  return {
    ...actual,
    subscribeToTasks: (...args: unknown[]) => mockSubscribeTasks(...args),
    fetchTasks: vi.fn().mockResolvedValue([]),
  };
});

vi.mock('../../services/activities', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../services/activities')>();
  return {
    ...actual,
    subscribeToClientActivities: (...args: unknown[]) => mockSubscribeActivities(...args),
    fetchClientActivities: vi.fn().mockResolvedValue([]),
  };
});

vi.mock('../../services/servicesCatalog', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../services/servicesCatalog')>();
  return {
    ...actual,
    subscribeToServices: (...args: unknown[]) => mockSubscribeServices(...args),
    fetchServices: vi.fn().mockResolvedValue([]),
  };
});

vi.mock('../../services/opportunities', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../services/opportunities')>();
  return {
    ...actual,
    subscribeToOpportunities: (...args: unknown[]) => mockSubscribeOpportunities(...args),
    fetchOpportunities: vi.fn().mockResolvedValue([]),
  };
});

vi.mock('../../services/quotations', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../services/quotations')>();
  return {
    ...actual,
    subscribeToQuotations: (...args: unknown[]) => mockSubscribeQuotations(...args),
    fetchQuotations: vi.fn().mockResolvedValue([]),
  };
});

vi.mock('../../services/campaigns', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../services/campaigns')>();
  return {
    ...actual,
    subscribeToCampaigns: (...args: unknown[]) => mockSubscribeCampaigns(...args),
    fetchCampaigns: vi.fn().mockResolvedValue([]),
  };
});

vi.mock('../../services/automation', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../services/automation')>();
  return {
    ...actual,
    runPendingInquiryFollowUpAutomation: vi.fn().mockResolvedValue(0),
    ensureAutoFollowUpForOverdueInvoice: vi.fn().mockResolvedValue({ created: false }),
    logKeyBusinessActivity: vi.fn().mockResolvedValue(undefined),
  };
});

describe('App Firebase Auth & Dashboard Integration (mocked Firebase)', () => {
  let authCallback: ((user: User | null) => Promise<void> | void) | null = null;

  beforeEach(() => {
    vi.clearAllMocks();
    authCallback = null;

    mockOnAuthStateChanged.mockImplementation((_auth, cb) => {
      authCallback = cb;
      return vi.fn();
    });

    const defaultSub = (fn: (records: unknown[]) => void) => {
      fn([]);
      return vi.fn();
    };
    mockSubscribeInquiries.mockImplementation(defaultSub);
    mockSubscribeClients.mockImplementation(defaultSub);
    mockSubscribeProjects.mockImplementation(defaultSub);
    mockSubscribeInvoices.mockImplementation(defaultSub);
    mockSubscribePayments.mockImplementation(defaultSub);
    mockSubscribeTasks.mockImplementation(defaultSub);
    mockSubscribeActivities.mockImplementation(defaultSub);
    mockSubscribeServices.mockImplementation(defaultSub);
    mockSubscribeOpportunities.mockImplementation(defaultSub);
    mockSubscribeQuotations.mockImplementation(defaultSub);
    mockSubscribeCampaigns.mockImplementation(defaultSub);
  });

  it('shows checking state, enforces admin UID on login, and displays Firebase auth errors', async () => {
    const user = userEvent.setup();
    render(<App />);

    expect(screen.getByText('Verifying administrator session...')).toBeInTheDocument();

    await act(async () => {
      await authCallback?.(null);
    });

    expect(
      screen.getByRole('heading', { name: 'ELEVATE Admin Dashboard' }),
    ).toBeInTheDocument();

    // Wrong credentials surface mapped error
    mockSignInWithEmailAndPassword.mockRejectedValueOnce({
      code: 'auth/invalid-credential',
    });

    await user.type(screen.getByLabelText(/administrator email/i), 'admin@elevate.co.ug');
    await user.type(screen.getByLabelText(/^password$/i), 'wrong-pass');
    await user.click(screen.getByRole('button', { name: /sign in to dashboard/i }));

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Invalid email address or password.',
    );

    // Non-authorized UID triggers immediate signOut + accessDenied
    await act(async () => {
      await authCallback?.({
        uid: 'UNAUTHORIZED_UID_999',
        email: 'intruder@example.com',
      } as User);
    });

    expect(mockSignOut).toHaveBeenCalled();
    expect(screen.getByRole('alert')).toHaveTextContent('Access Denied');
    expect(mockSubscribeInquiries).not.toHaveBeenCalled();
  });

  it('boots dashboard subscriptions for authorized admin, navigates views, updates inquiry status, and signs out', async () => {
    const user = userEvent.setup();

    const inquiry = createMockInquiry({
      id: 'inq_live_1',
      name: 'Grace Namukasa',
      status: 'Pending',
    });
    const client = createMockClient({
      id: 'cli_live_1',
      fullName: 'Grace Namukasa',
    });
    const quotation = createMockQuotation({
      id: 'qt_live_1',
      quotationNumber: 'ELV-QT-2026-0777',
      clientId: 'cli_live_1',
    });

    mockSubscribeInquiries.mockImplementation((onData: (rows: unknown[]) => void) => {
      onData([inquiry]);
      return vi.fn();
    });
    mockSubscribeClients.mockImplementation((onData: (rows: unknown[]) => void) => {
      onData([client]);
      return vi.fn();
    });
    mockSubscribeQuotations.mockImplementation((onData: (rows: unknown[]) => void) => {
      onData([quotation]);
      return vi.fn();
    });

    render(<App />);

    await act(async () => {
      await authCallback?.({
        uid: MOCK_ADMIN_UID,
        email: 'owner@elevate.co.ug',
      } as User);
    });

    expect(mockSubscribeInquiries).toHaveBeenCalledTimes(1);
    expect(mockSubscribeQuotations).toHaveBeenCalledTimes(1);

    // Navigate to Inquiries view via Sidebar
    const sidebarNav = screen.getByRole('navigation', {
      name: 'Primary Sidebar Navigation',
    });
    await user.click(within(sidebarNav).getByRole('button', { name: /inquiries/i }));
    expect(
      screen.getByRole('heading', { name: /Intelligent Lead & Inquiry Management/i }),
    ).toBeInTheDocument();

    const table = screen.getByRole('table');
    await user.selectOptions(
      within(table).getByLabelText('Status for Grace Namukasa'),
      'In Progress',
    );
    expect(mockUpdateInquiryStatus).toHaveBeenCalledWith('inq_live_1', 'In Progress');

    // Navigate to Quotations view via Sidebar
    await user.click(within(sidebarNav).getByRole('button', { name: /quotations/i }));
    expect(
      screen.getByRole('heading', { name: /Quotations & Proposals/i }),
    ).toBeInTheDocument();
    expect(screen.getByText('ELV-QT-2026-0777')).toBeInTheDocument();

    // Sign out from top bar button
    const signOutButtons = screen.getAllByRole('button', { name: /sign out/i });
    await user.click(signOutButtons[0]);
    expect(mockSignOut).toHaveBeenCalledTimes(1);
  });
});
