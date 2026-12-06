import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import {
  createMockClient,
  createMockClientActivity,
  createMockInquiry,
  createMockInvoice,
  createMockPayment,
  createMockProject,
} from '@/src/test/factories';
import { formatCurrency } from '@/src/utils/formatters';
import { ClientFormModal } from '../ClientFormModal';
import { ClientProfileView } from '../ClientProfileView';
import { ClientsView } from '../ClientsView';
import { ProjectFormModal } from '../ProjectFormModal';
import { ProjectsView } from '../ProjectsView';

describe('ClientsView & ClientFormModal & ClientProfileView', () => {
  const client1 = createMockClient({
    id: 'cli_1',
    fullName: 'Grace Namukasa',
    businessName: 'Kampala Labs Ltd',
    email: 'grace@kampalalabs.co.ug',
    phone: '+256 700 123456',
    sourceInquiryId: 'inq_1',
  });
  const client2 = createMockClient({
    id: 'cli_2',
    fullName: 'Peter Ssemakula',
    businessName: 'Nile Logistics',
    email: 'peter@nile.co.ug',
    phone: '+256 772 999888',
  });
  const project1 = createMockProject({
    id: 'prj_1',
    clientId: 'cli_1',
    projectName: 'Ops Portal',
    status: 'In Progress',
  });

  it('filters clients by search term and triggers directory actions', async () => {
    const user = userEvent.setup();
    const onAddClient = vi.fn();
    const onEditClient = vi.fn();
    const onSelectClient = vi.fn();
    const onSearchChange = vi.fn();

    const { rerender } = render(
      <ClientsView
        clients={[client1, client2]}
        projects={[project1]}
        isLoading={false}
        error={null}
        searchQuery=""
        onSearchChange={onSearchChange}
        onAddClient={onAddClient}
        onEditClient={onEditClient}
        onSelectClient={onSelectClient}
        onRefresh={vi.fn()}
      />,
    );

    const table = screen.getByRole('table');
    expect(within(table).getByText('Grace Namukasa')).toBeInTheDocument();
    expect(within(table).getByText('1 active')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Add Client' }));
    expect(onAddClient).toHaveBeenCalledTimes(1);

    await user.click(within(table).getByRole('button', { name: 'Edit Grace Namukasa' }));
    expect(onEditClient).toHaveBeenCalledWith(client1);

    await user.click(within(table).getByRole('button', { name: 'Grace Namukasa' }));
    expect(onSelectClient).toHaveBeenCalledWith(client1);

    rerender(
      <ClientsView
        clients={[client1, client2]}
        projects={[project1]}
        isLoading={false}
        error={null}
        searchQuery="Nile"
        onSearchChange={onSearchChange}
        onAddClient={onAddClient}
        onEditClient={onEditClient}
        onSelectClient={onSelectClient}
        onRefresh={vi.fn()}
      />,
    );
    expect(within(screen.getByRole('table')).queryByText('Grace Namukasa')).not.toBeInTheDocument();
    expect(within(screen.getByRole('table')).getByText('Peter Ssemakula')).toBeInTheDocument();
  });

  it('shows loading, error, and empty states in ClientsView', async () => {
    const user = userEvent.setup();
    const onRefresh = vi.fn();
    const onAddClient = vi.fn();

    const { rerender } = render(
      <ClientsView
        clients={[]}
        projects={[]}
        isLoading={true}
        error={null}
        searchQuery=""
        onSearchChange={vi.fn()}
        onAddClient={onAddClient}
        onEditClient={vi.fn()}
        onSelectClient={vi.fn()}
        onRefresh={onRefresh}
      />,
    );
    expect(screen.getByRole('status')).toHaveTextContent(
      'Retrieving client directory from Firestore...',
    );

    rerender(
      <ClientsView
        clients={[]}
        projects={[]}
        isLoading={false}
        error="Clients fetch error"
        searchQuery=""
        onSearchChange={vi.fn()}
        onAddClient={onAddClient}
        onEditClient={vi.fn()}
        onSelectClient={vi.fn()}
        onRefresh={onRefresh}
      />,
    );
    expect(screen.getByRole('alert')).toHaveTextContent('Clients fetch error');
    await user.click(screen.getByRole('button', { name: 'Retry' }));
    expect(onRefresh).toHaveBeenCalledTimes(1);

    await user.click(screen.getByRole('button', { name: 'Add First Client' }));
    expect(onAddClient).toHaveBeenCalledTimes(1);
  });

  it('validates ClientFormModal required fields, edits existing client, and renders serverError', async () => {
    const user = userEvent.setup();
    const onSubmit = vi.fn().mockResolvedValue(undefined);

    const { rerender } = render(
      <ClientFormModal
        isOpen={true}
        editingClient={null}
        isSubmitting={false}
        serverError="Duplicate record conflict"
        onClose={vi.fn()}
        onSubmit={onSubmit}
      />,
    );

    expect(screen.getByRole('alert')).toHaveTextContent('Duplicate record conflict');
    await user.click(screen.getByRole('button', { name: 'Create Client' }));
    expect(screen.getByText('Full name is required.')).toBeInTheDocument();
    expect(screen.getByText('Email address is required.')).toBeInTheDocument();
    expect(onSubmit).not.toHaveBeenCalled();

    await user.type(screen.getByLabelText(/full name/i), 'Jordan Blake');
    await user.type(screen.getByLabelText(/email address/i), 'invalid-email');
    await user.click(screen.getByRole('button', { name: 'Create Client' }));
    expect(
      screen.getByText('Enter a valid email address (maximum 254 characters).'),
    ).toBeInTheDocument();

    await user.clear(screen.getByLabelText(/email address/i));
    await user.type(screen.getByLabelText(/email address/i), 'jordan@northstar.co');
    await user.type(screen.getByLabelText(/business name/i), 'Northstar Ltd');
    await user.click(screen.getByRole('button', { name: 'Create Client' }));

    expect(onSubmit).toHaveBeenCalledWith(
      expect.objectContaining({
        fullName: 'Jordan Blake',
        email: 'jordan@northstar.co',
        businessName: 'Northstar Ltd',
      }),
    );

    rerender(
      <ClientFormModal
        isOpen={true}
        editingClient={createMockClient({
          fullName: 'Edit Target',
          businessName: '—',
          email: 'edit@target.co',
        })}
        isSubmitting={false}
        serverError={null}
        onClose={vi.fn()}
        onSubmit={onSubmit}
      />,
    );
    expect(screen.getByLabelText(/business name/i)).toHaveValue('');
    expect(screen.getByRole('button', { name: 'Save Changes' })).toBeInTheDocument();
  });

  it('renders ClientProfileView projects, invoices balance, source inquiry, and activity history', async () => {
    const user = userEvent.setup();
    const sourceInquiry = createMockInquiry({ id: 'inq_1', name: 'Grace Namukasa' });
    const inv = createMockInvoice({
      id: 'inv_1',
      clientId: 'cli_1',
      invoiceNumber: 'ELV-INV-2026-0010',
      total: 4000000,
    });
    const pay = createMockPayment({ invoiceId: 'inv_1', amount: 1500000 });
    const activity = createMockClientActivity({
      id: 'act_1',
      clientId: 'cli_1',
      projectId: 'prj_1',
      description: 'Reviewed milestone 1',
    });

    const onViewSourceInquiry = vi.fn();
    const onUpdateProjectStatus = vi.fn().mockResolvedValue(undefined);
    const onDeleteActivity = vi.fn();

    render(
      <ClientProfileView
        client={client1}
        projects={[project1]}
        invoices={[inv]}
        payments={[pay]}
        activities={[activity]}
        sourceInquiry={sourceInquiry}
        updatingProjectIds={{}}
        onBack={vi.fn()}
        onEditClient={vi.fn()}
        onCreateProjectForClient={vi.fn()}
        onCreateInvoiceForClient={vi.fn()}
        onLogActivityForClient={vi.fn()}
        onDeleteActivity={onDeleteActivity}
        onSelectProject={vi.fn()}
        onSelectInvoice={vi.fn()}
        onUpdateProjectStatus={onUpdateProjectStatus}
        onViewSourceInquiry={onViewSourceInquiry}
      />,
    );

    expect(screen.getByText('ELV-INV-2026-0010')).toBeInTheDocument();
    expect(
      screen.getByText(`Bal: ${formatCurrency(2500000, 'UGX').replace(/\s+/g, ' ')}`),
    ).toBeInTheDocument();
    expect(screen.getByText('Reviewed milestone 1')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'View Original Inquiry' }));
    expect(onViewSourceInquiry).toHaveBeenCalledWith(sourceInquiry);

    await user.selectOptions(
      screen.getByLabelText('Status for Ops Portal'),
      'Completed',
    );
    expect(onUpdateProjectStatus).toHaveBeenCalledWith('prj_1', 'Completed');

    await user.click(screen.getByRole('button', { name: 'Delete activity entry' }));
    expect(onDeleteActivity).toHaveBeenCalledWith(activity);
  });
});

describe('ProjectsView & ProjectFormModal', () => {
  const client = createMockClient({ id: 'cli_1', fullName: 'Grace Namukasa' });
  const overdueProject = createMockProject({
    id: 'prj_overdue',
    clientId: 'cli_1',
    projectName: 'Legacy CRM Migration',
    status: 'In Progress',
    startDate: '2025-01-01',
    dueDate: '2025-02-01',
  });

  it('filters projects, flags overdue items, and triggers callbacks', async () => {
    const user = userEvent.setup();
    const onStatusFilterChange = vi.fn();
    const onUpdateStatus = vi.fn().mockResolvedValue(undefined);
    const onEditProject = vi.fn();

    render(
      <ProjectsView
        projects={[overdueProject]}
        clients={[client]}
        stats={{ total: 1, pending: 0, inProgress: 1, underReview: 0, completed: 0, active: 1 }}
        isLoading={false}
        error={null}
        searchQuery=""
        onSearchChange={vi.fn()}
        statusFilter="All"
        onStatusFilterChange={onStatusFilterChange}
        updatingIds={{}}
        onCreateProject={vi.fn()}
        onEditProject={onEditProject}
        onSelectProject={vi.fn()}
        onUpdateStatus={onUpdateStatus}
        onSelectClientProfile={vi.fn()}
        onRefresh={vi.fn()}
      />,
    );

    const table = screen.getByRole('table');
    expect(within(table).getByText('Overdue')).toBeInTheDocument();

    await user.click(screen.getByRole('tab', { name: /under review/i }));
    expect(onStatusFilterChange).toHaveBeenCalledWith('Under Review');

    await user.selectOptions(
      within(table).getByLabelText('Status for Legacy CRM Migration'),
      'Completed',
    );
    expect(onUpdateStatus).toHaveBeenCalledWith('prj_overdue', 'Completed');

    await user.click(within(table).getByRole('button', { name: 'Edit Legacy CRM Migration' }));
    expect(onEditProject).toHaveBeenCalledWith(overdueProject);
  });

  it('disables ProjectFormModal submit without clients and validates required fields & date order', async () => {
    const user = userEvent.setup();
    const onSubmit = vi.fn().mockResolvedValue(undefined);

    const { rerender } = render(
      <ProjectFormModal
        isOpen={true}
        clients={[]}
        editingProject={null}
        isSubmitting={false}
        serverError={null}
        onClose={vi.fn()}
        onSubmit={onSubmit}
      />,
    );

    expect(screen.getByText(/Add a client in the Client Directory/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Create Project' })).toBeDisabled();

    rerender(
      <ProjectFormModal
        isOpen={true}
        clients={[client]}
        editingProject={null}
        defaultClientId="cli_1"
        isSubmitting={false}
        serverError={null}
        onClose={vi.fn()}
        onSubmit={onSubmit}
      />,
    );

    await user.click(screen.getByRole('button', { name: 'Create Project' }));
    expect(screen.getByText('Project name is required.')).toBeInTheDocument();
    expect(screen.getByText('Service type is required.')).toBeInTheDocument();
    expect(onSubmit).not.toHaveBeenCalled();

    await user.type(screen.getByLabelText(/project name/i), 'Analytics Portal');
    await user.type(screen.getByLabelText(/service type/i), 'Web Systems');
    await user.type(screen.getByLabelText(/start date/i), '2026-12-10');
    await user.type(screen.getByLabelText(/due date/i), '2026-12-01');
    await user.click(screen.getByRole('button', { name: 'Create Project' }));

    expect(
      screen.getByText('Due date cannot be earlier than the start date.'),
    ).toBeInTheDocument();
    expect(onSubmit).not.toHaveBeenCalled();

    await user.clear(screen.getByLabelText(/due date/i));
    await user.type(screen.getByLabelText(/due date/i), '2026-12-20');
    await user.click(screen.getByRole('button', { name: 'Create Project' }));

    expect(onSubmit).toHaveBeenCalledWith(
      expect.objectContaining({
        clientId: 'cli_1',
        projectName: 'Analytics Portal',
        serviceType: 'Web Systems',
        startDate: '2026-12-10',
        dueDate: '2026-12-20',
      }),
    );
  });
});
