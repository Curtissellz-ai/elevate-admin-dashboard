import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import {
  createMockClient,
  createMockInvoice,
  createMockOpportunity,
  createMockQuotation,
  createMockQuotationLineItem,
  createMockService,
  createMockServicePackage,
} from '@/src/test/factories';
import { formatCurrency } from '@/src/utils/formatters';
import { QuotationDetailView } from '../QuotationDetailView';
import { QuotationFormModal } from '../QuotationFormModal';
import { QuotationsView } from '../QuotationsView';

describe('QuotationsView', () => {
  const client = createMockClient({ id: 'cli_1', fullName: 'Grace Namukasa' });
  const draftQuote = createMockQuotation({
    id: 'qt_1',
    quotationNumber: 'ELV-QT-2026-0001',
    clientId: 'cli_1',
    status: 'Sent',
    total: 3500000,
    subtotal: 3500000,
    convertedInvoiceId: null,
  });
  const convertedQuote = createMockQuotation({
    id: 'qt_2',
    quotationNumber: 'ELV-QT-2026-0002',
    clientId: 'cli_1',
    status: 'Accepted',
    total: 4200000,
    subtotal: 4200000,
    convertedInvoiceId: 'inv_qt_qt_2',
  });

  it('filters quotations by search/status and locks Edit/Delete/Status when convertedInvoiceId is set', async () => {
    const user = userEvent.setup();
    const onUpdateStatus = vi.fn().mockResolvedValue(undefined);
    const onEditQuotation = vi.fn();
    const onDeleteQuotation = vi.fn();
    const onSelectQuotation = vi.fn();

    render(
      <QuotationsView
        quotations={[draftQuote, convertedQuote]}
        clients={[client]}
        isLoading={false}
        error={null}
        updatingIds={{}}
        onCreateQuotation={vi.fn()}
        onEditQuotation={onEditQuotation}
        onSelectQuotation={onSelectQuotation}
        onDeleteQuotation={onDeleteQuotation}
        onUpdateStatus={onUpdateStatus}
        onSelectClientProfile={vi.fn()}
        onRefresh={vi.fn()}
      />,
    );

    expect(screen.getByText('Converted to Invoice')).toBeInTheDocument();

    const convertedStatusSelect = screen.getByLabelText('Status for ELV-QT-2026-0002');
    expect(convertedStatusSelect).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Edit ELV-QT-2026-0002' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Delete ELV-QT-2026-0002' })).toBeDisabled();

    // Unconverted quote controls remain interactive
    await user.selectOptions(
      screen.getByLabelText('Status for ELV-QT-2026-0001'),
      'Accepted',
    );
    expect(onUpdateStatus).toHaveBeenCalledWith('qt_1', 'Accepted');

    await user.click(screen.getByRole('button', { name: 'Edit ELV-QT-2026-0001' }));
    expect(onEditQuotation).toHaveBeenCalledWith(draftQuote);

    // Filter by Accepted
    await user.click(screen.getByRole('button', { name: 'Accepted' }));
    expect(screen.queryByText('ELV-QT-2026-0001')).not.toBeInTheDocument();
    expect(screen.getByText('ELV-QT-2026-0002')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'All' }));
    await user.type(screen.getByLabelText('Search quotations'), '0001');
    expect(screen.getByText('ELV-QT-2026-0001')).toBeInTheDocument();
    expect(screen.queryByText('ELV-QT-2026-0002')).not.toBeInTheDocument();
  });

  it('renders loading, error with Retry, and empty states', async () => {
    const user = userEvent.setup();
    const onRefresh = vi.fn();

    const { rerender } = render(
      <QuotationsView
        quotations={[]}
        clients={[]}
        isLoading={true}
        error={null}
        updatingIds={{}}
        onCreateQuotation={vi.fn()}
        onEditQuotation={vi.fn()}
        onSelectQuotation={vi.fn()}
        onDeleteQuotation={vi.fn()}
        onUpdateStatus={vi.fn()}
        onSelectClientProfile={vi.fn()}
        onRefresh={onRefresh}
      />,
    );
    expect(screen.getByText('Loading quotations from Firestore...')).toBeInTheDocument();

    rerender(
      <QuotationsView
        quotations={[]}
        clients={[]}
        isLoading={false}
        error="Permission check failed"
        updatingIds={{}}
        onCreateQuotation={vi.fn()}
        onEditQuotation={vi.fn()}
        onSelectQuotation={vi.fn()}
        onDeleteQuotation={vi.fn()}
        onUpdateStatus={vi.fn()}
        onSelectClientProfile={vi.fn()}
        onRefresh={onRefresh}
      />,
    );
    expect(screen.getByRole('alert')).toHaveTextContent('Permission check failed');
    expect(screen.getByText('No quotations created yet')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Retry' }));
    expect(onRefresh).toHaveBeenCalledTimes(1);
  });
});

describe('QuotationDetailView', () => {
  const client = createMockClient({ id: 'cli_1', fullName: 'Grace Namukasa' });
  const opportunity = createMockOpportunity({ id: 'opp_1', title: 'Portal Build' });

  it('enables conversion only for Accepted non-converted quotations and handles print title update', async () => {
    const user = userEvent.setup();
    const printSpy = vi.spyOn(window, 'print').mockImplementation(() => {});
    const onConvertToInvoice = vi.fn().mockResolvedValue(undefined);
    const onViewInvoice = vi.fn();

    const sentQuote = createMockQuotation({
      id: 'qt_1',
      quotationNumber: 'ELV-QT-2026-0009',
      status: 'Sent',
      convertedInvoiceId: null,
    });

    const { rerender } = render(
      <QuotationDetailView
        quotation={sentQuote}
        client={client}
        opportunity={opportunity}
        convertedInvoice={null}
        isUpdatingStatus={false}
        isConvertingToInvoice={false}
        onBack={vi.fn()}
        onEditQuotation={vi.fn()}
        onDeleteQuotation={vi.fn()}
        onUpdateStatus={vi.fn()}
        onConvertToInvoice={onConvertToInvoice}
        onViewInvoice={onViewInvoice}
        onViewClientProfile={vi.fn()}
      />,
    );

    expect(
      screen.getByRole('button', { name: 'Convert to Draft Invoice' }),
    ).toBeDisabled();

    await user.click(screen.getByRole('button', { name: 'Print / Save PDF' }));
    expect(printSpy).toHaveBeenCalledTimes(1);

    const acceptedQuote = { ...sentQuote, status: 'Accepted' as const };
    rerender(
      <QuotationDetailView
        quotation={acceptedQuote}
        client={client}
        opportunity={opportunity}
        convertedInvoice={null}
        isUpdatingStatus={false}
        isConvertingToInvoice={false}
        onBack={vi.fn()}
        onEditQuotation={vi.fn()}
        onDeleteQuotation={vi.fn()}
        onUpdateStatus={vi.fn()}
        onConvertToInvoice={onConvertToInvoice}
        onViewInvoice={onViewInvoice}
        onViewClientProfile={vi.fn()}
      />,
    );

    const convertBtn = screen.getByRole('button', { name: 'Convert to Draft Invoice' });
    expect(convertBtn).toBeEnabled();
    await user.click(convertBtn);
    expect(onConvertToInvoice).toHaveBeenCalledWith(acceptedQuote);

    const linkedInvoice = createMockInvoice({
      id: 'inv_qt_qt_1',
      invoiceNumber: 'ELV-INV-2026-0022',
    });
    rerender(
      <QuotationDetailView
        quotation={{ ...acceptedQuote, convertedInvoiceId: 'inv_qt_qt_1' }}
        client={client}
        opportunity={opportunity}
        convertedInvoice={linkedInvoice}
        isUpdatingStatus={false}
        isConvertingToInvoice={false}
        onBack={vi.fn()}
        onEditQuotation={vi.fn()}
        onDeleteQuotation={vi.fn()}
        onUpdateStatus={vi.fn()}
        onConvertToInvoice={onConvertToInvoice}
        onViewInvoice={onViewInvoice}
        onViewClientProfile={vi.fn()}
      />,
    );

    expect(screen.getByLabelText('Status for quotation ELV-QT-2026-0009')).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Edit' })).toBeDisabled();
    expect(
      screen.getByRole('button', { name: 'Delete quotation ELV-QT-2026-0009' }),
    ).toBeDisabled();

    await user.click(
      screen.getByRole('button', { name: 'View Invoice ELV-INV-2026-0022' }),
    );
    expect(onViewInvoice).toHaveBeenCalledWith(linkedInvoice);
    printSpy.mockRestore();
  });
});

describe('QuotationFormModal', () => {
  const client = createMockClient({ id: 'cli_1', fullName: 'Grace Namukasa' });
  const service = createMockService({
    id: 'svc_1',
    name: 'CRM Engineering',
    packages: [
      createMockServicePackage({
        id: 'pkg_1',
        name: 'Enterprise Tier',
        priceUgx: 5000000,
        deliveryTimeline: '4 weeks',
      }),
    ],
  });

  it('inserts catalog service packages, applies percentage discount, validates, and submits', async () => {
    const user = userEvent.setup();
    const onSubmit = vi.fn().mockResolvedValue(undefined);

    render(
      <QuotationFormModal
        isOpen={true}
        clients={[client]}
        opportunities={[]}
        services={[service]}
        existingQuotations={[]}
        editingQuotation={null}
        defaultClientId="cli_1"
        isSubmitting={false}
        serverError={null}
        onClose={vi.fn()}
        onSubmit={onSubmit}
      />,
    );

    // Submitting with blank first item fails validation
    await user.click(screen.getByRole('button', { name: 'Create Quotation' }));
    expect(
      screen.getByText(
        /Every line item needs a description/i,
      ),
    ).toBeInTheDocument();
    expect(onSubmit).not.toHaveBeenCalled();

    // Insert service package from catalog (replaces blank first row)
    await user.selectOptions(
      screen.getByLabelText('Insert Service Package from Catalog'),
      'svc_1::pkg_1',
    );
    await user.click(screen.getByRole('button', { name: 'Add Package' }));

    expect(
      screen.getByPlaceholderText('Service or deliverable description'),
    ).toHaveValue('CRM Engineering (4 weeks)');

    // Apply 10% discount -> 5,000,000 - 500,000 = 4,500,000
    await user.selectOptions(screen.getByLabelText('Discount type'), 'percent');
    const discountInput = screen.getByLabelText('Discount value');
    await user.clear(discountInput);
    await user.type(discountInput, '10');

    expect(screen.getByText(formatCurrency(4500000, 'UGX').replace(/\s+/g, ' '))).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Create Quotation' }));
    expect(onSubmit).toHaveBeenCalledWith(
      expect.objectContaining({
        clientId: 'cli_1',
        discountType: 'percent',
        discountValue: 10,
        items: [
          expect.objectContaining({
            serviceId: 'svc_1',
            packageName: 'Enterprise Tier',
            unitPrice: 5000000,
            total: 5000000,
          }),
        ],
      }),
    );
  });

  it('permanently locks editing when editingQuotation has convertedInvoiceId', async () => {
    const user = userEvent.setup();
    const onSubmit = vi.fn().mockResolvedValue(undefined);
    const converted = createMockQuotation({
      id: 'qt_locked',
      quotationNumber: 'ELV-QT-2026-0044',
      status: 'Accepted',
      convertedInvoiceId: 'inv_qt_qt_locked',
      items: [createMockQuotationLineItem()],
    });

    render(
      <QuotationFormModal
        isOpen={true}
        clients={[client]}
        opportunities={[]}
        services={[service]}
        existingQuotations={[converted]}
        editingQuotation={converted}
        isSubmitting={false}
        serverError={null}
        onClose={vi.fn()}
        onSubmit={onSubmit}
      />,
    );

    expect(screen.getByRole('status')).toHaveTextContent('Converted to Invoice:');
    const submitBtn = screen.getByRole('button', {
      name: 'Converted to Invoice (Locked)',
    });
    expect(submitBtn).toBeDisabled();

    await user.click(submitBtn);
    expect(onSubmit).not.toHaveBeenCalled();
  });
});
