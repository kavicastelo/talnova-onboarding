import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import frontendTaskService, {
  TaskListQuery,
  CreateTaskPayload,
} from "../services/task.service";
import {
  trackAppActivation,
  trackAppEvent,
  trackAppFeatureUse,
} from "../analytics/behavioralAnalytics";

export const TASK_KEYS = {
  all: ["tasks"] as const,
  lists: () => [...TASK_KEYS.all, "list"] as const,
  list: (filters?: TaskListQuery) => [...TASK_KEYS.lists(), filters] as const,
  details: () => [...TASK_KEYS.all, "detail"] as const,
  detail: (id: string) => [...TASK_KEYS.details(), id] as const,
};

export function useTasks(filters?: TaskListQuery) {
  return useQuery({
    queryKey: TASK_KEYS.list(filters),
    queryFn: () => frontendTaskService.getTasks(filters),
  });
}

export function useTaskDetails(id: string | null) {
  return useQuery({
    queryKey: TASK_KEYS.detail(id || ""),
    queryFn: () => frontendTaskService.getTask(id!),
    enabled: !!id,
  });
}

export function useCreateTask() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: CreateTaskPayload) => frontendTaskService.createTask(payload),
    onSuccess: () => {
      trackAppFeatureUse({ feature_key: 'checklist_tasks', action: 'create' });
      trackAppEvent('task_workflow_event', { action: 'task_created', status: null });
      queryClient.invalidateQueries({ queryKey: TASK_KEYS.all });
    },
  });
}

export function useUpdateTaskStatus() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, status, note }: { id: string; status: string; note?: string }) =>
      frontendTaskService.updateTaskStatus(id, status, note),
    onSuccess: (_, variables) => {
      trackAppFeatureUse({ feature_key: 'checklist_tasks', action: 'update_status' });
      if (variables.status === 'completed' || variables.status === 'done') {
        trackAppActivation({ milestone: 'task_completed' });
      }
      trackAppEvent('task_workflow_event', {
        action: 'task_status_updated',
        status: variables.status || null,
      });
      queryClient.invalidateQueries({ queryKey: TASK_KEYS.all });
      queryClient.invalidateQueries({ queryKey: TASK_KEYS.detail(variables.id) });
      queryClient.invalidateQueries({ queryKey: ['employee'] });
      queryClient.invalidateQueries({ queryKey: ['assignments'] });
    },
  });
}

export function useAddTaskComment() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, comment }: { id: string; comment: string }) =>
      frontendTaskService.addTaskComment(id, comment),
    onSuccess: (_, variables) => {
      trackAppFeatureUse({ feature_key: 'checklist_tasks', action: 'comment' });
      trackAppEvent('task_workflow_event', { action: 'task_comment_added', status: null });
      queryClient.invalidateQueries({ queryKey: TASK_KEYS.detail(variables.id) });
    },
  });
}

export function useDeleteTask() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => frontendTaskService.deleteTask(id),
    onSuccess: () => {
      trackAppFeatureUse({ feature_key: 'checklist_tasks', action: 'delete' });
      trackAppEvent('task_workflow_event', { action: 'task_deleted', status: null });
      queryClient.invalidateQueries({ queryKey: TASK_KEYS.all });
    },
  });
}

export function useConfirmHardwareReceipt() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, note }: { id: string; note?: string }) =>
      frontendTaskService.confirmHardwareReceipt(id, note),
    onSuccess: () => {
      trackAppFeatureUse({ feature_key: 'it_hardware_queue', action: 'confirm_receipt' });
      trackAppEvent('task_workflow_event', { action: 'hardware_receipt_confirmed', status: 'received' });
      queryClient.invalidateQueries({ queryKey: TASK_KEYS.all });
      queryClient.invalidateQueries({ queryKey: ['employee'] });
    },
  });
}
