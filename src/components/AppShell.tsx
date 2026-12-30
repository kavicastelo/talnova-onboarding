import React, { useState, Fragment, useEffect, useMemo } from 'react';
import { Outlet, Link, useLocation, useNavigate } from 'react-router-dom';
import {
  Sidebar,
  SidebarContent,
  SidebarGroup,
  SidebarGroupLabel,
  SidebarGroupContent,
  SidebarMenu,
  SidebarMenuItem,
  SidebarMenuButton,
  SidebarMenuSub,
  SidebarMenuSubItem,
  SidebarMenuSubButton,
  SidebarTrigger,
  SidebarHeader,
  SidebarFooter,
  useSidebar
} from './Sidebar';
import { EmployeeAvatar } from './EmployeeAvatar';
import { SessionTimeoutWatcher } from './auth/SessionTimeoutWatcher';
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator
} from
  './DropdownMenu';
import {
  Breadcrumb,
  BreadcrumbList,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbPage,
  BreadcrumbSeparator
} from
  './Breadcrumb';
import {
  LayoutDashboard,
  Users,
  BookOpen,
  Settings,
  Search,
  Bell,
  BarChart2,
  GraduationCap,
  Award,
  Check,
  ChevronsUpDown,
  CheckSquare,
  Workflow,
  UserCheck,
  FileText,
  CalendarCheck,
  HeartHandshake,
  Calendar,
  ShieldAlert,
  AlertOctagon,
  Trophy,
  Bot,
  Wand2,
  KeyRound,
  MapPin,
  Tv,
  Laptop,
  Server,
  HardDrive,
  Activity,
  DollarSign,
  AlertTriangle,
  Layers,
  CreditCard,
  BarChart3,
  Clock,
  ToggleLeft,
  FileSpreadsheet,
  Sparkles,
  Target,
  Kanban,
  Megaphone,
  Send,
  Inbox as InboxIcon,
  Package as PackageIcon,
  Sliders,
  Upload,
  Smartphone
} from
  'lucide-react';
import { Button } from './Button';
import { Badge } from './Badge';
import { Toaster } from './Sonner';
import { useRole, Role } from '../context/RoleContext';
import { Capability } from '../utils/rbac';
import { CommandPalette, useCommandPaletteHotkey } from './CommandPalette';
import { LanguageSwitcher } from './LanguageSwitcher';
import { useCurrentUser } from '../hooks/useAuth';
import { useWorkspaceSettings } from '../hooks/useSettings';
import { useEmployeeDocumentInbox } from '../hooks/useDocuments';
import { useOnboardingExceptions } from '../hooks/useOnboardingExceptions';
import {
  useNotifications,
  useUnreadNotificationCount,
  useMarkNotificationRead,
  useMarkAllNotificationsRead
} from '../hooks/useNotifications';
import { authService } from '../services/auth.service';
import { toast } from 'sonner';
import { useTranslation } from 'react-i18next';
import { PWAInstallBanner } from './PWAInstallBanner';
import { getAccessToken, clearAccessToken } from '../api/client';
import { secureStorage } from '../utils/secureStorage';
import { MobileBottomNav } from './MobileBottomNav';
import { MobileAppExperienceModal } from './mobile/MobileAppExperienceModal';
import {
  normalizeAppRole,
  resolveAppSectionId,
  trackAppCtaClick,
  trackAppEvent,
  trackAppFeatureUse,
} from '../analytics/behavioralAnalytics';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogBody,
  DialogFooter
} from './Dialog';

export interface NavSubItem {
  title: string;
  url: string;
  icon?: React.ComponentType<{
    className?: string;
  }>;
  badge?: string | number | null;
  badgeVariant?: 'default' | 'destructive' | 'secondary' | 'outline';
  featureFlag?: string;
  capability?: Capability;
}

export interface NavItem {
  title: string;
  url: string;
  icon: React.ComponentType<{
    className?: string;
  }>;
  badge?: string | number | null;
  badgeVariant?: 'default' | 'destructive' | 'secondary' | 'outline';
  featureFlag?: string;
  capability?: Capability;
  subItems?: NavSubItem[];
}

export interface NavSection {
  label: string;
  items: NavItem[];
}

export const filterNavSections = (
  sections: NavSection[],
  can: (capability: Capability) => boolean,
  hasFeature: (flagKey: string) => boolean
): NavSection[] => {
  return sections
    .map((section) => ({
      ...section,
      items: section.items
        .filter((item) => {
          if (item.capability && !can(item.capability)) return false;
          if (item.featureFlag && !hasFeature(item.featureFlag)) return false;
          return true;
        })
        .map((item) => ({
          ...item,
          subItems: item.subItems?.filter((sub) => {
            if (sub.capability && !can(sub.capability)) return false;
            if (sub.featureFlag && !hasFeature(sub.featureFlag)) return false;
            return true;
          }),
        })),
    }))
    .filter((section) => section.items.length > 0);
};

function titleCase(s: string) {
  return s.charAt(0).toUpperCase() + s.slice(1);
}
export function AppShell() {
  const location = useLocation();
  const navigate = useNavigate();
  const { role, setRole, roles, can, hasFeature, isFeaturesLoaded, syncAuthRoles } = useRole();
  const { data: user, isLoading: userLoading, error: userError } = useCurrentUser();
  const { t } = useTranslation('nav');

  // If role is still 'guest' on first render but verified user credentials exist, resolve effectiveRole immediately
  const effectiveRole: Role = (role !== 'guest' ? role : (user?.role || 'guest')) as Role;
  const isEmployee = effectiveRole === 'employee';
  const isAdminOrOwner = effectiveRole === 'admin' || effectiveRole === 'owner' || effectiveRole === 'hr_admin';

  // Synchronize authenticated user profile roles into RoleContext if still set to guest
  useEffect(() => {
    if (!userLoading && user && user.role) {
      if (role === 'guest') {
        const verifiedRole = user.role as Role;
        const verifiedRoles = (Array.isArray(user.roles) && user.roles.length > 0
          ? user.roles
          : [verifiedRole]) as Role[];
        syncAuthRoles(verifiedRole, verifiedRoles);
      }
    }
  }, [user, userLoading, role, syncAuthRoles]);

  const { data: employeeDocInbox = [] } = useEmployeeDocumentInbox({ enabled: isEmployee });
  const pendingDocsCount = isEmployee
    ? (employeeDocInbox || []).filter((d: any) => d.status === 'pending').length
    : 0;

  const { data: exceptionsData } = useOnboardingExceptions(undefined, { enabled: isAdminOrOwner });
  const exceptionsCount = isAdminOrOwner
    ? (exceptionsData?.pagination?.total || exceptionsData?.data?.length || 0)
    : 0;

  // Semantic navigation sections by role
  const adminNavSections: NavSection[] = [
    {
      label: t('groups.overviewOperations') || 'Overview & Operations',
      items: [
        { title: t('items.dashboard') || 'Dashboard', url: '/', icon: LayoutDashboard },
        {
          title: t('items.hrOps') || 'HR Operations',
          url: '/hr-ops',
          icon: ShieldAlert,
          capability: 'view_hr_ops',
          featureFlag: 'hr_ops_dashboard',
          subItems: [
            {
              title: t('items.exceptionsWorkbench') || 'Exceptions Workbench',
              url: '/hr-ops/exceptions',
              icon: AlertOctagon,
              capability: 'view_hr_ops',
              featureFlag: 'hr_exceptions',
              badge: exceptionsCount > 0 ? exceptionsCount : null,
              badgeVariant: 'destructive',
            },
          ],
        },
        { title: t('items.teamOps') || 'Team Operations', url: '/manager', icon: UserCheck, capability: 'view_team_ops', featureFlag: 'manager_dashboard' },
      ],
    },
    {
      label: t('groups.peopleTeams') || 'People & Teams',
      items: [
        { title: t('items.directory') || 'Employee Directory', url: '/directory', icon: Users, capability: 'view_directory', featureFlag: 'employee_directory' },
        { title: t('items.buddy') || 'Buddy Program', url: '/buddy', icon: HeartHandshake, featureFlag: 'buddy_connection' },
        { title: t('items.milestones') || '30/60/90 Milestones', url: '/milestones', icon: CalendarCheck, featureFlag: 'milestone_ratings' },
      ],
    },
    {
      label: t('groups.learningContent') || 'Learning & Content',
      items: [
        { title: t('items.myLearning') || 'Journey Templates', url: '/journeys', icon: GraduationCap, featureFlag: 'journey_templates' },
        { title: t('items.aiCourseBuilder') || 'AI Course Builder', url: '/ai-course-builder', icon: Wand2, featureFlag: 'ai_course_builder', capability: 'ai_course_builder' },
        { title: t('items.knowledgeBase') || 'Knowledge Base', url: '/kb', icon: BookOpen, featureFlag: 'knowledge_base' },
      ],
    },
    {
      label: t('groups.operationsCompliance') || 'Operations & Compliance',
      items: [
        { title: t('items.documents') || 'Digital Documents', url: '/documents', icon: FileText, featureFlag: 'digital_signatures' },
        {
          title: t('items.tasks') || 'Tasks & Checklists',
          url: '/tasks',
          icon: CheckSquare,
          featureFlag: 'checklist_tasks',
          subItems: [
            { title: t('items.itHardwareQueue') || 'IT Hardware Queue', url: '/tasks/it-ops', icon: Laptop, capability: 'manage_it_ops', featureFlag: 'it_ops_queue' },
          ],
        },
        { title: t('items.calendar') || 'Calendar & Meetings', url: '/calendar', icon: Calendar, featureFlag: 'calendar_integration' },
        { title: t('items.kiosks') || 'Kiosk Terminals', url: '/kiosks', icon: Tv, featureFlag: 'kiosk_mode', capability: 'manage_organization' },
      ],
    },
    {
      label: t('groups.systemInsights') || 'System & Insights',
      items: [
        { title: t('items.analytics') || 'Analytics', url: '/analytics', icon: BarChart2, capability: 'view_analytics', featureFlag: 'tenant_analytics' },
        { title: t('items.workflows') || 'Workflows & Rules', url: '/workflows', icon: Workflow, capability: 'manage_workflows', featureFlag: 'workflow_rules' },
        { title: t('items.officeMap') || 'Office Map', url: '/office-map', icon: MapPin, featureFlag: 'office_map' },
        { title: t('items.aiAssistant') || 'AI Assistant', url: '/ai-assistant', icon: Bot, featureFlag: 'ai_assistant' },
        { title: t('items.leaderboard') || 'Leaderboard', url: '/leaderboard', icon: Trophy, featureFlag: 'gamified_milestones' },
        {
          title: t('items.settings') || 'Settings',
          url: '/settings',
          icon: Settings,
          capability: 'manage_organization',
          subItems: [
            { title: t('items.sso') || 'SSO & Identity', url: '/settings/sso', icon: KeyRound, featureFlag: 'sso_enforcement', capability: 'manage_sso' },
            { title: t('items.hris') || 'HRIS Integrations', url: '/settings/integrations', icon: Workflow, featureFlag: 'advanced_hris_sync', capability: 'manage_integrations' },
          ],
        },
      ],
    },
  ];

  const managerNavSections: NavSection[] = [
    {
      label: t('groups.teamSupervision') || 'Team Supervision',
      items: [
        { title: t('items.teamOps') || 'Team Operations', url: '/manager', icon: UserCheck, capability: 'view_team_ops', featureFlag: 'manager_dashboard' },
        { title: t('items.milestones') || '30/60/90 Milestones', url: '/milestones', icon: CalendarCheck, featureFlag: 'milestone_ratings' },
        { title: t('items.tasksVerification') || 'Tasks & Verification', url: '/tasks', icon: CheckSquare, featureFlag: 'checklist_tasks' },
      ],
    },
    {
      label: t('groups.peopleMentorship') || 'People & Mentorship',
      items: [
        { title: t('items.directory') || 'Employee Directory', url: '/directory', icon: Users, capability: 'view_directory', featureFlag: 'employee_directory' },
        { title: t('items.buddySupport') || 'Buddy Support', url: '/buddy', icon: HeartHandshake, featureFlag: 'buddy_connection' },
        { title: t('items.oneOnOneCalendar') || '1-on-1 Calendar', url: '/calendar', icon: Calendar, featureFlag: 'calendar_integration' },
      ],
    },
    {
      label: t('groups.insightsTools') || 'Insights & Tools',
      items: [
        { title: t('items.teamAnalytics') || 'Team Analytics', url: '/analytics', icon: BarChart2, capability: 'view_analytics', featureFlag: 'tenant_analytics' },
        { title: t('items.knowledgeBase') || 'Knowledge Base', url: '/kb', icon: BookOpen, featureFlag: 'knowledge_base' },
        { title: t('items.officeMap') || 'Office Map', url: '/office-map', icon: MapPin, featureFlag: 'office_map' },
        { title: t('items.aiAssistant') || 'AI Assistant', url: '/ai-assistant', icon: Bot, featureFlag: 'ai_assistant' },
      ],
    },
  ];

  const employeeNavSections: NavSection[] = [
    {
      label: t('groups.myOnboarding') || 'My Onboarding',
      items: [
        { title: t('items.onboardingRoadmap') || 'Onboarding Roadmap', url: '/employee', icon: LayoutDashboard, featureFlag: 'onboarding_roadmap' },
        {
          title: t('items.requiredDocuments') || 'Required Documents',
          url: '/documents',
          icon: FileText,
          featureFlag: 'digital_signatures',
          badge: pendingDocsCount > 0 ? t('pendingDocsCount', { count: pendingDocsCount, defaultValue: `${pendingDocsCount} pending` }) : null,
          badgeVariant: 'destructive',
        },
        { title: t('items.checklistTasks') || 'Checklist Tasks', url: '/tasks', icon: CheckSquare, featureFlag: 'checklist_tasks' },
        { title: t('items.learningJourneys') || 'Learning Journeys', url: '/journeys', icon: GraduationCap, featureFlag: 'journey_templates' },
      ],
    },
    {
      label: t('groups.supportMilestones') || 'Support & Milestones',
      items: [
        { title: t('items.myBuddy') || 'My Onboarding Buddy', url: '/buddy', icon: HeartHandshake, featureFlag: 'buddy_connection' },
        { title: t('items.milestonesGoals') || '30/60/90 Goals', url: '/milestones', icon: CalendarCheck, featureFlag: 'milestone_ratings' },
        { title: t('items.scheduleMeetings') || 'Schedule & Meetings', url: '/calendar', icon: Calendar, featureFlag: 'calendar_integration' },
      ],
    },
    {
      label: t('groups.workplaceResources') || 'Workplace & Resources',
      items: [
        { title: t('items.knowledgeBase') || 'Knowledge Base', url: '/kb', icon: BookOpen, featureFlag: 'knowledge_base' },
        { title: t('items.aiAssistant') || 'AI Assistant', url: '/ai-assistant', icon: Bot, featureFlag: 'ai_assistant' },
        { title: t('items.certificates') || 'Certificates', url: '/certificates', icon: Award, featureFlag: 'certificates' },
        { title: t('items.officeMap') || 'Office Map', url: '/office-map', icon: MapPin, featureFlag: 'office_map' },
        { title: t('items.leaderboard') || 'Leaderboard', url: '/leaderboard', icon: Trophy, featureFlag: 'gamified_milestones' },
      ],
    },
  ];

  const itAdminNavSections: NavSection[] = [
    {
      label: t('groups.hardwareProvisioning') || 'Hardware & Provisioning',
      items: [
        { title: t('items.itHardwareQueue') || 'IT Hardware Queue', url: '/tasks/it-ops', icon: Laptop, capability: 'manage_it_ops', featureFlag: 'it_ops_queue' },
        { title: t('items.tasks') || 'Tasks & Checklists', url: '/tasks', icon: CheckSquare, featureFlag: 'checklist_tasks' },
      ],
    },
    {
      label: t('groups.systemsDirectory') || 'Systems & Directory',
      items: [
        { title: t('items.hris') || 'HRIS Integrations', url: '/settings/integrations', icon: Workflow, featureFlag: 'advanced_hris_sync', capability: 'manage_integrations' },
        { title: t('items.directory') || 'Employee Directory', url: '/directory', icon: Users, capability: 'view_directory', featureFlag: 'employee_directory' },
        { title: t('items.knowledgeBase') || 'Knowledge Base', url: '/kb', icon: BookOpen, featureFlag: 'knowledge_base' },
        { title: t('items.officeMap') || 'Office Map', url: '/office-map', icon: MapPin, featureFlag: 'office_map' },
      ],
    },
  ];

  const superAdminNavSections: NavSection[] = [
    {
      label: t('platformManagement') || 'Platform Control',
      items: [
        { title: t('items.superAdminDashboard') || 'Command Center', url: '/super-admin', icon: LayoutDashboard },
        { title: t('items.alerts') || 'Alert Center', url: '/super-admin/alerts', icon: AlertTriangle },
      ],
    },
    {
      label: t('groups.tenantsUsers') || 'Tenants & Users',
      items: [
        { title: t('items.organizations') || 'Organizations', url: '/super-admin/organizations', icon: Users },
        { title: 'Packages & Plans', url: '/super-admin/packages', icon: PackageIcon },
        {
          title: t('items.usersAccess') || 'Users & Access',
          url: '/super-admin/users',
          icon: UserCheck,
          subItems: [
            { title: t('items.userDirectory') || 'User Directory', url: '/super-admin/users', icon: Users },
            { title: t('items.activeSessions') || 'Active Sessions', url: '/super-admin/users/sessions', icon: KeyRound },
          ],
        },
      ],
    },
    {
      label: 'Sales & Acquisition',
      items: [
        {
          title: 'Sales Overview',
          url: '/super-admin/sales',
          icon: BarChart2,
        },
        {
          title: 'Advanced Analytics',
          url: '/super-admin/sales/analytics',
          icon: BarChart3,
        },
        {
          title: 'Deals & Pipeline',
          url: '/super-admin/sales/deals',
          icon: Kanban,
          subItems: [
            { title: 'Pipeline Kanban', url: '/super-admin/sales/deals', icon: Kanban },
          ],
        },
        {
          title: 'Lead Management',
          url: '/super-admin/sales/leads',
          icon: Target,
          subItems: [
            { title: 'All Leads', url: '/super-admin/sales/leads', icon: Users },
            { title: 'Bulk Import', url: '/super-admin/sales/leads?action=import', icon: Upload },
          ],
        },
        {
          title: 'Campaigns & Outreach',
          url: '/super-admin/sales/campaigns/new',
          icon: Megaphone,
          subItems: [
            { title: 'Campaign Wizard', url: '/super-admin/sales/campaigns/new', icon: Megaphone },
            { title: 'All Campaigns', url: '/super-admin/sales/campaigns', icon: Send },
          ],
        },
        {
          title: 'Unified Inbox',
          url: '/super-admin/sales/inbox',
          icon: InboxIcon,
          subItems: [
            { title: 'Conversations', url: '/super-admin/sales/inbox', icon: InboxIcon },
          ],
        },
        {
          title: 'AI Intelligence',
          url: '/super-admin/sales/ai',
          icon: Sparkles,
          subItems: [
            { title: 'Command Center', url: '/super-admin/sales/ai', icon: Sparkles },
          ],
        },
        {
          title: 'Integrations & APIs',
          url: '/super-admin/sales/integrations',
          icon: Sliders,
          subItems: [
            { title: 'API Gateways', url: '/super-admin/sales/integrations', icon: Sliders },
          ],
        },
      ],
    },
    {
      label: 'Demo Environment',
      items: [
        {
          title: 'Demo Management',
          url: '/super-admin/demo',
          icon: ShieldAlert,
          subItems: [
            { title: 'Overview & Controls', url: '/super-admin/demo', icon: LayoutDashboard },
            { title: 'Interactive Sandbox', url: '/demo', icon: Sparkles },
          ],
        },
      ],
    },
    {
      label: t('groups.onboardingProduct') || 'Onboarding & Product',
      items: [
        { title: t('items.onboardingMonitor') || 'Onboarding Monitor', url: '/super-admin/onboarding', icon: GraduationCap },
        { title: t('items.featureAdoption') || 'Feature Adoption', url: '/super-admin/product/features', icon: BarChart2 },
        { title: t('items.tasksOps') || 'Operations & Hardware', url: '/super-admin/tasks-ops', icon: CheckSquare },
      ],
    },
    {
      label: t('groups.platformObservability') || 'Platform Observability',
      items: [
        { title: t('items.activityExplorer') || 'Activity Explorer', url: '/super-admin/activity', icon: Clock },
        { title: t('items.apiObservability') || 'API Observability', url: '/super-admin/observability/api', icon: Activity },
        { title: t('items.systemLogs') || 'System Logs', url: '/super-admin/observability/logs', icon: FileText },
        { title: t('items.infrastructureDb') || 'Infrastructure & DB', url: '/super-admin/observability/infrastructure', icon: Server },
        { title: t('items.aiObservability') || 'AI Observability', url: '/super-admin/observability/ai', icon: Bot },
        { title: t('items.storageMedia') || 'Storage & Media', url: '/super-admin/observability/storage', icon: HardDrive },
      ],
    },
    {
      label: t('groups.internalFinance') || 'Internal Finance',
      items: [
        {
          title: t('items.finance') || 'Finance & Billing',
          url: '/super-admin/finance',
          icon: DollarSign,
          subItems: [
            { title: t('items.financeOverview') || 'Finance Overview', url: '/super-admin/finance', icon: DollarSign },
            { title: t('items.invoicesReceivables') || 'Invoices & Receivables', url: '/super-admin/finance/invoices', icon: FileSpreadsheet },
            { title: t('items.paymentLedger') || 'Payment Ledger', url: '/super-admin/finance/payments', icon: CreditCard },
            { title: t('items.expenseTracker') || 'Expense Tracker', url: '/super-admin/finance/expenses', icon: BarChart3 },
            { title: t('items.customerAccounts') || 'Customer Accounts', url: '/super-admin/finance/accounts', icon: Layers },
          ],
        },
      ],
    },
    {
      label: t('groups.auditGovernance') || 'Audit & Governance',
      items: [
        { title: t('items.auditSecurity') || 'Audit & Security', url: '/super-admin/audit', icon: ShieldAlert },
        { title: t('items.reportingCenter') || 'Reporting Center', url: '/super-admin/reports', icon: BarChart3 },
      ],
    },
    {
      label: t('groups.platformSettings') || 'Platform Settings',
      items: [
        { title: t('items.featureFlags') || 'Feature Flags', url: '/super-admin/settings/flags', icon: ToggleLeft },
        { title: t('items.platformSettings') || 'Platform Settings', url: '/super-admin/settings/platform', icon: Settings },
      ],
    },
  ];

  const anonymousNavSections: NavSection[] = [
    {
      label: t('groups.publicResources') || 'Public Resources',
      items: [
        { title: t('items.knowledgeBase') || 'Knowledge Base', url: '/kb', icon: BookOpen },
      ],
    },
  ];

  const labelByPath: Record<string, string> = {
    '': t('breadcrumb.dashboard') || 'Dashboard',
    'super-admin': t('breadcrumb.superAdmin') || 'Super Admin',
    organizations: t('breadcrumb.organizations') || 'Organizations',
    finance: t('breadcrumb.finance') || 'Finance & Billing',
    alerts: t('breadcrumb.alerts') || 'Alert Center',
    users: t('breadcrumb.users') || 'Users Directory',
    sessions: t('breadcrumb.sessions') || 'Active Sessions',
    onboarding: t('breadcrumb.onboarding') || 'Onboarding Monitor',
    features: t('breadcrumb.features') || 'Feature Adoption',
    'tasks-ops': t('breadcrumb.tasksOps') || 'Operations & Hardware',
    activity: t('breadcrumb.activity') || 'Activity Explorer',
    observability: t('breadcrumb.observability') || 'Observability',
    api: t('breadcrumb.api') || 'API Observability',
    logs: t('breadcrumb.logs') || 'System Logs',
    infrastructure: t('breadcrumb.infrastructure') || 'Infrastructure & DB',
    ai: t('breadcrumb.ai') || 'AI Observability',
    storage: t('breadcrumb.storage') || 'Storage & Media Assets',
    invoices: t('breadcrumb.invoices') || 'Invoicing & Receivables',
    payments: t('breadcrumb.payments') || 'Payment Ledger',
    expenses: t('breadcrumb.expenses') || 'Expense Tracker',
    accounts: t('breadcrumb.accounts') || 'Customer Accounts',
    audit: t('breadcrumb.audit') || 'Audit & Security',
    reports: t('breadcrumb.reports') || 'Reporting Center',
    flags: t('breadcrumb.flags') || 'Feature Flags',
    platform: t('breadcrumb.platform') || 'Platform Settings',
    journeys: t('breadcrumb.journeys') || 'Journey Templates',
    directory: t('breadcrumb.directory') || 'Employee Directory',
    analytics: t('breadcrumb.analytics') || 'Analytics',
    kb: t('breadcrumb.kb') || 'Knowledge Base',
    'knowledge-base': t('breadcrumb.kb') || 'Knowledge Base',
    slideshow: t('breadcrumb.slideshow') || 'Policy Slideshow',
    settings: t('breadcrumb.settings') || 'Settings',
    sso: t('breadcrumb.sso') || 'SSO & Identity',
    integrations: t('breadcrumb.integrations') || 'HRIS Integrations',
    employee: t('breadcrumb.employee') || 'Onboarding Roadmap',
    course: t('breadcrumb.course') || 'Course Player',
    certificates: t('breadcrumb.certificates') || 'Certificates',
    tasks: t('breadcrumb.tasks') || 'Tasks & Checklists',
    'it-ops': t('breadcrumb.itOps') || 'IT Hardware Queue',
    documents: t('breadcrumb.documents') || 'Digital Documents',
    sign: t('breadcrumb.sign') || 'E-Signature',
    milestones: t('breadcrumb.milestones') || '30/60/90 Milestones',
    workflows: t('breadcrumb.workflows') || 'Workflows & Rules',
    manager: t('breadcrumb.manager') || 'Team Operations',
    buddy: t('breadcrumb.buddy') || 'Buddy Support',
    calendar: t('breadcrumb.calendar', { defaultValue: 'Calendar & Meetings' }),
    'hr-ops': t('breadcrumb.hrOps') || 'HR Operations',
    exceptions: t('breadcrumb.exceptions') || 'Exceptions & Holds',
    leaderboard: t('breadcrumb.leaderboard') || 'Leaderboard',
    'ai-assistant': t('breadcrumb.aiAssistant') || 'AI Assistant',
    'ai-course-builder': t('breadcrumb.aiCourseBuilder') || 'AI Course Builder',
    'office-map': t('breadcrumb.officeMap') || 'Office Map',
    kiosks: t('breadcrumb.kiosks') || 'Kiosk Terminals',
    profile: t('breadcrumb.profile') || 'Profile',
    me: t('breadcrumb.me') || 'My Profile',
  };
  const { setOpen, isMobile } = useSidebar();
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [mobileModalOpen, setMobileModalOpen] = useState(false);
  const [pendingNavAction, setPendingNavAction] = useState<(() => void) | null>(null);

  const activeSectionId = resolveAppSectionId(location.pathname);

  const handleNavClick = (url: string) => (e: React.MouseEvent) => {
    const targetSection = resolveAppSectionId(url) || null;
    trackAppFeatureUse({ feature_key: targetSection || 'navigation', action: 'navigate' });
    trackAppEvent('workspace_navigation_event', {
      action: 'sidebar_nav_clicked',
      target_role: null,
      locale: null,
      target_section: targetSection,
    });
    if (isMobile) {
      setOpen(false);
    }
    if ((window as any).isJourneyBuilderDirty) {
      e.preventDefault();
      setPendingNavAction(() => () => {
        (window as any).isJourneyBuilderDirty = false;
        navigate(url);
      });
    }
  };

  const handleSelectAction = (action: () => void) => (e?: any) => {
    if (isMobile) {
      setOpen(false);
    }
    if ((window as any).isJourneyBuilderDirty) {
      e?.preventDefault?.();
      setPendingNavAction(() => () => {
        (window as any).isJourneyBuilderDirty = false;
        action();
      });
    } else {
      action();
    }
  };

  const handleLogout = async () => {
    try {
      trackAppEvent('auth_session_event', {
        action: 'logout',
        role: normalizeAppRole(effectiveRole),
        provider: null,
      });
      await authService.logout();
      toast.success(t('user.logoutSuccess', 'Successfully logged out.'));
      setTimeout(() => {
        window.location.reload();
      }, 500);
    } catch (err) {
      toast.error(t('user.logoutFailed', 'Failed to log out.'));
    }
  };
  useCommandPaletteHotkey((updater) => {
    setPaletteOpen((prev) => {
      const next = updater(prev);
      if (!prev && next) {
        trackAppEvent('workspace_navigation_event', {
          action: 'command_palette_opened',
          target_role: null,
          locale: null,
          target_section: null,
        });
      }
      return next;
    });
  });
  const { data: notifications = [] } = useNotifications();
  const { data: unreadCount = 0 } = useUnreadNotificationCount();
  const markReadMutation = useMarkNotificationRead();
  const markAllReadMutation = useMarkAllNotificationsRead();
  const { data: settings } = useWorkspaceSettings();

  useEffect(() => {
    if (settings) {
      if (settings.orgName) {
        document.title = `${settings.orgName} - Talnova Onboarding`;
      }

      const primary = settings.primaryColor || '#4F46E5';
      document.documentElement.style.setProperty('--primary', primary);
      document.documentElement.style.setProperty('--sidebar-primary', primary);

      const getContrastColor = (hexColor: string): string => {
        if (!hexColor || !hexColor.startsWith('#')) return 'oklch(0.985 0 0)';
        const hex = hexColor.replace('#', '');
        if (hex.length !== 6) return 'oklch(0.985 0 0)';
        const r = parseInt(hex.substring(0, 2), 16);
        const g = parseInt(hex.substring(2, 4), 16);
        const b = parseInt(hex.substring(4, 6), 16);
        const yiq = (r * 299 + g * 587 + b * 114) / 1000;
        return yiq >= 128 ? 'oklch(0.145 0 0)' : 'oklch(0.985 0 0)';
      };

      const contrast = getContrastColor(primary);
      document.documentElement.style.setProperty('--primary-foreground', contrast);
      document.documentElement.style.setProperty('--sidebar-primary-foreground', contrast);
    } else {
      document.title = 'Talnova Onboarding';
      document.documentElement.style.setProperty('--primary', 'oklch(0.205 0 0)');
      document.documentElement.style.setProperty('--primary-foreground', 'oklch(0.985 0 0)');
      document.documentElement.style.setProperty('--sidebar-primary', 'oklch(0.205 0 0)');
      document.documentElement.style.setProperty('--sidebar-primary-foreground', 'oklch(0.985 0 0)');
    }
  }, [settings]);

  const isAnonymousKb = location.pathname.startsWith('/kb') || location.pathname.startsWith('/knowledge-base');
  const hasToken = typeof localStorage !== 'undefined' ? Boolean(getAccessToken() || secureStorage.hasActiveSession()) : true;

  useEffect(() => {
    if (isAnonymousKb) return;
    const hasSession = Boolean(getAccessToken() || secureStorage.hasActiveSession());
    if (!hasSession && typeof window !== 'undefined') {
      navigate('/login');
    }
  }, [navigate, location.pathname, isAnonymousKb]);

  useEffect(() => {
    if (isAnonymousKb) return;
    if (!userLoading && userError) {
      clearAccessToken();
      secureStorage.removeToken();
      secureStorage.clearRoleCache();
      localStorage.removeItem('user_features');
      localStorage.removeItem('talnova_last_activity');
      navigate('/login');
    }
  }, [userError, userLoading, navigate, location.pathname, isAnonymousKb]);

  const rawNavSections = !hasToken || effectiveRole === 'guest'
    ? anonymousNavSections
    : effectiveRole === 'super_admin'
      ? superAdminNavSections
      : effectiveRole === 'it_admin'
        ? itAdminNavSections
        : effectiveRole === 'admin' || effectiveRole === 'owner' || effectiveRole === 'hr_admin'
          ? adminNavSections
          : effectiveRole === 'manager'
            ? managerNavSections
            : employeeNavSections;

  const navSections = filterNavSections(rawNavSections, can, hasFeature);
  const segments = location.pathname.split('/').filter(Boolean);
  const crumbLabel = (seg: string) => labelByPath[seg] ?? titleCase(seg);
  const roleDisplayNames: Record<Role, string> = {
    super_admin: t('roles.super_admin', 'Super Admin'),
    admin: t('roles.admin', 'Administrator'),
    owner: t('roles.owner', 'Owner'),
    hr_admin: t('roles.hr_admin', 'HR Admin'),
    it_admin: t('roles.it_admin', 'IT Admin'),
    manager: t('roles.manager', 'Manager'),
    employee: t('roles.employee', 'Employee'),
    guest: t('roles.guest', 'Guest'),
  };

  const availableRoles: Role[] = useMemo(() => {
    const assigned = new Set<Role>();

    // 1. If super_admin, can switch to all views
    if (user?.role === 'super_admin' || roles.includes('super_admin')) {
      return ['super_admin', 'admin', 'hr_admin', 'it_admin', 'manager', 'employee'] as Role[];
    }

    // 2. If admin or owner, can switch between all tenant roles
    if (user?.role === 'admin' || user?.role === 'owner' || roles.includes('admin') || roles.includes('owner')) {
      return ['admin', 'hr_admin', 'it_admin', 'manager', 'employee'] as Role[];
    }

    // 3. Multi-role user: ONLY include genuinely assigned roles from server
    if (user?.role) assigned.add(user.role as Role);
    if (Array.isArray(user?.roles)) {
      user.roles.forEach((r: any) => assigned.add(r as Role));
    }
    roles.forEach((r) => assigned.add(r));

    if (assigned.size === 0) {
      assigned.add('employee');
    }

    return Array.from(assigned);
  }, [user, roles]);

  const switchRole = (next: Role) => {
    const action = () => {
      trackAppEvent('workspace_navigation_event', {
        action: 'role_view_switched',
        target_role: normalizeAppRole(next),
        locale: null,
        target_section: null,
      });
      setRole(next);
      if (next === 'super_admin') {
        navigate('/super-admin');
      } else if (next === 'it_admin') {
        navigate('/tasks/it-ops');
      } else if (next === 'manager') {
        navigate('/manager');
      } else if (next === 'admin' || next === 'owner' || next === 'hr_admin') {
        navigate('/');
      } else {
        navigate('/employee');
      }
    };

    if ((window as any).isJourneyBuilderDirty) {
      setPendingNavAction(() => () => {
        (window as any).isJourneyBuilderDirty = false;
        action();
      });
    } else {
      action();
    }
  };
  return (
    <>
      <CommandPalette open={paletteOpen} onOpenChange={setPaletteOpen} />
      <Toaster position="bottom-right" />
      <PWAInstallBanner />
      <div className="flex min-h-screen w-full bg-background text-foreground pb-12 md:pb-0">
        <Sidebar collapsible="icon">
          <SidebarHeader className="p-3">
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <button className="flex w-full items-center gap-2.5 rounded-md p-1.5 text-left hover:bg-sidebar-accent transition-colors">
                  {settings?.logoUrl ? (
                    <img src={settings.logoUrl} alt="Logo" className="h-8 w-8 rounded-md object-contain border p-0.5 bg-white shrink-0" />
                  ) : (
                    <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-white border border-border/50 p-1 shadow-xs">
                      <img src="/assets/logos/talnova-icon.png" alt="Talnova" className="h-full w-full object-contain" />
                    </div>
                  )}
                  <div className="flex min-w-0 flex-1 flex-col group-data-[collapsible=icon]:hidden">
                    <span className="truncate text-sm font-semibold leading-tight">
                      {settings?.orgName || 'Talnova Onboarding'}
                    </span>
                    <span className="truncate text-xs text-muted-foreground">
                      {t('enterprisePlan', 'Enterprise plan')}
                    </span>
                  </div>
                  <ChevronsUpDown className="ml-auto h-4 w-4 text-muted-foreground group-data-[collapsible=icon]:hidden" />
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="start" className="w-56">
                <DropdownMenuLabel>{t('workspaces', 'Workspaces')}</DropdownMenuLabel>
                <DropdownMenuItem>
                  <Check className="mr-2 h-4 w-4" /> {settings?.orgName || 'Talnova Onboarding'}
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </SidebarHeader>

          <SidebarContent>
            {!isFeaturesLoaded && hasToken ? (
              <div className="p-3 space-y-4 animate-pulse" data-testid="sidebar-nav-skeleton">
                <div className="space-y-2">
                  <div className="h-3 w-20 bg-muted/60 rounded" />
                  <div className="h-7 bg-muted/40 rounded-md" />
                  <div className="h-7 bg-muted/40 rounded-md" />
                  <div className="h-7 bg-muted/40 rounded-md" />
                </div>
                <div className="space-y-2 pt-2">
                  <div className="h-3 w-24 bg-muted/60 rounded" />
                  <div className="h-7 bg-muted/40 rounded-md" />
                  <div className="h-7 bg-muted/40 rounded-md" />
                </div>
              </div>
            ) : (
              navSections.map((section) => (
                <SidebarGroup key={section.label}>
                <SidebarGroupLabel className="text-[11px] font-semibold tracking-wider text-muted-foreground/80 uppercase">
                  {section.label}
                </SidebarGroupLabel>
                <SidebarGroupContent>
                  <SidebarMenu>
                    {section.items.map((item) => {
                      const hasSub = item.subItems && item.subItems.length > 0;
                      const isSelfActive =
                        item.url === '/' || item.url === '/employee'
                          ? location.pathname === item.url
                          : location.pathname === item.url || (item.url !== '/' && location.pathname.startsWith(item.url + '/'));
                      const isSubActive = !!hasSub && item.subItems!.some((sub) => location.pathname === sub.url || location.pathname.startsWith(sub.url + '/'));

                      return (
                        <SidebarMenuItem key={item.title}>
                          <SidebarMenuButton
                            asChild
                            isActive={isSelfActive || isSubActive}
                            tooltip={item.title}>
                            <Link to={item.url} onClick={handleNavClick(item.url)} className="flex items-center w-full">
                              <item.icon className="h-4 w-4 shrink-0" />
                              <span className="flex-1 truncate ml-2">{item.title}</span>
                              {item.badge !== undefined && item.badge !== null && (
                                <span
                                  className={`ml-auto text-[10px] font-semibold px-1.5 py-0.5 rounded-full ${
                                    item.badgeVariant === 'destructive'
                                      ? 'bg-destructive/15 text-destructive dark:bg-destructive/30'
                                      : 'bg-primary/10 text-primary'
                                  }`}
                                >
                                  {item.badge}
                                </span>
                              )}
                            </Link>
                          </SidebarMenuButton>

                          {hasSub && (
                            <SidebarMenuSub>
                              {item.subItems!.map((sub) => {
                                const isThisSubActive = location.pathname === sub.url || location.pathname.startsWith(sub.url + '/');
                                return (
                                  <SidebarMenuSubItem key={sub.url}>
                                    <SidebarMenuSubButton asChild isActive={isThisSubActive}>
                                      <Link to={sub.url} onClick={handleNavClick(sub.url)} className="flex items-center w-full">
                                        {sub.icon && <sub.icon className="h-3.5 w-3.5 shrink-0 mr-1.5" />}
                                        <span className="flex-1 truncate">{sub.title}</span>
                                        {sub.badge !== undefined && sub.badge !== null && (
                                          <span
                                            className={`ml-auto text-[10px] font-semibold px-1.5 py-0.5 rounded-full ${
                                              sub.badgeVariant === 'destructive'
                                                ? 'bg-destructive/15 text-destructive dark:bg-destructive/30'
                                                : 'bg-primary/10 text-primary'
                                            }`}
                                          >
                                            {sub.badge}
                                          </span>
                                        )}
                                      </Link>
                                    </SidebarMenuSubButton>
                                  </SidebarMenuSubItem>
                                );
                              })}
                            </SidebarMenuSub>
                          )}
                        </SidebarMenuItem>
                      );
                    })}
                  </SidebarMenu>
                </SidebarGroupContent>
              </SidebarGroup>
            ))
            )}
          </SidebarContent>

          <SidebarFooter className="p-3">
            {hasToken ? (
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <button className="flex w-full items-center gap-2 rounded-md p-1.5 text-left hover:bg-sidebar-accent transition-colors">
                    <EmployeeAvatar
                      src={user?.avatar}
                      name={user?.name}
                      email={user?.email}
                      userId={user?.id}
                      size="sm"
                      status="online"
                    />
                    <div className="flex min-w-0 flex-col group-data-[collapsible=icon]:hidden">
                      <span className="truncate text-sm font-medium leading-tight">
                        {userLoading ? t('loading', 'Loading...') : (user?.name || 'Jane Doe')}
                      </span>
                      <span className="truncate text-xs capitalize text-muted-foreground">
                        {roleDisplayNames[effectiveRole] || effectiveRole}
                      </span>
                    </div>
                    <ChevronsUpDown className="ml-auto h-4 w-4 text-muted-foreground group-data-[collapsible=icon]:hidden" />
                  </button>
                </DropdownMenuTrigger>
                <DropdownMenuContent side="top" align="end" className="w-56">
                  <DropdownMenuLabel>{user?.email || 'jane@northwind.com'}</DropdownMenuLabel>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem onClick={handleSelectAction(() => navigate('/directory/me'))}>{t('user.profile', 'Profile')}</DropdownMenuItem>
                  <DropdownMenuItem onClick={handleSelectAction(() => navigate('/settings'))}>
                    {t('user.settings', 'Settings')}
                  </DropdownMenuItem>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem onClick={handleSelectAction(handleLogout)}>{t('user.logout', 'Log out')}</DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            ) : (
              <Button
                onClick={() => navigate('/login')}
                className="w-full flex items-center justify-center gap-2"
                variant="default"
              >
                {t('signIn', 'Sign In')}
              </Button>
            )}
          </SidebarFooter>
        </Sidebar>

        <div className="flex min-w-0 flex-1 flex-col">
          <header className="sticky top-0 z-10 flex h-14 items-center justify-between gap-4 border-b bg-background/80 px-4 backdrop-blur lg:px-6">
            <div className="flex min-w-0 items-center gap-3">
              <SidebarTrigger />
              <div className="flex items-center gap-2 sm:hidden">
                <img src="/assets/logos/talnova-icon.png" alt="Talnova" className="h-6 w-6 object-contain" />
                <span className="text-sm font-bold tracking-tight bg-gradient-to-r from-indigo-500 to-indigo-600 bg-clip-text text-transparent">Talnova</span>
              </div>
              <div className="hidden min-w-0 sm:block">
                <Breadcrumb>
                  <BreadcrumbList>
                    <BreadcrumbItem>
                      <BreadcrumbLink asChild>
                        <Link to="/" onClick={handleNavClick('/')}>{t('talnovaLabs', 'Talnova Labs')}</Link>
                      </BreadcrumbLink>
                    </BreadcrumbItem>
                    {segments.length === 0 && role === 'admin' &&
                      <>
                        <BreadcrumbSeparator />
                        <BreadcrumbItem>
                          <BreadcrumbPage>{t('breadcrumb.dashboard', 'Dashboard')}</BreadcrumbPage>
                        </BreadcrumbItem>
                      </>
                    }
                    {segments.map((seg, i) => {
                      const href = '/' + segments.slice(0, i + 1).join('/');
                      const isLast = i === segments.length - 1;
                      const label = /^\d+$/.test(seg) ?
                        `#${seg}` :
                        crumbLabel(seg);
                      return (
                        <Fragment key={href}>
                          <BreadcrumbSeparator />
                          <BreadcrumbItem>
                            {isLast ?
                              <BreadcrumbPage>{label}</BreadcrumbPage> :

                              <BreadcrumbLink asChild>
                                <Link to={href} onClick={handleNavClick(href)}>{label}</Link>
                              </BreadcrumbLink>
                            }
                          </BreadcrumbItem>
                        </Fragment>);

                    })}
                  </BreadcrumbList>
                </Breadcrumb>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <button
                onClick={() => {
                  trackAppCtaClick({ cta_id: 'open_command_palette', cta_location: 'app_header' });
                  trackAppEvent('workspace_navigation_event', {
                    action: 'command_palette_opened',
                    target_role: null,
                    locale: null,
                    target_section: null,
                  });
                  setPaletteOpen(true);
                }}
                className="hidden items-center gap-2 rounded-md border bg-muted/40 px-3 py-1.5 text-sm text-muted-foreground transition-colors hover:bg-muted md:flex md:w-64 lg:w-72">

                <Search className="h-4 w-4" />
                <span className="flex-1 text-left">{t('search', 'Search…')}</span>
                <kbd className="pointer-events-none rounded border bg-background px-1.5 font-mono text-[10px] font-medium">
                  ⌘K
                </kbd>
              </button>
              <Button
                variant="ghost"
                size="icon"
                className="md:hidden"
                onClick={() => {
                  trackAppCtaClick({ cta_id: 'open_command_palette', cta_location: 'app_header' });
                  trackAppEvent('workspace_navigation_event', {
                    action: 'command_palette_opened',
                    target_role: null,
                    locale: null,
                    target_section: null,
                  });
                  setPaletteOpen(true);
                }}
                aria-label={t('search', 'Search…')}>

                <Search className="h-5 w-5" />
              </Button>

              {/* Mobile Apps Hub */}
              <Button
                variant="ghost"
                size="sm"
                onClick={() => {
                  trackAppCtaClick({ cta_id: 'open_mobile_apps_hub', cta_location: 'app_header' });
                  trackAppEvent('workspace_navigation_event', {
                    action: 'mobile_apps_modal_opened',
                    target_role: null,
                    locale: null,
                    target_section: null,
                  });
                  setMobileModalOpen(true);
                }}
                className="hidden lg:flex items-center gap-1.5 text-xs text-muted-foreground hover:text-foreground border border-border/50 hover:bg-muted/50 px-2.5 h-8"
                title="Talnova Mobile Apps for iOS, Android & PWA"
              >
                <Smartphone className="h-3.5 w-3.5 text-indigo-600 dark:text-indigo-400" />
                <span>Mobile Apps</span>
              </Button>

              {/* Language Switcher */}
              <LanguageSwitcher />

              {/* Role switcher */}
              {hasToken && (
                availableRoles.length > 1 ? (
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <Button variant="outline" size="sm" className="gap-1.5" data-testid="role-switcher-btn">
                        <Badge
                          variant={effectiveRole === 'super_admin' || effectiveRole === 'admin' ? 'default' : 'secondary'}
                          className="px-1.5 capitalize">
                          {roleDisplayNames[effectiveRole] || effectiveRole}
                        </Badge>
                        <ChevronsUpDown className="h-3.5 w-3.5 text-muted-foreground" />
                      </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end" className="w-52">
                      <DropdownMenuLabel className="flex items-center justify-between text-xs">
                        <span>{t('switchView', 'Switch View')}</span>
                        <Badge variant="secondary" className="text-[10px] py-0 px-1 font-normal">
                          {t('rolesCount', { count: availableRoles.length, defaultValue: `${availableRoles.length} roles` })}
                        </Badge>
                      </DropdownMenuLabel>
                      <DropdownMenuSeparator />
                      {availableRoles.map((r: Role) => (
                        <DropdownMenuItem
                          key={r}
                          onSelect={() => switchRole(r)}
                          className="cursor-pointer"
                          data-testid={`switch-role-${r}`}
                        >
                          {effectiveRole === r ? (
                            <Check className="mr-2 h-4 w-4 text-primary" />
                          ) : (
                            <span className="w-4 mr-2 inline-block" />
                          )}
                          <span>{roleDisplayNames[r] || r}</span>
                        </DropdownMenuItem>
                      ))}
                    </DropdownMenuContent>
                  </DropdownMenu>
                ) : (
                  <div className="flex items-center" data-testid="static-role-badge">
                    <Badge
                      variant={effectiveRole === 'super_admin' || effectiveRole === 'admin' ? 'default' : 'secondary'}
                      className="px-2 py-1 capitalize text-xs">
                      {roleDisplayNames[effectiveRole] || effectiveRole}
                    </Badge>
                  </div>
                )
              )}

              {/* Notifications */}
              {hasToken && (
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="relative"
                      aria-label={t('notifications.title', 'Notifications')}>

                      <Bell className="h-5 w-5" />
                      {unreadCount > 0 && (
                        <span className="absolute right-1 top-1 flex h-4 w-4 items-center justify-center rounded-full bg-destructive text-[10px] font-bold text-white">
                          {unreadCount > 9 ? '9+' : unreadCount}
                        </span>
                      )}
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end" className="w-80">
                    <DropdownMenuLabel className="flex items-center justify-between">
                      <span>{t('notifications.title', 'Notifications')}</span>
                      <div className="flex items-center gap-2">
                        <Badge variant="secondary">{t('notifications.new', { count: unreadCount, defaultValue: `${unreadCount} new` })}</Badge>
                        {unreadCount > 0 && (
                          <button
                            onClick={() => {
                              trackAppFeatureUse({ feature_key: 'notifications', action: 'mark_all_read' });
                              trackAppEvent('workspace_navigation_event', {
                                action: 'notifications_marked_all_read',
                                target_role: null,
                                locale: null,
                                target_section: null,
                              });
                              markAllReadMutation.mutate();
                            }}
                            className="text-xs text-primary hover:underline font-normal">
                            {t('notifications.markAllRead', 'Mark all read')}
                          </button>
                        )}
                      </div>
                    </DropdownMenuLabel>
                    <DropdownMenuSeparator />
                    {notifications.length === 0 ? (
                      <div className="p-4 text-center text-xs text-muted-foreground">{t('notifications.none', 'No notifications')}</div>
                    ) : (
                      <div className="max-h-80 overflow-y-auto">
                        {notifications.map((n) => (
                          <DropdownMenuItem
                            key={n.id}
                            onClick={() => {
                              trackAppFeatureUse({ feature_key: 'notifications', action: 'read' });
                              trackAppEvent('workspace_navigation_event', {
                                action: 'notification_clicked',
                                target_role: null,
                                locale: null,
                                target_section: n.deepLink ? resolveAppSectionId(n.deepLink) || null : null,
                              });
                              if (!n.isRead) markReadMutation.mutate(n.id);
                              if (n.deepLink) navigate(n.deepLink);
                            }}
                            className={`flex flex-col items-start gap-1 py-2 px-3 cursor-pointer ${!n.isRead ? 'bg-muted/50 font-medium' : 'opacity-70'
                              }`}>
                            <div className="flex w-full items-center justify-between">
                              <span className="text-sm font-semibold leading-snug">{n.title}</span>
                              {!n.isRead && (
                                <span className="h-2 w-2 rounded-full bg-primary shrink-0" />
                              )}
                            </div>
                            <span className="text-xs text-muted-foreground line-clamp-2">
                              {n.message}
                            </span>
                            <span className="text-[10px] text-muted-foreground/60">{n.createdAt}</span>
                          </DropdownMenuItem>
                        ))}
                      </div>
                    )}
                  </DropdownMenuContent>
                </DropdownMenu>
              )}
            </div>
          </header>

          <main className="flex-1 overflow-auto p-4 lg:p-6">
            {activeSectionId ? (
              <div key={activeSectionId} data-ba-section={activeSectionId}>
                <Outlet />
              </div>
            ) : (
              <Outlet />
            )}
          </main>
        </div>
      </div>
      <Dialog open={!!pendingNavAction} onOpenChange={(open: boolean) => !open && setPendingNavAction(null)}>
        <DialogContent className="sm:max-w-[425px]">
          <DialogHeader>
            <DialogTitle>{t('unsavedChanges.title', 'Unsaved Changes')}</DialogTitle>
          </DialogHeader>

          <DialogBody className="text-sm text-muted-foreground">
            {t('unsavedChanges.message', 'You have unsaved changes in the Journey Builder. If you leave, your changes will be lost. Are you sure you want to discard your changes and leave?')}
          </DialogBody>

          <DialogFooter>
            <Button variant="outline" onClick={() => setPendingNavAction(null)}>{t('unsavedChanges.stay', 'Stay')}</Button>
            <Button
              variant="destructive"
              onClick={() => {
                const action = pendingNavAction;
                setPendingNavAction(null);
                if (action) {
                  action();
                }
              }}
            >
              {t('unsavedChanges.discard', 'Discard & Leave')}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      <MobileBottomNav />
      <MobileAppExperienceModal isOpen={mobileModalOpen} onClose={() => setMobileModalOpen(false)} />
      <SessionTimeoutWatcher />
    </>
  );
}