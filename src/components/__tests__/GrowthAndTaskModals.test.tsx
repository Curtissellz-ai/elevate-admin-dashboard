import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import {
  createMockCampaign,
  createMockClient,
  createMockInquiry,
  createMockOpportunity,
  createMockProject,
  createMockService,
} from '@/src/test/factories';
import { FollowUpFormModal } from '../FollowUpFormModal';
import { OpportunityFormModal } from '../OpportunityFormModal';
import { ServiceFormModal } from '../ServiceFormModal';
import { TaskFormModal } from '../TaskFormModal';

describe('OpportunityFormModal', () => {
  const client = createMockClient({ id: 'cli_1', fullName: 'Grace Namukasa' });
  const inquiry = createMockInquiry({ id: 'inq_1', name: 'Sarah Kato' });
  const service = createMockService({ id: 'svc_1', name: 'Web & App Systems' });
  const campaign = createMockCampaign({
    id: 'cmp_1',
    name: 'LinkedIn B2B Sprint',
    channel: 'Social Media',
  });

  it('validates title & negative value, auto-fills campaign channel, shows Lost Reason, and submits', async () => {
    const user = userEvent.setup();
    const onSubmit = vi.fn().mockResolvedValue(undefined);

    render(
      <OpportunityFormModal
        isOpen={true}
        clients={[client]}
        inquiries={[inquiry]}
        services={[service]}
        campaigns={[campaign]}
        editingOpportunity={null}
        isSubmitting={false}
        serverError={null}
        onClose={vi.fn()}
        onSubmit={onSubmit}
      />,
    );

    await user.click(screen.getByRole('button', { name: 'Create Opportunity' }));
    expect(screen.getByText('Opportunity title is required.')).toBeInTheDocument();
    expect(onSubmit).not.toHaveBeenCalled();

    await user.type(screen.getByLabelText(/opportunity title/i), 'Q1 Platform Rollout');
    const valueInput = screen.getByLabelText(/estimated value/i);
    await user.clear(valueInput);
    await user.type(valueInput, '-500');
    await user.click(screen.getByRole('button', { name: 'Create Opportunity' }));
    expect(screen.getByText('Opportunity value must be 0 or greater.')).toBeInTheDocument();

    await user.clear(valueInput);
    await user.type(valueInput, '7500000');
    await user.selectOptions(
      screen.getByLabelText(/attributed marketing campaign/i),
      'cmp_1',
    );
    expect((screen.getByLabelText(/source channel/i) as HTMLSelectElement).value).toBe(
      'Social Media',
    );

    await user.selectOptions(screen.getByLabelText(/pipeline stage/i), 'Lost');
    await user.type(screen.getByLabelText('Lost Reason'), 'Budget deferred to Q3');

    await user.click(screen.getByRole('button', { name: 'Create Opportunity' }));
    expect(onSubmit).toHaveBeenCalledWith(
      expect.objectContaining({
        title: 'Q1 Platform Rollout',
        value: 7500000,
        stage: 'Lost',
        lostReason: 'Budget deferred to Q3',
        campaignId: 'cmp_1',
        sourceChannel: 'Social Media',
      }),
    );
  });

  it('permanently locks inquiry selector when editingOpportunity already has inquiryId', () => {
    const linkedOpp = createMockOpportunity({
      id: 'opp_linked',
      inquiryId: 'inq_1',
    });

    render(
      <OpportunityFormModal
        isOpen={true}
        clients={[client]}
        inquiries={[inquiry]}
        services={[service]}
        campaigns={[]}
        editingOpportunity={linkedOpp}
        isSubmitting={false}
        serverError={null}
        onClose={vi.fn()}
        onSubmit={vi.fn()}
      />,
    );

    expect(screen.getByLabelText(/linked inquiry \(locked\)/i)).toBeDisabled();
    expect(
      screen.getByText('Inquiry association is permanently locked once linked.'),
    ).toBeInTheDocument();
  });
});

describe('ServiceFormModal', () => {
  it('supports custom categories, package creation, multi-line feature parsing, and validation', async () => {
    const user = userEvent.setup();
    const onSubmit = vi.fn().mockResolvedValue(undefined);

    render(
      <ServiceFormModal
        isOpen={true}
        editingService={null}
        isSubmitting={false}
        serverError={null}
        onClose={vi.fn()}
        onSubmit={onSubmit}
      />,
    );

    await user.click(screen.getByRole('button', { name: 'Create Service' }));
    expect(screen.getByText('Service name is required.')).toBeInTheDocument();
    expect(onSubmit).not.toHaveBeenCalled();

    await user.type(screen.getByLabelText(/service name/i), 'Data Warehouse Setup');
    await user.selectOptions(screen.getByLabelText(/category/i), '__custom__');
    await user.type(screen.getByPlaceholderText('Enter category name'), 'Data Engineering');

    await user.type(
      screen.getByPlaceholderText('e.g. Starter / Growth / Enterprise'),
      'Core Tier',
    );
    await user.type(screen.getByPlaceholderText('0'), '6000000');
    await user.type(
      screen.getByPlaceholderText(/Discovery & Strategy Workshop/i),
      '- ETL Pipelines\n* BI Dashboards',
    );

    await user.click(screen.getByRole('button', { name: 'Create Service' }));
    expect(onSubmit).toHaveBeenCalledWith(
      expect.objectContaining({
        name: 'Data Warehouse Setup',
        category: 'Data Engineering',
        packages: [
          expect.objectContaining({
            name: 'Core Tier',
            priceUgx: 6000000,
            features: ['ETL Pipelines', 'BI Dashboards'],
          }),
        ],
      }),
    );
  });

  it('populates custom category when editing a service outside default categories', () => {
    const customService = createMockService({
      name: 'Compliance Audit',
      category: 'Advisory Custom',
    });

    render(
      <ServiceFormModal
        isOpen={true}
        editingService={customService}
        isSubmitting={false}
        serverError={null}
        onClose={vi.fn()}
        onSubmit={vi.fn()}
      />,
    );

    expect(screen.getByPlaceholderText('Enter category name')).toHaveValue(
      'Advisory Custom',
    );
  });
});

describe('FollowUpFormModal & TaskFormModal', () => {
  const client = createMockClient({ id: 'cli_1', fullName: 'Grace Namukasa' });
  const inquiry = createMockInquiry({ id: 'inq_1', name: 'David Okello' });
  const project = createMockProject({
    id: 'prj_1',
    clientId: 'cli_1',
    projectName: 'Client Ops Portal',
  });

  it('toggles FollowUpFormModal between Client and Inquiry modes, auto-fills title, and validates', async () => {
    const user = userEvent.setup();
    const onSubmit = vi.fn().mockResolvedValue(undefined);

    render(
      <FollowUpFormModal
        isOpen={true}
        clients={[client]}
        inquiries={[inquiry]}
        projects={[project]}
        editingFollowUp={null}
        isSubmitting={false}
        serverError={null}
        onClose={vi.fn()}
        onSubmit={onSubmit}
      />,
    );

    await user.click(screen.getByRole('button', { name: 'Schedule Follow-Up' }));
    expect(screen.getByText('Follow-up title is required.')).toBeInTheDocument();
    expect(
      screen.getByText('Link this follow-up to either an inquiry or a client.'),
    ).toBeInTheDocument();
    expect(onSubmit).not.toHaveBeenCalled();

    await user.click(screen.getByRole('button', { name: 'Lead Inquiry' }));
    await user.selectOptions(screen.getByLabelText(/select inquiry/i), 'inq_1');
    expect(screen.getByLabelText(/follow-up title/i)).toHaveValue(
      'Follow up: David Okello',
    );

    await user.click(screen.getByRole('button', { name: 'Schedule Follow-Up' }));
    expect(onSubmit).toHaveBeenCalledWith(
      expect.objectContaining({
        title: 'Follow up: David Okello',
        inquiryId: 'inq_1',
        clientId: null,
        sourceKind: 'inquiry',
      }),
    );
  });

  it('auto-syncs client when selecting a project in TaskFormModal and validates dates', async () => {
    const user = userEvent.setup();
    const onSubmit = vi.fn().mockResolvedValue(undefined);

    render(
      <TaskFormModal
        isOpen={true}
        clients={[client]}
        projects={[project]}
        editingTask={null}
        isSubmitting={false}
        serverError={null}
        onClose={vi.fn()}
        onSubmit={onSubmit}
      />,
    );

    await user.click(screen.getByRole('button', { name: 'Create Task' }));
    expect(screen.getByText('Task title is required.')).toBeInTheDocument();

    await user.type(screen.getByLabelText(/task title/i), 'Deploy staging release');
    await user.selectOptions(screen.getByLabelText(/associated project/i), 'prj_1');
    expect((screen.getByLabelText(/associated client/i) as HTMLSelectElement).value).toBe(
      'cli_1',
    );

    const startInput = screen.getByLabelText(/start date/i);
    const dueInput = screen.getByLabelText(/due date/i);
    await user.clear(startInput);
    await user.type(startInput, '2026-12-15');
    await user.type(dueInput, '2026-12-05');
    await user.click(screen.getByRole('button', { name: 'Create Task' }));
    expect(
      screen.getByText('Due date cannot be earlier than the start date.'),
    ).toBeInTheDocument();

    await user.clear(dueInput);
    await user.type(dueInput, '2026-12-20');
    await user.click(screen.getByRole('button', { name: 'Create Task' }));

    expect(onSubmit).toHaveBeenCalledWith(
      expect.objectContaining({
        title: 'Deploy staging release',
        clientId: 'cli_1',
        projectId: 'prj_1',
        startDate: '2026-12-15',
        dueDate: '2026-12-20',
      }),
    );
  });
});
