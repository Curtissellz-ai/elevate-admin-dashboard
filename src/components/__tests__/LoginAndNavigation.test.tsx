import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { NotificationItem } from '@/src/types/automation';
import { createMockInquiry } from '@/src/test/factories';
import { ConfirmActionModal } from '../ConfirmActionModal';
import { DeleteConfirmModal } from '../DeleteConfirmModal';
import { LoginScreen } from '../LoginScreen';
import { NotificationCenter } from '../NotificationCenter';
import { Sidebar } from '../Sidebar';
import { StatusLabel, StatusSelector } from '../StatusControl';

const mockIsFirebaseConfigured = vi.fn(() => true);

vi.mock('../../lib/firebase', () => ({
  firebaseConfig: { projectId: 'elevate-test-project' },
  isFirebaseConfigured: () => mockIsFirebaseConfigured(),
}));

describe('LoginScreen', () => {
  beforeEach(() => {
    mockIsFirebaseConfigured.mockReturnValue(true);
  });

  it('validates empty email/password and avoids calling onLogin', async () => {
    const user = userEvent.setup();
    const onLogin = vi.fn().mockResolvedValue(undefined);

    render(
      <LoginScreen
        onLogin={onLogin}
        authError={null}
        accessDenied={false}
        isSubmitting={false}
      />,
    );

    await user.click(screen.getByRole('button', { name: /sign in to dashboard/i }));

    expect(screen.getByRole('alert')).toHaveTextContent(
      'Enter both your administrator email address and password.',
    );
    expect(onLogin).not.toHaveBeenCalled();
  });

  it('trims email, toggles password visibility, and submits credentials', async () => {
    const user = userEvent.setup();
    const onLogin = vi.fn().mockResolvedValue(undefined);

    render(
      <LoginScreen
        onLogin={onLogin}
        authError={null}
        accessDenied={false}
        isSubmitting={false}
      />,
    );

    const emailInput = screen.getByLabelText(/administrator email/i);
    const passwordInput = screen.getByLabelText(/^password$/i) as HTMLInputElement;

    expect(passwordInput.type).toBe('password');
    await user.click(screen.getByRole('button', { name: 'Show password' }));
    expect(passwordInput.type).toBe('text');
    expect(screen.getByRole('button', { name: 'Hide password' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );

    await user.type(emailInput, '  admin@elevate.co.ug  ');
    await user.type(passwordInput, 'secret-pass-123');
    await user.click(screen.getByRole('button', { name: /sign in to dashboard/i }));

    expect(onLogin).toHaveBeenCalledTimes(1);
    expect(onLogin).toHaveBeenCalledWith('admin@elevate.co.ug', 'secret-pass-123');
  });

  it('displays accessDenied alert, submitting state, and unconfigured notice', () => {
    mockIsFirebaseConfigured.mockReturnValue(false);

    render(
      <LoginScreen
        onLogin={vi.fn()}
        authError="Unauthorized UID attempted login."
        accessDenied={true}
        isSubmitting={true}
      />,
    );

    expect(screen.getByRole('status')).toHaveTextContent('Firebase Web API Key required');
    const alert = screen.getByRole('alert');
    expect(alert).toHaveTextContent('Access Denied');
    expect(alert).toHaveTextContent('Unauthorized UID attempted login.');

    const submitBtn = screen.getByRole('button', { name: /verifying credentials/i });
    expect(submitBtn).toBeDisabled();
    expect(screen.getByLabelText(/administrator email/i)).toBeDisabled();
  });
});

describe('Sidebar Navigation', () => {
  const baseProps = {
    activeView: 'overview' as const,
    onNavigate: vi.fn(),
    userEmail: 'owner@elevate.co.ug',
    userUid: 'UID_123456',
    pendingCount: 3,
    totalCount: 10,
    openFollowUpsCount: 2,
    clientsCount: 5,
    activeProjectsCount: 4,
    invoicesCount: 6,
    openTasksCount: 7,
    activitiesCount: 8,
    servicesCount: 3,
    openPipelineCount: 2,
    quotationsCount: 4,
    inactiveClientsCount: 1,
    campaignsCount: 2,
    onLogout: vi.fn(),
    isLoggingOut: false,
    mobileOpen: false,
    onCloseMobile: vi.fn(),
  };

  it('marks active route with aria-current and navigates across sections', async () => {
    const user = userEvent.setup();
    const onNavigate = vi.fn();
    const onCloseMobile = vi.fn();

    render(
      <Sidebar
        {...baseProps}
        activeView="quotations"
        onNavigate={onNavigate}
        onCloseMobile={onCloseMobile}
      />,
    );

    const quotationsBtn = screen.getByRole('button', { name: /quotations/i });
    expect(quotationsBtn).toHaveAttribute('aria-current', 'page');

    await user.click(screen.getByRole('button', { name: /inquiries/i }));
    expect(onNavigate).toHaveBeenCalledWith('inquiries');
    expect(onCloseMobile).toHaveBeenCalled();

    await user.click(screen.getByRole('button', { name: /sales pipeline/i }));
    expect(onNavigate).toHaveBeenCalledWith('pipeline');
  });

  it('renders mobile drawer when open and triggers logout / close controls', async () => {
    const user = userEvent.setup();
    const onCloseMobile = vi.fn();
    const onLogout = vi.fn();

    render(
      <Sidebar
        {...baseProps}
        mobileOpen={true}
        onCloseMobile={onCloseMobile}
        onLogout={onLogout}
      />,
    );

    const dialog = screen.getByRole('dialog');
    await user.click(
      within(dialog).getByRole('button', { name: 'Close navigation menu' }),
    );
    expect(onCloseMobile).toHaveBeenCalled();

    await user.click(within(dialog).getByRole('button', { name: /sign out/i }));
    expect(onLogout).toHaveBeenCalledTimes(1);
  });

  it('disables sign out when logging out', () => {
    render(<Sidebar {...baseProps} isLoggingOut={true} />);
    expect(screen.getByRole('button', { name: /signing out/i })).toBeDisabled();
  });
});

describe('NotificationCenter', () => {
  const sampleNotifications: NotificationItem[] = [
    {
      id: 'notif_1',
      category: 'invoice',
      severity: 'urgent',
      title: 'Overdue Invoice ELV-INV-2026-0001',
      description: 'Payment overdue by 5 days.',
      dateLabel: '2026-11-10',
      targetView: 'invoices',
      entityId: 'inv_1',
    },
    {
      id: 'notif_2',
      category: 'inquiry',
      severity: 'warning',
      title: 'Unanswered inquiry from Grace',
      description: 'Waiting 28 hours for response.',
      dateLabel: '2026-11-11',
      targetView: 'inquiries',
      entityId: 'inq_1',
    },
  ];

  it('opens alert center, selects a notification, and supports dismissing all to empty state', async () => {
    const user = userEvent.setup();
    const onSelectNotification = vi.fn();

    render(
      <NotificationCenter
        notifications={sampleNotifications}
        onSelectNotification={onSelectNotification}
      />,
    );

    const toggleBtn = screen.getByRole('button', {
      name: 'Notifications (2 active)',
    });
    expect(toggleBtn).toHaveAttribute('aria-expanded', 'false');

    await user.click(toggleBtn);
    expect(toggleBtn).toHaveAttribute('aria-expanded', 'true');
    expect(screen.getByText('2 active operational alerts')).toBeInTheDocument();

    await user.click(screen.getByText('Overdue Invoice ELV-INV-2026-0001'));
    expect(onSelectNotification).toHaveBeenCalledWith(sampleNotifications[0]);
    expect(screen.queryByRole('region', { name: 'Workspace notifications' })).not.toBeInTheDocument();

    await user.click(toggleBtn);
    await user.click(screen.getByRole('button', { name: 'Dismiss all' }));
    expect(screen.getByText('All caught up')).toBeInTheDocument();
  });
});

describe('StatusControl & Confirmation Modals', () => {
  it('renders StatusLabel and triggers StatusSelector change', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();

    const { rerender } = render(<StatusLabel status="Completed" />);
    expect(screen.getByText('Completed')).toBeInTheDocument();

    rerender(
      <StatusSelector value="Pending" onChange={onChange} ariaLabel="Lead status" />,
    );
    await user.selectOptions(screen.getByLabelText('Lead status'), 'In Progress');
    expect(onChange).toHaveBeenCalledWith('In Progress');
  });

  it('handles ConfirmActionModal and DeleteConfirmModal cancel/confirm/busy states', async () => {
    const user = userEvent.setup();
    const onCancel = vi.fn();
    const onConfirm = vi.fn().mockResolvedValue(undefined);

    const { rerender } = render(
      <ConfirmActionModal
        isOpen={true}
        title="Delete Quotation?"
        description="Removes quotation permanently."
        confirmLabel="Confirm Removal"
        isBusy={false}
        onCancel={onCancel}
        onConfirm={onConfirm}
      />,
    );

    await user.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(onCancel).toHaveBeenCalledTimes(1);

    await user.click(screen.getByRole('button', { name: 'Confirm Removal' }));
    expect(onConfirm).toHaveBeenCalledTimes(1);

    rerender(
      <ConfirmActionModal
        isOpen={true}
        title="Delete Quotation?"
        description="Removes quotation permanently."
        isBusy={true}
        onCancel={onCancel}
        onConfirm={onConfirm}
      />,
    );
    expect(screen.getByRole('button', { name: /processing/i })).toBeDisabled();

    const inquiry = createMockInquiry({ id: 'inq_del', name: 'Amina Nabirye' });
    const onDeleteConfirm = vi.fn().mockResolvedValue(undefined);
    rerender(
      <DeleteConfirmModal
        inquiry={inquiry}
        isDeleting={false}
        onCancel={onCancel}
        onConfirm={onDeleteConfirm}
      />,
    );
    expect(screen.getByRole('alertdialog')).toHaveTextContent('Amina Nabirye');
    await user.click(screen.getByRole('button', { name: 'Delete Inquiry' }));
    expect(onDeleteConfirm).toHaveBeenCalledTimes(1);
  });
});
