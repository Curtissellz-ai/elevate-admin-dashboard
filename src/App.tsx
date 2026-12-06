import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signOut,
  type User,
} from 'firebase/auth';
import {
  CheckCircle2,
  Loader2,
  LogOut,
  Menu,
  RefreshCw,
  XCircle,
} from 'lucide-react';
import { ActivityFormModal } from './components/ActivityFormModal';
import { ActivityHistoryView } from './components/ActivityHistoryView';
import { AutomationSettingsModal } from './components/AutomationSettingsModal';
import { CampaignFormModal } from './components/CampaignFormModal';
import { ClientFormModal } from './components/ClientFormModal';
import { ClientProfileView } from './components/ClientProfileView';
import { ClientsView } from './components/ClientsView';
import { ConfirmActionModal } from './components/ConfirmActionModal';
import { ConvertInquiryModal } from './components/ConvertInquiryModal';
import { DeleteConfirmModal } from './components/DeleteConfirmModal';
import { FollowUpFormModal } from './components/FollowUpFormModal';
import { FollowUpsView } from './components/FollowUpsView';
import { ForecastingView } from './components/ForecastingView';
import { InquiriesView } from './components/InquiriesView';
import { InquiryDetailModal } from './components/InquiryDetailModal';
import { InvoiceDetailView } from './components/InvoiceDetailView';
import { InvoiceFormModal } from './components/InvoiceFormModal';
import { InvoicesView } from './components/InvoicesView';
import { LoginScreen } from './components/LoginScreen';
import { MarketingView } from './components/MarketingView';
import { NotificationCenter } from './components/NotificationCenter';
import { OpportunityFormModal } from './components/OpportunityFormModal';
import { OverviewView } from './components/OverviewView';
import { PaymentFormModal } from './components/PaymentFormModal';
import { PipelineView } from './components/PipelineView';
import { ProjectDetailModal } from './components/ProjectDetailModal';
import { ProjectFormModal } from './components/ProjectFormModal';
import { ProjectsView } from './components/ProjectsView';
import { QuotationDetailView } from './components/QuotationDetailView';
import { QuotationFormModal } from './components/QuotationFormModal';
import { QuotationsView } from './components/QuotationsView';
import { RetentionView } from './components/RetentionView';
import { ServiceFormModal } from './components/ServiceFormModal';
import { ServicesView } from './components/ServicesView';
import { Sidebar } from './components/Sidebar';
import { TaskFormModal } from './components/TaskFormModal';
import { TasksView } from './components/TasksView';
import { auth, AUTHORIZED_ADMIN_UID } from './lib/firebase';
import {
  createClientActivity,
  deleteClientActivityRecord,
  fetchClientActivities,
  subscribeToClientActivities,
} from './services/activities';
import {
  computeBusinessAnalytics,
  createDefaultDateFilter,
  type AnalyticsDateFilter,
} from './services/analytics';
import {
  buildNotificationFeed,
  ensureAutoFollowUpForOverdueInvoice,
  logKeyBusinessActivity,
  markAutoInquiryDismissed,
  runPendingInquiryFollowUpAutomation,
} from './services/automation';
import {
  createFollowUp,
  extractFollowUpsFromTasks,
  updateFollowUp,
  updateFollowUpStatus,
} from './services/followUps';
import {
  buildLeadIntelligenceMap,
  loadAutomationConfig,
  saveAutomationConfig,
} from './services/leadIntelligence';
import {
  convertInquiryToClient,
  createClient,
  fetchClients,
  subscribeToClients,
  updateClient,
} from './services/clients';
import {
  computeInquiryStats,
  deleteInquiryRecord,
  fetchInquiries,
  formatFirestoreError,
  subscribeToInquiries,
  updateInquiryStatus,
} from './services/inquiries';
import {
  createInvoice,
  createPaymentRecord,
  deleteInvoiceRecord,
  deletePaymentRecord,
  fetchInvoices,
  fetchPayments,
  subscribeToInvoices,
  subscribeToPayments,
  updateInvoice,
  updateInvoiceStatus,
  updatePaymentRecord,
} from './services/invoices';
import {
  computeProjectStats,
  createProject,
  fetchProjects,
  subscribeToProjects,
  updateProject,
  updateProjectStatus,
} from './services/projects';
import {
  createTask,
  deleteTaskRecord,
  fetchTasks,
  subscribeToTasks,
  updateTask,
  updateTaskStatus,
} from './services/tasks';
import {
  createService,
  deleteServiceRecord,
  fetchServices,
  subscribeToServices,
  toggleServiceActive,
  updateService,
} from './services/servicesCatalog';
import {
  createOpportunity,
  createOpportunityFromInquiry,
  deleteOpportunityRecord,
  fetchOpportunities,
  isOpenOpportunityStage,
  subscribeToOpportunities,
  updateOpportunity,
  updateOpportunityStage,
} from './services/opportunities';
import {
  CONVERTED_QUOTATION_LOCKED_ERROR,
  convertAcceptedQuotationToInvoice,
  createQuotation,
  deleteQuotationRecord,
  fetchQuotations,
  isQuotationConverted,
  subscribeToQuotations,
  updateQuotation,
  updateQuotationStatus,
} from './services/quotations';
import {
  computeRevenueForecast,
  loadStageWeights,
  saveStageWeights,
  type StageProbabilityWeights,
} from './services/forecasting';
import {
  computeClientRetentionIntelligence,
  loadRetentionThresholdDays,
  saveRetentionThresholdDays,
} from './services/retention';
import {
  createCampaign,
  deleteCampaignRecord,
  fetchCampaigns,
  subscribeToCampaigns,
  updateCampaign,
} from './services/campaigns';
import { computeMarketingPerformance } from './services/marketingAnalytics';
import type {
  ActivityTypeFilter,
  ClientActivity,
  ClientActivityInput,
} from './types/activity';
import type { CampaignInput, MarketingCampaign } from './types/campaign';
import type { Client, ClientInput } from './types/client';
import type {
  DashboardView,
  Inquiry,
  InquiryStatus,
  StatusFilter,
} from './types/inquiry';
import type {
  Invoice,
  InvoiceInput,
  InvoiceStatus,
  InvoiceStatusFilter,
  PaymentInput,
  PaymentRecord,
} from './types/invoice';
import type {
  Opportunity,
  OpportunityInput,
  OpportunityStage,
} from './types/opportunity';
import type {
  Project,
  ProjectInput,
  ProjectStatus,
  ProjectStatusFilter,
} from './types/project';
import type {
  Quotation,
  QuotationInput,
  QuotationStatus,
} from './types/quotation';
import type { ServiceInput, ServiceItem } from './types/service';
import type {
  AutomationRuleConfig,
  FollowUpInput,
  FollowUpItem,
  NotificationItem,
} from './types/automation';
import type {
  TaskInput,
  TaskItem,
  TaskPriorityFilter,
  TaskStatus,
  TaskStatusFilter,
} from './types/task';
import { exportInquiriesToCsv } from './utils/csvExport';
import { exportWorkspaceBackupJson } from './utils/workspaceBackup';
import { formatCurrency } from './utils/formatters';

type AuthStatus = 'checking' | 'unauthenticated' | 'authenticated';

interface ToastState {
  id: number;
  type: 'success' | 'error';
  message: string;
}

type ConfirmDeleteTarget =
  | { kind: 'invoice'; invoice: Invoice }
  | { kind: 'payment'; payment: PaymentRecord; invoice: Invoice | null }
  | { kind: 'task'; task: TaskItem }
  | { kind: 'follow-up'; followUp: FollowUpItem }
  | { kind: 'activity'; activity: ClientActivity }
  | { kind: 'service'; service: ServiceItem }
  | { kind: 'opportunity'; opportunity: Opportunity }
  | { kind: 'quotation'; quotation: Quotation }
  | { kind: 'campaign'; campaign: MarketingCampaign };

function mapFirebaseAuthError(error: unknown): string {
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    return 'No internet connection detected. Reconnect to the internet and try signing in again.';
  }

  const code =
    typeof error === 'object' && error !== null && 'code' in error
      ? String((error as { code?: string }).code)
      : '';

  switch (code) {
    case 'auth/invalid-credential':
    case 'auth/invalid-login-credentials':
    case 'auth/wrong-password':
    case 'auth/user-not-found':
      return 'Invalid email address or password. Double-check your credentials and try again.';
    case 'auth/invalid-email':
      return 'Please enter a valid administrator email address.';
    case 'auth/missing-password':
      return 'Please enter your administrator password.';
    case 'auth/user-disabled':
      return 'This administrator account has been disabled in Firebase Authentication.';
    case 'auth/operation-not-allowed':
      return 'Email/password sign-in is not enabled for this Firebase project.';
    case 'auth/too-many-requests':
      return 'Too many unsuccessful login attempts. Wait a few minutes before trying again.';
    case 'auth/network-request-failed':
      return 'Unable to reach Firebase Authentication. Check your network or firewall settings and retry.';
    case 'auth/internal-error':
      return 'Firebase Authentication returned an internal error. Please try again shortly.';
    case 'auth/api-key-not-valid':
    case 'auth/invalid-api-key':
      return 'Firebase Web API Key is invalid. Verify the configuration in src/lib/firebase.ts.';
    default:
      return error instanceof Error && error.message
        ? error.message
        : 'Unable to sign in right now. Please try again.';
  }
}

export default function App() {
  const [authStatus, setAuthStatus] = useState<AuthStatus>('checking');
  const [adminUser, setAdminUser] = useState<User | null>(null);
  const [authError, setAuthError] = useState<string | null>(null);
  const [accessDenied, setAccessDenied] = useState(false);
  const [isLoggingIn, setIsLoggingIn] = useState(false);
  const [isLoggingOut, setIsLoggingOut] = useState(false);

  const [activeView, setActiveView] = useState<DashboardView>('overview');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  // Inquiries state
  const [inquiries, setInquiries] = useState<Inquiry[]>([]);
  const [isLoadingInquiries, setIsLoadingInquiries] = useState(true);
  const [inquiriesError, setInquiriesError] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('All');
  const [updatingInquiryIds, setUpdatingInquiryIds] = useState<Record<string, boolean>>({});
  const [selectedInquiryId, setSelectedInquiryId] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Inquiry | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  // Clients state
  const [clients, setClients] = useState<Client[]>([]);
  const [isLoadingClients, setIsLoadingClients] = useState(true);
  const [clientsError, setClientsError] = useState<string | null>(null);
  const [clientSearchQuery, setClientSearchQuery] = useState('');
  const [selectedClientId, setSelectedClientId] = useState<string | null>(null);
  const [clientModalOpen, setClientModalOpen] = useState(false);
  const [editingClient, setEditingClient] = useState<Client | null>(null);
  const [isSavingClient, setIsSavingClient] = useState(false);
  const [clientFormError, setClientFormError] = useState<string | null>(null);

  // Inquiry -> Client conversion modal state
  const [convertTarget, setConvertTarget] = useState<Inquiry | null>(null);
  const [isConverting, setIsConverting] = useState(false);
  const convertingInquiryIdsRef = useRef<Set<string>>(new Set());

  // Projects state
  const [projects, setProjects] = useState<Project[]>([]);
  const [isLoadingProjects, setIsLoadingProjects] = useState(true);
  const [projectsError, setProjectsError] = useState<string | null>(null);
  const [projectSearchQuery, setProjectSearchQuery] = useState('');
  const [projectStatusFilter, setProjectStatusFilter] =
    useState<ProjectStatusFilter>('All');
  const [updatingProjectIds, setUpdatingProjectIds] = useState<Record<string, boolean>>({});
  const [selectedProjectId, setSelectedProjectId] = useState<string | null>(null);
  const [projectModalOpen, setProjectModalOpen] = useState(false);
  const [editingProject, setEditingProject] = useState<Project | null>(null);
  const [defaultProjectClientId, setDefaultProjectClientId] = useState<string | null>(null);
  const [isSavingProject, setIsSavingProject] = useState(false);
  const [projectFormError, setProjectFormError] = useState<string | null>(null);

  // Invoices & Payments state
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [isLoadingInvoices, setIsLoadingInvoices] = useState(true);
  const [invoicesError, setInvoicesError] = useState<string | null>(null);
  const [payments, setPayments] = useState<PaymentRecord[]>([]);
  const [isLoadingPayments, setIsLoadingPayments] = useState(true);
  const [paymentsError, setPaymentsError] = useState<string | null>(null);
  const [invoiceSearchQuery, setInvoiceSearchQuery] = useState('');
  const [invoiceStatusFilter, setInvoiceStatusFilter] =
    useState<InvoiceStatusFilter>('All');
  const [updatingInvoiceIds, setUpdatingInvoiceIds] = useState<Record<string, boolean>>({});
  const [selectedInvoiceId, setSelectedInvoiceId] = useState<string | null>(null);
  const [invoiceModalOpen, setInvoiceModalOpen] = useState(false);
  const [editingInvoice, setEditingInvoice] = useState<Invoice | null>(null);
  const [defaultInvoiceClientId, setDefaultInvoiceClientId] = useState<string | null>(null);
  const [defaultInvoiceProjectId, setDefaultInvoiceProjectId] = useState<string | null>(null);
  const [isSavingInvoice, setIsSavingInvoice] = useState(false);
  const [invoiceFormError, setInvoiceFormError] = useState<string | null>(null);

  const [paymentModalOpen, setPaymentModalOpen] = useState(false);
  const [paymentModalInvoiceId, setPaymentModalInvoiceId] = useState<string | null>(null);
  const [editingPayment, setEditingPayment] = useState<PaymentRecord | null>(null);
  const [isSavingPayment, setIsSavingPayment] = useState(false);
  const [paymentFormError, setPaymentFormError] = useState<string | null>(null);

  // Tasks state
  const [tasks, setTasks] = useState<TaskItem[]>([]);
  const [isLoadingTasks, setIsLoadingTasks] = useState(true);
  const [tasksError, setTasksError] = useState<string | null>(null);
  const [taskSearchQuery, setTaskSearchQuery] = useState('');
  const [taskStatusFilter, setTaskStatusFilter] = useState<TaskStatusFilter>('All');
  const [taskPriorityFilter, setTaskPriorityFilter] =
    useState<TaskPriorityFilter>('All');
  const [updatingTaskIds, setUpdatingTaskIds] = useState<Record<string, boolean>>({});
  const [taskModalOpen, setTaskModalOpen] = useState(false);
  const [editingTask, setEditingTask] = useState<TaskItem | null>(null);
  const [defaultTaskClientId, setDefaultTaskClientId] = useState<string | null>(null);
  const [defaultTaskProjectId, setDefaultTaskProjectId] = useState<string | null>(null);
  const [isSavingTask, setIsSavingTask] = useState(false);
  const [taskFormError, setTaskFormError] = useState<string | null>(null);

  // Client Activities state
  const [activities, setActivities] = useState<ClientActivity[]>([]);
  const [isLoadingActivities, setIsLoadingActivities] = useState(true);
  const [activitiesError, setActivitiesError] = useState<string | null>(null);
  const [activitySearchQuery, setActivitySearchQuery] = useState('');
  const [activityTypeFilter, setActivityTypeFilter] =
    useState<ActivityTypeFilter>('All');
  const [activityClientFilterId, setActivityClientFilterId] = useState('');
  const [activityModalOpen, setActivityModalOpen] = useState(false);
  const [defaultActivityClientId, setDefaultActivityClientId] = useState<string | null>(null);
  const [defaultActivityProjectId, setDefaultActivityProjectId] = useState<string | null>(null);
  const [isSavingActivity, setIsSavingActivity] = useState(false);
  const [activityFormError, setActivityFormError] = useState<string | null>(null);

  // Shared confirmation modal for Phase 2/3 deletions
  const [confirmDeleteTarget, setConfirmDeleteTarget] =
    useState<ConfirmDeleteTarget | null>(null);
  const [isDeletingPhase2, setIsDeletingPhase2] = useState(false);

  // Phase 3 State: Follow-Ups, Analytics Filter, Automation Config
  const [analyticsDateFilter, setAnalyticsDateFilter] =
    useState<AnalyticsDateFilter>(() => createDefaultDateFilter());
  const [automationConfig, setAutomationConfig] = useState<AutomationRuleConfig>(
    () => loadAutomationConfig(),
  );
  const [automationSettingsOpen, setAutomationSettingsOpen] = useState(false);
  const [isSyncingAutomation, setIsSyncingAutomation] = useState(false);
  const sessionAutoFollowUpIdsRef = useRef<Set<string>>(new Set());

  const [followUpModalOpen, setFollowUpModalOpen] = useState(false);
  const [editingFollowUp, setEditingFollowUp] = useState<FollowUpItem | null>(null);
  const [defaultFollowUpClientId, setDefaultFollowUpClientId] = useState<string | null>(null);
  const [defaultFollowUpInquiryId, setDefaultFollowUpInquiryId] = useState<string | null>(null);
  const [defaultFollowUpDate, setDefaultFollowUpDate] = useState<string | null>(null);
  const [isSavingFollowUp, setIsSavingFollowUp] = useState(false);
  const [followUpFormError, setFollowUpFormError] = useState<string | null>(null);
  const [updatingFollowUpIds, setUpdatingFollowUpIds] = useState<Record<string, boolean>>({});

  // Phase 4 State: Services, Pipeline, Quotations, Forecasting, Retention, Marketing
  const [services, setServices] = useState<ServiceItem[]>([]);
  const [isLoadingServices, setIsLoadingServices] = useState(true);
  const [servicesError, setServicesError] = useState<string | null>(null);
  const [updatingServiceIds, setUpdatingServiceIds] = useState<Record<string, boolean>>({});
  const [serviceModalOpen, setServiceModalOpen] = useState(false);
  const [editingService, setEditingService] = useState<ServiceItem | null>(null);
  const [isSavingService, setIsSavingService] = useState(false);
  const [serviceFormError, setServiceFormError] = useState<string | null>(null);

  const [opportunities, setOpportunities] = useState<Opportunity[]>([]);
  const [isLoadingOpportunities, setIsLoadingOpportunities] = useState(true);
  const [opportunitiesError, setOpportunitiesError] = useState<string | null>(null);
  const [updatingOpportunityIds, setUpdatingOpportunityIds] = useState<Record<string, boolean>>({});
  const [opportunityModalOpen, setOpportunityModalOpen] = useState(false);
  const [editingOpportunity, setEditingOpportunity] = useState<Opportunity | null>(null);
  const [defaultOppClientId, setDefaultOppClientId] = useState<string | null>(null);
  const [defaultOppInquiryId, setDefaultOppInquiryId] = useState<string | null>(null);
  const [isSavingOpportunity, setIsSavingOpportunity] = useState(false);
  const [opportunityFormError, setOpportunityFormError] = useState<string | null>(null);

  const [quotations, setQuotations] = useState<Quotation[]>([]);
  const [isLoadingQuotations, setIsLoadingQuotations] = useState(true);
  const [quotationsError, setQuotationsError] = useState<string | null>(null);
  const [updatingQuotationIds, setUpdatingQuotationIds] = useState<Record<string, boolean>>({});
  const [selectedQuotationId, setSelectedQuotationId] = useState<string | null>(null);
  const [quotationModalOpen, setQuotationModalOpen] = useState(false);
  const [editingQuotation, setEditingQuotation] = useState<Quotation | null>(null);
  const [defaultQuoteClientId, setDefaultQuoteClientId] = useState<string | null>(null);
  const [defaultQuoteOpportunityId, setDefaultQuoteOpportunityId] = useState<string | null>(null);
  const [isSavingQuotation, setIsSavingQuotation] = useState(false);
  const [quotationFormError, setQuotationFormError] = useState<string | null>(null);
  const [isConvertingQuoteToInvoice, setIsConvertingQuoteToInvoice] = useState(false);

  const [campaigns, setCampaigns] = useState<MarketingCampaign[]>([]);
  const [isLoadingCampaigns, setIsLoadingCampaigns] = useState(true);
  const [campaignsError, setCampaignsError] = useState<string | null>(null);
  const [campaignModalOpen, setCampaignModalOpen] = useState(false);
  const [editingCampaign, setEditingCampaign] = useState<MarketingCampaign | null>(null);
  const [isSavingCampaign, setIsSavingCampaign] = useState(false);
  const [campaignFormError, setCampaignFormError] = useState<string | null>(null);

  const [stageWeights, setStageWeights] = useState<StageProbabilityWeights>(() =>
    loadStageWeights(),
  );
  const [retentionThresholdDays, setRetentionThresholdDays] = useState<number>(() =>
    loadRetentionThresholdDays(),
  );

  const [isRefreshing, setIsRefreshing] = useState(false);
  const [toast, setToast] = useState<ToastState | null>(null);
  const toastTimerRef = useRef<number | null>(null);
  const isRefreshingRef = useRef(false);
  const addingPipelineIdsRef = useRef<Set<string>>(new Set());

  const showToast = useCallback((type: 'success' | 'error', message: string) => {
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
    }
    const id = Date.now();
    setToast({ id, type, message });
    toastTimerRef.current = window.setTimeout(() => {
      toastTimerRef.current = null;
      setToast((current) => (current?.id === id ? null : current));
    }, 3800);
  }, []);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current);
      }
    };
  }, []);

  const clearWorkspaceState = useCallback(() => {
    setInquiries([]);
    setClients([]);
    setProjects([]);
    setInvoices([]);
    setPayments([]);
    setTasks([]);
    setActivities([]);
    setServices([]);
    setOpportunities([]);
    setQuotations([]);
    setCampaigns([]);
    setSelectedInquiryId(null);
    setDeleteTarget(null);
    setSelectedClientId(null);
    setClientModalOpen(false);
    setEditingClient(null);
    setConvertTarget(null);
    setSelectedProjectId(null);
    setProjectModalOpen(false);
    setEditingProject(null);
    setDefaultProjectClientId(null);
    setSelectedInvoiceId(null);
    setInvoiceModalOpen(false);
    setEditingInvoice(null);
    setDefaultInvoiceClientId(null);
    setDefaultInvoiceProjectId(null);
    setPaymentModalOpen(false);
    setPaymentModalInvoiceId(null);
    setEditingPayment(null);
    setTaskModalOpen(false);
    setEditingTask(null);
    setDefaultTaskClientId(null);
    setDefaultTaskProjectId(null);
    setActivityModalOpen(false);
    setDefaultActivityClientId(null);
    setDefaultActivityProjectId(null);
    setFollowUpModalOpen(false);
    setEditingFollowUp(null);
    setDefaultFollowUpClientId(null);
    setDefaultFollowUpInquiryId(null);
    setDefaultFollowUpDate(null);
    setAutomationSettingsOpen(false);
    setServiceModalOpen(false);
    setEditingService(null);
    setOpportunityModalOpen(false);
    setEditingOpportunity(null);
    setDefaultOppClientId(null);
    setDefaultOppInquiryId(null);
    setSelectedQuotationId(null);
    setQuotationModalOpen(false);
    setEditingQuotation(null);
    setDefaultQuoteClientId(null);
    setDefaultQuoteOpportunityId(null);
    setCampaignModalOpen(false);
    setEditingCampaign(null);
    setConfirmDeleteTarget(null);
    setActiveView('overview');
    setSearchQuery('');
    setStatusFilter('All');
    setClientSearchQuery('');
    setProjectSearchQuery('');
    setProjectStatusFilter('All');
    setInvoiceSearchQuery('');
    setInvoiceStatusFilter('All');
    setTaskSearchQuery('');
    setTaskStatusFilter('All');
    setTaskPriorityFilter('All');
    setActivitySearchQuery('');
    setActivityTypeFilter('All');
    setActivityClientFilterId('');
  }, []);

  // Enforce authorized admin UID on every auth state change
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      if (!user) {
        setAdminUser(null);
        clearWorkspaceState();
        setAuthStatus('unauthenticated');
        return;
      }

      if (user.uid !== AUTHORIZED_ADMIN_UID) {
        setAdminUser(null);
        clearWorkspaceState();
        setAccessDenied(true);
        setAuthError(
          'Access denied. This account is not authorized to access the ELEVATE Admin Dashboard.',
        );
        setAuthStatus('unauthenticated');
        try {
          await signOut(auth);
        } catch {
          // Ignore secondary signOut failure
        }
        return;
      }

      setAdminUser(user);
      setAuthError(null);
      setAccessDenied(false);
      setAuthStatus('authenticated');
    });

    return () => unsubscribe();
  }, [clearWorkspaceState]);

  // Subscribe to all live Firestore collections when authorized admin is authenticated
  useEffect(() => {
    if (authStatus !== 'authenticated' || adminUser?.uid !== AUTHORIZED_ADMIN_UID) {
      return;
    }

    setIsLoadingInquiries(true);
    setIsLoadingClients(true);
    setIsLoadingProjects(true);
    setIsLoadingInvoices(true);
    setIsLoadingPayments(true);
    setIsLoadingTasks(true);
    setIsLoadingActivities(true);
    setIsLoadingServices(true);
    setIsLoadingOpportunities(true);
    setIsLoadingQuotations(true);
    setIsLoadingCampaigns(true);

    setInquiriesError(null);
    setClientsError(null);
    setProjectsError(null);
    setInvoicesError(null);
    setPaymentsError(null);
    setTasksError(null);
    setActivitiesError(null);
    setServicesError(null);
    setOpportunitiesError(null);
    setQuotationsError(null);
    setCampaignsError(null);

    const unsubInquiries = subscribeToInquiries(
      (records) => {
        setInquiries(records);
        setIsLoadingInquiries(false);
        setInquiriesError(null);
      },
      (errMessage) => {
        setInquiriesError(errMessage);
        setIsLoadingInquiries(false);
      },
    );

    const unsubClients = subscribeToClients(
      (records) => {
        setClients(records);
        setIsLoadingClients(false);
        setClientsError(null);
      },
      (errMessage) => {
        setClientsError(errMessage);
        setIsLoadingClients(false);
      },
    );

    const unsubProjects = subscribeToProjects(
      (records) => {
        setProjects(records);
        setIsLoadingProjects(false);
        setProjectsError(null);
      },
      (errMessage) => {
        setProjectsError(errMessage);
        setIsLoadingProjects(false);
      },
    );

    const unsubInvoices = subscribeToInvoices(
      (records) => {
        setInvoices(records);
        setIsLoadingInvoices(false);
        setInvoicesError(null);
      },
      (errMessage) => {
        setInvoicesError(errMessage);
        setIsLoadingInvoices(false);
      },
    );

    const unsubPayments = subscribeToPayments(
      (records) => {
        setPayments(records);
        setIsLoadingPayments(false);
        setPaymentsError(null);
      },
      (errMessage) => {
        setPaymentsError(errMessage);
        setIsLoadingPayments(false);
      },
    );

    const unsubTasks = subscribeToTasks(
      (records) => {
        setTasks(records);
        setIsLoadingTasks(false);
        setTasksError(null);
      },
      (errMessage) => {
        setTasksError(errMessage);
        setIsLoadingTasks(false);
      },
    );

    const unsubActivities = subscribeToClientActivities(
      (records) => {
        setActivities(records);
        setIsLoadingActivities(false);
        setActivitiesError(null);
      },
      (errMessage) => {
        setActivitiesError(errMessage);
        setIsLoadingActivities(false);
      },
    );

    const unsubServices = subscribeToServices(
      (records) => {
        setServices(records);
        setIsLoadingServices(false);
        setServicesError(null);
      },
      (errMessage) => {
        setServicesError(errMessage);
        setIsLoadingServices(false);
      },
    );

    const unsubOpportunities = subscribeToOpportunities(
      (records) => {
        setOpportunities(records);
        setIsLoadingOpportunities(false);
        setOpportunitiesError(null);
      },
      (errMessage) => {
        setOpportunitiesError(errMessage);
        setIsLoadingOpportunities(false);
      },
    );

    const unsubQuotations = subscribeToQuotations(
      (records) => {
        setQuotations(records);
        setIsLoadingQuotations(false);
        setQuotationsError(null);
      },
      (errMessage) => {
        setQuotationsError(errMessage);
        setIsLoadingQuotations(false);
      },
    );

    const unsubCampaigns = subscribeToCampaigns(
      (records) => {
        setCampaigns(records);
        setIsLoadingCampaigns(false);
        setCampaignsError(null);
      },
      (errMessage) => {
        setCampaignsError(errMessage);
        setIsLoadingCampaigns(false);
      },
    );

    return () => {
      unsubInquiries();
      unsubClients();
      unsubProjects();
      unsubInvoices();
      unsubPayments();
      unsubTasks();
      unsubActivities();
      unsubServices();
      unsubOpportunities();
      unsubQuotations();
      unsubCampaigns();
    };
  }, [authStatus, adminUser]);

  const handleLogin = async (email: string, password: string) => {
    setIsLoggingIn(true);
    setAuthError(null);
    setAccessDenied(false);

    try {
      const credential = await signInWithEmailAndPassword(auth, email, password);

      if (credential.user.uid !== AUTHORIZED_ADMIN_UID) {
        await signOut(auth);
        setAdminUser(null);
        clearWorkspaceState();
        setAccessDenied(true);
        setAuthError(
          'Access denied. This account is not authorized to access the ELEVATE Admin Dashboard.',
        );
        setAuthStatus('unauthenticated');
      }
    } catch (err) {
      setAuthError(mapFirebaseAuthError(err));
      setAccessDenied(false);
    } finally {
      setIsLoggingIn(false);
    }
  };

  const handleLogout = async () => {
    setIsLoggingOut(true);
    try {
      await signOut(auth);
      clearWorkspaceState();
    } catch (err) {
      showToast('error', formatFirestoreError(err));
    } finally {
      setIsLoggingOut(false);
    }
  };

  const handleRefresh = useCallback(async () => {
    if (
      isRefreshingRef.current ||
      authStatus !== 'authenticated' ||
      adminUser?.uid !== AUTHORIZED_ADMIN_UID
    ) {
      return;
    }
    isRefreshingRef.current = true;
    setIsRefreshing(true);
    setInquiriesError(null);
    setClientsError(null);
    setProjectsError(null);
    setInvoicesError(null);
    setPaymentsError(null);
    setTasksError(null);
    setActivitiesError(null);
    setServicesError(null);
    setOpportunitiesError(null);
    setQuotationsError(null);
    setCampaignsError(null);

    try {
      const [
        freshInquiries,
        freshClients,
        freshProjects,
        freshInvoices,
        freshPayments,
        freshTasks,
        freshActivities,
      ] = await Promise.all([
        fetchInquiries(true),
        fetchClients(true),
        fetchProjects(true),
        fetchInvoices(true),
        fetchPayments(true),
        fetchTasks(true),
        fetchClientActivities(true),
      ]);
      setInquiries(freshInquiries);
      setClients(freshClients);
      setProjects(freshProjects);
      setInvoices(freshInvoices);
      setPayments(freshPayments);
      setTasks(freshTasks);
      setActivities(freshActivities);

      const phase4Results = await Promise.allSettled([
        fetchServices(true),
        fetchOpportunities(true),
        fetchQuotations(true),
        fetchCampaigns(true),
      ]);
      if (phase4Results[0].status === 'fulfilled') setServices(phase4Results[0].value);
      else setServicesError(formatFirestoreError(phase4Results[0].reason));
      if (phase4Results[1].status === 'fulfilled') setOpportunities(phase4Results[1].value);
      else setOpportunitiesError(formatFirestoreError(phase4Results[1].reason));
      if (phase4Results[2].status === 'fulfilled') setQuotations(phase4Results[2].value);
      else setQuotationsError(formatFirestoreError(phase4Results[2].reason));
      if (phase4Results[3].status === 'fulfilled') setCampaigns(phase4Results[3].value);
      else setCampaignsError(formatFirestoreError(phase4Results[3].reason));

      showToast('success', 'All records synced with Firestore.');
    } catch (err) {
      const msg = formatFirestoreError(err);
      setInquiriesError(msg);
      showToast('error', msg);
    } finally {
      isRefreshingRef.current = false;
      setIsRefreshing(false);
      setIsLoadingInquiries(false);
      setIsLoadingClients(false);
      setIsLoadingProjects(false);
      setIsLoadingInvoices(false);
      setIsLoadingPayments(false);
      setIsLoadingTasks(false);
      setIsLoadingActivities(false);
      setIsLoadingServices(false);
      setIsLoadingOpportunities(false);
      setIsLoadingQuotations(false);
      setIsLoadingCampaigns(false);
    }
  }, [authStatus, adminUser, showToast]);

  const handleUpdateInquiryStatus = async (
    inquiryId: string,
    nextStatus: InquiryStatus,
  ) => {
    if (adminUser?.uid !== AUTHORIZED_ADMIN_UID) {
      showToast('error', 'Unauthorized action.');
      return;
    }

    setUpdatingInquiryIds((prev) => ({ ...prev, [inquiryId]: true }));
    try {
      await updateInquiryStatus(inquiryId, nextStatus);
      setInquiries((prev) =>
        prev.map((item) =>
          item.id === inquiryId ? { ...item, status: nextStatus } : item,
        ),
      );
      showToast('success', `Inquiry status updated to ${nextStatus}.`);
    } catch (err) {
      showToast('error', formatFirestoreError(err));
    } finally {
      setUpdatingInquiryIds((prev) => {
        const next = { ...prev };
        delete next[inquiryId];
        return next;
      });
    }
  };

  const handleConfirmDeleteInquiry = async () => {
    if (!deleteTarget || adminUser?.uid !== AUTHORIZED_ADMIN_UID) {
      return;
    }

    const targetId = deleteTarget.id;
    setIsDeleting(true);
    try {
      await deleteInquiryRecord(targetId);
      setInquiries((prev) => prev.filter((item) => item.id !== targetId));
      if (selectedInquiryId === targetId) {
        setSelectedInquiryId(null);
      }
      setDeleteTarget(null);
      showToast('success', 'Inquiry permanently deleted.');
    } catch (err) {
      showToast('error', formatFirestoreError(err));
    } finally {
      setIsDeleting(false);
    }
  };

  const handleSaveClient = async (input: ClientInput) => {
    if (adminUser?.uid !== AUTHORIZED_ADMIN_UID) {
      setClientFormError('Unauthorized action.');
      return;
    }

    setIsSavingClient(true);
    setClientFormError(null);
    try {
      if (editingClient) {
        await updateClient(editingClient.id, input);
        setClientModalOpen(false);
        setEditingClient(null);
        showToast('success', `Updated client profile for ${input.fullName.trim()}.`);
      } else {
        const newId = await createClient(input);
        setClientModalOpen(false);
        setEditingClient(null);
        setSelectedClientId(newId);
        setActiveView('clients');
        showToast('success', `Created client ${input.fullName.trim()}.`);
      }
    } catch (err) {
      setClientFormError(formatFirestoreError(err));
    } finally {
      setIsSavingClient(false);
    }
  };

  const handleConfirmConvertInquiry = async () => {
    if (!convertTarget || adminUser?.uid !== AUTHORIZED_ADMIN_UID) {
      return;
    }

    const inquiryId = convertTarget.id;
    if (convertingInquiryIdsRef.current.has(inquiryId)) {
      return;
    }
    if (linkedClientsByInquiryId.has(inquiryId)) {
      showToast('error', 'This inquiry has already been converted to a client record.');
      return;
    }

    convertingInquiryIdsRef.current.add(inquiryId);
    setIsConverting(true);
    try {
      const newClientId = await convertInquiryToClient(convertTarget);
      const targetName = convertTarget.name;
      if (automationConfig.autoLogClientActivities) {
        await logKeyBusinessActivity({
          eventKey: `conv_${inquiryId}`,
          clientId: newClientId,
          activityType: 'General Update',
          description: `Converted inquiry from ${targetName} (${inquiryId}) into Client Directory.`,
        }).catch(() => {});
      }
      setConvertTarget(null);
      setSelectedInquiryId(null);
      setSelectedClientId(newClientId);
      setActiveView('clients');
      showToast('success', `Converted ${targetName} into a client record.`);
    } catch (err) {
      showToast('error', formatFirestoreError(err));
    } finally {
      convertingInquiryIdsRef.current.delete(inquiryId);
      setIsConverting(false);
    }
  };

  const handleSaveProject = async (input: ProjectInput) => {
    if (adminUser?.uid !== AUTHORIZED_ADMIN_UID) {
      setProjectFormError('Unauthorized action.');
      return;
    }

    setIsSavingProject(true);
    setProjectFormError(null);
    try {
      if (editingProject) {
        await updateProject(editingProject.id, input);
        setProjectModalOpen(false);
        setEditingProject(null);
        setDefaultProjectClientId(null);
        showToast('success', `Updated project "${input.projectName.trim()}".`);
      } else {
        await createProject(input);
        setProjectModalOpen(false);
        setEditingProject(null);
        setDefaultProjectClientId(null);
        showToast('success', `Created project "${input.projectName.trim()}".`);
      }
    } catch (err) {
      setProjectFormError(formatFirestoreError(err));
    } finally {
      setIsSavingProject(false);
    }
  };

  const handleUpdateProjectStatus = async (
    projectId: string,
    nextStatus: ProjectStatus,
  ) => {
    if (adminUser?.uid !== AUTHORIZED_ADMIN_UID) {
      showToast('error', 'Unauthorized action.');
      return;
    }

    setUpdatingProjectIds((prev) => ({ ...prev, [projectId]: true }));
    try {
      await updateProjectStatus(projectId, nextStatus);
      setProjects((prev) =>
        prev.map((item) =>
          item.id === projectId ? { ...item, status: nextStatus } : item,
        ),
      );
      showToast('success', `Project status updated to ${nextStatus}.`);
    } catch (err) {
      showToast('error', formatFirestoreError(err));
    } finally {
      setUpdatingProjectIds((prev) => {
        const next = { ...prev };
        delete next[projectId];
        return next;
      });
    }
  };

  // Phase 2 Handlers: Invoices & Payments
  const handleSaveInvoice = async (input: InvoiceInput) => {
    if (adminUser?.uid !== AUTHORIZED_ADMIN_UID) {
      setInvoiceFormError('Unauthorized action.');
      return;
    }

    setIsSavingInvoice(true);
    setInvoiceFormError(null);
    try {
      if (editingInvoice) {
        await updateInvoice(editingInvoice.id, input, invoices);
        setInvoiceModalOpen(false);
        setEditingInvoice(null);
        setDefaultInvoiceClientId(null);
        setDefaultInvoiceProjectId(null);
        showToast('success', `Updated invoice ${input.invoiceNumber.trim()}.`);
      } else {
        const newId = await createInvoice(input, invoices);
        if (automationConfig.autoLogClientActivities && input.clientId) {
          await logKeyBusinessActivity({
            eventKey: `inv_${newId}`,
            clientId: input.clientId,
            projectId: input.projectId,
            activityType: 'General Update',
            description: `Issued invoice ${input.invoiceNumber.trim()} (${input.currency}).`,
          }).catch(() => {});
        }
        setInvoiceModalOpen(false);
        setEditingInvoice(null);
        setDefaultInvoiceClientId(null);
        setDefaultInvoiceProjectId(null);
        setSelectedInvoiceId(newId);
        setActiveView('invoices');
        showToast('success', `Created invoice ${input.invoiceNumber.trim()}.`);
      }
    } catch (err) {
      setInvoiceFormError(formatFirestoreError(err));
    } finally {
      setIsSavingInvoice(false);
    }
  };

  const handleUpdateInvoiceStatus = async (
    invoiceId: string,
    nextStatus: InvoiceStatus,
  ) => {
    if (adminUser?.uid !== AUTHORIZED_ADMIN_UID) {
      showToast('error', 'Unauthorized action.');
      return;
    }

    setUpdatingInvoiceIds((prev) => ({ ...prev, [invoiceId]: true }));
    try {
      await updateInvoiceStatus(invoiceId, nextStatus);
      setInvoices((prev) =>
        prev.map((item) =>
          item.id === invoiceId ? { ...item, status: nextStatus } : item,
        ),
      );
      showToast('success', `Invoice status updated to ${nextStatus}.`);
    } catch (err) {
      showToast('error', formatFirestoreError(err));
    } finally {
      setUpdatingInvoiceIds((prev) => {
        const next = { ...prev };
        delete next[invoiceId];
        return next;
      });
    }
  };

  const handleSavePayment = async (
    input: PaymentInput,
    allowCorrectionOverride: boolean,
  ) => {
    if (adminUser?.uid !== AUTHORIZED_ADMIN_UID) {
      setPaymentFormError('Unauthorized action.');
      return;
    }
    const targetInvoice =
      invoices.find((inv) => inv.id === paymentModalInvoiceId) ?? null;
    if (!targetInvoice) {
      setPaymentFormError('Target invoice could not be found.');
      return;
    }

    setIsSavingPayment(true);
    setPaymentFormError(null);
    try {
      if (editingPayment) {
        await updatePaymentRecord(
          editingPayment.id,
          input,
          targetInvoice,
          payments,
          allowCorrectionOverride,
        );
        setPaymentModalOpen(false);
        setEditingPayment(null);
        setPaymentModalInvoiceId(null);
        showToast('success', 'Payment record updated.');
      } else {
        const newPaymentId = await createPaymentRecord(input, targetInvoice, payments);
        if (automationConfig.autoLogClientActivities && targetInvoice.clientId) {
          await logKeyBusinessActivity({
            eventKey: `pay_${newPaymentId}`,
            clientId: targetInvoice.clientId,
            projectId: targetInvoice.projectId,
            activityType: 'General Update',
            description: `Recorded payment of ${formatCurrency(input.amount, targetInvoice.currency)} against invoice ${targetInvoice.invoiceNumber} (${input.method}).`,
          }).catch(() => {});
        }
        setPaymentModalOpen(false);
        setEditingPayment(null);
        setPaymentModalInvoiceId(null);
        showToast('success', 'Payment recorded and invoice balance updated.');
      }
    } catch (err) {
      setPaymentFormError(formatFirestoreError(err));
    } finally {
      setIsSavingPayment(false);
    }
  };

  // Phase 2 Handlers: Tasks
  const handleSaveTask = async (input: TaskInput) => {
    if (adminUser?.uid !== AUTHORIZED_ADMIN_UID) {
      setTaskFormError('Unauthorized action.');
      return;
    }

    setIsSavingTask(true);
    setTaskFormError(null);
    try {
      if (editingTask) {
        await updateTask(editingTask.id, input);
        setTaskModalOpen(false);
        setEditingTask(null);
        setDefaultTaskClientId(null);
        setDefaultTaskProjectId(null);
        showToast('success', `Updated task "${input.title.trim()}".`);
      } else {
        await createTask(input);
        setTaskModalOpen(false);
        setEditingTask(null);
        setDefaultTaskClientId(null);
        setDefaultTaskProjectId(null);
        showToast('success', `Created task "${input.title.trim()}".`);
      }
    } catch (err) {
      setTaskFormError(formatFirestoreError(err));
    } finally {
      setIsSavingTask(false);
    }
  };

  const handleUpdateTaskStatus = async (taskId: string, nextStatus: TaskStatus) => {
    if (adminUser?.uid !== AUTHORIZED_ADMIN_UID) {
      showToast('error', 'Unauthorized action.');
      return;
    }

    setUpdatingTaskIds((prev) => ({ ...prev, [taskId]: true }));
    try {
      await updateTaskStatus(taskId, nextStatus);
      setTasks((prev) =>
        prev.map((item) =>
          item.id === taskId ? { ...item, status: nextStatus } : item,
        ),
      );
      showToast('success', `Task marked as ${nextStatus}.`);
    } catch (err) {
      showToast('error', formatFirestoreError(err));
    } finally {
      setUpdatingTaskIds((prev) => {
        const next = { ...prev };
        delete next[taskId];
        return next;
      });
    }
  };

  // Phase 2 Handlers: Client Activities
  const handleSaveActivity = async (input: ClientActivityInput) => {
    if (adminUser?.uid !== AUTHORIZED_ADMIN_UID) {
      setActivityFormError('Unauthorized action.');
      return;
    }

    setIsSavingActivity(true);
    setActivityFormError(null);
    try {
      await createClientActivity(input);
      setActivityModalOpen(false);
      setDefaultActivityClientId(null);
      setDefaultActivityProjectId(null);
      showToast('success', 'Client activity logged.');
    } catch (err) {
      setActivityFormError(formatFirestoreError(err));
    } finally {
      setIsSavingActivity(false);
    }
  };

  // Phase 2 Shared Deletion Handler
  const handleConfirmPhase2Delete = async () => {
    if (!confirmDeleteTarget || adminUser?.uid !== AUTHORIZED_ADMIN_UID) {
      return;
    }

    setIsDeletingPhase2(true);
    try {
      if (confirmDeleteTarget.kind === 'invoice') {
        const targetId = confirmDeleteTarget.invoice.id;
        await deleteInvoiceRecord(targetId);
        if (selectedInvoiceId === targetId) {
          setSelectedInvoiceId(null);
        }
        showToast(
          'success',
          `Deleted invoice ${confirmDeleteTarget.invoice.invoiceNumber} and linked payment records.`,
        );
      } else if (confirmDeleteTarget.kind === 'payment') {
        await deletePaymentRecord(
          confirmDeleteTarget.payment.id,
          confirmDeleteTarget.invoice,
          payments,
        );
        showToast('success', 'Payment record removed.');
      } else if (confirmDeleteTarget.kind === 'task') {
        await deleteTaskRecord(confirmDeleteTarget.task.id);
        showToast('success', 'Task deleted.');
      } else if (confirmDeleteTarget.kind === 'follow-up') {
        await deleteTaskRecord(confirmDeleteTarget.followUp.id);
        if (confirmDeleteTarget.followUp.inquiryId) {
          markAutoInquiryDismissed(confirmDeleteTarget.followUp.inquiryId);
        }
        showToast('success', 'Follow-up reminder deleted.');
      } else if (confirmDeleteTarget.kind === 'activity') {
        await deleteClientActivityRecord(confirmDeleteTarget.activity.id);
        showToast('success', 'Activity entry removed.');
      } else if (confirmDeleteTarget.kind === 'service') {
        await deleteServiceRecord(confirmDeleteTarget.service.id);
        showToast('success', `Deleted service "${confirmDeleteTarget.service.name}".`);
      } else if (confirmDeleteTarget.kind === 'opportunity') {
        await deleteOpportunityRecord(confirmDeleteTarget.opportunity.id);
        showToast('success', `Deleted opportunity "${confirmDeleteTarget.opportunity.title}".`);
      } else if (confirmDeleteTarget.kind === 'quotation') {
        const qId = confirmDeleteTarget.quotation.id;
        const latestQuotation =
          quotations.find((q) => q.id === qId) ?? confirmDeleteTarget.quotation;
        if (isQuotationConverted(latestQuotation)) {
          showToast('error', CONVERTED_QUOTATION_LOCKED_ERROR);
          setConfirmDeleteTarget(null);
          return;
        }
        await deleteQuotationRecord(qId, latestQuotation);
        if (selectedQuotationId === qId) setSelectedQuotationId(null);
        showToast('success', `Deleted quotation ${confirmDeleteTarget.quotation.quotationNumber}.`);
      } else if (confirmDeleteTarget.kind === 'campaign') {
        await deleteCampaignRecord(confirmDeleteTarget.campaign.id);
        showToast('success', `Deleted campaign "${confirmDeleteTarget.campaign.name}".`);
      }
      setConfirmDeleteTarget(null);
    } catch (err) {
      showToast('error', formatFirestoreError(err));
    } finally {
      setIsDeletingPhase2(false);
    }
  };

  // Phase 4 Handlers: Services, Opportunities, Quotations, Campaigns
  const handleSaveService = async (input: ServiceInput) => {
    if (adminUser?.uid !== AUTHORIZED_ADMIN_UID) {
      setServiceFormError('Unauthorized action.');
      return;
    }
    setIsSavingService(true);
    setServiceFormError(null);
    try {
      if (editingService) {
        await updateService(editingService.id, input);
        showToast('success', `Updated service "${input.name}".`);
      } else {
        await createService(input);
        showToast('success', `Created service "${input.name}".`);
      }
      setServiceModalOpen(false);
      setEditingService(null);
    } catch (err) {
      setServiceFormError(formatFirestoreError(err));
    } finally {
      setIsSavingService(false);
    }
  };

  const handleToggleServiceActive = async (service: ServiceItem) => {
    if (adminUser?.uid !== AUTHORIZED_ADMIN_UID) return;
    setUpdatingServiceIds((p) => ({ ...p, [service.id]: true }));
    try {
      await toggleServiceActive(service.id, !service.isActive);
      showToast(
        'success',
        `${service.name} marked as ${!service.isActive ? 'active' : 'inactive'}.`,
      );
    } catch (err) {
      showToast('error', formatFirestoreError(err));
    } finally {
      setUpdatingServiceIds((p) => {
        const next = { ...p };
        delete next[service.id];
        return next;
      });
    }
  };

  const handleSaveOpportunity = async (input: OpportunityInput) => {
    if (adminUser?.uid !== AUTHORIZED_ADMIN_UID) {
      setOpportunityFormError('Unauthorized action.');
      return;
    }
    setIsSavingOpportunity(true);
    setOpportunityFormError(null);
    try {
      if (editingOpportunity) {
        await updateOpportunity(editingOpportunity.id, input, editingOpportunity);
        showToast('success', `Updated opportunity "${input.title}".`);
      } else {
        await createOpportunity(input);
        showToast('success', `Added opportunity "${input.title}" to pipeline.`);
      }
      setOpportunityModalOpen(false);
      setEditingOpportunity(null);
      setDefaultOppClientId(null);
      setDefaultOppInquiryId(null);
    } catch (err) {
      setOpportunityFormError(formatFirestoreError(err));
    } finally {
      setIsSavingOpportunity(false);
    }
  };

  const handleChangeOpportunityStage = async (
    opp: Opportunity,
    nextStage: OpportunityStage,
    lostReason?: string,
  ) => {
    if (adminUser?.uid !== AUTHORIZED_ADMIN_UID) return;
    setUpdatingOpportunityIds((p) => ({ ...p, [opp.id]: true }));
    try {
      await updateOpportunityStage(opp, nextStage, lostReason);
      showToast('success', `Moved "${opp.title}" to ${nextStage}.`);
    } catch (err) {
      showToast('error', formatFirestoreError(err));
    } finally {
      setUpdatingOpportunityIds((p) => {
        const next = { ...p };
        delete next[opp.id];
        return next;
      });
    }
  };

  const handleAddInquiryToPipeline = async (inquiry: Inquiry) => {
    if (
      adminUser?.uid !== AUTHORIZED_ADMIN_UID ||
      addingPipelineIdsRef.current.has(inquiry.id)
    ) {
      return;
    }
    addingPipelineIdsRef.current.add(inquiry.id);
    try {
      const linkedClient = linkedClientsByInquiryId.get(inquiry.id);
      const intel = leadIntelMap.get(inquiry.id);
      const attr = marketingPerformance.inquiryChannelMap.get(inquiry.id);
      await createOpportunityFromInquiry(inquiry, {
        linkedClientId: linkedClient?.id ?? null,
        priority: intel?.priority ?? 'Medium',
        sourceChannel: attr?.channel ?? 'Unknown',
      });
      setSelectedInquiryId(null);
      setActiveView('pipeline');
      showToast('success', `Added "${inquiry.name}" to the Sales Pipeline.`);
    } catch (err) {
      showToast('error', formatFirestoreError(err));
    } finally {
      addingPipelineIdsRef.current.delete(inquiry.id);
    }
  };

  const handleSaveQuotation = async (input: QuotationInput) => {
    if (adminUser?.uid !== AUTHORIZED_ADMIN_UID) {
      setQuotationFormError('Unauthorized action.');
      return;
    }
    if (editingQuotation) {
      const latestQuotation =
        quotations.find((q) => q.id === editingQuotation.id) ?? editingQuotation;
      if (isQuotationConverted(latestQuotation)) {
        setQuotationFormError(CONVERTED_QUOTATION_LOCKED_ERROR);
        showToast('error', CONVERTED_QUOTATION_LOCKED_ERROR);
        return;
      }
    }
    setIsSavingQuotation(true);
    setQuotationFormError(null);
    try {
      if (editingQuotation) {
        await updateQuotation(editingQuotation.id, input, quotations);
        showToast('success', `Updated quotation ${input.quotationNumber}.`);
      } else {
        const newId = await createQuotation(input, quotations);
        setSelectedQuotationId(newId);
        setActiveView('quotations');
        showToast('success', `Created quotation ${input.quotationNumber}.`);
      }
      setQuotationModalOpen(false);
      setEditingQuotation(null);
      setDefaultQuoteClientId(null);
      setDefaultQuoteOpportunityId(null);
    } catch (err) {
      setQuotationFormError(formatFirestoreError(err));
    } finally {
      setIsSavingQuotation(false);
    }
  };

  const handleUpdateQuotationStatus = async (
    quotationId: string,
    nextStatus: QuotationStatus,
  ) => {
    if (adminUser?.uid !== AUTHORIZED_ADMIN_UID) return;
    const targetQuotation = quotations.find((q) => q.id === quotationId) ?? null;
    if (isQuotationConverted(targetQuotation)) {
      showToast('error', CONVERTED_QUOTATION_LOCKED_ERROR);
      return;
    }
    setUpdatingQuotationIds((p) => ({ ...p, [quotationId]: true }));
    try {
      await updateQuotationStatus(quotationId, nextStatus, targetQuotation);
      showToast('success', `Quotation status updated to ${nextStatus}.`);
    } catch (err) {
      showToast('error', formatFirestoreError(err));
    } finally {
      setUpdatingQuotationIds((p) => {
        const next = { ...p };
        delete next[quotationId];
        return next;
      });
    }
  };

  const handleConvertQuotationToInvoice = async (quotation: Quotation) => {
    if (adminUser?.uid !== AUTHORIZED_ADMIN_UID) return;
    setIsConvertingQuoteToInvoice(true);
    try {
      const { invoiceId, invoiceNumber } =
        await convertAcceptedQuotationToInvoice(quotation, invoices);
      if (automationConfig.autoLogClientActivities && quotation.clientId) {
        await logKeyBusinessActivity({
          eventKey: `qt_inv_${quotation.id}`,
          clientId: quotation.clientId,
          activityType: 'General Update',
          description: `Converted accepted quotation ${quotation.quotationNumber} into Draft invoice ${invoiceNumber}.`,
        }).catch(() => {});
      }
      setSelectedQuotationId(null);
      setSelectedInvoiceId(invoiceId);
      setActiveView('invoices');
      showToast(
        'success',
        `Created Draft invoice ${invoiceNumber} from quotation ${quotation.quotationNumber}.`,
      );
    } catch (err) {
      showToast('error', formatFirestoreError(err));
    } finally {
      setIsConvertingQuoteToInvoice(false);
    }
  };

  const handleSaveCampaign = async (input: CampaignInput) => {
    if (adminUser?.uid !== AUTHORIZED_ADMIN_UID) {
      setCampaignFormError('Unauthorized action.');
      return;
    }
    setIsSavingCampaign(true);
    setCampaignFormError(null);
    try {
      if (editingCampaign) {
        await updateCampaign(editingCampaign.id, input);
        showToast('success', `Updated campaign "${input.name}".`);
      } else {
        await createCampaign(input);
        showToast('success', `Created campaign "${input.name}".`);
      }
      setCampaignModalOpen(false);
      setEditingCampaign(null);
    } catch (err) {
      setCampaignFormError(formatFirestoreError(err));
    } finally {
      setIsSavingCampaign(false);
    }
  };

  // Phase 3 Handlers: Follow-Ups & Overdue Invoice Automation
  const handleSaveFollowUp = async (input: FollowUpInput) => {
    if (adminUser?.uid !== AUTHORIZED_ADMIN_UID) {
      setFollowUpFormError('Unauthorized action.');
      return;
    }

    setIsSavingFollowUp(true);
    setFollowUpFormError(null);
    try {
      if (editingFollowUp) {
        const existingTask = tasks.find((t) => t.id === editingFollowUp.id);
        await updateFollowUp(
          editingFollowUp.id,
          input,
          existingTask?.startDate ?? '',
        );
        setFollowUpModalOpen(false);
        setEditingFollowUp(null);
        showToast('success', `Updated follow-up "${input.title.trim()}".`);
      } else {
        await createFollowUp(input);
        setFollowUpModalOpen(false);
        setEditingFollowUp(null);
        showToast('success', `Scheduled follow-up "${input.title.trim()}".`);
      }
      setDefaultFollowUpClientId(null);
      setDefaultFollowUpInquiryId(null);
      setDefaultFollowUpDate(null);
    } catch (err) {
      setFollowUpFormError(formatFirestoreError(err));
    } finally {
      setIsSavingFollowUp(false);
    }
  };

  const handleCompleteFollowUp = async (item: FollowUpItem) => {
    if (adminUser?.uid !== AUTHORIZED_ADMIN_UID) {
      showToast('error', 'Unauthorized action.');
      return;
    }
    setUpdatingFollowUpIds((prev) => ({ ...prev, [item.id]: true }));
    try {
      await updateFollowUpStatus(item.id, 'Completed');
      if (automationConfig.autoLogClientActivities && item.clientId) {
        await logKeyBusinessActivity({
          eventKey: `fu_${item.id}`,
          clientId: item.clientId,
          projectId: item.projectId,
          activityType: 'Email Follow-up',
          description: `Completed follow-up: ${item.title}${
            item.notes ? ` — ${item.notes}` : ''
          }`,
        }).catch(() => {});
      }
      showToast('success', 'Follow-up marked as completed.');
    } catch (err) {
      showToast('error', formatFirestoreError(err));
    } finally {
      setUpdatingFollowUpIds((prev) => {
        const next = { ...prev };
        delete next[item.id];
        return next;
      });
    }
  };

  const handleReopenFollowUp = async (item: FollowUpItem) => {
    if (adminUser?.uid !== AUTHORIZED_ADMIN_UID) {
      showToast('error', 'Unauthorized action.');
      return;
    }
    setUpdatingFollowUpIds((prev) => ({ ...prev, [item.id]: true }));
    try {
      await updateFollowUpStatus(item.id, 'To Do');
      showToast('success', 'Follow-up reopened.');
    } catch (err) {
      showToast('error', formatFirestoreError(err));
    } finally {
      setUpdatingFollowUpIds((prev) => {
        const next = { ...prev };
        delete next[item.id];
        return next;
      });
    }
  };

  const handleScheduleOverdueInvoiceFollowUp = async (
    invoice: Invoice,
    client: Client | null,
  ) => {
    if (adminUser?.uid !== AUTHORIZED_ADMIN_UID) {
      showToast('error', 'Unauthorized action.');
      return;
    }
    try {
      const result = await ensureAutoFollowUpForOverdueInvoice(
        invoice,
        client,
        followUps,
        payments,
        automationConfig.defaultFollowUpTime,
      );
      if (result.created) {
        showToast(
          'success',
          `Scheduled collections follow-up for ${invoice.invoiceNumber}.`,
        );
      } else {
        showToast(
          'success',
          `An open follow-up already exists for ${invoice.invoiceNumber}.`,
        );
      }
    } catch (err) {
      showToast('error', formatFirestoreError(err));
    }
  };

  const handleNavigateSidebar = (view: DashboardView) => {
    if (view === 'clients') {
      setSelectedClientId(null);
    }
    if (view === 'invoices') {
      setSelectedInvoiceId(null);
    }
    if (view === 'quotations') {
      setSelectedQuotationId(null);
    }
    setActiveView(view);
  };

  const handleNavigateToInquiries = (filter: StatusFilter = 'All') => {
    setStatusFilter(filter);
    setActiveView('inquiries');
  };

  const handleNavigateToClients = () => {
    setSelectedClientId(null);
    setActiveView('clients');
  };

  const handleNavigateToProjects = (filter: ProjectStatusFilter = 'All') => {
    setProjectStatusFilter(filter);
    setActiveView('projects');
  };

  const handleNavigateToInvoices = (filter: InvoiceStatusFilter = 'All') => {
    setSelectedInvoiceId(null);
    setInvoiceStatusFilter(filter);
    setActiveView('invoices');
  };

  const handleNavigateToTasks = () => {
    setActiveView('tasks');
  };

  const handleOpenClientProfile = (client: Client) => {
    setSelectedClientId(client.id);
    setActiveView('clients');
  };

  const handleOpenInvoiceDetail = (invoice: Invoice) => {
    setSelectedInvoiceId(invoice.id);
    setActiveView('invoices');
  };

  const handleExportCsv = useCallback(
    (recordsToExport: Inquiry[]) => {
      if (authStatus !== 'authenticated' || adminUser?.uid !== AUTHORIZED_ADMIN_UID) {
        showToast(
          'error',
          'Unauthorized: Only the authorized administrator can export inquiries.',
        );
        return;
      }

      if (recordsToExport.length === 0) {
        showToast('error', 'No inquiry records available to export.');
        return;
      }

      try {
        const filename = exportInquiriesToCsv(recordsToExport);
        showToast(
          'success',
          `Exported ${recordsToExport.length} ${recordsToExport.length === 1 ? 'inquiry' : 'inquiries'} to ${filename}.`,
        );
      } catch (err) {
        showToast(
          'error',
          err instanceof Error ? err.message : 'Unable to export CSV.',
        );
      }
    },
    [authStatus, adminUser, showToast],
  );

  const handleExportWorkspaceBackup = useCallback(() => {
    if (
      authStatus !== 'authenticated' ||
      !adminUser ||
      adminUser.uid !== AUTHORIZED_ADMIN_UID
    ) {
      showToast(
        'error',
        'Only the authorized administrator can export workspace backups.',
      );
      return;
    }

    try {
      const result = exportWorkspaceBackupJson({
        inquiries,
        clients,
        projects,
        invoices,
        payments,
        tasks,
        clientActivities: activities,
        services,
        opportunities,
        quotations,
        campaigns,
      });
      showToast(
        'success',
        `Exported ${result.totalRecords} workspace records across 11 collections to ${result.filename}.`,
      );
    } catch (err) {
      showToast(
        'error',
        err instanceof Error ? err.message : 'Unable to export workspace backup.',
      );
    }
  }, [
    authStatus,
    adminUser,
    inquiries,
    clients,
    projects,
    invoices,
    payments,
    tasks,
    activities,
    services,
    opportunities,
    quotations,
    campaigns,
    showToast,
  ]);

  const stats = useMemo(() => computeInquiryStats(inquiries), [inquiries]);
  const projectStats = useMemo(() => computeProjectStats(projects), [projects]);

  const linkedClientsByInquiryId = useMemo(() => {
    const map = new Map<string, Client>();
    for (const c of clients) {
      if (c.sourceInquiryId) {
        map.set(c.sourceInquiryId, c);
      }
    }
    return map;
  }, [clients]);

  const followUps = useMemo(() => extractFollowUpsFromTasks(tasks), [tasks]);

  const leadIntelMap = useMemo(
    () =>
      buildLeadIntelligenceMap({
        inquiries,
        linkedClientsByInquiryId,
        followUps,
        config: automationConfig,
      }),
    [inquiries, linkedClientsByInquiryId, followUps, automationConfig],
  );

  const analytics = useMemo(
    () =>
      computeBusinessAnalytics({
        inquiries,
        clients,
        projects,
        invoices,
        payments,
        tasks,
        followUps,
        leadIntelMap,
        dateFilter: analyticsDateFilter,
      }),
    [
      inquiries,
      clients,
      projects,
      invoices,
      payments,
      tasks,
      followUps,
      leadIntelMap,
      analyticsDateFilter,
    ],
  );

  const notifications = useMemo(
    () =>
      buildNotificationFeed({
        followUps,
        tasks,
        inquiries,
        leadIntelMap,
        invoices,
        payments,
        clients,
      }),
    [followUps, tasks, inquiries, leadIntelMap, invoices, payments, clients],
  );

  const openFollowUpsCount = useMemo(
    () => followUps.filter((f) => f.status !== 'Completed').length,
    [followUps],
  );

  const openTasksCount = useMemo(
    () => tasks.filter((t) => t.status !== 'Completed').length,
    [tasks],
  );

  const opportunitiesByInquiryId = useMemo(() => {
    const map = new Map<string, Opportunity>();
    for (const opp of opportunities) {
      if (opp.inquiryId && !map.has(opp.inquiryId)) {
        map.set(opp.inquiryId, opp);
      }
    }
    return map;
  }, [opportunities]);

  const openPipelineCount = useMemo(
    () => opportunities.filter((o) => isOpenOpportunityStage(o.stage)).length,
    [opportunities],
  );

  const revenueForecast = useMemo(
    () =>
      computeRevenueForecast({
        opportunities,
        payments,
        invoices,
        stageWeights,
      }),
    [opportunities, payments, invoices, stageWeights],
  );

  const retentionIntelligence = useMemo(
    () =>
      computeClientRetentionIntelligence({
        clients,
        projects,
        invoices,
        payments,
        activities,
        inactivityDays: retentionThresholdDays,
      }),
    [clients, projects, invoices, payments, activities, retentionThresholdDays],
  );

  const marketingPerformance = useMemo(
    () =>
      computeMarketingPerformance({
        inquiries,
        clients,
        opportunities,
        payments,
        campaigns,
      }),
    [inquiries, clients, opportunities, payments, campaigns],
  );

  const selectedQuotation = useMemo(
    () => quotations.find((q) => q.id === selectedQuotationId) ?? null,
    [quotations, selectedQuotationId],
  );

  // Safe deduplicated workflow: automatically create follow-up task for new Pending inquiries
  useEffect(() => {
    if (
      authStatus !== 'authenticated' ||
      adminUser?.uid !== AUTHORIZED_ADMIN_UID ||
      isLoadingInquiries ||
      isLoadingTasks ||
      isLoadingClients ||
      !automationConfig.autoCreateInquiryFollowUp
    ) {
      return;
    }

    let cancelled = false;
    runPendingInquiryFollowUpAutomation({
      inquiries,
      tasks,
      linkedClientsByInquiryId,
      leadIntelMap,
      config: automationConfig,
      sessionAttemptedIds: sessionAutoFollowUpIdsRef.current,
    })
      .then((createdCount) => {
        if (!cancelled && createdCount > 0) {
          showToast(
            'success',
            `Auto-scheduled ${createdCount} follow-up reminder${
              createdCount === 1 ? '' : 's'
            } for pending inquiries.`,
          );
        }
      })
      .catch(() => {});

    return () => {
      cancelled = true;
    };
  }, [
    authStatus,
    adminUser,
    isLoadingInquiries,
    isLoadingTasks,
    isLoadingClients,
    inquiries,
    tasks,
    linkedClientsByInquiryId,
    leadIntelMap,
    automationConfig,
    showToast,
  ]);

  const handleSaveAutomationConfig = (nextConfig: AutomationRuleConfig) => {
    const saved = saveAutomationConfig(nextConfig);
    setAutomationConfig(saved);
    showToast('success', 'Automation & scoring rules saved.');
  };

  const handleRunManualAutomationSync = async () => {
    if (adminUser?.uid !== AUTHORIZED_ADMIN_UID) return;
    setIsSyncingAutomation(true);
    try {
      sessionAutoFollowUpIdsRef.current.clear();
      const createdCount = await runPendingInquiryFollowUpAutomation({
        inquiries,
        tasks,
        linkedClientsByInquiryId,
        leadIntelMap,
        config: { ...automationConfig, autoCreateInquiryFollowUp: true },
        sessionAttemptedIds: sessionAutoFollowUpIdsRef.current,
      });
      showToast(
        'success',
        createdCount > 0
          ? `Created ${createdCount} missing inquiry follow-up${
              createdCount === 1 ? '' : 's'
            }.`
          : 'All open Pending inquiries already have follow-ups.',
      );
    } catch (err) {
      showToast('error', formatFirestoreError(err));
    } finally {
      setIsSyncingAutomation(false);
    }
  };

  const handleSelectNotification = (item: NotificationItem) => {
    if (item.targetView === 'inquiries') {
      setActiveView('inquiries');
      if (item.entityId) setSelectedInquiryId(item.entityId);
    } else if (item.targetView === 'invoices') {
      setActiveView('invoices');
      if (item.entityId) setSelectedInvoiceId(item.entityId);
    } else if (item.targetView === 'clients') {
      setActiveView('clients');
      if (item.entityId) setSelectedClientId(item.entityId);
    } else {
      setActiveView(item.targetView);
    }
  };

  const selectedInquiry = useMemo(
    () => inquiries.find((item) => item.id === selectedInquiryId) ?? null,
    [inquiries, selectedInquiryId],
  );

  const selectedClient = useMemo(
    () => clients.find((item) => item.id === selectedClientId) ?? null,
    [clients, selectedClientId],
  );

  const selectedClientProjects = useMemo(
    () =>
      selectedClient
        ? projects.filter((p) => p.clientId === selectedClient.id)
        : [],
    [projects, selectedClient],
  );

  const selectedClientInvoices = useMemo(
    () =>
      selectedClient
        ? invoices.filter((inv) => inv.clientId === selectedClient.id)
        : [],
    [invoices, selectedClient],
  );

  const selectedClientActivities = useMemo(
    () =>
      selectedClient
        ? activities.filter((act) => act.clientId === selectedClient.id)
        : [],
    [activities, selectedClient],
  );

  const selectedClientSourceInquiry = useMemo(
    () =>
      selectedClient?.sourceInquiryId
        ? inquiries.find((i) => i.id === selectedClient.sourceInquiryId) ?? null
        : null,
    [inquiries, selectedClient],
  );

  const selectedProject = useMemo(
    () => projects.find((p) => p.id === selectedProjectId) ?? null,
    [projects, selectedProjectId],
  );

  const selectedProjectClient = useMemo(
    () =>
      selectedProject
        ? clients.find((c) => c.id === selectedProject.clientId) ?? null
        : null,
    [clients, selectedProject],
  );

  const selectedProjectTasks = useMemo(
    () =>
      selectedProject
        ? tasks.filter((t) => t.projectId === selectedProject.id)
        : [],
    [tasks, selectedProject],
  );

  const selectedInvoice = useMemo(
    () => invoices.find((inv) => inv.id === selectedInvoiceId) ?? null,
    [invoices, selectedInvoiceId],
  );

  const selectedInvoiceClient = useMemo(
    () =>
      selectedInvoice
        ? clients.find((c) => c.id === selectedInvoice.clientId) ?? null
        : null,
    [clients, selectedInvoice],
  );

  const selectedInvoiceProject = useMemo(
    () =>
      selectedInvoice?.projectId
        ? projects.find((p) => p.id === selectedInvoice.projectId) ?? null
        : null,
    [projects, selectedInvoice],
  );

  const paymentModalInvoice = useMemo(
    () => invoices.find((inv) => inv.id === paymentModalInvoiceId) ?? null,
    [invoices, paymentModalInvoiceId],
  );

  const convertLinkedClient = useMemo(
    () =>
      convertTarget
        ? linkedClientsByInquiryId.get(convertTarget.id) ?? null
        : null,
    [convertTarget, linkedClientsByInquiryId],
  );

  const convertEmailMatch = useMemo(() => {
    if (!convertTarget || !convertTarget.email) return null;
    const normalized = convertTarget.email.trim().toLowerCase();
    return (
      clients.find(
        (c) =>
          c.email.trim().toLowerCase() === normalized &&
          c.sourceInquiryId !== convertTarget.id,
      ) ?? null
    );
  }, [convertTarget, clients]);

  const isLoadingAny =
    isLoadingInquiries ||
    isLoadingClients ||
    isLoadingProjects ||
    isLoadingInvoices ||
    isLoadingPayments ||
    isLoadingTasks ||
    isLoadingActivities;
  const overviewError =
    inquiriesError ||
    clientsError ||
    projectsError ||
    invoicesError ||
    paymentsError ||
    tasksError ||
    activitiesError;

  const confirmDeleteCopy = useMemo(() => {
    if (!confirmDeleteTarget) {
      return { title: '', description: '', confirmLabel: 'Delete' };
    }
    switch (confirmDeleteTarget.kind) {
      case 'invoice':
        return {
          title: `Delete Invoice ${confirmDeleteTarget.invoice.invoiceNumber}?`,
          description:
            'This permanently removes the invoice and any payment records associated with it. Client and project records remain untouched.',
          confirmLabel: 'Delete Invoice',
        };
      case 'payment':
        return {
          title: 'Remove Payment Record?',
          description:
            'Removing this payment record will recalculate the invoice outstanding balance and update the invoice status accordingly.',
          confirmLabel: 'Remove Payment',
        };
      case 'task':
        return {
          title: `Delete Task "${confirmDeleteTarget.task.title}"?`,
          description:
            'This permanently removes the task from your workspace. Linked client and project records remain intact.',
          confirmLabel: 'Delete Task',
        };
      case 'follow-up':
        return {
          title: `Delete Follow-Up "${confirmDeleteTarget.followUp.title}"?`,
          description:
            'This removes the scheduled follow-up reminder. Linked inquiries and client records remain untouched.',
          confirmLabel: 'Delete Follow-Up',
        };
      case 'activity':
        return {
          title: 'Delete Activity Entry?',
          description:
            'This permanently removes this communication note from the client activity history.',
          confirmLabel: 'Delete Entry',
        };
      case 'service':
        return {
          title: `Delete Service "${confirmDeleteTarget.service.name}"?`,
          description:
            'This permanently removes the service and its packages from your catalog. Existing quotations and invoices remain unchanged.',
          confirmLabel: 'Delete Service',
        };
      case 'opportunity':
        return {
          title: `Delete Opportunity "${confirmDeleteTarget.opportunity.title}"?`,
          description:
            'This removes the opportunity from your Sales Pipeline and revenue forecasts.',
          confirmLabel: 'Delete Opportunity',
        };
      case 'quotation':
        return {
          title: `Delete Quotation ${confirmDeleteTarget.quotation.quotationNumber}?`,
          description:
            'This permanently removes the quotation document. Any invoices already generated remain intact.',
          confirmLabel: 'Delete Quotation',
        };
      case 'campaign':
        return {
          title: `Delete Campaign "${confirmDeleteTarget.campaign.name}"?`,
          description:
            'This removes the campaign record. Inquiries and clients linked to it remain untouched.',
          confirmLabel: 'Delete Campaign',
        };
    }
  }, [confirmDeleteTarget]);

  const activeServicesCount = useMemo(
    () => services.filter((s) => s.isActive).length,
    [services],
  );

  if (authStatus === 'checking') {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-[#070913] px-4 text-slate-300">
        <Loader2 className="h-7 w-7 animate-spin text-violet-400" aria-hidden="true" />
        <p className="mt-3 text-sm font-medium text-slate-300">
          Verifying administrator session...
        </p>
      </div>
    );
  }

  if (authStatus !== 'authenticated' || !adminUser) {
    return (
      <LoginScreen
        onLogin={handleLogin}
        authError={authError}
        accessDenied={accessDenied}
        isSubmitting={isLoggingIn}
      />
    );
  }

  const viewLabel =
    activeView === 'overview'
      ? 'Overview'
      : activeView === 'inquiries'
        ? 'Inquiries'
        : activeView === 'follow-ups'
          ? 'Follow-Up Center'
          : activeView === 'clients'
            ? 'Clients'
            : activeView === 'projects'
              ? 'Projects'
              : activeView === 'invoices'
                ? 'Invoices'
                : activeView === 'tasks'
                  ? 'Tasks'
                  : activeView === 'activity'
                    ? 'Activity History'
                    : activeView === 'services'
                      ? 'Services & Packages'
                      : activeView === 'pipeline'
                        ? 'Sales Pipeline'
                        : activeView === 'quotations'
                          ? 'Quotations'
                          : activeView === 'forecasting'
                            ? 'Forecasting'
                            : activeView === 'retention'
                              ? 'Client Retention'
                              : 'Marketing';

  return (
    <div className="min-h-screen overflow-x-clip bg-[#070913] text-slate-100">
      <Sidebar
        activeView={activeView}
        onNavigate={handleNavigateSidebar}
        userEmail={adminUser.email}
        userUid={adminUser.uid}
        pendingCount={stats.pending}
        totalCount={stats.total}
        openFollowUpsCount={openFollowUpsCount}
        clientsCount={clients.length}
        activeProjectsCount={projectStats.active}
        invoicesCount={invoices.length}
        openTasksCount={openTasksCount}
        activitiesCount={activities.length}
        servicesCount={activeServicesCount}
        openPipelineCount={openPipelineCount}
        quotationsCount={quotations.length}
        inactiveClientsCount={retentionIntelligence.inactiveClientsCount}
        campaignsCount={campaigns.length}
        onLogout={handleLogout}
        isLoggingOut={isLoggingOut}
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
      />

      {/* Main Content Area */}
      <div className="flex min-h-screen min-w-0 flex-col lg:pl-64 print:pl-0">
        {/* Top Bar */}
        <header className="no-print sticky top-0 z-20 flex h-16 items-center justify-between gap-4 border-b border-slate-800/80 bg-[#070913]/90 px-4 backdrop-blur-md sm:px-6 lg:px-8">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open navigation menu"
              className="flex h-10 w-10 items-center justify-center rounded-xl border border-slate-800 bg-[#0D1120] text-slate-300 hover:text-white lg:hidden"
            >
              <Menu className="h-5 w-5" aria-hidden="true" />
            </button>

            <nav aria-label="Breadcrumb" className="flex items-center gap-2 text-sm min-w-0">
              <span className="font-semibold text-slate-200 whitespace-nowrap">
                ELEVATE Admin
              </span>
              <span className="text-slate-600" aria-hidden="true">
                /
              </span>
              <span className="font-medium text-violet-300 truncate">
                {viewLabel}
              </span>
              {activeView === 'clients' && selectedClient && (
                <>
                  <span className="text-slate-600 hidden sm:inline" aria-hidden="true">
                    /
                  </span>
                  <span className="hidden sm:inline text-slate-300 truncate max-w-[180px]">
                    {selectedClient.fullName}
                  </span>
                </>
              )}
              {activeView === 'invoices' && selectedInvoice && (
                <>
                  <span className="text-slate-600 hidden sm:inline" aria-hidden="true">
                    /
                  </span>
                  <span className="hidden sm:inline font-mono text-xs text-slate-300 truncate max-w-[180px]">
                    {selectedInvoice.invoiceNumber}
                  </span>
                </>
              )}
            </nav>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <NotificationCenter
              notifications={notifications}
              onSelectNotification={handleSelectNotification}
            />

            <button
              type="button"
              onClick={handleRefresh}
              disabled={isRefreshing || isLoadingAny}
              className="inline-flex h-9 items-center gap-2 rounded-xl border border-slate-800 bg-[#0D1120] px-3.5 text-xs font-medium text-slate-200 transition-colors hover:border-violet-500/40 hover:text-white whitespace-nowrap shrink-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-violet-500 disabled:opacity-60"
            >
              <RefreshCw
                className={`h-3.5 w-3.5 text-violet-400 ${
                  isRefreshing ? 'animate-spin' : ''
                }`}
                aria-hidden="true"
              />
              <span className="hidden sm:inline">
                {isRefreshing ? 'Refreshing...' : 'Refresh'}
              </span>
            </button>

            <button
              type="button"
              onClick={handleLogout}
              disabled={isLoggingOut}
              className="hidden sm:inline-flex h-9 items-center gap-2 rounded-xl border border-slate-800 bg-[#0D1120] px-3.5 text-xs font-medium text-slate-300 transition-colors hover:border-slate-700 hover:text-white whitespace-nowrap shrink-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-violet-500 disabled:opacity-60"
            >
              <LogOut className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
              <span>Sign Out</span>
            </button>
          </div>
        </header>

        {/* Viewport Content */}
        <main className="mx-auto w-full min-w-0 max-w-7xl flex-1 px-4 py-6 sm:px-6 lg:px-8 lg:py-8 print:p-0">
          {activeView === 'overview' && (
            <OverviewView
              inquiries={inquiries}
              stats={stats}
              clientsCount={clients.length}
              projectStats={projectStats}
              analytics={analytics}
              dateFilter={analyticsDateFilter}
              onDateFilterChange={setAnalyticsDateFilter}
              followUps={followUps}
              leadIntelMap={leadIntelMap}
              adminEmail={adminUser.email}
              adminDisplayName={adminUser.displayName}
              isLoading={isLoadingAny}
              error={overviewError}
              onRefresh={handleRefresh}
              onOpenAutomationSettings={() => setAutomationSettingsOpen(true)}
              onNavigateToInquiries={handleNavigateToInquiries}
              onNavigateToFollowUps={() => setActiveView('follow-ups')}
              onNavigateToClients={handleNavigateToClients}
              onNavigateToProjects={handleNavigateToProjects}
              onNavigateToInvoices={handleNavigateToInvoices}
              onNavigateToTasks={handleNavigateToTasks}
              onSelectInquiry={(item) => setSelectedInquiryId(item.id)}
              onSwitchView={handleNavigateSidebar}
            />
          )}

          {activeView === 'inquiries' && (
            <InquiriesView
              inquiries={inquiries}
              stats={stats}
              leadIntelMap={leadIntelMap}
              isLoading={isLoadingInquiries}
              error={inquiriesError}
              searchQuery={searchQuery}
              onSearchChange={setSearchQuery}
              statusFilter={statusFilter}
              onStatusFilterChange={setStatusFilter}
              updatingIds={updatingInquiryIds}
              linkedClientsByInquiryId={linkedClientsByInquiryId}
              opportunitiesByInquiryId={opportunitiesByInquiryId}
              canExport={
                authStatus === 'authenticated' &&
                adminUser.uid === AUTHORIZED_ADMIN_UID
              }
              onExportCsv={handleExportCsv}
              onUpdateStatus={handleUpdateInquiryStatus}
              onRequestDelete={(item) => setDeleteTarget(item)}
              onRequestConvertToClient={(item) => setConvertTarget(item)}
              onAddToPipeline={handleAddInquiryToPipeline}
              onViewOpportunity={() => setActiveView('pipeline')}
              onScheduleFollowUp={(item) => {
                setEditingFollowUp(null);
                setDefaultFollowUpInquiryId(item.id);
                setDefaultFollowUpClientId(
                  linkedClientsByInquiryId.get(item.id)?.id ?? null,
                );
                setDefaultFollowUpDate(null);
                setFollowUpFormError(null);
                setFollowUpModalOpen(true);
              }}
              onViewClient={handleOpenClientProfile}
              onSelectInquiry={(item) => setSelectedInquiryId(item.id)}
              onRefresh={handleRefresh}
            />
          )}

          {activeView === 'follow-ups' && (
            <FollowUpsView
              followUps={followUps}
              clients={clients}
              inquiries={inquiries}
              isLoading={isLoadingTasks}
              error={tasksError}
              updatingIds={updatingFollowUpIds}
              onCreateFollowUp={(dateIso) => {
                setEditingFollowUp(null);
                setDefaultFollowUpClientId(null);
                setDefaultFollowUpInquiryId(null);
                setDefaultFollowUpDate(dateIso ?? null);
                setFollowUpFormError(null);
                setFollowUpModalOpen(true);
              }}
              onEditFollowUp={(item) => {
                setEditingFollowUp(item);
                setDefaultFollowUpClientId(null);
                setDefaultFollowUpInquiryId(null);
                setDefaultFollowUpDate(null);
                setFollowUpFormError(null);
                setFollowUpModalOpen(true);
              }}
              onCompleteFollowUp={handleCompleteFollowUp}
              onReopenFollowUp={handleReopenFollowUp}
              onDeleteFollowUp={(item) =>
                setConfirmDeleteTarget({ kind: 'follow-up', followUp: item })
              }
              onSelectClient={handleOpenClientProfile}
              onSelectInquiry={(item) => setSelectedInquiryId(item.id)}
              onRefresh={handleRefresh}
            />
          )}

          {activeView === 'clients' &&
            (selectedClient ? (
              <ClientProfileView
                client={selectedClient}
                projects={selectedClientProjects}
                invoices={selectedClientInvoices}
                payments={payments}
                activities={selectedClientActivities}
                sourceInquiry={selectedClientSourceInquiry}
                updatingProjectIds={updatingProjectIds}
                onBack={() => setSelectedClientId(null)}
                onEditClient={(client) => {
                  setEditingClient(client);
                  setClientFormError(null);
                  setClientModalOpen(true);
                }}
                onCreateProjectForClient={(clientId) => {
                  setEditingProject(null);
                  setDefaultProjectClientId(clientId);
                  setProjectFormError(null);
                  setProjectModalOpen(true);
                }}
                onCreateInvoiceForClient={(clientId) => {
                  setEditingInvoice(null);
                  setDefaultInvoiceClientId(clientId);
                  setDefaultInvoiceProjectId(null);
                  setInvoiceFormError(null);
                  setInvoiceModalOpen(true);
                }}
                onLogActivityForClient={(clientId) => {
                  setDefaultActivityClientId(clientId);
                  setDefaultActivityProjectId(null);
                  setActivityFormError(null);
                  setActivityModalOpen(true);
                }}
                onDeleteActivity={(activity) =>
                  setConfirmDeleteTarget({ kind: 'activity', activity })
                }
                onSelectProject={(project) => setSelectedProjectId(project.id)}
                onSelectInvoice={handleOpenInvoiceDetail}
                onUpdateProjectStatus={handleUpdateProjectStatus}
                onViewSourceInquiry={(inquiry) => setSelectedInquiryId(inquiry.id)}
              />
            ) : (
              <ClientsView
                clients={clients}
                projects={projects}
                isLoading={isLoadingClients}
                error={clientsError}
                searchQuery={clientSearchQuery}
                onSearchChange={setClientSearchQuery}
                onAddClient={() => {
                  setEditingClient(null);
                  setClientFormError(null);
                  setClientModalOpen(true);
                }}
                onEditClient={(client) => {
                  setEditingClient(client);
                  setClientFormError(null);
                  setClientModalOpen(true);
                }}
                onSelectClient={(client) => setSelectedClientId(client.id)}
                onRefresh={handleRefresh}
              />
            ))}

          {activeView === 'projects' && (
            <ProjectsView
              projects={projects}
              clients={clients}
              stats={projectStats}
              isLoading={isLoadingProjects}
              error={projectsError}
              searchQuery={projectSearchQuery}
              onSearchChange={setProjectSearchQuery}
              statusFilter={projectStatusFilter}
              onStatusFilterChange={setProjectStatusFilter}
              updatingIds={updatingProjectIds}
              onCreateProject={() => {
                setEditingProject(null);
                setDefaultProjectClientId(null);
                setProjectFormError(null);
                setProjectModalOpen(true);
              }}
              onEditProject={(project) => {
                setEditingProject(project);
                setDefaultProjectClientId(null);
                setProjectFormError(null);
                setProjectModalOpen(true);
              }}
              onSelectProject={(project) => setSelectedProjectId(project.id)}
              onUpdateStatus={handleUpdateProjectStatus}
              onSelectClientProfile={handleOpenClientProfile}
              onRefresh={handleRefresh}
            />
          )}

          {activeView === 'invoices' &&
            (selectedInvoice ? (
              <InvoiceDetailView
                invoice={selectedInvoice}
                client={selectedInvoiceClient}
                project={selectedInvoiceProject}
                payments={payments}
                isUpdatingStatus={Boolean(updatingInvoiceIds[selectedInvoice.id])}
                onBack={() => setSelectedInvoiceId(null)}
                onEditInvoice={(inv) => {
                  setEditingInvoice(inv);
                  setDefaultInvoiceClientId(null);
                  setDefaultInvoiceProjectId(null);
                  setInvoiceFormError(null);
                  setInvoiceModalOpen(true);
                }}
                onDeleteInvoice={(inv) =>
                  setConfirmDeleteTarget({ kind: 'invoice', invoice: inv })
                }
                onUpdateStatus={handleUpdateInvoiceStatus}
                onRecordPayment={() => {
                  setEditingPayment(null);
                  setPaymentModalInvoiceId(selectedInvoice.id);
                  setPaymentFormError(null);
                  setPaymentModalOpen(true);
                }}
                onEditPayment={(payment) => {
                  setEditingPayment(payment);
                  setPaymentModalInvoiceId(selectedInvoice.id);
                  setPaymentFormError(null);
                  setPaymentModalOpen(true);
                }}
                onDeletePayment={(payment) =>
                  setConfirmDeleteTarget({
                    kind: 'payment',
                    payment,
                    invoice: selectedInvoice,
                  })
                }
                onScheduleOverdueFollowUp={handleScheduleOverdueInvoiceFollowUp}
                onLogOverdueActivity={(inv, cli) => {
                  setDefaultActivityClientId(cli.id);
                  setDefaultActivityProjectId(inv.projectId ?? null);
                  setActivityFormError(null);
                  setActivityModalOpen(true);
                }}
                onViewClientProfile={handleOpenClientProfile}
              />
            ) : (
              <InvoicesView
                invoices={invoices}
                payments={payments}
                clients={clients}
                projects={projects}
                isLoading={isLoadingInvoices || isLoadingPayments}
                error={invoicesError || paymentsError}
                searchQuery={invoiceSearchQuery}
                onSearchChange={setInvoiceSearchQuery}
                statusFilter={invoiceStatusFilter}
                onStatusFilterChange={setInvoiceStatusFilter}
                updatingIds={updatingInvoiceIds}
                onCreateInvoice={() => {
                  setEditingInvoice(null);
                  setDefaultInvoiceClientId(null);
                  setDefaultInvoiceProjectId(null);
                  setInvoiceFormError(null);
                  setInvoiceModalOpen(true);
                }}
                onEditInvoice={(inv) => {
                  setEditingInvoice(inv);
                  setDefaultInvoiceClientId(null);
                  setDefaultInvoiceProjectId(null);
                  setInvoiceFormError(null);
                  setInvoiceModalOpen(true);
                }}
                onSelectInvoice={(inv) => setSelectedInvoiceId(inv.id)}
                onDeleteInvoice={(inv) =>
                  setConfirmDeleteTarget({ kind: 'invoice', invoice: inv })
                }
                onUpdateStatus={handleUpdateInvoiceStatus}
                onScheduleOverdueFollowUp={handleScheduleOverdueInvoiceFollowUp}
                onSelectClientProfile={handleOpenClientProfile}
                onRefresh={handleRefresh}
              />
            ))}

          {activeView === 'tasks' && (
            <TasksView
              tasks={tasks}
              clients={clients}
              projects={projects}
              isLoading={isLoadingTasks}
              error={tasksError}
              searchQuery={taskSearchQuery}
              onSearchChange={setTaskSearchQuery}
              statusFilter={taskStatusFilter}
              onStatusFilterChange={setTaskStatusFilter}
              priorityFilter={taskPriorityFilter}
              onPriorityFilterChange={setTaskPriorityFilter}
              updatingIds={updatingTaskIds}
              onCreateTask={() => {
                setEditingTask(null);
                setDefaultTaskClientId(null);
                setDefaultTaskProjectId(null);
                setTaskFormError(null);
                setTaskModalOpen(true);
              }}
              onEditTask={(task) => {
                setEditingTask(task);
                setDefaultTaskClientId(null);
                setDefaultTaskProjectId(null);
                setTaskFormError(null);
                setTaskModalOpen(true);
              }}
              onDeleteTask={(task) =>
                setConfirmDeleteTarget({ kind: 'task', task })
              }
              onUpdateStatus={handleUpdateTaskStatus}
              onSelectClientProfile={handleOpenClientProfile}
              onSelectProject={(project) => setSelectedProjectId(project.id)}
              onRefresh={handleRefresh}
            />
          )}

          {activeView === 'activity' && (
            <ActivityHistoryView
              activities={activities}
              clients={clients}
              projects={projects}
              isLoading={isLoadingActivities}
              error={activitiesError}
              searchQuery={activitySearchQuery}
              onSearchChange={setActivitySearchQuery}
              typeFilter={activityTypeFilter}
              onTypeFilterChange={setActivityTypeFilter}
              clientFilterId={activityClientFilterId}
              onClientFilterChange={setActivityClientFilterId}
              onLogActivity={() => {
                setDefaultActivityClientId(activityClientFilterId || null);
                setDefaultActivityProjectId(null);
                setActivityFormError(null);
                setActivityModalOpen(true);
              }}
              onDeleteActivity={(activity) =>
                setConfirmDeleteTarget({ kind: 'activity', activity })
              }
              onSelectClientProfile={handleOpenClientProfile}
              onSelectProject={(project) => setSelectedProjectId(project.id)}
              onRefresh={handleRefresh}
            />
          )}

          {activeView === 'services' && (
            <ServicesView
              services={services}
              isLoading={isLoadingServices}
              error={servicesError}
              updatingIds={updatingServiceIds}
              onCreateService={() => {
                setEditingService(null);
                setServiceFormError(null);
                setServiceModalOpen(true);
              }}
              onEditService={(srv) => {
                setEditingService(srv);
                setServiceFormError(null);
                setServiceModalOpen(true);
              }}
              onToggleActive={handleToggleServiceActive}
              onDeleteService={(srv) =>
                setConfirmDeleteTarget({ kind: 'service', service: srv })
              }
              onRefresh={handleRefresh}
            />
          )}

          {activeView === 'pipeline' && (
            <PipelineView
              opportunities={opportunities}
              clients={clients}
              services={services}
              isLoading={isLoadingOpportunities}
              error={opportunitiesError}
              updatingIds={updatingOpportunityIds}
              onCreateOpportunity={() => {
                setEditingOpportunity(null);
                setDefaultOppClientId(null);
                setDefaultOppInquiryId(null);
                setOpportunityFormError(null);
                setOpportunityModalOpen(true);
              }}
              onEditOpportunity={(opp) => {
                setEditingOpportunity(opp);
                setDefaultOppClientId(null);
                setDefaultOppInquiryId(null);
                setOpportunityFormError(null);
                setOpportunityModalOpen(true);
              }}
              onChangeStage={handleChangeOpportunityStage}
              onDeleteOpportunity={(opp) =>
                setConfirmDeleteTarget({ kind: 'opportunity', opportunity: opp })
              }
              onCreateQuotationFromOpp={(opp) => {
                setEditingQuotation(null);
                setDefaultQuoteClientId(opp.clientId);
                setDefaultQuoteOpportunityId(opp.id);
                setQuotationFormError(null);
                setQuotationModalOpen(true);
              }}
              onSelectClientProfile={handleOpenClientProfile}
              onRefresh={handleRefresh}
            />
          )}

          {activeView === 'quotations' &&
            (selectedQuotation ? (
              <QuotationDetailView
                quotation={selectedQuotation}
                client={
                  clients.find((c) => c.id === selectedQuotation.clientId) ??
                  null
                }
                opportunity={
                  selectedQuotation.opportunityId
                    ? opportunities.find(
                        (o) => o.id === selectedQuotation.opportunityId,
                      ) ?? null
                    : null
                }
                convertedInvoice={
                  selectedQuotation.convertedInvoiceId
                    ? invoices.find(
                        (i) => i.id === selectedQuotation.convertedInvoiceId,
                      ) ?? null
                    : null
                }
                isUpdatingStatus={Boolean(
                  updatingQuotationIds[selectedQuotation.id],
                )}
                isConvertingToInvoice={isConvertingQuoteToInvoice}
                onBack={() => setSelectedQuotationId(null)}
                onEditQuotation={(qt) => {
                  if (isQuotationConverted(qt)) {
                    showToast('error', CONVERTED_QUOTATION_LOCKED_ERROR);
                    return;
                  }
                  setEditingQuotation(qt);
                  setDefaultQuoteClientId(null);
                  setDefaultQuoteOpportunityId(null);
                  setQuotationFormError(null);
                  setQuotationModalOpen(true);
                }}
                onDeleteQuotation={(qt) => {
                  if (isQuotationConverted(qt)) {
                    showToast('error', CONVERTED_QUOTATION_LOCKED_ERROR);
                    return;
                  }
                  setConfirmDeleteTarget({ kind: 'quotation', quotation: qt });
                }}
                onUpdateStatus={handleUpdateQuotationStatus}
                onConvertToInvoice={handleConvertQuotationToInvoice}
                onViewInvoice={handleOpenInvoiceDetail}
                onViewClientProfile={handleOpenClientProfile}
              />
            ) : (
              <QuotationsView
                quotations={quotations}
                clients={clients}
                isLoading={isLoadingQuotations}
                error={quotationsError}
                updatingIds={updatingQuotationIds}
                onCreateQuotation={() => {
                  setEditingQuotation(null);
                  setDefaultQuoteClientId(null);
                  setDefaultQuoteOpportunityId(null);
                  setQuotationFormError(null);
                  setQuotationModalOpen(true);
                }}
                onEditQuotation={(qt) => {
                  if (isQuotationConverted(qt)) {
                    showToast('error', CONVERTED_QUOTATION_LOCKED_ERROR);
                    return;
                  }
                  setEditingQuotation(qt);
                  setDefaultQuoteClientId(null);
                  setDefaultQuoteOpportunityId(null);
                  setQuotationFormError(null);
                  setQuotationModalOpen(true);
                }}
                onSelectQuotation={(qt) => setSelectedQuotationId(qt.id)}
                onDeleteQuotation={(qt) => {
                  if (isQuotationConverted(qt)) {
                    showToast('error', CONVERTED_QUOTATION_LOCKED_ERROR);
                    return;
                  }
                  setConfirmDeleteTarget({ kind: 'quotation', quotation: qt });
                }}
                onUpdateStatus={handleUpdateQuotationStatus}
                onSelectClientProfile={handleOpenClientProfile}
                onRefresh={handleRefresh}
              />
            ))}

          {activeView === 'forecasting' && (
            <ForecastingView
              forecast={revenueForecast}
              stageWeights={stageWeights}
              onSaveStageWeights={(next) => {
                const saved = saveStageWeights(next);
                setStageWeights(saved);
                showToast('success', 'Forecast stage probability weights updated.');
              }}
              onNavigateToPipeline={() => setActiveView('pipeline')}
            />
          )}

          {activeView === 'retention' && (
            <RetentionView
              retention={retentionIntelligence}
              onThresholdChange={(days) => {
                const saved = saveRetentionThresholdDays(days);
                setRetentionThresholdDays(saved);
              }}
              onSelectClientProfile={handleOpenClientProfile}
              onScheduleFollowUpForClient={(cli) => {
                setEditingFollowUp(null);
                setDefaultFollowUpClientId(cli.id);
                setDefaultFollowUpInquiryId(null);
                setDefaultFollowUpDate(null);
                setFollowUpFormError(null);
                setFollowUpModalOpen(true);
              }}
              onLogActivityForClient={(cli) => {
                setDefaultActivityClientId(cli.id);
                setDefaultActivityProjectId(null);
                setActivityFormError(null);
                setActivityModalOpen(true);
              }}
            />
          )}

          {activeView === 'marketing' && (
            <MarketingView
              performance={marketingPerformance}
              isLoading={isLoadingCampaigns}
              error={campaignsError}
              onCreateCampaign={() => {
                setEditingCampaign(null);
                setCampaignFormError(null);
                setCampaignModalOpen(true);
              }}
              onEditCampaign={(camp) => {
                setEditingCampaign(camp);
                setCampaignFormError(null);
                setCampaignModalOpen(true);
              }}
              onDeleteCampaign={(camp) =>
                setConfirmDeleteTarget({ kind: 'campaign', campaign: camp })
              }
              onRefresh={handleRefresh}
            />
          )}
        </main>
      </div>

      {/* Inquiry Modals */}
      <InquiryDetailModal
        inquiry={selectedInquiry}
        intelligence={
          selectedInquiry
            ? leadIntelMap.get(selectedInquiry.id) ?? null
            : null
        }
        linkedClient={
          selectedInquiry
            ? linkedClientsByInquiryId.get(selectedInquiry.id) ?? null
            : null
        }
        linkedOpportunity={
          selectedInquiry
            ? opportunitiesByInquiryId.get(selectedInquiry.id) ?? null
            : null
        }
        isUpdating={Boolean(selectedInquiry && updatingInquiryIds[selectedInquiry.id])}
        onClose={() => setSelectedInquiryId(null)}
        onUpdateStatus={handleUpdateInquiryStatus}
        onRequestDelete={(item) => setDeleteTarget(item)}
        onRequestConvertToClient={(item) => setConvertTarget(item)}
        onAddToPipeline={handleAddInquiryToPipeline}
        onViewOpportunity={() => setActiveView('pipeline')}
        onScheduleFollowUp={(item) => {
          setEditingFollowUp(null);
          setDefaultFollowUpInquiryId(item.id);
          setDefaultFollowUpClientId(
            linkedClientsByInquiryId.get(item.id)?.id ?? null,
          );
          setDefaultFollowUpDate(null);
          setFollowUpFormError(null);
          setFollowUpModalOpen(true);
        }}
        onViewClient={handleOpenClientProfile}
      />

      <DeleteConfirmModal
        inquiry={deleteTarget}
        isDeleting={isDeleting}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={handleConfirmDeleteInquiry}
      />

      <ConvertInquiryModal
        inquiry={convertTarget}
        existingLinkedClient={convertLinkedClient}
        existingEmailMatch={convertEmailMatch}
        isConverting={isConverting}
        onCancel={() => setConvertTarget(null)}
        onConfirm={handleConfirmConvertInquiry}
        onViewExistingClient={(client) => {
          setConvertTarget(null);
          setSelectedInquiryId(null);
          handleOpenClientProfile(client);
        }}
      />

      {/* Client Form Modal */}
      <ClientFormModal
        isOpen={clientModalOpen}
        editingClient={editingClient}
        isSubmitting={isSavingClient}
        serverError={clientFormError}
        onClose={() => {
          setClientModalOpen(false);
          setEditingClient(null);
          setClientFormError(null);
        }}
        onSubmit={handleSaveClient}
      />

      {/* Project Modals */}
      <ProjectFormModal
        isOpen={projectModalOpen}
        clients={clients}
        editingProject={editingProject}
        defaultClientId={defaultProjectClientId}
        isSubmitting={isSavingProject}
        serverError={projectFormError}
        onClose={() => {
          setProjectModalOpen(false);
          setEditingProject(null);
          setDefaultProjectClientId(null);
          setProjectFormError(null);
        }}
        onSubmit={handleSaveProject}
      />

      <ProjectDetailModal
        project={selectedProject}
        client={selectedProjectClient}
        tasks={selectedProjectTasks}
        isUpdating={Boolean(selectedProject && updatingProjectIds[selectedProject.id])}
        updatingTaskIds={updatingTaskIds}
        onClose={() => setSelectedProjectId(null)}
        onEdit={(project) => {
          setEditingProject(project);
          setDefaultProjectClientId(null);
          setProjectFormError(null);
          setProjectModalOpen(true);
        }}
        onUpdateStatus={handleUpdateProjectStatus}
        onUpdateTaskStatus={handleUpdateTaskStatus}
        onCreateTaskForProject={(project) => {
          setEditingTask(null);
          setDefaultTaskClientId(project.clientId);
          setDefaultTaskProjectId(project.id);
          setTaskFormError(null);
          setTaskModalOpen(true);
        }}
        onEditTask={(task) => {
          setEditingTask(task);
          setDefaultTaskClientId(null);
          setDefaultTaskProjectId(null);
          setTaskFormError(null);
          setTaskModalOpen(true);
        }}
        onViewClientProfile={handleOpenClientProfile}
      />

      {/* Phase 2 Modals */}
      <InvoiceFormModal
        isOpen={invoiceModalOpen}
        clients={clients}
        projects={projects}
        existingInvoices={invoices}
        editingInvoice={editingInvoice}
        defaultClientId={defaultInvoiceClientId}
        defaultProjectId={defaultInvoiceProjectId}
        isSubmitting={isSavingInvoice}
        serverError={invoiceFormError}
        onClose={() => {
          setInvoiceModalOpen(false);
          setEditingInvoice(null);
          setDefaultInvoiceClientId(null);
          setDefaultInvoiceProjectId(null);
          setInvoiceFormError(null);
        }}
        onSubmit={handleSaveInvoice}
      />

      <PaymentFormModal
        isOpen={paymentModalOpen}
        invoice={paymentModalInvoice}
        existingPayments={payments}
        editingPayment={editingPayment}
        isSubmitting={isSavingPayment}
        serverError={paymentFormError}
        onClose={() => {
          setPaymentModalOpen(false);
          setEditingPayment(null);
          setPaymentModalInvoiceId(null);
          setPaymentFormError(null);
        }}
        onSubmit={handleSavePayment}
      />

      <TaskFormModal
        isOpen={taskModalOpen}
        clients={clients}
        projects={projects}
        editingTask={editingTask}
        defaultClientId={defaultTaskClientId}
        defaultProjectId={defaultTaskProjectId}
        isSubmitting={isSavingTask}
        serverError={taskFormError}
        onClose={() => {
          setTaskModalOpen(false);
          setEditingTask(null);
          setDefaultTaskClientId(null);
          setDefaultTaskProjectId(null);
          setTaskFormError(null);
        }}
        onSubmit={handleSaveTask}
      />

      <ActivityFormModal
        isOpen={activityModalOpen}
        clients={clients}
        projects={projects}
        defaultClientId={defaultActivityClientId}
        defaultProjectId={defaultActivityProjectId}
        isSubmitting={isSavingActivity}
        serverError={activityFormError}
        onClose={() => {
          setActivityModalOpen(false);
          setDefaultActivityClientId(null);
          setDefaultActivityProjectId(null);
          setActivityFormError(null);
        }}
        onSubmit={handleSaveActivity}
      />

      {/* Phase 3 Modals */}
      <FollowUpFormModal
        isOpen={followUpModalOpen}
        clients={clients}
        inquiries={inquiries}
        projects={projects}
        editingFollowUp={editingFollowUp}
        defaultClientId={defaultFollowUpClientId}
        defaultInquiryId={defaultFollowUpInquiryId}
        defaultDate={defaultFollowUpDate}
        defaultTime={automationConfig.defaultFollowUpTime}
        isSubmitting={isSavingFollowUp}
        serverError={followUpFormError}
        onClose={() => {
          setFollowUpModalOpen(false);
          setEditingFollowUp(null);
          setDefaultFollowUpClientId(null);
          setDefaultFollowUpInquiryId(null);
          setDefaultFollowUpDate(null);
          setFollowUpFormError(null);
        }}
        onSubmit={handleSaveFollowUp}
      />

      <AutomationSettingsModal
        isOpen={automationSettingsOpen}
        config={automationConfig}
        isSyncing={isSyncingAutomation}
        onClose={() => setAutomationSettingsOpen(false)}
        onSaveConfig={handleSaveAutomationConfig}
        onRunManualSync={handleRunManualAutomationSync}
        onExportWorkspaceBackup={handleExportWorkspaceBackup}
      />

      {/* Phase 4 Modals */}
      <ServiceFormModal
        isOpen={serviceModalOpen}
        editingService={editingService}
        isSubmitting={isSavingService}
        serverError={serviceFormError}
        onClose={() => {
          setServiceModalOpen(false);
          setEditingService(null);
          setServiceFormError(null);
        }}
        onSubmit={handleSaveService}
      />

      <OpportunityFormModal
        isOpen={opportunityModalOpen}
        clients={clients}
        inquiries={inquiries}
        services={services}
        campaigns={campaigns}
        editingOpportunity={editingOpportunity}
        defaultClientId={defaultOppClientId}
        defaultInquiryId={defaultOppInquiryId}
        isSubmitting={isSavingOpportunity}
        serverError={opportunityFormError}
        onClose={() => {
          setOpportunityModalOpen(false);
          setEditingOpportunity(null);
          setDefaultOppClientId(null);
          setDefaultOppInquiryId(null);
          setOpportunityFormError(null);
        }}
        onSubmit={handleSaveOpportunity}
      />

      <QuotationFormModal
        isOpen={quotationModalOpen}
        clients={clients}
        opportunities={opportunities}
        services={services}
        existingQuotations={quotations}
        editingQuotation={editingQuotation}
        defaultClientId={defaultQuoteClientId}
        defaultOpportunityId={defaultQuoteOpportunityId}
        isSubmitting={isSavingQuotation}
        serverError={quotationFormError}
        onClose={() => {
          setQuotationModalOpen(false);
          setEditingQuotation(null);
          setDefaultQuoteClientId(null);
          setDefaultQuoteOpportunityId(null);
          setQuotationFormError(null);
        }}
        onSubmit={handleSaveQuotation}
      />

      <CampaignFormModal
        isOpen={campaignModalOpen}
        inquiries={inquiries}
        editingCampaign={editingCampaign}
        isSubmitting={isSavingCampaign}
        serverError={campaignFormError}
        onClose={() => {
          setCampaignModalOpen(false);
          setEditingCampaign(null);
          setCampaignFormError(null);
        }}
        onSubmit={handleSaveCampaign}
      />

      <ConfirmActionModal
        isOpen={Boolean(confirmDeleteTarget)}
        title={confirmDeleteCopy.title}
        description={confirmDeleteCopy.description}
        confirmLabel={confirmDeleteCopy.confirmLabel}
        isBusy={isDeletingPhase2}
        onCancel={() => setConfirmDeleteTarget(null)}
        onConfirm={handleConfirmPhase2Delete}
      />

      {/* Action Toast */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className={`no-print fixed bottom-5 right-5 z-[70] flex max-w-sm items-center gap-2.5 rounded-xl border px-4 py-3 text-xs font-medium shadow-xl shadow-black/50 ${
            toast.type === 'success'
              ? 'border-emerald-500/30 bg-[#0D1120] text-emerald-200'
              : 'border-rose-500/35 bg-[#0D1120] text-rose-200'
          }`}
        >
          {toast.type === 'success' ? (
            <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" aria-hidden="true" />
          ) : (
            <XCircle className="h-4 w-4 shrink-0 text-rose-400" aria-hidden="true" />
          )}
          <span>{toast.message}</span>
        </div>
      )}
    </div>
  );
}
