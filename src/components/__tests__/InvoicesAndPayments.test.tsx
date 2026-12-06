import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import {
  createMockClient,
  createMockInvoice,
  createMockInvoiceLineItem,
  createMockPayment,
  createMockProject,
} from '@/src/test/factories';
import { formatCurrency } from '@/src/utils/formatters';
import { InvoiceDetailView } from '../InvoiceDetailView';
import { InvoiceFormModal } from '../InvoiceFormModal';
import { InvoicesView } from '../InvoicesView';
import { PaymentFormModal } from '../PaymentFormModal';

describe('InvoicesView', () => {
  const client = createMockClient({ id: 'cli_1', fullName: 'Grace Namukasa' });
  const project = createMockProject({ id: 'prj_1', clientId: 'cli_1', projectName: 'CRM Suite' });
  const overdueInvoice = createMockInvoice({
    id: 'inv_1',
    invoiceNumber: 'ELV-INV-2026-0001',
    clientId: 'cli_1',
    projectId: 'prj_1',
    status: 'Sent',
    issueDate: '2025-01-01',
    dueDate: '2025-01-15',
    total: 3000000,
    subtotal: 3000000,
  });
  const cancelledInvoice = createMockInvoice({
    id: 'inv_2',
    invoiceNumber: 'ELV-INV-2026-0002',
    clientId: 'cli_1',
    status: 'Cancelled',
    total: 5000000,
    subtotal: 5000000,
  });
  const payment = createMockPayment({
    id: 'pay_1',
    invoiceId: 'inv_1',
    amount: 1000000,
  });

  it('computes active financial summary excluding Cancelled totals and supports overdue follow-ups', async () => {
    const user = userEvent.setup();
    const onScheduleOverdueFollowUp = vi.fn().mockResolvedValue(undefined);
    const onStatusFilterChange = vi.fn();

    render(
      <InvoicesView
        invoices={[overdueInvoice, cancelledInvoice]}
        payments={[payment]}
        clients={[client]}
        projects={[project]}
        isLoading={false}
        error={null}
        searchQuery=""
        onSearchChange={vi.fn()}
        statusFilter="All"
        onStatusFilterChange={onStatusFilterChange}
        updatingIds={{}}
        onCreateInvoice={vi.fn()}
        onEditInvoice={vi.fn()}
        onSelectInvoice={vi.fn()}
        onDeleteInvoice={vi.fn()}
        onUpdateStatus={vi.fn().mockResolvedValue(undefined)}
        onScheduleOverdueFollowUp={onScheduleOverdueFollowUp}
        onSelectClientProfile={vi.fn()}
        onRefresh={vi.fn()}
      />,
    );

    expect(
      within(screen.getByText('Total Invoiced').parentElement!).getByText(
        formatCurrency(3000000, 'UGX').replace(/\s+/g, ' '),
      ),
    ).toBeInTheDocument();
    expect(
      within(screen.getByText('Recorded Payments').parentElement!).getByText(
        formatCurrency(1000000, 'UGX').replace(/\s+/g, ' '),
      ),
    ).toBeInTheDocument();
    expect(
      within(screen.getByText('Outstanding Balance').parentElement!).getByText(
        formatCurrency(2000000, 'UGX').replace(/\s+/g, ' '),
      ),
    ).toBeInTheDocument();

    const table = screen.getByRole('table');
    await user.click(
      within(table).getByRole('button', {
        name: 'Create overdue follow-up for ELV-INV-2026-0001',
      }),
    );
    expect(onScheduleOverdueFollowUp).toHaveBeenCalledWith(overdueInvoice, client);

    await user.click(screen.getByRole('tab', { name: /^paid/i }));
    expect(onStatusFilterChange).toHaveBeenCalledWith('Paid');
  });

  it('renders loading, error with Retry, and empty states', async () => {
    const user = userEvent.setup();
    const onRefresh = vi.fn();
    const onCreateInvoice = vi.fn();

    const { rerender } = render(
      <InvoicesView
        invoices={[]}
        payments={[]}
        clients={[client]}
        projects={[]}
        isLoading={true}
        error={null}
        searchQuery=""
        onSearchChange={vi.fn()}
        statusFilter="All"
        onStatusFilterChange={vi.fn()}
        updatingIds={{}}
        onCreateInvoice={onCreateInvoice}
        onEditInvoice={vi.fn()}
        onSelectInvoice={vi.fn()}
        onDeleteInvoice={vi.fn()}
        onUpdateStatus={vi.fn()}
        onScheduleOverdueFollowUp={vi.fn()}
        onSelectClientProfile={vi.fn()}
        onRefresh={onRefresh}
      />,
    );
    expect(screen.getByRole('status')).toHaveTextContent(
      'Retrieving invoices and payment ledger from Firestore...',
    );

    rerender(
      <InvoicesView
        invoices={[]}
        payments={[]}
        clients={[client]}
        projects={[]}
        isLoading={false}
        error="Invoices sync error"
        searchQuery=""
        onSearchChange={vi.fn()}
        statusFilter="All"
        onStatusFilterChange={vi.fn()}
        updatingIds={{}}
        onCreateInvoice={onCreateInvoice}
        onEditInvoice={vi.fn()}
        onSelectInvoice={vi.fn()}
        onDeleteInvoice={vi.fn()}
        onUpdateStatus={vi.fn()}
        onScheduleOverdueFollowUp={vi.fn()}
        onSelectClientProfile={vi.fn()}
        onRefresh={onRefresh}
      />,
    );
    expect(screen.getByRole('alert')).toHaveTextContent('Invoices sync error');
    await user.click(screen.getByRole('button', { name: 'Retry' }));
    expect(onRefresh).toHaveBeenCalledTimes(1);
    await user.click(screen.getByRole('button', { name: 'Create First Invoice' }));
    expect(onCreateInvoice).toHaveBeenCalledTimes(1);
  });
});

describe('InvoiceFormModal', () => {
  const client1 = createMockClient({ id: 'cli_1', fullName: 'Grace Namukasa' });
  const client2 = createMockClient({ id: 'cli_2', fullName: 'Peter Ssemakula' });
  const project1 = createMockProject({ id: 'prj_1', clientId: 'cli_1', projectName: 'Portal A' });
  const project2 = createMockProject({ id: 'prj_2', clientId: 'cli_2', projectName: 'Portal B' });

  it('resets incompatible project on client change, manages line items, validates, and submits', async () => {
    const user = userEvent.setup();
    const onSubmit = vi.fn().mockResolvedValue(undefined);
    const existing = [
      createMockInvoice({
        id: 'inv_existing',
        invoiceNumber: `ELV-INV-${new Date().getFullYear()}-0001`,
      }),
    ];

    render(
      <InvoiceFormModal
        isOpen={true}
        clients={[client1, client2]}
        projects={[project1, project2]}
        existingInvoices={existing}
        editingInvoice={null}
        defaultClientId="cli_1"
        defaultProjectId="prj_1"
        isSubmitting={false}
        serverError={null}
        onClose={vi.fn()}
        onSubmit={onSubmit}
      />,
    );

    const projectSelect = screen.getByLabelText(/associated project/i) as HTMLSelectElement;
    expect(projectSelect.value).toBe('prj_1');

    await user.selectOptions(screen.getByLabelText(/bill to client/i), 'cli_2');
    expect(projectSelect.value).toBe('');
    expect(screen.getByRole('option', { name: 'Portal B' })).toBeInTheDocument();

    // Validation fails when description is empty
    await user.click(screen.getByRole('button', { name: 'Create Invoice' }));
    expect(
      screen.getByText(
        'Every line item needs a description, quantity greater than 0, and non-negative unit price.',
      ),
    ).toBeInTheDocument();
    expect(onSubmit).not.toHaveBeenCalled();

    // Duplicate invoice number check
    const invNumInput = screen.getByLabelText(/invoice number/i);
    await user.clear(invNumInput);
    await user.type(invNumInput, existing[0].invoiceNumber);
    await user.type(screen.getByLabelText('Description'), 'Architecture Setup');
    await user.clear(screen.getByLabelText(/unit price/i));
    await user.type(screen.getByLabelText(/unit price/i), '500000');

    await user.click(screen.getByRole('button', { name: 'Create Invoice' }));
    expect(screen.getByText('This invoice number is already in use.')).toBeInTheDocument();

    await user.clear(invNumInput);
    await user.type(invNumInput, 'ELV-INV-2026-0099');
    await user.click(screen.getByRole('button', { name: 'Add Line Item' }));

    const descInputs = screen.getAllByLabelText('Description');
    expect(descInputs).toHaveLength(2);
    await user.click(screen.getByRole('button', { name: 'Remove line item 2' }));
    expect(screen.getAllByLabelText('Description')).toHaveLength(1);

    await user.click(screen.getByRole('button', { name: 'Create Invoice' }));
    expect(onSubmit).toHaveBeenCalledWith(
      expect.objectContaining({
        invoiceNumber: 'ELV-INV-2026-0099',
        clientId: 'cli_2',
        items: [
          expect.objectContaining({
            description: 'Architecture Setup',
            quantity: 1,
            unitPrice: 500000,
            total: 500000,
          }),
        ],
      }),
    );
  });
});

describe('InvoiceDetailView & PaymentFormModal', () => {
  const client = createMockClient({ id: 'cli_1', fullName: 'Grace Namukasa' });
  const invoice = createMockInvoice({
    id: 'inv_1',
    invoiceNumber: 'ELV-INV-2026-0005',
    clientId: 'cli_1',
    status: 'Sent',
    issueDate: '2025-01-01',
    dueDate: '2025-01-10',
    items: [createMockInvoiceLineItem({ total: 2000000, unitPrice: 2000000 })],
    subtotal: 2000000,
    total: 2000000,
  });
  const payment = createMockPayment({
    id: 'pay_1',
    invoiceId: 'inv_1',
    amount: 500000,
  });

  it('triggers print, overdue actions, payment callbacks, and disables Record Payment when balance is 0', async () => {
    const user = userEvent.setup();
    const printSpy = vi.spyOn(window, 'print').mockImplementation(() => {});
    const onRecordPayment = vi.fn();
    const onScheduleOverdueFollowUp = vi.fn().mockResolvedValue(undefined);

    const { rerender } = render(
      <InvoiceDetailView
        invoice={invoice}
        client={client}
        project={null}
        payments={[payment]}
        isUpdatingStatus={false}
        onBack={vi.fn()}
        onEditInvoice={vi.fn()}
        onDeleteInvoice={vi.fn()}
        onUpdateStatus={vi.fn().mockResolvedValue(undefined)}
        onRecordPayment={onRecordPayment}
        onEditPayment={vi.fn()}
        onDeletePayment={vi.fn()}
        onScheduleOverdueFollowUp={onScheduleOverdueFollowUp}
        onLogOverdueActivity={vi.fn()}
        onViewClientProfile={vi.fn()}
      />,
    );

    expect(screen.getByText(formatCurrency(1500000, 'UGX').replace(/\s+/g, ' '))).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Print Invoice' }));
    expect(printSpy).toHaveBeenCalledTimes(1);

    await user.click(screen.getByRole('button', { name: 'Schedule Follow-Up' }));
    expect(onScheduleOverdueFollowUp).toHaveBeenCalledWith(invoice, client);

    await user.click(screen.getByRole('button', { name: 'Record Payment' }));
    expect(onRecordPayment).toHaveBeenCalledTimes(1);

    rerender(
      <InvoiceDetailView
        invoice={invoice}
        client={client}
        project={null}
        payments={[createMockPayment({ id: 'pay_full', invoiceId: 'inv_1', amount: 2000000 })]}
        isUpdatingStatus={false}
        onBack={vi.fn()}
        onEditInvoice={vi.fn()}
        onDeleteInvoice={vi.fn()}
        onUpdateStatus={vi.fn().mockResolvedValue(undefined)}
        onRecordPayment={onRecordPayment}
        onEditPayment={vi.fn()}
        onDeletePayment={vi.fn()}
        onScheduleOverdueFollowUp={onScheduleOverdueFollowUp}
        onLogOverdueActivity={vi.fn()}
        onViewClientProfile={vi.fn()}
      />,
    );
    expect(screen.getByRole('button', { name: 'Record Payment' })).toBeDisabled();
    printSpy.mockRestore();
  });

  it('rejects overpayment on new payment and honors allowCorrectionOverride on payment edit', async () => {
    const user = userEvent.setup();
    const onSubmit = vi.fn().mockResolvedValue(undefined);

    const { rerender } = render(
      <PaymentFormModal
        isOpen={true}
        invoice={invoice}
        existingPayments={[payment]}
        editingPayment={null}
        isSubmitting={false}
        serverError={null}
        onClose={vi.fn()}
        onSubmit={onSubmit}
      />,
    );

    const amountInput = screen.getByLabelText(/amount received/i) as HTMLInputElement;
    expect(amountInput.value).toBe('1500000');

    await user.clear(amountInput);
    await user.type(amountInput, '1800000');
    await user.click(screen.getByRole('button', { name: 'Record Payment' }));
    expect(
      screen.getByText(/Payment amount cannot exceed the remaining balance/i),
    ).toBeInTheDocument();
    expect(onSubmit).not.toHaveBeenCalled();

    rerender(
      <PaymentFormModal
        isOpen={true}
        invoice={invoice}
        existingPayments={[payment]}
        editingPayment={payment}
        isSubmitting={false}
        serverError={null}
        onClose={vi.fn()}
        onSubmit={onSubmit}
      />,
    );

    const editAmountInput = screen.getByLabelText(/amount received/i);
    await user.clear(editAmountInput);
    await user.type(editAmountInput, '2500000');
    await user.click(screen.getByRole('checkbox'));
    await user.click(screen.getByRole('button', { name: 'Save Payment Correction' }));

    expect(onSubmit).toHaveBeenCalledWith(
      expect.objectContaining({ amount: 2500000, invoiceId: 'inv_1' }),
      true,
    );
  });
});
