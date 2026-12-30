import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import onboardingService, {
  IExceptionFilter,
  IResolutionRequest,
} from '../services/onboarding.service';
import { trackAppEvent, trackAppFeatureUse } from '../analytics/behavioralAnalytics';

export function useOnboardingExceptions(filter?: IExceptionFilter, options?: { enabled?: boolean }) {
  return useQuery({
    queryKey: ['onboardingExceptions', filter],
    queryFn: () => onboardingService.getExceptions(filter),
    ...options,
  });
}

export function useResolveException() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      caseId,
      resolution,
    }: {
      caseId: string;
      resolution: IResolutionRequest;
    }) => onboardingService.resolveException(caseId, resolution),
    onSuccess: () => {
      trackAppFeatureUse({ feature_key: 'hr_exceptions', action: 'resolve' });
      trackAppEvent('hr_operations_event', {
        action: 'exception_resolved',
        lifecycle_state: null,
        bulk_action: null,
        record_count: 1,
      });
      queryClient.invalidateQueries({ queryKey: ['onboardingExceptions'] });
      queryClient.invalidateQueries({ queryKey: ['hrDashboardMetrics'] });
      queryClient.invalidateQueries({ queryKey: ['hrExceptionQueue'] });
      queryClient.invalidateQueries({ queryKey: ['employees'] });
    },
  });
}
