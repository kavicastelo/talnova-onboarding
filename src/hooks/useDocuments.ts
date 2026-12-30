import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import documentService, { DocumentTemplate } from '../services/document.service';
import {
  trackAppActivation,
  trackAppEvent,
  trackAppFeatureUse,
} from '../analytics/behavioralAnalytics';

export function useDocumentTemplates() {
  return useQuery({
    queryKey: ['documentTemplates'],
    queryFn: () => documentService.listTemplates(),
  });
}

export function useEmployeeDocumentInbox(options?: { enabled?: boolean }) {
  return useQuery({
    queryKey: ['employeeDocumentInbox'],
    queryFn: () => documentService.getEmployeeInbox(),
    ...options,
  });
}

export function useDocumentAssignment(id: string | null) {
  return useQuery({
    queryKey: ['documentAssignment', id],
    queryFn: () => documentService.getDocumentAssignment(id!),
    enabled: !!id,
  });
}

export function useCreateDocumentTemplate() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (data: Partial<DocumentTemplate>) => documentService.createTemplate(data),
    onSuccess: () => {
      trackAppFeatureUse({ feature_key: 'digital_signatures', action: 'create_template' });
      trackAppEvent('document_signature_event', { action: 'template_created', signature_mode: null });
      queryClient.invalidateQueries({ queryKey: ['documentTemplates'] });
    },
  });
}

export function useUpdateDocumentTemplate() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, data }: { id: string; data: Partial<DocumentTemplate> }) =>
      documentService.updateTemplate(id, data),
    onSuccess: () => {
      trackAppFeatureUse({ feature_key: 'digital_signatures', action: 'update_template' });
      trackAppEvent('document_signature_event', { action: 'template_updated', signature_mode: null });
      queryClient.invalidateQueries({ queryKey: ['documentTemplates'] });
    },
  });
}

export function useTemplateSignatures(templateId: string | null) {
  return useQuery({
    queryKey: ['templateSignatures', templateId],
    queryFn: () => documentService.getTemplateSignatures(templateId!),
    enabled: !!templateId,
  });
}

export function useAssignDocument() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ templateId, employeeId, dueDate }: { templateId: string; employeeId: string; dueDate?: string }) =>
      documentService.assignDocument(templateId, employeeId, dueDate),
    onSuccess: () => {
      trackAppFeatureUse({ feature_key: 'digital_signatures', action: 'assign' });
      trackAppEvent('document_signature_event', { action: 'document_assigned', signature_mode: null });
      queryClient.invalidateQueries({ queryKey: ['employeeDocumentInbox'] });
    },
  });
}

export function useSignDocument() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      id,
      payload,
    }: {
      id: string;
      payload: { type: 'draw' | 'type'; signatureDataUrl?: string; signerName: string };
    }) => documentService.signDocument(id, payload),
    onSuccess: (_, variables) => {
      trackAppFeatureUse({ feature_key: 'digital_signatures', action: 'sign' });
      trackAppActivation({ milestone: 'document_signed' });
      trackAppEvent('document_signature_event', {
        action: 'document_signed',
        signature_mode: variables.payload.type,
      });
      queryClient.invalidateQueries({ queryKey: ['documentAssignment', variables.id] });
      queryClient.invalidateQueries({ queryKey: ['employeeDocumentInbox'] });
      queryClient.invalidateQueries({ queryKey: ['employee'] });
      queryClient.invalidateQueries({ queryKey: ['assignments'] });
    },
  });
}
