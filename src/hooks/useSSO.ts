import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { ssoService, SSOConfigData } from '../services/sso.service';
import {
  trackAppConversion,
  trackAppEvent,
  trackAppFeatureUse,
} from '../analytics/behavioralAnalytics';

export function useSSOConfig() {
  return useQuery({
    queryKey: ['ssoConfig'],
    queryFn: () => ssoService.getConfig(),
  });
}

export function useSaveSSOConfig() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (data: Partial<SSOConfigData>) => ssoService.saveConfig(data),
    onSuccess: (_, variables) => {
      trackAppFeatureUse({ feature_key: 'sso_settings', action: 'save_config' });
      trackAppEvent('workspace_settings_integration_event', {
        action: 'sso_config_saved',
        provider: variables.provider || null,
      });
      if (variables.enabled) {
        trackAppConversion({ conversion_key: 'sso_enabled' });
      }
      queryClient.invalidateQueries({ queryKey: ['ssoConfig'] });
    },
  });
}

export function useDiscoverSSO() {
  return useMutation({
    mutationFn: (email: string) => ssoService.discoverDomain(email),
  });
}
