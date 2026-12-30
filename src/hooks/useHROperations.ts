import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import hrService from '../services/hr.service';
import { trackAppEvent, trackAppFeatureUse } from '../analytics/behavioralAnalytics';

export function useHRDashboard() {
  return useQuery({
    queryKey: ['hrDashboardMetrics'],
    queryFn: () => hrService.getDashboardMetrics(),
  });
}

export function useHRExceptions() {
  return useQuery({
    queryKey: ['hrExceptionQueue'],
    queryFn: () => hrService.getExceptionQueue(),
  });
}

export function useHRComplianceReport() {
  return useQuery({
    queryKey: ['hrComplianceReport'],
    queryFn: () => hrService.getComplianceReport(),
  });
}

export function useUpdateLifecycleState() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      userId,
      state,
      reason,
      extensionDays,
    }: {
      userId: string;
      state: 'active' | 'paused' | 'completed' | 'archived';
      reason?: string;
      extensionDays?: number;
    }) => hrService.updateLifecycleState(userId, state, reason, extensionDays),
    onSuccess: (_, variables) => {
      trackAppFeatureUse({ feature_key: 'hr_operations', action: 'update_lifecycle' });
      trackAppEvent('hr_operations_event', {
        action: 'lifecycle_state_updated',
        lifecycle_state: variables.state,
        bulk_action: null,
        record_count: 1,
      });
      queryClient.invalidateQueries({ queryKey: ['hrDashboardMetrics'] });
      queryClient.invalidateQueries({ queryKey: ['hrExceptionQueue'] });
      queryClient.invalidateQueries({ queryKey: ['employees'] });
    },
  });
}

export function useCompleteHandover() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ userId, reason }: { userId: string; reason?: string }) =>
      hrService.completeHandover(userId, reason),
    onSuccess: () => {
      trackAppFeatureUse({ feature_key: 'hr_operations', action: 'complete_handover' });
      trackAppEvent('hr_operations_event', {
        action: 'handover_completed',
        lifecycle_state: 'completed',
        bulk_action: null,
        record_count: 1,
      });
      queryClient.invalidateQueries({ queryKey: ['hrDashboardMetrics'] });
      queryClient.invalidateQueries({ queryKey: ['hrExceptionQueue'] });
      queryClient.invalidateQueries({ queryKey: ['hrComplianceReport'] });
      queryClient.invalidateQueries({ queryKey: ['employees'] });
    },
  });
}

export function useExecuteHRBulkAction() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      action,
      employeeIds,
      payload,
    }: {
      action: 'assign_journey' | 'request_document' | 'send_reminder';
      employeeIds: string[];
      payload?: { journeyId?: string; templateId?: string; message?: string };
    }) => hrService.executeBulkAction(action, employeeIds, payload),
    onSuccess: (_, variables) => {
      trackAppFeatureUse({ feature_key: 'hr_operations', action: 'bulk_action' });
      trackAppEvent('hr_operations_event', {
        action: 'bulk_action_executed',
        lifecycle_state: null,
        bulk_action: variables.action,
        record_count: variables.employeeIds.length,
      });
      queryClient.invalidateQueries({ queryKey: ['hrDashboardMetrics'] });
      queryClient.invalidateQueries({ queryKey: ['hrExceptionQueue'] });
      queryClient.invalidateQueries({ queryKey: ['employees'] });
    },
  });
}


