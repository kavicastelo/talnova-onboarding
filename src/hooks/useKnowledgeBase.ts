import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { knowledgeBaseService } from '../services/knowledgeBase.service';
import { trackAppEvent, trackAppFeatureUse } from '../analytics/behavioralAnalytics';

export function useKbCategories() {
  return useQuery({
    queryKey: ['kbCategories'],
    queryFn: knowledgeBaseService.getCategories,
  });
}

export function useKbArticles(params?: { search?: string; category?: string; status?: string }) {
  return useQuery({
    queryKey: ['kbArticles', params],
    queryFn: () => knowledgeBaseService.getArticles(params),
  });
}

export function useKbArticle(id: string) {
  return useQuery({
    queryKey: ['kbArticle', id],
    queryFn: () => knowledgeBaseService.getArticle(id),
    enabled: !!id,
  });
}

export function useCreateKbArticle() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: knowledgeBaseService.createArticle,
    onSuccess: () => {
      trackAppFeatureUse({ feature_key: 'knowledge_base', action: 'create_article' });
      trackAppEvent('knowledge_base_event', { action: 'article_created' });
      queryClient.invalidateQueries({ queryKey: ['kbArticles'] });
      queryClient.invalidateQueries({ queryKey: ['kbCategories'] });
    },
  });
}

export function useUpdateKbArticle() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, data }: { id: string; data: any }) =>
      knowledgeBaseService.updateArticle(id, data),
    onSuccess: (_, variables) => {
      trackAppFeatureUse({ feature_key: 'knowledge_base', action: 'update_article' });
      trackAppEvent('knowledge_base_event', { action: 'article_updated' });
      queryClient.invalidateQueries({ queryKey: ['kbArticles'] });
      queryClient.invalidateQueries({ queryKey: ['kbArticle', variables.id] });
      queryClient.invalidateQueries({ queryKey: ['kbCategories'] });
    },
  });
}

export function useDeleteKbArticle() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: knowledgeBaseService.deleteArticle,
    onSuccess: () => {
      trackAppFeatureUse({ feature_key: 'knowledge_base', action: 'delete_article' });
      trackAppEvent('knowledge_base_event', { action: 'article_deleted' });
      queryClient.invalidateQueries({ queryKey: ['kbArticles'] });
      queryClient.invalidateQueries({ queryKey: ['kbCategories'] });
    },
  });
}

export function usePublishKbArticle() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: knowledgeBaseService.publishArticle,
    onSuccess: (_, id) => {
      trackAppFeatureUse({ feature_key: 'knowledge_base', action: 'publish_article' });
      trackAppEvent('knowledge_base_event', { action: 'article_published' });
      queryClient.invalidateQueries({ queryKey: ['kbArticles'] });
      queryClient.invalidateQueries({ queryKey: ['kbArticle', id] });
      queryClient.invalidateQueries({ queryKey: ['kbCategories'] });
    },
  });
}

export function useArchiveKbArticle() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: knowledgeBaseService.archiveArticle,
    onSuccess: (_, id) => {
      trackAppFeatureUse({ feature_key: 'knowledge_base', action: 'archive_article' });
      trackAppEvent('knowledge_base_event', { action: 'article_archived' });
      queryClient.invalidateQueries({ queryKey: ['kbArticles'] });
      queryClient.invalidateQueries({ queryKey: ['kbArticle', id] });
      queryClient.invalidateQueries({ queryKey: ['kbCategories'] });
    },
  });
}

// Quick Links hooks
export function useQuickLinks() {
  return useQuery({
    queryKey: ['quickLinks'],
    queryFn: knowledgeBaseService.getQuickLinks,
  });
}

export function useCreateQuickLink() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: knowledgeBaseService.createQuickLink,
    onSuccess: () => {
      trackAppFeatureUse({ feature_key: 'knowledge_base', action: 'create_quick_link' });
      trackAppEvent('knowledge_base_event', { action: 'quick_link_created' });
      queryClient.invalidateQueries({ queryKey: ['quickLinks'] });
    },
  });
}

export function useUpdateQuickLink() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, data }: { id: string; data: any }) =>
      knowledgeBaseService.updateQuickLink(id, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['quickLinks'] });
    },
  });
}

export function useDeleteQuickLink() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: knowledgeBaseService.deleteQuickLink,
    onSuccess: () => {
      trackAppFeatureUse({ feature_key: 'knowledge_base', action: 'delete_quick_link' });
      trackAppEvent('knowledge_base_event', { action: 'quick_link_deleted' });
      queryClient.invalidateQueries({ queryKey: ['quickLinks'] });
    },
  });
}
