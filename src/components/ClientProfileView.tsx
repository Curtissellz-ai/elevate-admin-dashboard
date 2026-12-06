import {
  AlertCircle,
  ArrowLeft,
  Building2,
  Calendar,
  Edit3,
  FilePlus2,
  FolderPlus,
  Inbox,
  Mail,
  Phone,
  Plus,
  Trash2,
} from 'lucide-react';
import { motion } from 'motion/react';
import { computeOutstandingBalance } from '../services/invoices';
import type { ClientActivity } from '../types/activity';
import type { Client } from '../types/client';
import type { Inquiry } from '../types/inquiry';
import type { Invoice, PaymentRecord } from '../types/invoice';
import type { Project, ProjectStatus } from '../types/project';
import {
  formatCalendarDate,
  formatCurrency,
  formatInquiryDateTime,
  isProjectOverdue,
} from '../utils/formatters';
import { ActivityTypeBadge } from './ActivityHistoryView';
import { InvoiceStatusLabel } from './InvoiceStatusControl';
import { ProjectStatusSelector } from './ProjectStatusControl';

interface ClientProfileViewProps {
  client: Client;
  projects: Project[];
  invoices: Invoice[];
  payments: PaymentRecord[];
  activities: ClientActivity[];
  sourceInquiry: Inquiry | null;
  updatingProjectIds: Record<string, boolean>;
  onBack: () => void;
  onEditClient: (client: Client) => void;
  onCreateProjectForClient: (clientId: string) => void;
  onCreateInvoiceForClient: (clientId: string) => void;
  onLogActivityForClient: (clientId: string) => void;
  onDeleteActivity: (activity: ClientActivity) => void;
  onSelectProject: (project: Project) => void;
  onSelectInvoice: (invoice: Invoice) => void;
  onUpdateProjectStatus: (projectId: string, status: ProjectStatus) => Promise<void>;
  onViewSourceInquiry: (inquiry: Inquiry) => void;
}

export function ClientProfileView({
  client,
  projects,
  invoices,
  payments,
  activities,
  sourceInquiry,
  updatingProjectIds,
  onBack,
  onEditClient,
  onCreateProjectForClient,
  onCreateInvoiceForClient,
  onLogActivityForClient,
  onDeleteActivity,
  onSelectProject,
  onSelectInvoice,
  onUpdateProjectStatus,
  onViewSourceInquiry,
}: ClientProfileViewProps) {
  const projectMap = new Map(projects.map((p) => [p.id, p]));

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
      className="space-y-6"
    >
      {/* Navigation & Actions Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-400 transition-colors hover:text-violet-300"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Back to Client Directory</span>
          </button>
          <h1 className="mt-2 text-2xl font-bold tracking-tight text-slate-50">
            {client.fullName}
          </h1>
          <p className="mt-0.5 text-sm text-slate-400">
            {client.businessName || 'No business name provided'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => onEditClient(client)}
            className="inline-flex h-10 items-center gap-2 rounded-xl border border-slate-800 bg-[#0D1120] px-4 text-xs font-medium text-slate-200 transition-colors hover:border-violet-500/40 hover:text-white whitespace-nowrap shrink-0"
          >
            <Edit3 className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
            <span>Edit Client</span>
          </button>
          <button
            type="button"
            onClick={() => onCreateInvoiceForClient(client.id)}
            className="inline-flex h-10 items-center gap-2 rounded-xl border border-slate-800 bg-[#0D1120] px-4 text-xs font-medium text-slate-200 transition-colors hover:border-violet-500/40 hover:text-white whitespace-nowrap shrink-0"
          >
            <FilePlus2 className="h-3.5 w-3.5 text-violet-400" aria-hidden="true" />
            <span>New Invoice</span>
          </button>
          <button
            type="button"
            onClick={() => onCreateProjectForClient(client.id)}
            className="inline-flex h-10 items-center gap-2 rounded-xl bg-gradient-to-r from-violet-600 to-purple-600 px-4 text-xs font-semibold text-white shadow-md shadow-violet-950/40 transition-all hover:from-violet-500 hover:to-purple-500 whitespace-nowrap shrink-0"
          >
            <FolderPlus className="h-3.5 w-3.5" aria-hidden="true" />
            <span>New Project</span>
          </button>
        </div>
      </div>

      {/* Contact, Business Info & Notes */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <section
          aria-label="Client contact and business details"
          className="rounded-2xl border border-slate-800/80 bg-[#0D1120] p-6 lg:col-span-2"
        >
          <h2 className="text-sm font-semibold text-slate-100">
            Contact &amp; Business Information
          </h2>

          <dl className="mt-5 grid grid-cols-1 gap-5 sm:grid-cols-2">
            <div>
              <dt className="flex items-center gap-1.5 text-xs font-medium text-slate-400">
                <Mail className="h-3.5 w-3.5 text-slate-500" aria-hidden="true" />
                <span>Email Address</span>
              </dt>
              <dd className="mt-1 text-sm text-slate-100 break-all">
                {client.email ? (
                  <a
                    href={`mailto:${client.email}`}
                    className="text-violet-300 hover:underline"
                  >
                    {client.email}
                  </a>
                ) : (
                  'Not provided'
                )}
              </dd>
            </div>

            <div>
              <dt className="flex items-center gap-1.5 text-xs font-medium text-slate-400">
                <Phone className="h-3.5 w-3.5 text-slate-500" aria-hidden="true" />
                <span>Phone Number</span>
              </dt>
              <dd className="mt-1 text-sm text-slate-100">
                {client.phone ? (
                  <a
                    href={`tel:${client.phone}`}
                    className="text-slate-200 hover:text-violet-300"
                  >
                    {client.phone}
                  </a>
                ) : (
                  <span className="text-slate-500">Not provided</span>
                )}
              </dd>
            </div>

            <div>
              <dt className="flex items-center gap-1.5 text-xs font-medium text-slate-400">
                <Building2 className="h-3.5 w-3.5 text-slate-500" aria-hidden="true" />
                <span>Business Name</span>
              </dt>
              <dd className="mt-1 text-sm text-slate-100">
                {client.businessName || <span className="text-slate-500">Not provided</span>}
              </dd>
            </div>

            <div>
              <dt className="flex items-center gap-1.5 text-xs font-medium text-slate-400">
                <Calendar className="h-3.5 w-3.5 text-slate-500" aria-hidden="true" />
                <span>Client Since</span>
              </dt>
              <dd className="mt-1 font-mono text-xs text-slate-300 tabular-nums">
                {formatInquiryDateTime(client.createdAt)}
              </dd>
            </div>
          </dl>

          {client.sourceInquiryId && (
            <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-slate-800/80 pt-4 text-xs">
              <div className="flex items-center gap-2 text-slate-400">
                <Inbox className="h-3.5 w-3.5 text-violet-400" aria-hidden="true" />
                <span>
                  Converted from inquiry{' '}
                  <span className="font-mono text-slate-300">{client.sourceInquiryId}</span>
                </span>
              </div>
              {sourceInquiry && (
                <button
                  type="button"
                  onClick={() => onViewSourceInquiry(sourceInquiry)}
                  className="font-medium text-violet-400 hover:text-violet-300"
                >
                  View Original Inquiry
                </button>
              )}
            </div>
          )}
        </section>

        <section
          aria-label="Client notes"
          className="rounded-2xl border border-slate-800/80 bg-[#0D1120] p-6"
        >
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-slate-100">Internal Notes</h2>
            <button
              type="button"
              onClick={() => onEditClient(client)}
              className="text-xs font-medium text-violet-400 hover:text-violet-300"
            >
              Edit
            </button>
          </div>
          <p className="mt-3 whitespace-pre-wrap text-sm leading-relaxed text-slate-300">
            {client.notes ? client.notes : 'No notes recorded for this client yet.'}
          </p>
        </section>
      </div>

      {/* Associated Projects & Project History */}
      <section
        aria-label="Associated client projects"
        className="rounded-2xl border border-slate-800/80 bg-[#0D1120] overflow-hidden"
      >
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800/80 px-6 py-4">
          <div>
            <h2 className="text-base font-semibold text-slate-100">
              Associated Projects
            </h2>
            <p className="mt-0.5 text-xs text-slate-400 tabular-nums">
              {projects.length} project{projects.length === 1 ? '' : 's'} assigned to{' '}
              {client.fullName}
            </p>
          </div>
          <button
            type="button"
            onClick={() => onCreateProjectForClient(client.id)}
            className="text-xs font-medium text-violet-400 hover:text-violet-300"
          >
            + Assign Project
          </button>
        </div>

        {projects.length === 0 ? (
          <div className="px-6 py-12 text-center">
            <p className="text-sm font-medium text-slate-200">
              No projects assigned yet
            </p>
            <p className="mt-1 text-xs text-slate-500">
              Create a project for {client.fullName} to track milestones and deadlines.
            </p>
            <button
              type="button"
              onClick={() => onCreateProjectForClient(client.id)}
              className="mt-4 inline-flex h-9 items-center gap-2 rounded-xl border border-violet-500/35 bg-violet-600/15 px-4 text-xs font-medium text-violet-100 hover:bg-violet-600/25"
            >
              <FolderPlus className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Create First Project</span>
            </button>
          </div>
        ) : (
          <div className="divide-y divide-slate-800/70">
            {projects.map((project) => {
              const overdue = isProjectOverdue(project.dueDate, project.status);
              return (
                <div
                  key={project.id}
                  className="flex flex-col gap-4 px-6 py-4 transition-colors hover:bg-slate-800/20 lg:flex-row lg:items-center lg:justify-between"
                >
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2.5">
                      <button
                        type="button"
                        onClick={() => onSelectProject(project)}
                        className="text-sm font-semibold text-slate-100 hover:text-violet-300 text-left"
                      >
                        {project.projectName}
                      </button>
                      <span className="text-xs text-slate-500" aria-hidden="true">
                        ·
                      </span>
                      <span className="text-xs text-slate-400">{project.serviceType}</span>
                    </div>

                    {project.description && (
                      <p className="text-xs text-slate-400 line-clamp-2 max-w-2xl">
                        {project.description}
                      </p>
                    )}

                    <div className="flex flex-wrap items-center gap-3 pt-1 text-xs text-slate-400 tabular-nums">
                      <span>
                        Start:{' '}
                        <span className="font-mono text-slate-300">
                          {formatCalendarDate(project.startDate)}
                        </span>
                      </span>
                      <span aria-hidden="true" className="text-slate-700">
                        ·
                      </span>
                      <span className={overdue ? 'text-rose-400 font-medium' : ''}>
                        Due:{' '}
                        <span className="font-mono">
                          {formatCalendarDate(project.dueDate)}
                        </span>
                        {overdue && (
                          <span className="ml-1.5 inline-flex items-center gap-1 text-rose-400">
                            <AlertCircle className="h-3 w-3" aria-hidden="true" />
                            Overdue
                          </span>
                        )}
                      </span>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                    <ProjectStatusSelector
                      value={project.status}
                      isSaving={Boolean(updatingProjectIds[project.id])}
                      ariaLabel={`Status for ${project.projectName}`}
                      onChange={(nextStatus) =>
                        onUpdateProjectStatus(project.id, nextStatus)
                      }
                    />
                    <button
                      type="button"
                      onClick={() => onSelectProject(project)}
                      className="inline-flex h-9 items-center rounded-lg border border-slate-800 bg-[#070913] px-3 text-xs font-medium text-slate-300 hover:border-violet-500/40 hover:text-white"
                    >
                      Details
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Associated Invoices */}
      <section
        aria-label="Client invoices"
        className="rounded-2xl border border-slate-800/80 bg-[#0D1120] overflow-hidden"
      >
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800/80 px-6 py-4">
          <div>
            <h2 className="text-base font-semibold text-slate-100">
              Invoices &amp; Billing
            </h2>
            <p className="mt-0.5 text-xs text-slate-400 tabular-nums">
              {invoices.length} invoice{invoices.length === 1 ? '' : 's'} issued to{' '}
              {client.fullName}
            </p>
          </div>
          <button
            type="button"
            onClick={() => onCreateInvoiceForClient(client.id)}
            className="text-xs font-medium text-violet-400 hover:text-violet-300"
          >
            + New Invoice
          </button>
        </div>

        {invoices.length === 0 ? (
          <div className="px-6 py-10 text-center text-xs text-slate-400">
            No invoices recorded for this client yet.
          </div>
        ) : (
          <div className="divide-y divide-slate-800/70">
            {invoices.map((inv) => {
              const balance = computeOutstandingBalance(inv, payments);
              return (
                <div
                  key={inv.id}
                  className="flex flex-col gap-3 px-6 py-4 hover:bg-slate-800/20 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2.5">
                      <button
                        type="button"
                        onClick={() => onSelectInvoice(inv)}
                        className="font-mono text-sm font-semibold text-slate-100 hover:text-violet-300"
                      >
                        {inv.invoiceNumber}
                      </button>
                      <InvoiceStatusLabel status={inv.status} />
                    </div>
                    <div className="text-xs text-slate-400 tabular-nums">
                      Due: {formatCalendarDate(inv.dueDate)}
                    </div>
                  </div>

                  <div className="flex items-center gap-4">
                    <div className="text-right font-mono tabular-nums">
                      <div className="text-xs font-semibold text-slate-100">
                        {formatCurrency(inv.total, inv.currency)}
                      </div>
                      <div className="text-[11px] text-violet-300">
                        Bal: {formatCurrency(balance, inv.currency)}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => onSelectInvoice(inv)}
                      className="inline-flex h-9 items-center rounded-lg border border-slate-800 bg-[#070913] px-3 text-xs font-medium text-slate-300 hover:border-violet-500/40 hover:text-white"
                    >
                      Open
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Client Activity History */}
      <section
        aria-label="Client activity history"
        className="rounded-2xl border border-slate-800/80 bg-[#0D1120] overflow-hidden"
      >
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800/80 px-6 py-4">
          <div>
            <h2 className="text-base font-semibold text-slate-100">
              Activity History
            </h2>
            <p className="mt-0.5 text-xs text-slate-400 tabular-nums">
              {activities.length} logged interaction{activities.length === 1 ? '' : 's'}
            </p>
          </div>
          <button
            type="button"
            onClick={() => onLogActivityForClient(client.id)}
            className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-violet-500/35 bg-violet-600/15 px-3.5 text-xs font-medium text-violet-100 hover:bg-violet-600/25"
          >
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Log Activity</span>
          </button>
        </div>

        {activities.length === 0 ? (
          <div className="px-6 py-10 text-center">
            <p className="text-sm font-medium text-slate-200">
              No client activity logged yet
            </p>
            <p className="mt-1 text-xs text-slate-500">
              Record meetings, phone calls, email follow-ups, and general updates here.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-slate-800/70">
            {activities.map((activity) => {
              const linkedProject = activity.projectId
                ? projectMap.get(activity.projectId) ?? null
                : null;
              return (
                <div
                  key={activity.id}
                  className="flex flex-col gap-3 px-6 py-4 hover:bg-slate-800/20 sm:flex-row sm:items-start sm:justify-between"
                >
                  <div className="min-w-0 space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2.5">
                      <ActivityTypeBadge type={activity.activityType} />
                      <span className="font-mono text-xs text-slate-400 tabular-nums">
                        {formatCalendarDate(activity.activityDate)}
                      </span>
                      {linkedProject && (
                        <>
                          <span className="text-slate-700" aria-hidden="true">
                            ·
                          </span>
                          <button
                            type="button"
                            onClick={() => onSelectProject(linkedProject)}
                            className="text-xs text-violet-300 hover:underline"
                          >
                            {linkedProject.projectName}
                          </button>
                        </>
                      )}
                    </div>
                    <p className="whitespace-pre-wrap text-sm leading-relaxed text-slate-300">
                      {activity.description}
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() => onDeleteActivity(activity)}
                    aria-label="Delete activity entry"
                    className="inline-flex h-8 w-8 shrink-0 items-center justify-center self-end rounded-lg border border-slate-800 bg-[#070913] text-slate-400 hover:border-rose-500/40 hover:text-rose-400 sm:self-start"
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </motion.div>
  );
}
