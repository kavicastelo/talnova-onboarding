import React, { useState } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
  LayoutDashboard,
  GraduationCap,
  CheckSquare,
  FileText,
  Users,
  CalendarCheck,
  ShieldAlert,
  UserCheck,
  Laptop,
  Workflow,
  BarChart2,
  Menu,
  Smartphone
} from 'lucide-react';
import { useRole } from '../context/RoleContext';
import { Capability } from '../utils/rbac';
import { useSidebar } from './Sidebar';
import { triggerHaptic } from '../utils/mobileBridge';
import { MobileAppExperienceModal } from './mobile/MobileAppExperienceModal';

export interface MobileNavItem {
  title: string;
  url: string;
  icon: React.ComponentType<{ className?: string }>;
  featureFlag?: string;
  capability?: Capability;
  badge?: number | string | null;
}

export function MobileBottomNav() {
  const navigate = useNavigate();
  const location = useLocation();
  const { role, can, hasFeature } = useRole();
  const { toggleSidebar } = useSidebar();
  const { t } = useTranslation(['nav', 'common']);
  const [showAppHub, setShowAppHub] = useState(false);

  let navItems: MobileNavItem[] = [
    { title: 'Home', url: '/', icon: LayoutDashboard },
    { title: 'HR Ops', url: '/hr-ops', icon: ShieldAlert, capability: 'view_hr_ops', featureFlag: 'hr_ops_dashboard' },
    { title: 'Directory', url: '/directory', icon: Users, featureFlag: 'employee_directory' },
    { title: 'Tasks', url: '/tasks', icon: CheckSquare, featureFlag: 'checklist_tasks' },
  ];

  if (role === 'employee') {
    navItems = [
      { title: 'Roadmap', url: '/employee', icon: LayoutDashboard, featureFlag: 'onboarding_roadmap' },
      { title: 'Documents', url: '/documents', icon: FileText, featureFlag: 'digital_signatures' },
      { title: 'Tasks', url: '/tasks', icon: CheckSquare, featureFlag: 'checklist_tasks' },
      { title: 'Journeys', url: '/journeys', icon: GraduationCap, featureFlag: 'journey_templates' },
    ];
  } else if (role === 'manager') {
    navItems = [
      { title: 'Team Ops', url: '/manager', icon: UserCheck, capability: 'view_team_ops', featureFlag: 'manager_dashboard' },
      { title: 'Milestones', url: '/milestones', icon: CalendarCheck, featureFlag: 'milestone_ratings' },
      { title: 'Tasks', url: '/tasks', icon: CheckSquare, featureFlag: 'checklist_tasks' },
      { title: 'Directory', url: '/directory', icon: Users, featureFlag: 'employee_directory' },
    ];
  } else if (role === 'it_admin') {
    navItems = [
      { title: 'IT Queue', url: '/tasks/it-ops', icon: Laptop, capability: 'manage_it_ops', featureFlag: 'it_ops_queue' },
      { title: 'Tasks', url: '/tasks', icon: CheckSquare, featureFlag: 'checklist_tasks' },
      { title: 'Directory', url: '/directory', icon: Users, featureFlag: 'employee_directory' },
      { title: 'Integrations', url: '/settings/integrations', icon: Workflow, capability: 'manage_integrations', featureFlag: 'advanced_hris_sync' },
    ];
  } else if (role === 'super_admin') {
    navItems = [
      { title: 'Platform', url: '/super-admin', icon: LayoutDashboard },
      { title: 'Workspaces', url: '/super-admin/organizations', icon: Users },
      { title: 'Finance', url: '/super-admin/finance', icon: BarChart2 },
    ];
  }

  const filteredNavItems = navItems.filter((item) => {
    if (item.capability && !can(item.capability)) return false;
    if (item.featureFlag && !hasFeature(item.featureFlag)) return false;
    return true;
  });

  return (
    <>
      <div className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-background/95 backdrop-blur-md border-t border-border px-2 py-1.5 pb-[calc(0.4rem+env(safe-area-inset-bottom,0px))] flex justify-around items-center shadow-lg">
        {filteredNavItems.map((item) => {
          const Icon = item.icon;
          const isActive = location.pathname === item.url;
          return (
            <button
              key={item.title}
              onClick={() => {
                triggerHaptic('light');
                navigate(item.url);
              }}
              className={`relative flex flex-col items-center justify-center p-1.5 rounded-lg transition-all ${
                isActive
                  ? 'text-primary font-semibold scale-105'
                  : 'text-muted-foreground hover:text-foreground active:scale-95'
              }`}
            >
              <Icon className="h-5 w-5" />
              <span className="text-[10px] mt-0.5">{item.title}</span>
              {isActive && (
                <span className="absolute bottom-0 h-0.5 w-4 bg-primary rounded-full" />
              )}
            </button>
          );
        })}

        {/* Mobile App Hub Trigger */}
        <button
          onClick={() => {
            triggerHaptic('medium');
            setShowAppHub(true);
          }}
          className="flex flex-col items-center justify-center p-1.5 rounded-lg text-indigo-600 dark:text-indigo-400 hover:text-indigo-700 transition-colors active:scale-95"
          aria-label="Open Mobile Apps Hub"
          title="Talnova Mobile Apps"
        >
          <div className="relative">
            <Smartphone className="h-5 w-5" />
            <span className="absolute -top-1 -right-1 h-2 w-2 rounded-full bg-emerald-500 animate-pulse" />
          </div>
          <span className="text-[10px] mt-0.5 font-medium">Apps</span>
        </button>

        {/* More Menu */}
        <button
          onClick={() => {
            triggerHaptic('light');
            toggleSidebar();
          }}
          className="flex flex-col items-center justify-center p-1.5 rounded-lg text-muted-foreground hover:text-foreground transition-colors active:scale-95"
          aria-label={t('nav:openNavMenu', 'Open Navigation Menu')}
        >
          <Menu className="h-5 w-5" />
          <span className="text-[10px] mt-0.5">{t('nav:more', 'More')}</span>
        </button>
      </div>

      <MobileAppExperienceModal
        isOpen={showAppHub}
        onClose={() => setShowAppHub(false)}
      />
    </>
  );
}

export default MobileBottomNav;
