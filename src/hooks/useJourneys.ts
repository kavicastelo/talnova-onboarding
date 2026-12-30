import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { journeyService } from '../services/journey.service';
import { Journey } from '../types';
import {
  trackAppActivation,
  trackAppEvent,
  trackAppFeatureUse,
} from '../analytics/behavioralAnalytics';

export function useJourneys(options?: { enabled?: boolean }) {
  return useQuery({
    queryKey: ['journeys'],
    queryFn: journeyService.getJourneys,
    ...options,
  });
}

export function useJourney(id: string) {
  return useQuery({
    queryKey: ['journey', id],
    queryFn: () => journeyService.getJourney(id),
    enabled: !!id,
  });
}

export function useCreateJourney() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: journeyService.createJourney,
    onSuccess: () => {
      trackAppFeatureUse({ feature_key: 'journey_builder', action: 'create' });
      trackAppActivation({ milestone: 'journey_created' });
      trackAppEvent('journey_lifecycle_event', { action: 'journey_created', count: null });
      queryClient.invalidateQueries({ queryKey: ['journeys'] });
      queryClient.invalidateQueries({ queryKey: ['organizationUsage'] });
    },
  });
}

export function useUpdateJourney() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, journey }: { id: string; journey: Partial<Journey> }) =>
      journeyService.updateJourney(id, journey),
    onSuccess: (_, variables) => {
      trackAppFeatureUse({ feature_key: 'journey_builder', action: 'update' });
      trackAppEvent('journey_lifecycle_event', { action: 'journey_updated', count: null });
      queryClient.invalidateQueries({ queryKey: ['journeys'] });
      queryClient.invalidateQueries({ queryKey: ['journey', variables.id] });
    },
  });
}

export function useDeleteJourney() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: journeyService.deleteJourney,
    onSuccess: () => {
      trackAppFeatureUse({ feature_key: 'journey_builder', action: 'delete' });
      trackAppEvent('journey_lifecycle_event', { action: 'journey_deleted', count: null });
      queryClient.invalidateQueries({ queryKey: ['journeys'] });
      queryClient.invalidateQueries({ queryKey: ['organizationUsage'] });
    },
  });
}

export function useAssignJourney() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ journeyId, employeeId }: { journeyId: string; employeeId: string }) =>
      journeyService.assignJourney(journeyId, employeeId),
    onSuccess: (_, variables) => {
      trackAppFeatureUse({ feature_key: 'journey_builder', action: 'assign' });
      trackAppEvent('journey_lifecycle_event', { action: 'journey_assigned', count: 1 });
      queryClient.invalidateQueries({ queryKey: ['journeyAssignments', variables.journeyId] });
      queryClient.invalidateQueries({ queryKey: ['journeys'] });
    },
  });
}

export function useBulkAssignJourney() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ journeyId, employeeIds }: { journeyId: string; employeeIds: string[] }) =>
      journeyService.bulkAssignJourneys(journeyId, employeeIds),
    onSuccess: (_, variables) => {
      trackAppFeatureUse({ feature_key: 'journey_builder', action: 'bulk_assign' });
      trackAppEvent('journey_lifecycle_event', {
        action: 'journey_bulk_assigned',
        count: variables.employeeIds.length,
      });
      queryClient.invalidateQueries({ queryKey: ['journeyAssignments', variables.journeyId] });
      queryClient.invalidateQueries({ queryKey: ['journeys'] });
    },
  });
}

export function useJourneyAssignments(journeyId: string) {
  return useQuery({
    queryKey: ['journeyAssignments', journeyId],
    queryFn: () => journeyService.getJourneyAssignments(journeyId),
    enabled: !!journeyId,
  });
}

export function useDuplicateJourney() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, title }: { id: string; title: string }) =>
      journeyService.duplicateJourney(id, title),
    onSuccess: () => {
      trackAppFeatureUse({ feature_key: 'journey_builder', action: 'duplicate' });
      trackAppEvent('journey_lifecycle_event', { action: 'journey_duplicated', count: null });
      queryClient.invalidateQueries({ queryKey: ['journeys'] });
    },
  });
}

export function useIssueCertificate() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ assignmentId, journeyId: _journeyId }: { assignmentId: string; journeyId: string }) =>
      journeyService.issueCertificate(assignmentId),
    onSuccess: (_, variables) => {
      trackAppFeatureUse({ feature_key: 'certificates', action: 'issue' });
      trackAppEvent('journey_lifecycle_event', { action: 'certificate_issued', count: 1 });
      queryClient.invalidateQueries({ queryKey: ['journeyAssignments', variables.journeyId] });
      queryClient.invalidateQueries({ queryKey: ['journeys'] });
    },
  });
}

export function useSmartAssignmentPreview(journeyId: string | null) {
  return useQuery({
    queryKey: ['smartAssignmentPreview', journeyId],
    queryFn: () => journeyService.previewSmartAssignment(journeyId!),
    enabled: !!journeyId,
  });
}

export function useExecuteSmartAssignment() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ journeyId, overrideDueDate }: { journeyId: string; overrideDueDate?: string }) =>
      journeyService.executeSmartAssignment(journeyId, overrideDueDate),
    onSuccess: (_, variables) => {
      trackAppFeatureUse({ feature_key: 'journey_builder', action: 'smart_assign' });
      trackAppEvent('journey_lifecycle_event', { action: 'journey_smart_assigned', count: null });
      queryClient.invalidateQueries({ queryKey: ['journeyAssignments', variables.journeyId] });
      queryClient.invalidateQueries({ queryKey: ['smartAssignmentPreview', variables.journeyId] });
      queryClient.invalidateQueries({ queryKey: ['journeys'] });
    },
  });
}

export function useUpdateTargeting() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ journeyId, targeting }: { journeyId: string; targeting: any }) =>
      journeyService.updateTargeting(journeyId, targeting),
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ['journey', variables.journeyId] });
      queryClient.invalidateQueries({ queryKey: ['journeys'] });
    },
  });
}

export function useCheckPrerequisites(journeyId: string | null) {
  return useQuery({
    queryKey: ['prerequisitesCheck', journeyId],
    queryFn: () => journeyService.checkPrerequisites(journeyId!),
    enabled: !!journeyId,
  });
}

export function useCloneJourney() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (journeyId: string) => journeyService.cloneJourney(journeyId),
    onSuccess: () => {
      trackAppFeatureUse({ feature_key: 'journey_builder', action: 'duplicate' });
      trackAppEvent('journey_lifecycle_event', { action: 'journey_duplicated', count: null });
      queryClient.invalidateQueries({ queryKey: ['journeys'] });
    },
  });
}

export function useReorderCurriculum() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ journeyId, moduleOrders }: { journeyId: string; moduleOrders: any[] }) =>
      journeyService.reorderCurriculum(journeyId, moduleOrders),
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ['journey', variables.journeyId] });
      queryClient.invalidateQueries({ queryKey: ['journeys'] });
    },
  });
}

export function useDispatchReminders() {
  return useMutation({
    mutationFn: () => journeyService.dispatchReminders(),
  });
}

