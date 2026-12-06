import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { User } from 'firebase/auth';
import {
  createMockClient,
  createMockInquiry,
  createMockInvoice,
} from '@/src/test/factories';
import App from '@/src/App';

const {
  MOCK_ADMIN_UID,
  mockOnAuthStateChanged,
  mockSignInWithEmailAndPassword,
  mockSignOut,
  unsubSpies,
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
} = vi.hoisted(() => ({
  MOCK_ADMIN_UID: 'QdOepojzpPV8cTB8jSqgU003lGL2',
  mockOnAuthStateChanged: vi.fn(),
  mockSignInWithEmailAndPassword: vi.fn(),
  mockSignOut: vi.fn().mockResolvedValue(undefined),
  unsubSpies: Array.from({ length: 11 }, () => vi.fn()),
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

describe('Stage 5 Security: Session Revocation, Listener Cleanup & Unauthorized Login Rejection', () => {
  let authCallback: ((user: User | null) => Promise<void> | void) | null = null;

  beforeEach(() => {
    vi.clearAllMocks();
    authCallback = null;

    mockOnAuthStateChanged.mockImplementation((_auth, cb) => {
      authCallback = cb;
      return vi.fn();
    });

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
      subMock.mockImplementation((onData: (rows: unknown[]) => void) => {
        onData([]);
        return unsubSpies[idx];
      });
    });
  });

  it('tears down all 11 live listeners and clears workspace data on mid-session expiration or UID switch', async () => {
    mockSubscribeInquiries.mockImplementation((onData: (rows: unknown[]) => void) => {
      onData([
        createMockInquiry({
          id: 'inq_secret_1',
          name: 'Confidential Lead',
          email: 'secret@client.ug',
        }),
      ]);
      return unsubSpies[0];
    });
    mockSubscribeClients.mockImplementation((onData: (rows: unknown[]) => void) => {
      onData([
        createMockClient({
          id: 'cli_secret_1',
          fullName: 'Confidential Client Corp',
        }),
      ]);
      return unsubSpies[1];
    });
    mockSubscribeInvoices.mockImplementation((onData: (rows: unknown[]) => void) => {
      onData([
        createMockInvoice({
          id: 'inv_secret_1',
          invoiceNumber: 'ELV-2026-SECRET',
          clientId: 'cli_secret_1',
        }),
      ]);
      return unsubSpies[3];
    });

    render(<App />);

    // Authenticate as authorized owner
    await act(async () => {
      await authCallback?.({
        uid: MOCK_ADMIN_UID,
        email: 'owner@elevate.co.ug',
      } as User);
    });

    expect(screen.getByText('Confidential Lead')).toBeInTheDocument();

    // Simulate mid-session expiration (authCallback(null))
    await act(async () => {
      await authCallback?.(null);
    });

    // All 11 listeners unsubscribed
    unsubSpies.forEach((spy) => {
      expect(spy).toHaveBeenCalledTimes(1);
    });

    // Sensitive workspace records removed from DOM and LoginScreen shown
    expect(screen.queryByText('Confidential Lead')).not.toBeInTheDocument();
    expect(screen.queryByText('Confidential Client Corp')).not.toBeInTheDocument();
    expect(screen.queryByText('ELV-2026-SECRET')).not.toBeInTheDocument();
    expect(
      screen.getByRole('heading', { name: 'ELEVATE Admin Dashboard' }),
    ).toBeInTheDocument();

    // Now simulate re-auth with unauthorized UID directly
    await act(async () => {
      await authCallback?.({
        uid: 'NON_ADMIN_ACCOUNT',
        email: 'intruder@example.com',
      } as User);
    });

    expect(mockSignOut).toHaveBeenCalledTimes(1);
    expect(screen.getByRole('alert')).toHaveTextContent(/Access Denied/i);
    expect(screen.queryByText('Confidential Lead')).not.toBeInTheDocument();
  });

  it('rejects login attempt when Firebase Auth succeeds for a non-authorized UID', async () => {
    const user = userEvent.setup();
    render(<App />);

    await act(async () => {
      await authCallback?.(null);
    });

    mockSignInWithEmailAndPassword.mockResolvedValueOnce({
      user: {
        uid: 'OTHER_USER_UID',
        email: 'other@example.com',
      },
    });

    await user.type(screen.getByLabelText(/administrator email/i), 'other@example.com');
    await user.type(screen.getByLabelText(/^password$/i), 'some-password');
    await user.click(screen.getByRole('button', { name: /sign in to dashboard/i }));

    expect(mockSignOut).toHaveBeenCalled();
    expect(await screen.findByRole('alert')).toHaveTextContent(/Access Denied/i);
    expect(mockSubscribeInquiries).not.toHaveBeenCalled();
    expect(mockSubscribeClients).not.toHaveBeenCalled();
  });
});
