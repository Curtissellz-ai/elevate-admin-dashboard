import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import {
  createMockClient,
  createMockInquiry,
  createMockOpportunity,
} from '@/src/test/factories';
import type { LeadIntelligence } from '@/src/types/automation';
import { ConvertInquiryModal } from '../ConvertInquiryModal';
import { InquiriesView } from '../InquiriesView';
import { InquiryDetailModal } from '../InquiryDetailModal';

function makeLeadIntel(
  overrides: Partial<LeadIntelligence> = {},
): LeadIntelligence {
  return {
    inquiryId: 'inq_1',
    category: 'Web & App Systems',
    score: 84,
    priority: 'High',
    scoreReasons: ['Enterprise domain', 'Clear budget scope'],
    isUnanswered: true,
    hoursWaiting: 30,
    isConverted: false,
    linkedClientId: null,
    hasActiveFollowUp: false,
    suggestedAction: 'Call lead within 2 hours and send discovery scope.',
    actionKind: 'followup',
    ...overrides,
  };
}

describe('InquiriesView', () => {
  const inq1 = createMockInquiry({
    id: 'inq_1',
    name: 'Grace Namukasa',
    email: 'grace@kampalalabs.co.ug',
    business: 'Kampala Labs Ltd',
    status: 'Pending',
  });
  const inq2 = createMockInquiry({
    id: 'inq_2',
    name: 'David Okello',
    email: 'david@savannah.ug',
    business: 'Savannah Coffee',
    status: 'Completed',
  });

  const leadIntelMap = new Map<string, LeadIntelligence>([
    [
      'inq_1',
      makeLeadIntel({
        inquiryId: 'inq_1',
        priority: 'High',
        category: 'Web & App Systems',
        isUnanswered: true,
      }),
    ],
    [
      'inq_2',
      makeLeadIntel({
        inquiryId: 'inq_2',
        priority: 'Low',
        score: 35,
        category: 'General Inquiry',
        isUnanswered: false,
        isConverted: true,
        linkedClientId: 'cli_2',
        actionKind: 'view_client',
      }),
    ],
  ]);

  const linkedClient = createMockClient({
    id: 'cli_2',
    fullName: 'David Okello',
    sourceInquiryId: 'inq_2',
  });
  const linkedOpp = createMockOpportunity({
    id: 'opp_2',
    inquiryId: 'inq_2',
    stage: 'Proposal Sent',
  });

  const baseProps = {
    inquiries: [inq1, inq2],
    stats: { total: 2, pending: 1, inProgress: 0, completed: 1 },
    leadIntelMap,
    isLoading: false,
    error: null,
    searchQuery: '',
    onSearchChange: vi.fn(),
    statusFilter: 'All' as const,
    onStatusFilterChange: vi.fn(),
    updatingIds: {},
    linkedClientsByInquiryId: new Map([['inq_2', linkedClient]]),
    opportunitiesByInquiryId: new Map([['inq_2', linkedOpp]]),
    canExport: true,
    onExportCsv: vi.fn(),
    onUpdateStatus: vi.fn().mockResolvedValue(undefined),
    onRequestDelete: vi.fn(),
    onRequestConvertToClient: vi.fn(),
    onAddToPipeline: vi.fn(),
    onViewOpportunity: vi.fn(),
    onScheduleFollowUp: vi.fn(),
    onViewClient: vi.fn(),
    onSelectInquiry: vi.fn(),
    onRefresh: vi.fn(),
  };

  it('renders inquiries, KPI counts, filters by category/priority/SLA, and exports filtered CSV', async () => {
    const user = userEvent.setup();
    const onExportCsv = vi.fn();

    render(<InquiriesView {...baseProps} onExportCsv={onExportCsv} />);

    const table = screen.getByRole('table');
    expect(within(table).getByText('Grace Namukasa')).toBeInTheDocument();
    expect(within(table).getByText('David Okello')).toBeInTheDocument();

    await user.click(
      screen.getByRole('button', { name: /unanswered inquiries \(sla alert\)/i }),
    );

    expect(within(table).getByText('Grace Namukasa')).toBeInTheDocument();
    expect(within(table).queryByText('David Okello')).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Export CSV' }));
    expect(onExportCsv).toHaveBeenCalledWith([inq1]);

    // Toggle unanswered off and test category select
    await user.click(
      screen.getByRole('button', { name: /unanswered inquiries \(sla alert\)/i }),
    );
    await user.selectOptions(
      screen.getByLabelText('Filter inquiries by lead category'),
      'General Inquiry',
    );
    expect(within(table).queryByText('Grace Namukasa')).not.toBeInTheDocument();
    expect(within(table).getByText('David Okello')).toBeInTheDocument();
  });

  it('handles search input, status tab switching, inline status updates, and row actions', async () => {
    const user = userEvent.setup();
    const onSearchChange = vi.fn();
    const onStatusFilterChange = vi.fn();
    const onUpdateStatus = vi.fn().mockResolvedValue(undefined);
    const onRequestConvertToClient = vi.fn();
    const onAddToPipeline = vi.fn();
    const onScheduleFollowUp = vi.fn();
    const onSelectInquiry = vi.fn();
    const onRequestDelete = vi.fn();
    const onViewClient = vi.fn();
    const onViewOpportunity = vi.fn();

    render(
      <InquiriesView
        {...baseProps}
        onSearchChange={onSearchChange}
        onStatusFilterChange={onStatusFilterChange}
        onUpdateStatus={onUpdateStatus}
        onRequestConvertToClient={onRequestConvertToClient}
        onAddToPipeline={onAddToPipeline}
        onScheduleFollowUp={onScheduleFollowUp}
        onSelectInquiry={onSelectInquiry}
        onRequestDelete={onRequestDelete}
        onViewClient={onViewClient}
        onViewOpportunity={onViewOpportunity}
      />,
    );

    await user.type(screen.getByLabelText('Search inquiries'), 'Grace');
    expect(onSearchChange).toHaveBeenCalled();

    await user.click(screen.getByRole('tab', { name: /pending/i }));
    expect(onStatusFilterChange).toHaveBeenCalledWith('Pending');

    const table = screen.getByRole('table');
    await user.selectOptions(
      within(table).getByLabelText('Status for Grace Namukasa'),
      'In Progress',
    );
    expect(onUpdateStatus).toHaveBeenCalledWith('inq_1', 'In Progress');

    await user.click(
      within(table).getByRole('button', { name: 'Schedule follow-up for Grace Namukasa' }),
    );
    expect(onScheduleFollowUp).toHaveBeenCalledWith(inq1);

    await user.click(
      within(table).getByRole('button', { name: 'Add Grace Namukasa to sales pipeline' }),
    );
    expect(onAddToPipeline).toHaveBeenCalledWith(inq1);

    await user.click(
      within(table).getByRole('button', { name: 'Convert Grace Namukasa to client' }),
    );
    expect(onRequestConvertToClient).toHaveBeenCalledWith(inq1);

    await user.click(
      within(table).getByRole('button', { name: 'View details for Grace Namukasa' }),
    );
    expect(onSelectInquiry).toHaveBeenCalledWith(inq1);

    await user.click(
      within(table).getByRole('button', { name: 'Delete inquiry from Grace Namukasa' }),
    );
    expect(onRequestDelete).toHaveBeenCalledWith(inq1);

    await user.click(
      within(table).getByRole('button', { name: 'View converted client David Okello' }),
    );
    expect(onViewClient).toHaveBeenCalledWith(linkedClient);

    await user.click(
      within(table).getByRole('button', { name: 'View pipeline opportunity for David Okello' }),
    );
    expect(onViewOpportunity).toHaveBeenCalledWith(linkedOpp);
  });

  it('renders loading, error with Retry, and clearable empty states', async () => {
    const user = userEvent.setup();
    const onRefresh = vi.fn();
    const onSearchChange = vi.fn();
    const onStatusFilterChange = vi.fn();

    const { rerender } = render(
      <InquiriesView {...baseProps} isLoading={true} onRefresh={onRefresh} />,
    );
    expect(screen.getByRole('status')).toHaveTextContent(
      'Retrieving client inquiries from Firestore...',
    );

    rerender(
      <InquiriesView
        {...baseProps}
        inquiries={[]}
        stats={{ total: 0, pending: 0, inProgress: 0, completed: 0 }}
        error="Firestore permission denied"
        onRefresh={onRefresh}
      />,
    );
    expect(screen.getByRole('alert')).toHaveTextContent('Firestore permission denied');
    await user.click(screen.getByRole('button', { name: 'Retry' }));
    expect(onRefresh).toHaveBeenCalledTimes(1);
    expect(screen.getByText('No inquiries in Firestore')).toBeInTheDocument();

    rerender(
      <InquiriesView
        {...baseProps}
        searchQuery="nonexistent"
        onSearchChange={onSearchChange}
        onStatusFilterChange={onStatusFilterChange}
      />,
    );
    expect(screen.getByText('No matching inquiries found')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Clear Search & Filters' }));
    expect(onSearchChange).toHaveBeenCalledWith('');
    expect(onStatusFilterChange).toHaveBeenCalledWith('All');
  });
});

describe('InquiryDetailModal & ConvertInquiryModal', () => {
  it('displays lead intelligence score reasons and executes inquiry detail callbacks', async () => {
    const user = userEvent.setup();
    const inquiry = createMockInquiry({ id: 'inq_10', name: 'Sarah Kato' });
    const onUpdateStatus = vi.fn().mockResolvedValue(undefined);
    const onAddToPipeline = vi.fn();
    const onScheduleFollowUp = vi.fn();
    const onRequestConvertToClient = vi.fn();

    render(
      <InquiryDetailModal
        inquiry={inquiry}
        intelligence={makeLeadIntel({ inquiryId: 'inq_10' })}
        linkedClient={null}
        linkedOpportunity={null}
        isUpdating={false}
        onClose={vi.fn()}
        onUpdateStatus={onUpdateStatus}
        onRequestDelete={vi.fn()}
        onRequestConvertToClient={onRequestConvertToClient}
        onAddToPipeline={onAddToPipeline}
        onViewOpportunity={vi.fn()}
        onScheduleFollowUp={onScheduleFollowUp}
        onViewClient={vi.fn()}
      />,
    );

    expect(screen.getByText('High Priority · 84/100')).toBeInTheDocument();
    expect(screen.getByText(/Enterprise domain · Clear budget scope/)).toBeInTheDocument();

    await user.selectOptions(
      screen.getByLabelText('Update status for Sarah Kato'),
      'Completed',
    );
    expect(onUpdateStatus).toHaveBeenCalledWith('inq_10', 'Completed');

    await user.click(screen.getByRole('button', { name: 'Add to Pipeline' }));
    expect(onAddToPipeline).toHaveBeenCalledWith(inquiry);

    await user.click(screen.getByRole('button', { name: 'Schedule Follow-Up' }));
    expect(onScheduleFollowUp).toHaveBeenCalledWith(inquiry);

    await user.click(screen.getByRole('button', { name: 'Convert to Client' }));
    expect(onRequestConvertToClient).toHaveBeenCalledWith(inquiry);
  });

  it('guards ConvertInquiryModal against duplicate conversion and missing email', async () => {
    const user = userEvent.setup();
    const inquiry = createMockInquiry({ id: 'inq_20', email: 'grace@kampalalabs.co.ug' });
    const duplicateEmailClient = createMockClient({
      id: 'cli_dup',
      fullName: 'Existing Match',
      email: 'grace@kampalalabs.co.ug',
    });
    const onConfirm = vi.fn().mockResolvedValue(undefined);
    const onViewExistingClient = vi.fn();

    const { rerender } = render(
      <ConvertInquiryModal
        inquiry={inquiry}
        existingLinkedClient={null}
        existingEmailMatch={duplicateEmailClient}
        isConverting={false}
        onCancel={vi.fn()}
        onConfirm={onConfirm}
        onViewExistingClient={onViewExistingClient}
      />,
    );

    expect(screen.getByText(/already uses/i)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /confirm & create client/i }));
    expect(onConfirm).toHaveBeenCalledTimes(1);

    rerender(
      <ConvertInquiryModal
        inquiry={createMockInquiry({ id: 'inq_no_email', email: '' })}
        existingLinkedClient={null}
        existingEmailMatch={null}
        isConverting={false}
        onCancel={vi.fn()}
        onConfirm={onConfirm}
        onViewExistingClient={onViewExistingClient}
      />,
    );
    expect(screen.getByRole('button', { name: /confirm & create client/i })).toBeDisabled();

    rerender(
      <ConvertInquiryModal
        inquiry={inquiry}
        existingLinkedClient={duplicateEmailClient}
        existingEmailMatch={null}
        isConverting={false}
        onCancel={vi.fn()}
        onConfirm={onConfirm}
        onViewExistingClient={onViewExistingClient}
      />,
    );
    expect(screen.getByText('Inquiry Already Converted')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'View Client Profile' }));
    expect(onViewExistingClient).toHaveBeenCalledWith(duplicateEmailClient);
  });
});
