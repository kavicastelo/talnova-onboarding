import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { integrationService, HRISIntegrationData } from '../services/integration.service';
import {
  trackAppConversion,
  trackAppEvent,
  trackAppFeatureUse,
} from '../analytics/behavioralAnalytics';

export function useIntegrations() {
  return useQuery({
    queryKey: ['integrations'],
    queryFn: () => integrationService.getIntegrations(),
  });
}

export function useCreateIntegration() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (data: Partial<HRISIntegrationData>) => integrationService.createIntegration(data),
    onSuccess: (_, variables) => {
      trackAppFeatureUse({ feature_key: 'hris_integrations', action: 'create' });
      trackAppEvent('workspace_settings_integration_event', {
        action: 'integration_created',
        provider: variables.provider || null,
      });
      queryClient.invalidateQueries({ queryKey: ['integrations'] });
    },
  });
}

export function useSyncIntegration() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => integrationService.triggerSync(id),
    onSuccess: (_, id) => {
      trackAppFeatureUse({ feature_key: 'hris_integrations', action: 'sync' });
      trackAppEvent('workspace_settings_integration_event', {
        action: 'integration_synced',
        provider: null,
      });
      queryClient.invalidateQueries({ queryKey: ['integrations'] });
      queryClient.invalidateQueries({ queryKey: ['integrationLogs', id] });
      queryClient.invalidateQueries({ queryKey: ['employees'] });
    },
  });
}

export function useTestIntegration() {
  return useMutation({
    mutationFn: (id: string) => integrationService.testConnection(id),
    onSuccess: () => {
      trackAppFeatureUse({ feature_key: 'hris_integrations', action: 'test_connection' });
      trackAppEvent('workspace_settings_integration_event', {
        action: 'integration_tested',
        provider: null,
      });
    },
  });
}

export function useIntegrationLogs(id?: string) {
  return useQuery({
    queryKey: ['integrationLogs', id],
    queryFn: () => (id ? integrationService.getSyncLogs(id) : []),
    enabled: !!id,
  });
}

export function useConnectProvider() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      provider,
      data,
    }: {
      provider: string;
      data: Parameters<typeof integrationService.connectProvider>[1];
    }) => integrationService.connectProvider(provider, data),
    onSuccess: (_, variables) => {
      trackAppFeatureUse({ feature_key: 'hris_integrations', action: 'connect' });
      trackAppConversion({ conversion_key: 'hris_integration_connected' });
      trackAppEvent('workspace_settings_integration_event', {
        action: 'integration_connected',
        provider: variables.provider,
      });
      queryClient.invalidateQueries({ queryKey: ['integrations'] });
    },
  });
}

export function useSyncProvider() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (provider: string) => integrationService.syncProvider(provider),
    onSuccess: (_, provider) => {
      trackAppFeatureUse({ feature_key: 'hris_integrations', action: 'sync' });
      trackAppEvent('workspace_settings_integration_event', {
        action: 'integration_synced',
        provider,
      });
      queryClient.invalidateQueries({ queryKey: ['integrations'] });
      queryClient.invalidateQueries({ queryKey: ['employees'] });
    },
  });
}

export function useDisconnectProvider() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (provider: string) => integrationService.disconnectProvider(provider),
    onSuccess: (_, provider) => {
      trackAppFeatureUse({ feature_key: 'hris_integrations', action: 'disconnect' });
      trackAppEvent('workspace_settings_integration_event', {
        action: 'integration_disconnected',
        provider,
      });
      queryClient.invalidateQueries({ queryKey: ['integrations'] });
    },
  });
}

export function useRotateWebhookSecret() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => integrationService.rotateWebhookSecret(id),
    onSuccess: () => {
      trackAppFeatureUse({ feature_key: 'hris_integrations', action: 'rotate_webhook_secret' });
      trackAppEvent('workspace_settings_integration_event', {
        action: 'webhook_secret_rotated',
        provider: null,
      });
      queryClient.invalidateQueries({ queryKey: ['integrations'] });
    },
  });
}

export function useRetryDLQEvent() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, eventId }: { id: string; eventId: string }) =>
      integrationService.retryDLQEvent(id, eventId),
    onSuccess: (_, { id }) => {
      trackAppFeatureUse({ feature_key: 'hris_integrations', action: 'retry_dlq' });
      trackAppEvent('workspace_settings_integration_event', {
        action: 'dlq_event_retried',
        provider: null,
      });
      queryClient.invalidateQueries({ queryKey: ['integrationLogs', id] });
      queryClient.invalidateQueries({ queryKey: ['integrations'] });
      queryClient.invalidateQueries({ queryKey: ['employees'] });
    },
  });
}
