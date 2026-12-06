import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  createInMemoryFirestore,
  type InMemoryUser,
} from '@/src/test/inMemoryFirestore';
import { formatCurrency } from '@/src/utils/formatters';

/**
 * STAGE 4: FULL APPLICATION UI + STATEFUL WORKFLOW INTEGRATION TESTS (MOCKED IN-MEMORY FIRESTORE)
 *
 * NOTE: Runs the real `App` component, real child views/modals, and real ELEVATE service
 * modules against an isolated in-memory Firestore + Auth harness (`inMemoryFirestore.ts`)
 * rather than a live Firebase Firestore Emulator (Java JDK 11+ is unavailable in this
 * container). Zero production Firebase resources or records are accessed.
 */

const AUTHORIZED_UID = 'QdOepojzpPV8cTB8jSqgU003lGL2';

const runtimeState = vi.hoisted(() => ({
  harness: null as ReturnType<typeof createInMemoryFirestore> | null,
  authListeners: new Set<(user: InMemoryUser | null) => void>(),
  notifyAuth(user: InMemoryUser | null) {
    for (const cb of Array.from(this.authListeners)) {
      cb(user);
    }
  },
}));

vi.mock('firebase/firestore', async () => {
  const { createInMemoryFirestore: createHarness } = await import(
    '@/src/test/inMemoryFirestore'
  );
  if (!runtimeState.harness) {
    runtimeState.harness = createHarness();
  }
  return runtimeState.harness.firestoreModule;
});

vi.mock('firebase/auth', async () => {
  const { createInMemoryFirestore: createHarness } = await import(
    '@/src/test/inMemoryFirestore'
  );
  if (!runtimeState.harness) {
    runtimeState.harness = createHarness();
  }
  return {
    onAuthStateChanged: (
      authObj: { currentUser: InMemoryUser | null },
      cb: (user: InMemoryUser | null) => void,
    ) => {
      runtimeState.authListeners.add(cb);
      queueMicrotask(() => cb(authObj.currentUser));
      return () => {
        runtimeState.authListeners.delete(cb);
      };
    },
    signInWithEmailAndPassword: async (
      _authObj: { currentUser: InMemoryUser | null },
      email: string,
    ) => {
      const harness = runtimeState.harness!;
      const user: InMemoryUser = email.includes('intruder')
        ? { uid: 'intruder_uid_999', email }
        : { uid: AUTHORIZED_UID, email };
      harness.setAuthUser(user);
      runtimeState.notifyAuth(user);
      return { user };
    },
    signOut: async () => {
      runtimeState.harness!.signOutUser();
      runtimeState.notifyAuth(null);
    },
  };
});

vi.mock('@/src/lib/firebase', async () => {
  const { createInMemoryFirestore: createHarness } = await import(
    '@/src/test/inMemoryFirestore'
  );
  if (!runtimeState.harness) {
    runtimeState.harness = createHarness();
  }
  const db = runtimeState.harness.firestoreModule.getFirestore();
  return {
    AUTHORIZED_ADMIN_UID: 'QdOepojzpPV8cTB8jSqgU003lGL2',
    INQUIRIES_COLLECTION: 'inquiries',
    CLIENTS_COLLECTION: 'clients',
    PROJECTS_COLLECTION: 'projects',
    INVOICES_COLLECTION: 'invoices',
    PAYMENTS_COLLECTION: 'payments',
    TASKS_COLLECTION: 'tasks',
    CLIENT_ACTIVITIES_COLLECTION: 'clientActivities',
    SERVICES_COLLECTION: 'services',
    OPPORTUNITIES_COLLECTION: 'opportunities',
    QUOTATIONS_COLLECTION: 'quotations',
    CAMPAIGNS_COLLECTION: 'campaigns',
    firebaseConfig: { projectId: 'elevate-inmemory-test' },
    isFirebaseConfigured: () => true,
    auth: runtimeState.harness.authState,
    db,
  };
});

import App from '@/src/App';

function getHarness() {
  if (!runtimeState.harness) {
    throw new Error('In-memory harness not initialized');
  }
  return runtimeState.harness;
}

describe('ELEVATE App End-to-End UI Workflows (Mocked In-Memory Firestore & Auth)', () => {
  beforeEach(() => {
    runtimeState.authListeners.clear();
    const harness = getHarness();
    harness.reset(new Date('2026-11-29T18:00:00.000Z'));
    harness.signOutUser();
  });

  afterEach(() => {
    runtimeState.authListeners.clear();
  });

  it('enforces admin UID auth boundary and drives live inquiry -> client -> quotation -> invoice -> payment -> overview UI consistency', async () => {
    const user = userEvent.setup();
    const harness = getHarness();

    render(<App />);

    // 1. LoginScreen renders while unauthenticated; non-admin UID is rejected
    expect(await screen.findByText('ELEVATE Admin Dashboard')).toBeInTheDocument();

    await user.type(screen.getByLabelText('Administrator Email'), 'intruder@example.com');
    await user.type(screen.getByLabelText('Password'), 'wrongpass');
    await user.click(screen.getByRole('button', { name: 'Sign In to Dashboard' }));

    expect(await screen.findByText('Access Denied')).toBeInTheDocument();
    expect(harness.authState.currentUser).toBeNull();

    // 2. Authorized admin sign-in unlocks the dashboard
    await user.clear(screen.getByLabelText('Administrator Email'));
    await user.type(screen.getByLabelText('Administrator Email'), 'admin@elevate.ug');
    await user.click(screen.getByRole('button', { name: 'Sign In to Dashboard' }));

    expect(
      await screen.findByRole('navigation', { name: 'Primary Sidebar Navigation' }),
    ).toBeInTheDocument();

    // 3. Seed a public 6-field inquiry while dashboard is mounted -> live onSnapshot pushes it
    const publicInqId = harness.seedPublicInquiry({
      id: 'pub_ui_1',
      name: 'Grace Namukasa',
      email: 'grace@kampalalabs.co.ug',
      business: 'Kampala Labs Ltd',
      message: 'Need a custom enterprise billing and operations portal urgently.',
      createdAt: new Date('2026-11-28T09:00:00.000Z'),
    });

    const nav = screen.getByRole('navigation', { name: 'Primary Sidebar Navigation' });
    await user.click(within(nav).getByRole('button', { name: /Inquiries/i }));

    expect((await screen.findAllByText('Grace Namukasa')).length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText('Kampala Labs Ltd').length).toBeGreaterThanOrEqual(1);

    // 4. Convert inquiry to client via UI modal
    await user.click(screen.getByRole('button', { name: 'Convert Grace Namukasa to client' }));
    const convertDialog = await screen.findByRole('dialog');
    await user.click(
      within(convertDialog).getByRole('button', { name: 'Confirm & Create Client' }),
    );

    await waitFor(() => {
      expect(harness.getRawDoc('clients', `inq_${publicInqId}`)).toBeDefined();
    });
    expect(
      await screen.findByRole('heading', { name: 'Grace Namukasa' }),
    ).toBeInTheDocument();

    // 5. Create an Accepted quotation for the converted client via UI
    await user.click(within(nav).getByRole('button', { name: /Quotations/i }));
    await user.click(await screen.findByRole('button', { name: 'New Quotation' }));

    const qtDialog = await screen.findByRole('dialog');
    await user.selectOptions(
      within(qtDialog).getByLabelText('Client *'),
      `inq_${publicInqId}`,
    );
    await user.selectOptions(within(qtDialog).getByLabelText('Status'), 'Accepted');
    await user.type(
      within(qtDialog).getByPlaceholderText('Service or deliverable description'),
      'Enterprise Operations Portal',
    );
    const unitPriceInput = within(qtDialog).getByLabelText('Unit price for line 1');
    await user.clear(unitPriceInput);
    await user.type(unitPriceInput, '4000000');

    await user.click(within(qtDialog).getByRole('button', { name: 'Create Quotation' }));

    // 6. handleSaveQuotation opens QuotationDetailView automatically; convert Accepted quotation to Draft invoice
    const convertBtn = await screen.findByRole('button', {
      name: 'Convert to Draft Invoice',
    });
    await user.click(convertBtn);

    // 7. handleConvertQuotationToInvoice opens InvoiceDetailView for the new Draft invoice; record partial payment (1,500,000 UGX)
    await user.click(await screen.findByRole('button', { name: 'Record Payment' }));

    const payDialog = await screen.findByRole('dialog');
    const amountInput = within(payDialog).getByLabelText(/amount received/i);
    await user.clear(amountInput);
    await user.type(amountInput, '1500000');
    await user.click(within(payDialog).getByRole('button', { name: 'Record Payment' }));

    // Invoice balance & status update live from 4,000,000 -> 2,500,000 (Partially Paid)
    await waitFor(() => {
      const invoices = harness.getCollectionDocs('invoices');
      expect(invoices).toHaveLength(1);
      expect(invoices[0].data.status).toBe('Partially Paid');
    });
    expect(
      screen.getAllByText(formatCurrency(2500000, 'UGX').replace(/\s+/g, ' ')).length,
    ).toBeGreaterThanOrEqual(1);

    // 8. Verify converted quotation is permanently locked in QuotationsView
    await user.click(within(nav).getByRole('button', { name: /Quotations/i }));
    const qtDoc = harness.getCollectionDocs('quotations')[0];
    const qtNumber = String(qtDoc.data.quotationNumber);
    expect(await screen.findByText('Converted to Invoice')).toBeInTheDocument();
    expect(screen.getByLabelText(`Status for ${qtNumber}`)).toBeDisabled();
    expect(screen.getByRole('button', { name: `Edit ${qtNumber}` })).toBeDisabled();
    expect(screen.getByRole('button', { name: `Delete ${qtNumber}` })).toBeDisabled();

    // 9. Verify Activity History captured client conversion, quotation conversion, and payment
    await user.click(within(nav).getByRole('button', { name: /Activity History/i }));
    await waitFor(() => {
      expect(harness.getCollectionDocs('clientActivities').length).toBeGreaterThanOrEqual(3);
    });
    expect(
      (await screen.findAllByText(/Converted inquiry from Grace Namukasa/i)).length,
    ).toBeGreaterThanOrEqual(1);

    // 10. Verify Overview reflects consistent collected payments (1,500,000) and unpaid receivables (2,500,000)
    await user.click(within(nav).getByRole('button', { name: /^Overview$/i }));
    expect(
      (await screen.findAllByText(formatCurrency(1500000, 'UGX').replace(/\s+/g, ' '))).length,
    ).toBeGreaterThanOrEqual(1);
    expect(
      screen.getAllByText(formatCurrency(2500000, 'UGX').replace(/\s+/g, ' ')).length,
    ).toBeGreaterThanOrEqual(1);
  }, 20000);

  it('surfaces live overdue inquiry & invoice notifications in NotificationCenter and clears completed items', async () => {
    const user = userEvent.setup();
    const harness = getHarness();
    harness.signInAsAdmin();

    // Seed an overdue >24h pending inquiry before App mounts
    harness.seedPublicInquiry({
      id: 'pub_notif_1',
      name: 'Miriam Byaruhanga',
      email: 'miriam@kampalamed.org',
      business: 'Kampala Medical',
      message: 'Need urgent clinic inventory and invoicing automation.',
      createdAt: new Date('2026-11-27T08:00:00.000Z'),
    });

    render(<App />);

    // Wait for authenticated workspace and live inquiry notification badge
    const notifTrigger = await screen.findByRole('button', {
      name: /Notifications \(/i,
    });
    await waitFor(() => {
      expect(notifTrigger).toHaveAttribute('aria-label', expect.stringMatching(/Notifications \([1-9]\d* active\)/));
    });

    await user.click(notifTrigger);
    const alertBtn = await screen.findByText(
      /Unanswered .*-priority lead: Miriam Byaruhanga/i,
    );
    expect(alertBtn).toBeInTheDocument();

    // Clicking the notification navigates to Inquiries and handling the inquiry clears the alert
    await user.click(alertBtn);
    const [statusSelect] = await screen.findAllByLabelText('Status for Miriam Byaruhanga');
    await user.selectOptions(statusSelect, 'In Progress');

    await waitFor(() => {
      const updatedTrigger = screen.getByRole('button', { name: /Notifications \(/i });
      expect(updatedTrigger).not.toHaveAttribute(
        'aria-label',
        expect.stringContaining('2 active'),
      );
    });
    await user.click(screen.getByRole('button', { name: /Notifications \(/i }));
    expect(
      screen.queryByText(/Unanswered .*-priority lead: Miriam Byaruhanga/i),
    ).not.toBeInTheDocument();
  }, 15000);
});
