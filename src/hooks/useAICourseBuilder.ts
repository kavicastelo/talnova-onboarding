import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { aiCourseService } from '../services/ai-course.service';
import {
  trackAppActivation,
  trackAppEvent,
  trackAppFeatureUse,
} from '../analytics/behavioralAnalytics';

export function useCourseDrafts() {
  return useQuery({
    queryKey: ['aiCourseDrafts'],
    queryFn: () => aiCourseService.getDrafts(),
  });
}

export function useCourseDraftById(id?: string) {
  return useQuery({
    queryKey: ['aiCourseDraft', id],
    queryFn: () => (id ? aiCourseService.getDraftById(id) : null),
    enabled: !!id,
  });
}

export function useGenerateCourse() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (data: {
      prompt: string;
      targetRole?: string;
      department?: string;
      level?: string;
      moduleCount?: number;
    }) =>
      aiCourseService.generateDraft(
        data.prompt,
        data.targetRole,
        data.department,
        data.level,
        data.moduleCount
      ),
    onSuccess: (_, variables) => {
      trackAppFeatureUse({ feature_key: 'ai_course_builder', action: 'generate_draft' });
      trackAppActivation({ milestone: 'ai_course_generated' });
      trackAppEvent('ai_course_builder_event', {
        action: 'draft_generated',
        module_count: variables.moduleCount ?? null,
      });
      queryClient.invalidateQueries({ queryKey: ['aiCourseDrafts'] });
    },
  });
}

export function useSaveCourseToLMS() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (courseData: any) => aiCourseService.saveCourseToLMS(courseData),
    onSuccess: () => {
      trackAppFeatureUse({ feature_key: 'ai_course_builder', action: 'save_to_lms' });
      trackAppEvent('ai_course_builder_event', { action: 'saved_to_lms', module_count: null });
      queryClient.invalidateQueries({ queryKey: ['journeys'] });
      queryClient.invalidateQueries({ queryKey: ['aiCourseDrafts'] });
    },
  });
}

export function useRegenerateModule() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (data: { draftId: string; moduleId: string }) =>
      aiCourseService.regenerateModule(data.draftId, data.moduleId),
    onSuccess: (updatedDraft) => {
      trackAppFeatureUse({ feature_key: 'ai_course_builder', action: 'regenerate_module' });
      trackAppEvent('ai_course_builder_event', { action: 'module_regenerated', module_count: null });
      queryClient.invalidateQueries({ queryKey: ['aiCourseDrafts'] });
      queryClient.invalidateQueries({ queryKey: ['aiCourseDraft', updatedDraft._id] });
    },
  });
}

export function usePublishCourseDraft() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (draftId: string) => aiCourseService.publishDraft(draftId),
    onSuccess: () => {
      trackAppFeatureUse({ feature_key: 'ai_course_builder', action: 'publish_draft' });
      trackAppEvent('ai_course_builder_event', { action: 'draft_published', module_count: null });
      queryClient.invalidateQueries({ queryKey: ['aiCourseDrafts'] });
      queryClient.invalidateQueries({ queryKey: ['journeys'] });
    },
  });
}

export function useDeleteCourseDraft() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (draftId: string) => aiCourseService.deleteDraft(draftId),
    onSuccess: () => {
      trackAppFeatureUse({ feature_key: 'ai_course_builder', action: 'delete_draft' });
      trackAppEvent('ai_course_builder_event', { action: 'draft_deleted', module_count: null });
      queryClient.invalidateQueries({ queryKey: ['aiCourseDrafts'] });
    },
  });
}
