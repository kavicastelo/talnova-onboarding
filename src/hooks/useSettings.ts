import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { settingsService } from '../services/settings.service';
import { trackAppEvent, trackAppFeatureUse } from '../analytics/behavioralAnalytics';

export function useWorkspaceSettings() {
  return useQuery({
    queryKey: ['workspaceSettings'],
    queryFn: settingsService.getSettings,
  });
}

export function useUpdateWorkspaceSettings() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: settingsService.updateSettings,
    onSuccess: () => {
      trackAppFeatureUse({ feature_key: 'workspace_settings', action: 'update' });
      trackAppEvent('workspace_settings_integration_event', {
        action: 'settings_updated',
        provider: null,
      });
      queryClient.invalidateQueries({ queryKey: ['workspaceSettings'] });
    },
  });
}

export function useNotifications() {
  return useQuery({
    queryKey: ['notifications'],
    queryFn: settingsService.getNotifications,
  });
}

export function useDepartments() {
  return useQuery({
    queryKey: ['departments'],
    queryFn: settingsService.getDepartments,
  });
}

export function useCreateDepartment() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: settingsService.createDepartment,
    onSuccess: () => {
      trackAppFeatureUse({ feature_key: 'workspace_settings', action: 'create_department' });
      trackAppEvent('workspace_settings_integration_event', {
        action: 'department_created',
        provider: null,
      });
      queryClient.invalidateQueries({ queryKey: ['departments'] });
    },
  });
}

export function useDeleteDepartment() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: settingsService.deleteDepartment,
    onSuccess: () => {
      trackAppFeatureUse({ feature_key: 'workspace_settings', action: 'delete_department' });
      trackAppEvent('workspace_settings_integration_event', {
        action: 'department_deleted',
        provider: null,
      });
      queryClient.invalidateQueries({ queryKey: ['departments'] });
    },
  });
}

export function useOrganizationUsage() {
  return useQuery({
    queryKey: ['organizationUsage'],
    queryFn: settingsService.getUsage,
  });
}

