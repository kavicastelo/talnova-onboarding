import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { courseService } from '../services/course.service';
import {
  trackAppActivation,
  trackAppEvent,
  trackAppFeatureUse,
} from '../analytics/behavioralAnalytics';

export function useCourse(id: string) {
  return useQuery({
    queryKey: ['course', id],
    queryFn: () => courseService.getCourse(id),
    enabled: !!id,
  });
}

export function useUpdateLessonCompletion() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      courseId,
      lessonId,
      isCompleted,
    }: {
      courseId: string;
      lessonId: string;
      isCompleted: boolean;
    }) => courseService.updateLessonCompletion(courseId, lessonId, isCompleted),
    onSuccess: (_, variables) => {
      trackAppFeatureUse({
        feature_key: 'course_player',
        action: variables.isCompleted ? 'lesson_complete' : 'lesson_reopen',
      });
      if (variables.isCompleted) {
        trackAppActivation({ milestone: 'lesson_completed' });
      }
      trackAppEvent('course_learning_event', {
        action: variables.isCompleted ? 'lesson_completed' : 'lesson_reopened',
        passed: null,
      });
      queryClient.invalidateQueries({ queryKey: ['course', variables.courseId] });
    },
  });
}

export function useSubmitQuiz() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      courseId,
      moduleId,
      lessonId,
      answers,
    }: {
      courseId: string;
      moduleId: string;
      lessonId: string;
      answers: Array<{ questionId: string; selectedOptions: string[] }>;
    }) => courseService.submitQuiz(courseId, moduleId, lessonId, answers),
    onSuccess: (data, variables) => {
      const passed = typeof (data as any)?.passed === 'boolean' ? (data as any).passed : null;
      trackAppFeatureUse({ feature_key: 'course_player', action: 'quiz_submit' });
      trackAppEvent('course_learning_event', {
        action: 'quiz_submitted',
        passed,
      });
      queryClient.invalidateQueries({ queryKey: ['course', variables.courseId] });
    },
  });
}
