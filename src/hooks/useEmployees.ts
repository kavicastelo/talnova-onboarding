import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { employeeService } from '../services/employee.service';
import { Employee } from '../types';
import { trackAppEvent, trackAppFeatureUse } from '../analytics/behavioralAnalytics';

export function useEmployees(
  params?: { search?: string; departmentId?: string; status?: string; role?: string; page?: number; limit?: number },
  options?: { enabled?: boolean }
) {
  return useQuery({
    queryKey: ['employees', params],
    queryFn: () => employeeService.getEmployees(params),
    ...options,
  });
}

export function useEmployee(id: string) {
  return useQuery({
    queryKey: ['employee', id],
    queryFn: () => employeeService.getEmployee(id),
    enabled: !!id,
  });
}

export function useCreateEmployee() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: employeeService.createEmployee,
    onSuccess: () => {
      trackAppFeatureUse({ feature_key: 'employee_directory', action: 'create' });
      trackAppEvent('employee_directory_event', { action: 'employee_created', record_count: 1 });
      queryClient.invalidateQueries({ queryKey: ['employees'] });
    },
  });
}

export function useUpdateEmployee() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, employee }: { id: string; employee: Partial<Employee> }) =>
      employeeService.updateEmployee(id, employee),
    onSuccess: (_, variables) => {
      trackAppFeatureUse({ feature_key: 'employee_directory', action: 'update' });
      trackAppEvent('employee_directory_event', { action: 'employee_updated', record_count: 1 });
      queryClient.invalidateQueries({ queryKey: ['employees'] });
      queryClient.invalidateQueries({ queryKey: ['employee', variables.id] });
    },
  });
}

export function useDeleteEmployee() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: employeeService.deleteEmployee,
    onSuccess: () => {
      trackAppFeatureUse({ feature_key: 'employee_directory', action: 'delete' });
      trackAppEvent('employee_directory_event', { action: 'employee_deleted', record_count: 1 });
      queryClient.invalidateQueries({ queryKey: ['employees'] });
    },
  });
}

export function useUpdateMyProfile() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: employeeService.updateMyProfile,
    onSuccess: () => {
      trackAppFeatureUse({ feature_key: 'employee_directory', action: 'update_profile' });
      trackAppEvent('employee_directory_event', { action: 'profile_updated', record_count: 1 });
      queryClient.invalidateQueries({ queryKey: ['employee', 'me'] });
      queryClient.invalidateQueries({ queryKey: ['currentUser'] });
    },
  });
}

export function useChangeMyPassword() {
  return useMutation({
    mutationFn: employeeService.changeMyPassword,
    onSuccess: () => {
      trackAppFeatureUse({ feature_key: 'employee_directory', action: 'change_password' });
      trackAppEvent('employee_directory_event', { action: 'password_changed', record_count: null });
    },
  });
}

export function useImportEmployees() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (variables: Array<any> | { users: Array<any>; options?: any }) =>
      employeeService.importEmployees(variables),
    onSuccess: (_, variables) => {
      const recordCount = Array.isArray(variables) ? variables.length : variables.users.length;
      trackAppFeatureUse({ feature_key: 'employee_directory', action: 'bulk_import' });
      trackAppEvent('employee_directory_event', {
        action: 'employees_imported',
        record_count: recordCount,
      });
      queryClient.invalidateQueries({ queryKey: ['employees'] });
    },
  });
}
