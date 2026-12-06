import React, { useState, useEffect } from 'react';
import { Button } from '../components/Button';
import { Progress } from '../components/Progress';
import {
  ChevronLeft,
  ChevronRight,
  CheckCircle2,
  PlayCircle,
  FileText,
  AlertCircle,
  RefreshCw,
  Award,
  Check,
  Menu,
  ExternalLink
} from 'lucide-react';
import { Link, useParams } from 'react-router-dom';
import { useAppNavigate } from '../utils/navigation';
import { ScrollArea } from '../components/ScrollArea';
import { Separator } from '../components/Separator';
import { useCourse, useUpdateLessonCompletion, useSubmitQuiz } from '../hooks/useCourses';
import { useEmployeeDocumentInbox } from '../hooks/useDocuments';
import { Skeleton } from '../components/Skeleton';
import { toast } from 'sonner';
import { apiClient } from '../api/client';
import { pwaService } from '../services/pwa.service';
import { useTranslation } from 'react-i18next';

interface TranslateTextProps {
  text?: string;
  children?: string;
  language: 'en' | 'si' | 'ta' | 'fi';
}

class TranslationQueue {
  private queue: Array<{ text: string; language: string; resolve: (val: string) => void; reject: (err: any) => void }> = [];
  private timeoutId: any = null;

  add(text: string, language: string): Promise<string> {
    return new Promise((resolve, reject) => {
      this.queue.push({ text, language, resolve, reject });
      this.scheduleProcessing();
    });
  }

  private scheduleProcessing() {
    if (this.timeoutId) return;
    this.timeoutId = setTimeout(() => this.processQueue(), 50);
  }

  private async processQueue() {
    this.timeoutId = null;
    const currentQueue = [...this.queue];
    this.queue = [];

    if (currentQueue.length === 0) return;

    // Group by language
    const byLanguage: Record<string, typeof currentQueue> = {};
    for (const item of currentQueue) {
      if (!byLanguage[item.language]) {
        byLanguage[item.language] = [];
      }
      byLanguage[item.language].push(item);
    }

    // Process each language group in parallel
    for (const [lang, items] of Object.entries(byLanguage)) {
      const textsToTranslate = items.map((i) => i.text);

      try {
        const res = await apiClient.post('/localization/translate-realtime', {
          text: textsToTranslate,
          targetLanguage: lang
        });

        const translatedArray = res.data.data.translatedText;
        items.forEach((item, index) => {
          const translated = Array.isArray(translatedArray) ? translatedArray[index] : translatedArray;
          item.resolve(translated || item.text);
        });
      } catch (err) {
        items.forEach((item) => {
          item.resolve(item.text); // fallback to original text on error
        });
      }
    }
  }
}

const translationQueue = new TranslationQueue();

function TranslateText({ text, children, language }: TranslateTextProps) {
  const { t } = useTranslation('journeys');
  const rawText = text || children || '';
  const [translatedText, setTranslatedText] = useState<string>('');
  const [isLoading, setIsLoading] = useState<boolean>(false);

  useEffect(() => {
    if (language === 'en' || !rawText.trim()) {
      setTranslatedText(rawText);
      return;
    }

    // Check localStorage cache
    const cacheKey = `tr:v2:${language}:${rawText}`;
    const cached = localStorage.getItem(cacheKey);
    if (cached) {
      setTranslatedText(cached);
      return;
    }

    // Trigger API translation via queue
    setIsLoading(true);
    translationQueue.add(rawText, language)
      .then(translated => {
        localStorage.setItem(cacheKey, translated);
        setTranslatedText(translated);
      })
      .catch(() => {
        setTranslatedText(rawText); // fallback
      })
      .finally(() => {
        setIsLoading(false);
      });
  }, [rawText, language]);

  if (isLoading) {
    return <span className="animate-pulse text-indigo-400">{t('viewer.translating', 'Translating...')}</span>;
  }

  return <>{translatedText}</>;
}

export function CourseViewer() {
  const { t } = useTranslation(['journeys', 'common']);
  const { id } = useParams();
  const navigate = useAppNavigate();
  const { data: course, isLoading, isError, error, refetch } = useCourse(id || '');
  const updateLessonCompletion = useUpdateLessonCompletion();
  const submitQuiz = useSubmitQuiz();
  const { data: docInbox = [], isLoading: docLoading } = useEmployeeDocumentInbox();
  const pendingDocs = docInbox.filter((d: any) => d.status === 'pending');

  // Compliance gate: redirect to employee dashboard if pending mandatory documents exist
  useEffect(() => {
    if (!docLoading && pendingDocs.length > 0) {
      toast.warning(t('viewer.complianceGateWarning', 'Mandatory compliance documents must be signed before accessing LMS courses.'));
      navigate('/employee');
    }
  }, [docLoading, pendingDocs.length, navigate, t]);

  const [selectedLessonId, setSelectedLessonId] = useState<string | null>(null);
  const [selectedAnswers, setSelectedAnswers] = useState<Record<string, string[]>>({});
  const [retryMode, setRetryMode] = useState<boolean>(false);
  const [translationLanguage, setTranslationLanguage] = useState<'en' | 'si' | 'ta' | 'fi'>('en');
  const [videoWatchPercent, setVideoWatchPercent] = useState<number>(0);

  const [isMobile, setIsMobile] = useState(() => window.innerWidth < 1024);
  const [sidebarOpen, setSidebarOpen] = useState(() => window.innerWidth >= 1024);
  const [offlineSimulated, setOfflineSimulated] = useState<boolean>(() => {
    return typeof window !== 'undefined' && (window.location.search.includes('offline=true') || !navigator.onLine);
  });
  const isOffline = offlineSimulated || (typeof navigator !== 'undefined' && !navigator.onLine);

  useEffect(() => {
    const mql = window.matchMedia('(max-width: 1024px)');
    const onChange = () => {
      setIsMobile(mql.matches);
      setSidebarOpen(!mql.matches);
    };
    mql.addEventListener('change', onChange);
    setIsMobile(mql.matches);
    setSidebarOpen(!mql.matches);
    return () => mql.removeEventListener('change', onChange);
  }, []);

  const allLessons = course?.modules.flatMap((m) => m.lessons) || [];
  const selectedLesson =
    allLessons.find((l) => l.id === selectedLessonId) || allLessons[0];

  const selectedIndex = allLessons.findIndex((l) => l.id === (selectedLesson?.id));

  // Reset selected answers and watch percent when lesson changes
  useEffect(() => {
    setSelectedAnswers({});
    setRetryMode(false);
    setVideoWatchPercent(0);
  }, [selectedLesson?.id]);

  const hasVideo =
    selectedLesson?.type === 'Video' ||
    selectedLesson?.contentBlocks?.some((b: any) => b.type === 'video') ||
    selectedLesson?.completionRule === 'video';
  const isVideoRequirementMet = !hasVideo || selectedLesson?.isCompleted || videoWatchPercent >= 90;

  const handleNext = () => {
    if (selectedIndex < allLessons.length - 1) {
      setSelectedLessonId(allLessons[selectedIndex + 1].id);
    }
  };

  const handlePrevious = () => {
    if (selectedIndex > 0) {
      setSelectedLessonId(allLessons[selectedIndex - 1].id);
    }
  };

  // Listen for PWA offline queue flush events and network reconnection
  useEffect(() => {
    const handleSynced = (e: any) => {
      const detail = e.detail;
      if (detail && detail.syncedLessonIds) {
        if (selectedLesson && detail.syncedLessonIds.includes(selectedLesson.id)) {
          selectedLesson.isCompleted = true;
        }
      }
      refetch();
    };

    const handleOnline = async () => {
      const result = await pwaService.flushOfflineProgress();
      if (result.syncedCount > 0) {
        toast.success(t('viewer.offlineSync.syncedCount', { count: result.syncedCount, defaultValue: 'Online: Synchronized {{count}} lesson(s) to server.' }));
        refetch();
      }
    };

    window.addEventListener('talnova:offline_synced', handleSynced);
    window.addEventListener('online', handleOnline);

    return () => {
      window.removeEventListener('talnova:offline_synced', handleSynced);
      window.removeEventListener('online', handleOnline);
    };
  }, [selectedLesson, refetch, t]);

  const toggleCompletion = async () => {
    if (pendingDocs.length > 0) {
      toast.warning(t('viewer.complianceGateLessonWarning', 'Mandatory compliance documents must be signed before completing lessons.'));
      return;
    }
    if (!course || !selectedLesson) return;

    // Intercept mutation if offline (Happy Path step 5)
    if (isOffline) {
      console.log('[PWA Sync] Client is offline. Intercepting lesson completion mutation...');
      await pwaService.enqueueOfflineProgress(course.id, selectedLesson.id);
      selectedLesson.isCompleted = true;

      // Update local course cache
      const cacheKey = `talnova_course_cache_${course.id}`;
      try {
        const cached = localStorage.getItem(cacheKey);
        if (cached) {
          const parsed = JSON.parse(cached);
          for (const m of parsed.modules || []) {
            for (const l of m.lessons || []) {
              if (l.id === selectedLesson.id) {
                l.isCompleted = true;
              }
            }
          }
          localStorage.setItem(cacheKey, JSON.stringify(parsed));
        }
      } catch (_err) {
        // Ignore localStorage cache update failures in offline mode
      }

      toast.info(t('viewer.offlineSync.markedOffline', 'Offline: Lesson marked as complete. Saved to IndexedDB offline queue.'));
      return;
    }

    // Online mutation
    updateLessonCompletion.mutate(
      {
        courseId: course.id,
        lessonId: selectedLesson.id,
        isCompleted: !selectedLesson.isCompleted,
      },
      {
        onError: async (err: any) => {
          if (isOffline || !navigator.onLine || err.message?.includes('Network Error')) {
            console.log('[PWA Sync] Network error detected. Saving to IndexedDB offline queue...');
            await pwaService.enqueueOfflineProgress(course.id, selectedLesson.id);
            selectedLesson.isCompleted = true;
            toast.info(t('viewer.offlineSync.savedOfflineQueue', 'Saved to IndexedDB offline queue. Progress will sync when connection is restored.'));
          } else {
            toast.error(t('viewer.toasts.updateCompletionFailed', 'Failed to update lesson completion'));
          }
        },
      }
    );
  };

  const autoMarkCompleted = () => {
    if (pendingDocs.length > 0) {
      return;
    }
    if (course && selectedLesson && !selectedLesson.isCompleted && !updateLessonCompletion.isPending) {
      updateLessonCompletion.mutate(
        {
          courseId: course.id,
          lessonId: selectedLesson.id,
          isCompleted: true,
        },
        {
          onSuccess: () => {
            toast.success(t('viewer.toasts.lessonCompletedAuto', 'Lesson completed automatically!'));
          },
        }
      );
    }
  };

  const handleVideoProgress = (e: React.SyntheticEvent<HTMLVideoElement, Event>) => {
    const video = e.currentTarget;
    if (video.duration > 0) {
      const percentage = (video.currentTime / video.duration) * 100;
      setVideoWatchPercent(percentage);
    }
  };

  const handleAudioProgress = (e: React.SyntheticEvent<HTMLAudioElement, Event>) => {
    const audio = e.currentTarget;
    if (audio.duration > 0) {
      const percentage = (audio.currentTime / audio.duration) * 100;
      if (percentage >= 90) {
        autoMarkCompleted();
      }
    }
  };

  const handleOptionSelect = (questionId: string, optionId: string, type: 'single_choice' | 'multiple_choice' | 'true_false') => {
    setSelectedAnswers((prev) => {
      const current = prev[questionId] || [];
      if (type === 'multiple_choice') {
        if (current.includes(optionId)) {
          return { ...prev, [questionId]: current.filter((id) => id !== optionId) };
        } else {
          return { ...prev, [questionId]: [...current, optionId] };
        }
      } else {
        return { ...prev, [questionId]: [optionId] };
      }
    });
  };

  const handleSubmitQuiz = async () => {
    if (!selectedLesson || !selectedLesson.quiz) return;

    let moduleId = '';
    if (course) {
      for (const m of course.modules) {
        if (m.lessons.some((l) => l.id === selectedLesson.id)) {
          moduleId = m.id;
          break;
        }
      }
    }

    if (!moduleId) {
      toast.error(t('viewer.toasts.moduleNotFound', 'Module context not found.'));
      return;
    }

    if (pendingDocs.length > 0) {
      toast.warning(t('viewer.complianceGateQuizWarning', 'Mandatory compliance documents must be signed before submitting quizzes.'));
      return;
    }

    const answersPayload = selectedLesson.quiz.questions.map((q) => ({
      questionId: q.id,
      selectedOptions: selectedAnswers[q.id] || [],
    }));

    try {
      const result = await submitQuiz.mutateAsync({
        courseId: course!.id,
        moduleId,
        lessonId: selectedLesson.id,
        answers: answersPayload,
      });

      if (result.passed) {
        toast.success(t('viewer.toasts.quizPassed', { score: result.score, defaultValue: 'Congratulations! You passed the quiz with a score of {{score}}%!' }));
      } else {
        toast.error(t('viewer.toasts.quizFailed', { score: result.score, passingScore: selectedLesson.quiz.passingScore, defaultValue: 'You scored {{score}}%, which is below the passing score of {{passingScore}}%.' }));
      }
      setRetryMode(false);
    } catch (err: any) {
      toast.error(err.response?.data?.message || t('viewer.toasts.quizSubmitFailed', 'Failed to submit quiz.'));
    }
  };

  const renderContentBlock = (block: any) => {
    switch (block.type) {
      case 'video': {
        const videoSrc = block.uploadUrl || block.embedUrl || block.content;
        const videoDetails = getVideoEmbedUrl(videoSrc);

        if (videoDetails.type === 'youtube' || videoDetails.type === 'vimeo') {
          return (
            <div key={block.id} className="space-y-2">
              {block.title && <h3 className="text-slate-900 font-semibold text-lg"><TranslateText language={translationLanguage}>{block.title}</TranslateText></h3>}
              <div className="aspect-video bg-black rounded-xl overflow-hidden border border-slate-200 shadow-md">
                <iframe
                  className="w-full h-full"
                  src={videoDetails.src}
                  title={block.title || `${selectedLesson.title} video`}
                  allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                  allowFullScreen
                />
              </div>
            </div>
          );
        } else if (videoDetails.src) {
          return (
            <div key={block.id} className="space-y-2">
              {block.title && <h3 className="text-slate-900 font-semibold text-lg"><TranslateText language={translationLanguage}>{block.title}</TranslateText></h3>}
              <div className="aspect-video bg-black rounded-xl overflow-hidden border border-slate-200 shadow-md flex items-center justify-center">
                <video
                  src={videoDetails.src}
                  controls
                  className="w-full h-full"
                  onTimeUpdate={handleVideoProgress}
                />
              </div>
            </div>
          );
        }
        return null;
      }

      case 'audio': {
        return (
          <div key={block.id} className="bg-white border border-slate-200 rounded-xl p-4 space-y-3 shadow-xs">
            <div className="flex items-center gap-3">
              <div className="h-10 w-10 bg-indigo-50 rounded-lg flex items-center justify-center text-indigo-600">
                <PlayCircle className="h-5 w-5" />
              </div>
              <div>
                <h4 className="text-slate-900 font-semibold text-sm">
                  <TranslateText language={translationLanguage}>{block.title || t('viewer.lessonTypes.audioLesson', 'Audio Lesson')}</TranslateText>
                </h4>
                <p className="text-xs text-slate-500">
                  {t('viewer.lessonTypes.audioPlayback', 'Audio Playback')}
                </p>
              </div>
            </div>
            {block.uploadUrl && (
              <audio
                src={block.uploadUrl}
                controls
                className="w-full"
                onTimeUpdate={handleAudioProgress}
              />
            )}
          </div>
        );
      }

      case 'pdf': {
        return (
          <div key={block.id} className="space-y-3">
            <div className="flex items-center justify-between p-4 bg-white border border-slate-200 rounded-xl shadow-xs">
              <div className="flex items-center gap-3">
                <div className="h-10 w-10 bg-red-50 rounded-lg flex items-center justify-center text-red-500">
                  <FileText className="h-5 w-5" />
                </div>
                <div>
                  <h4 className="text-slate-900 font-semibold text-sm">
                    <TranslateText language={translationLanguage}>{block.title || 'Document.pdf'}</TranslateText>
                  </h4>
                  <p className="text-xs text-slate-500">
                    {t('viewer.lessonTypes.pdfReader', 'PDF Reader')}
                  </p>
                </div>
              </div>
              {block.uploadUrl && (
                <Button size="sm" variant="outline" className="border-slate-200 text-slate-700 hover:bg-slate-50" onClick={() => window.open(block.uploadUrl, '_blank')}>
                  {t('viewer.lessonTypes.openPdf', 'Open PDF')}
                </Button>
              )}
            </div>
            {block.uploadUrl && (
              <div className="aspect-[3/4] md:h-[600px] w-full rounded-xl overflow-hidden border border-slate-200 shadow-md bg-white">
                <iframe
                  src={`${block.uploadUrl}#toolbar=0`}
                  className="w-full h-full border-none"
                  title={block.title || 'PDF Frame'}
                />
              </div>
            )}
          </div>
        );
      }

      case 'image': {
        return (
          <div key={block.id} className="space-y-2">
            {block.title && (
              <h4 className="text-slate-900 font-semibold text-sm">
                <TranslateText language={translationLanguage}>{block.title}</TranslateText>
              </h4>
            )}
            <div className="rounded-xl overflow-hidden border border-slate-200 shadow-md bg-slate-100">
              <img src={block.uploadUrl} alt={block.title || "Image block"} className="w-full max-h-[500px] object-contain mx-auto" />
            </div>
          </div>
        );
      }

      case 'document': {
        return (
          <div key={block.id} className="flex items-center justify-between p-4 bg-white border border-slate-200 rounded-xl shadow-xs">
            <div className="flex items-center gap-3">
              <div className="h-10 w-10 bg-emerald-50 rounded-lg flex items-center justify-center text-emerald-600">
                <FileText className="h-5 w-5" />
              </div>
              <div>
                <h4 className="text-slate-900 font-semibold text-sm">
                  <TranslateText language={translationLanguage}>{block.title || t('viewer.lessonTypes.attachedDoc', 'Attached Document')}</TranslateText>
                </h4>
                <p className="text-xs text-slate-500">
                  {t('viewer.lessonTypes.docAttachment', 'Word/Excel/Powerpoint Attachment')}
                </p>
              </div>
            </div>
            {block.uploadUrl && (
              <Button size="sm" onClick={() => window.open(block.uploadUrl, '_blank')}>
                {t('viewer.lessonTypes.downloadFile', 'Download File')}
              </Button>
            )}
          </div>
        );
      }

      case 'embed': {
        return (
          <div key={block.id} className="space-y-2">
            {block.title && (
              <h4 className="text-slate-900 font-semibold text-sm">
                <TranslateText language={translationLanguage}>{block.title}</TranslateText>
              </h4>
            )}
            <div className="aspect-video bg-black rounded-xl overflow-hidden border border-slate-200 shadow-md">
              <iframe
                className="w-full h-full"
                src={block.embedUrl}
                title={block.title || 'Embed block'}
                allowFullScreen
              />
            </div>
          </div>
        );
      }

      case 'checklist': {
        return (
          <div key={block.id} className="bg-white border border-slate-200 rounded-xl p-4 space-y-3 shadow-xs">
            <h4 className="text-slate-900 font-semibold text-sm">
              <TranslateText language={translationLanguage}>{block.title || t('viewer.lessonTypes.checklistTasks', 'Checklist Tasks')}</TranslateText>
            </h4>
            <div className="text-slate-700 text-sm whitespace-pre-wrap leading-relaxed">
              <TranslateText language={translationLanguage}>{block.content}</TranslateText>
            </div>
          </div>
        );
      }

      case 'text':
      default: {
        return (
          <div key={block.id} className="prose prose-sm max-w-none text-slate-700 leading-relaxed">
            {block.title && (
              <h3 className="text-slate-900 font-bold text-xl mt-6">
                <TranslateText language={translationLanguage}>{block.title}</TranslateText>
              </h3>
            )}
            <MarkdownPreview content={block.content || ''} language={translationLanguage} />
          </div>
        );
      }
    }
  };

  if (isLoading) {
    return (
      <div className="flex h-screen w-full bg-background animate-pulse">
        <div className="w-80 border-r flex flex-col bg-muted/30 p-4 gap-4">
          <Skeleton className="h-8 w-28" />
          <Skeleton className="h-6 w-48" />
          <Skeleton className="h-2 w-full" />
          <div className="space-y-4 mt-8">
            <Skeleton className="h-4 w-32" />
            <Skeleton className="h-10 w-full" />
            <Skeleton className="h-10 w-full" />
          </div>
        </div>
        <div className="flex-1 flex flex-col p-6 gap-6">
          <Skeleton className="h-10 w-48" />
          <Skeleton className="h-[300px] w-full rounded-lg" />
        </div>
      </div>
    );
  }

  if (isError || !course) {
    return (
      <div className="max-w-md mx-auto text-center p-8 border rounded-lg space-y-4 my-12">
        <AlertCircle className="h-12 w-12 text-destructive mx-auto" />
        <h2 className="text-xl font-bold">{t('viewer.error.title', 'Failed to Load Course')}</h2>
        <p className="text-muted-foreground">{(error as any)?.message || t('viewer.error.desc', 'The course curriculum is not available.')}</p>
        <Button onClick={() => refetch()} className="mx-auto">
          <RefreshCw className="mr-2 h-4 w-4" /> {t('viewer.error.retry', 'Retry')}
        </Button>
      </div>
    );
  }

  return (
    <div className="flex h-screen w-full bg-slate-50 text-slate-900 overflow-hidden">
      {/* Backdrop for mobile */}
      {isMobile && sidebarOpen && (
        <div
          className="fixed inset-0 z-30 bg-black/40 backdrop-blur-xs transition-opacity duration-200"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Curriculum Sidebar */}
      <div
        className={`${
          isMobile
            ? `fixed inset-y-0 left-0 z-40 w-80 bg-white border-r border-slate-200 shadow-xl transition-transform duration-200 transform ${
                sidebarOpen ? 'translate-x-0' : '-translate-x-full'
              }`
            : `transition-[width,margin-left] duration-200 ${
                sidebarOpen ? 'w-80 border-r border-slate-200 bg-white' : 'w-0 overflow-hidden'
              }`
        } flex flex-col h-full shrink-0`}
      >
        <div className="p-4 border-b border-slate-200 flex flex-col bg-white">
          <div className="flex items-center justify-between mb-4">
            <Button
              variant="ghost"
              size="sm"
              className="-ml-2 text-slate-600 hover:text-slate-900 hover:bg-slate-100"
              asChild>
              <Link to="/employee">
                <ChevronLeft className="mr-1 h-4 w-4" />
                {t('viewer.sidebar.dashboard', 'Dashboard')}
              </Link>
            </Button>
            <Button
              variant="ghost"
              size="icon"
              onClick={() => setSidebarOpen(false)}
              className="text-slate-500 hover:text-slate-900 hover:bg-slate-100 h-8 w-8"
              title={t('viewer.sidebar.collapse', 'Collapse Sidebar')}
            >
              <ChevronLeft className="h-4 w-4" />
            </Button>
          </div>
          <h2 className="font-semibold text-lg text-slate-900 leading-tight mb-2 truncate">
            {course.title}
          </h2>
          <div className="flex items-center gap-2 mb-1">
            <Progress
              value={typeof course.progress === 'number' ? course.progress : ((course.progress as any)?.completionPercentage ?? 0)}
              className="h-2 flex-1 bg-slate-100"
            />
            <span className="text-xs text-slate-500 font-medium">
              {typeof course.progress === 'number' ? course.progress : ((course.progress as any)?.completionPercentage ?? 0)}%
            </span>
          </div>
        </div>
        <ScrollArea className="flex-1 bg-white">
          <div className="p-4 space-y-6">
            {course.modules.map((module, mIdx) => (
              <div key={module.id}>
                {mIdx > 0 && <Separator className="my-4 bg-slate-200" />}
                <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500 mb-3">
                  {module.title}
                </h3>
                <div className="space-y-1">
                  {module.lessons.map((lesson) => {
                    const isSelected = selectedLesson?.id === lesson.id;
                    const isCompleted = lesson.isCompleted;

                    return (
                      <button
                        key={lesson.id}
                        onClick={() => {
                          setSelectedLessonId(lesson.id);
                          if (isMobile) setSidebarOpen(false);
                        }}
                        className={`w-full flex items-start gap-3 p-2.5 rounded-lg transition-all text-left ${
                          isSelected ? 'bg-indigo-50 text-indigo-700 border border-indigo-200 font-medium' : 'hover:bg-slate-50 text-slate-600 hover:text-slate-900 border border-transparent'
                        }`}>
                        {isCompleted ? (
                          <CheckCircle2 className="h-5 w-5 text-emerald-600 shrink-0 mt-0.5" />
                        ) : lesson.type === 'Video' ? (
                          <PlayCircle className={`h-5 w-5 shrink-0 mt-0.5 ${isSelected ? 'text-indigo-600' : 'text-slate-400'}`} />
                        ) : lesson.type === 'Quiz' ? (
                          <Award className={`h-5 w-5 shrink-0 mt-0.5 ${isSelected ? 'text-indigo-600' : 'text-slate-400'}`} />
                        ) : lesson.type === 'PDF' || lesson.type === 'Document' ? (
                          <FileText className={`h-5 w-5 shrink-0 mt-0.5 ${isSelected ? 'text-indigo-600' : 'text-slate-400'}`} />
                        ) : lesson.type === 'Audio' ? (
                          <PlayCircle className={`h-5 w-5 shrink-0 mt-0.5 ${isSelected ? 'text-indigo-600' : 'text-slate-400'}`} />
                        ) : (
                          <FileText className={`h-5 w-5 shrink-0 mt-0.5 ${isSelected ? 'text-indigo-600' : 'text-slate-400'}`} />
                        )}
                        <div>
                          <p className={`text-sm font-medium ${isSelected ? 'text-indigo-900 font-semibold' : 'text-slate-800'}`}>
                            {lesson.title}
                          </p>
                          <p className="text-xs text-slate-500 mt-0.5">
                            {lesson.type} • {lesson.duration}
                          </p>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        </ScrollArea>
      </div>

      <div className="flex-1 flex flex-col min-w-0 bg-slate-50">
        {pendingDocs.length > 0 && (
          <div className="bg-amber-50 border-b border-amber-200 px-4 py-2.5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 text-amber-800 text-xs">
            <div className="flex items-center gap-2">
              <AlertCircle className="h-4 w-4 shrink-0 text-amber-600" />
              <span>
                <strong>{t('viewer.complianceBanner.title', 'Compliance Prerequisite Active:')}</strong>{' '}
                {t('viewer.complianceBanner.desc', {
                  count: pendingDocs.length,
                  defaultValue: 'You have {{count}} unsigned compliance agreement(s) required by enterprise policy before completing lessons.'
                })}
              </span>
            </div>
            <Button size="sm" variant="outline" asChild className="border-amber-300 text-amber-900 hover:bg-amber-100 text-xs h-7 shrink-0">
              <Link to={`/documents/${pendingDocs[0]._id}/sign`}>
                {t('viewer.complianceBanner.signBtn', 'Sign Required Document')}
              </Link>
            </Button>
          </div>
        )}
        {selectedLesson ? (
          <>
            <header className="h-14 border-b border-slate-200 flex items-center justify-between px-4 sm:px-6 bg-white shadow-2xs">
              <div className="flex items-center gap-2 min-w-0">
                {!sidebarOpen && (
                  <Button
                    variant="ghost"
                    size="icon"
                    onClick={() => setSidebarOpen(true)}
                    className="text-slate-600 hover:text-slate-900 shrink-0 mr-1"
                    title={t('viewer.sidebar.show', 'Show Sidebar')}
                  >
                    <Menu className="h-5 w-5" />
                  </Button>
                )}
                <h1 className="font-semibold text-slate-900 text-sm truncate">
                  <TranslateText language={translationLanguage}>{selectedLesson.title}</TranslateText>
                </h1>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                {/* Real-time Translation Toggle Switcher */}
                <div className="flex items-center bg-slate-100 p-0.5 rounded-lg border border-slate-200 mr-2 shadow-2xs">
                  <button
                    onClick={() => setTranslationLanguage('en')}
                    className={`px-2.5 py-1 text-xs font-semibold rounded-md transition-all duration-150 ${
                      translationLanguage === 'en'
                        ? 'bg-white text-slate-900 shadow-2xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    EN
                  </button>
                  <button
                    onClick={() => setTranslationLanguage('si')}
                    className={`px-2.5 py-1 text-xs font-semibold rounded-md transition-all duration-150 ${
                      translationLanguage === 'si'
                        ? 'bg-white text-slate-900 shadow-2xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    සිංහල (SI)
                  </button>
                  <button
                    onClick={() => setTranslationLanguage('ta')}
                    className={`px-2.5 py-1 text-xs font-semibold rounded-md transition-all duration-150 ${
                      translationLanguage === 'ta'
                        ? 'bg-white text-slate-900 shadow-2xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    தமிழ் (TA)
                  </button>
                  <button
                    onClick={() => setTranslationLanguage('fi')}
                    className={`px-2.5 py-1 text-xs font-semibold rounded-md transition-all duration-150 ${
                      translationLanguage === 'fi'
                        ? 'bg-white text-slate-900 shadow-2xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    Suomi (FI)
                  </button>
                </div>

                {/* PWA Network Mode Indicator & Toggle */}
                <Button
                  id="pwa-network-toggle-btn"
                  variant="outline"
                  size="sm"
                  onClick={async () => {
                    if (isOffline) {
                      setOfflineSimulated(false);
                      toast.info(t('viewer.offlineSync.reconnecting', 'Reconnecting to network...'));
                      const res = await pwaService.flushOfflineProgress();
                      if (res.syncedCount > 0) {
                        toast.success(t('viewer.offlineSync.syncedCount', { count: res.syncedCount, defaultValue: 'Online: Synchronized {{count}} lesson(s) to server.' }));
                      }
                      refetch();
                    } else {
                      setOfflineSimulated(true);
                      toast.warning(t('viewer.offlineSync.offlineSimulated', 'Network set to Offline mode (DevTools Offline).'));
                    }
                  }}
                  className={`h-8 text-xs border font-medium ${
                    isOffline
                      ? 'bg-amber-50 text-amber-800 border-amber-300 hover:bg-amber-100'
                      : 'bg-emerald-50 text-emerald-800 border-emerald-300 hover:bg-emerald-100'
                  }`}
                  title={t('viewer.offlineSync.toggleTitle', 'Toggle PWA network offline/online simulation')}
                >
                  {isOffline ? t('viewer.offlineSync.offlineToggle', '⚡ Offline (Click to Sync Online)') : t('viewer.offlineSync.onlineToggle', '📶 Online (Click to Toggle Offline)')}
                </Button>

                <Button
                  variant="outline"
                  size="sm"
                  onClick={handlePrevious}
                  disabled={selectedIndex <= 0}
                  className="border-slate-200 text-slate-700 hover:bg-slate-50 px-2.5 sm:px-3"
                >
                  <ChevronLeft className="sm:mr-2 h-4 w-4" />
                  <span className="hidden sm:inline">{t('viewer.nav.previous', 'Previous')}</span>
                </Button>
                <Button
                  size="sm"
                  onClick={handleNext}
                  disabled={selectedIndex >= allLessons.length - 1}
                  className="bg-indigo-600 hover:bg-indigo-700 text-white px-2.5 sm:px-3"
                >
                  <span className="hidden sm:inline">{t('viewer.nav.next', 'Next')}</span>
                  <ChevronRight className="sm:ml-2 h-4 w-4" />
                </Button>
              </div>
            </header>
            <main className="flex-1 p-4 sm:p-8 overflow-auto flex justify-center">
              <div className="max-w-3xl w-full space-y-8">
                {selectedLesson.type === 'Quiz' && selectedLesson.quiz ? (
                  <div className="space-y-6">
                    {selectedLesson.quizAttempt && !retryMode ? (
                      <div className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-8 text-center space-y-6 shadow-md">
                        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
                          <Award className="h-7 w-7" />
                        </div>
                        <div className="space-y-2">
                          <h3 className="text-xl sm:text-2xl font-bold text-slate-900">
                            {selectedLesson.quizAttempt.passed ? (
                              t('viewer.quiz.passedTitle', 'Assessment Passed!')
                            ) : (
                              t('viewer.quiz.resultsTitle', 'Quiz Evaluation Results')
                            )}
                          </h3>
                          <p className="text-slate-600 text-sm">
                            {selectedLesson.quizAttempt.passed ? (
                              t('viewer.quiz.passedDesc', 'Congratulations! You passed the assessment requirements.')
                            ) : (
                              t('viewer.quiz.failedDesc', 'You did not score enough to pass the assessment this time.')
                            )}
                          </p>
                        </div>
                        <div className="flex flex-wrap justify-center gap-4 sm:gap-6 text-sm">
                          <div className="bg-slate-50 px-6 py-4 rounded-xl border border-slate-200 w-32 shadow-2xs">
                            <span className="block text-xs text-slate-500 font-semibold uppercase tracking-wider">
                              {t('viewer.quiz.yourScore', 'Your Score')}
                            </span>
                            <span className={`text-2xl font-bold block mt-1 ${selectedLesson.quizAttempt.passed ? 'text-emerald-600' : 'text-red-600'}`}>
                              {selectedLesson.quizAttempt.score}%
                            </span>
                          </div>
                          <div className="bg-slate-50 px-6 py-4 rounded-xl border border-slate-200 w-32 shadow-2xs">
                            <span className="block text-xs text-slate-500 font-semibold uppercase tracking-wider">
                              {t('viewer.quiz.passingScore', 'Passing Score')}
                            </span>
                            <span className="text-2xl font-bold text-slate-900 block mt-1">
                              {selectedLesson.quiz.passingScore}%
                            </span>
                          </div>
                          <div className="bg-slate-50 px-6 py-4 rounded-xl border border-slate-200 w-32 shadow-2xs">
                            <span className="block text-xs text-slate-500 font-semibold uppercase tracking-wider">
                              {t('viewer.quiz.attemptNo', 'Attempt No')}
                            </span>
                            <span className="text-2xl font-bold text-slate-900 block mt-1">
                              {selectedLesson.quizAttempt.attemptNumber}
                            </span>
                          </div>
                        </div>

                        {selectedLesson.quizAttempt.passed ? (
                          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-50 text-emerald-700 text-xs font-semibold">
                            <CheckCircle2 className="h-4 w-4" /> {t('viewer.quiz.completedBadge', 'Completed')}
                          </div>
                        ) : (
                          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-red-50 text-red-700 text-xs font-semibold">
                            <AlertCircle className="h-4 w-4" /> {t('viewer.quiz.verificationIncomplete', 'Verification Incomplete')}
                          </div>
                        )}

                        <div className="pt-4 flex flex-wrap justify-center gap-3">
                          {selectedLesson.quizAttempt.passed ? (
                            <>
                              <Button
                                onClick={() => navigate('/employee')}
                                className="bg-emerald-600 hover:bg-emerald-700 text-white w-full sm:w-auto shadow-md shadow-emerald-600/20"
                              >
                                {t('viewer.quiz.returnRoadmap', 'Return to Roadmap')}
                              </Button>
                              <Button
                                variant="outline"
                                onClick={() => setRetryMode(true)}
                                className="border-slate-200 text-slate-700 hover:bg-slate-50 w-full sm:w-auto"
                              >
                                {t('viewer.quiz.retakeQuiz', 'Retake Quiz')}
                              </Button>
                            </>
                          ) : (
                            <Button
                              onClick={() => setRetryMode(true)}
                              className="bg-indigo-600 hover:bg-indigo-700 text-white w-full sm:w-auto shadow-md shadow-indigo-600/20"
                            >
                              {t('viewer.quiz.retryQuiz', 'Retry Quiz')}
                            </Button>
                          )}
                        </div>
                      </div>
                    ) : (
                      <div className="space-y-8">
                        <div className="border-b border-slate-200 pb-4">
                          <h3 className="text-xl font-bold text-slate-900">
                            {t('viewer.quiz.assessmentTitle', 'Lesson Assessment')}
                          </h3>
                          <p className="text-sm text-slate-600 mt-1">
                            {t('viewer.quiz.assessmentInstructions', {
                              passingScore: selectedLesson.quiz.passingScore,
                              defaultValue: 'Answer the questions below to verify your learning. You need at least {{passingScore}}% to pass.'
                            })}
                          </p>
                        </div>

                        <div className="space-y-6">
                          {selectedLesson.quiz.questions.map((question, qIdx) => {
                            const userAnswers = selectedAnswers[question.id] || [];
                            return (
                              <div key={question.id} className="rounded-xl border border-slate-200 bg-white p-6 space-y-4 shadow-xs">
                                <div className="flex items-start gap-3">
                                  <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-indigo-50 text-xs font-bold text-indigo-600">
                                    {qIdx + 1}
                                  </span>
                                  <div className="space-y-1">
                                    <h4 className="font-semibold text-slate-900 leading-snug">
                                      <TranslateText language={translationLanguage}>{question.questionText}</TranslateText>
                                    </h4>
                                    <p className="text-xs text-slate-500 font-medium">
                                      {question.type === 'single_choice' && t('viewer.quiz.singleChoice', 'Select single choice option')}
                                      {question.type === 'true_false' && t('viewer.quiz.trueFalse', 'Select True or False')}
                                      {question.type === 'multiple_choice' && t('viewer.quiz.multipleChoice', 'Multiple choices allowed')} • {t('viewer.quiz.points', { points: question.points, defaultValue: '{{points}} points' })}
                                    </p>
                                  </div>
                                </div>

                                <div className="grid gap-3 pt-2">
                                  {question.options.map((option) => {
                                    const isSelected = userAnswers.includes(option.id);
                                    return (
                                      <button
                                        key={option.id}
                                        type="button"
                                        onClick={() => handleOptionSelect(question.id, option.id, question.type)}
                                        className={`flex items-center justify-between w-full px-4 py-3.5 rounded-lg border text-left text-sm transition-all ${
                                          isSelected
                                            ? 'border-indigo-600 bg-indigo-50/70 text-indigo-900 shadow-2xs'
                                            : 'border-slate-200 bg-white hover:border-slate-300 text-slate-700'
                                        }`}
                                      >
                                        <span>
                                          <TranslateText language={translationLanguage}>{option.optionText}</TranslateText>
                                        </span>
                                        <div className={`flex h-5 w-5 shrink-0 items-center justify-center border transition-all ${
                                          question.type === 'multiple_choice' ? 'rounded-md' : 'rounded-full'
                                        } ${
                                          isSelected
                                            ? 'border-indigo-600 bg-indigo-600 text-white'
                                            : 'border-slate-300'
                                        }`}>
                                          {isSelected && (
                                            question.type === 'multiple_choice' ? (
                                              <Check className="h-3.5 w-3.5" />
                                            ) : (
                                              <div className="h-2 w-2 rounded-full bg-white" />
                                            )
                                          )}
                                        </div>
                                      </button>
                                    );
                                  })}
                                </div>
                              </div>
                            );
                          })}
                        </div>

                        <div className="flex justify-end pt-4 border-t border-slate-200">
                          <Button
                            onClick={handleSubmitQuiz}
                            disabled={submitQuiz.isPending || Object.keys(selectedAnswers).length < selectedLesson.quiz.questions.length}
                            className="bg-indigo-600 hover:bg-indigo-700 text-white shadow-md shadow-indigo-600/20"
                          >
                            {submitQuiz.isPending ? (
                              <RefreshCw className="mr-2 h-4 w-4 animate-spin" />
                            ) : null}
                            {t('viewer.quiz.submitAssessment', 'Submit Assessment')}
                          </Button>
                        </div>
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="space-y-8">
                    <div className="border-b border-slate-200 pb-4">
                      <h2 className="text-slate-900 text-2xl font-bold">
                        <TranslateText language={translationLanguage}>{selectedLesson.title}</TranslateText>
                      </h2>
                      {selectedLesson.description && (
                        <p className="text-sm text-slate-600 mt-1">
                          <TranslateText language={translationLanguage}>{selectedLesson.description}</TranslateText>
                        </p>
                      )}
                    </div>
                    {selectedLesson.contentBlocks && selectedLesson.contentBlocks.length > 0 ? (
                      <div className="space-y-8">
                        {selectedLesson.contentBlocks.map((block) => renderContentBlock(block))}
                      </div>
                    ) : (selectedLesson.type === 'PDF' || selectedLesson.type === 'Document' || selectedLesson.content?.toLowerCase().includes('.pdf')) ? (
                      <div className="space-y-6">
                        <div className="flex items-center justify-between p-4 bg-white border border-slate-200 rounded-xl shadow-xs">
                          <div className="flex items-center gap-3 min-w-0">
                            <div className="h-10 w-10 bg-red-50 rounded-lg flex items-center justify-center text-red-500 shrink-0">
                              <FileText className="h-5 w-5" />
                            </div>
                            <div className="min-w-0">
                              <h4 className="text-slate-900 font-semibold text-sm truncate">
                                <TranslateText language={translationLanguage}>{selectedLesson.title || 'Document.pdf'}</TranslateText>
                              </h4>
                              <p className="text-xs text-slate-500">
                                {t('viewer.lessonTypes.pdfViewer', 'PDF Document Viewer')}
                              </p>
                            </div>
                          </div>
                          {selectedLesson.content && (
                            <Button
                              size="sm"
                              variant="outline"
                              className="border-slate-200 text-slate-700 hover:bg-slate-50 shrink-0"
                              onClick={() => window.open(selectedLesson.content, '_blank')}
                            >
                              <ExternalLink className="h-4 w-4 mr-2" />
                              {t('viewer.lessonTypes.openPdf', 'Open PDF')}
                            </Button>
                          )}
                        </div>
                        {selectedLesson.content ? (
                          <div className="w-full h-[650px] rounded-xl overflow-hidden border border-slate-200 shadow-md bg-white">
                            <iframe
                              src={`${selectedLesson.content}#toolbar=1`}
                              className="w-full h-full border-none"
                              title={selectedLesson.title || t('viewer.lessonTypes.pdfViewer', 'PDF Document Viewer')}
                            />
                          </div>
                        ) : (
                          <div className="p-8 text-center text-slate-500 border border-slate-200 rounded-xl bg-white">
                            {t('viewer.lessonTypes.noPdf', 'No PDF document attached to this lesson.')}
                          </div>
                        )}
                      </div>
                    ) : selectedLesson.type === 'Video' && selectedLesson.content ? (
                      <div className="space-y-4">
                        {selectedLesson.content.includes('youtube.com') || selectedLesson.content.includes('youtu.be') ? (
                          <div className="aspect-video bg-black rounded-xl overflow-hidden border border-slate-200 shadow-md">
                            <iframe
                              className="w-full h-full"
                              src={selectedLesson.content.replace('watch?v=', 'embed/')}
                              title="Video player"
                              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                              allowFullScreen
                            />
                          </div>
                        ) : (
                          <video
                            src={selectedLesson.content}
                            controls
                            className="w-full aspect-video rounded-xl border border-slate-200 bg-black shadow-md"
                          />
                        )}
                      </div>
                    ) : (
                      <div className="prose prose-sm max-w-none text-slate-700 leading-relaxed">
                        <MarkdownPreview content={selectedLesson.content || ''} language={translationLanguage} />
                      </div>
                    )}
                  </div>
                )}

                {/* Show mark completed button only for non-quiz lessons */}
                {selectedLesson.type !== 'Quiz' && (
                  <div className="flex justify-between items-center pt-4 border-t border-slate-200 gap-4">
                    <div>
                      {hasVideo && !selectedLesson.isCompleted && (
                        <div className="flex items-center gap-2">
                          <p className={`text-xs ${videoWatchPercent >= 90 ? 'text-emerald-600 font-medium' : 'text-amber-600 italic'}`}>
                            {videoWatchPercent >= 90
                              ? t('viewer.video.requirementMet', '✓ 90% video duration watched. You can now complete the lesson.')
                              : t('viewer.video.requirementPending', {
                                  percent: Math.round(videoWatchPercent),
                                  defaultValue: 'Watch at least 90% of the video to enable completion ({{percent}}% watched)'
                                })}
                          </p>
                          {videoWatchPercent < 90 && (
                            <button
                              id="simulate-watch-btn"
                              type="button"
                              onClick={() => setVideoWatchPercent(95)}
                              className="text-[11px] text-indigo-600 hover:text-indigo-700 underline font-medium cursor-pointer"
                              title={t('viewer.video.simulateWatchTitle', 'Simulate 95% video watched')}
                            >
                              {t('viewer.video.simulateWatch', '(Simulate 95% Watched)')}
                            </button>
                          )}
                        </div>
                      )}
                    </div>
                    <Button
                      id="complete-lesson-btn"
                      data-testid="mark-as-complete-btn"
                      variant={selectedLesson.isCompleted ? 'outline' : 'default'}
                      onClick={toggleCompletion}
                      disabled={updateLessonCompletion.isPending || !isVideoRequirementMet}
                      className={selectedLesson.isCompleted ? 'border-slate-200 text-slate-700 hover:bg-slate-50' : 'bg-indigo-600 hover:bg-indigo-700 text-white'}
                    >
                      {updateLessonCompletion.isPending ? (
                        <RefreshCw className="mr-2 h-4 w-4 animate-spin" />
                      ) : selectedLesson.isCompleted ? (
                        <CheckCircle2 className="mr-2 h-4 w-4 text-emerald-600" />
                      ) : null}
                      {selectedLesson.isCompleted ? (
                        t('viewer.completion.completed', 'Completed')
                      ) : (
                        t('viewer.completion.markAsComplete', 'Mark as Complete')
                      )}
                    </Button>
                  </div>
                )}
              </div>
            </main>
          </>
        ) : (
          <div className="flex-1 flex items-center justify-center text-slate-500 text-sm">
            {t('viewer.emptyLesson', 'Select a topic to start learning.')}
          </div>
        )}
      </div>
    </div>
  );
}

function getVideoEmbedUrl(url: string): { type: 'youtube' | 'vimeo' | 'direct' | 'invalid'; src: string } {
  if (!url) return { type: 'invalid', src: '' };

  // YouTube
  const ytMatch = url.match(/(?:youtube\.com\/(?:[^/]+\/.+\/|(?:v|e(?:mbed)?)\/|.*[?&]v=)|youtu\.be\/)([^"&?/\s]{11})/i);
  if (ytMatch && ytMatch[1]) {
    return { type: 'youtube', src: `https://www.youtube.com/embed/${ytMatch[1]}` };
  }

  // Vimeo
  const vimeoMatch = url.match(/(?:vimeo\.com\/|player\.vimeo\.com\/video\/)([0-9]+)/i);
  if (vimeoMatch && vimeoMatch[1]) {
    return { type: 'vimeo', src: `https://player.vimeo.com/video/${vimeoMatch[1]}` };
  }

  // Direct link or other
  return { type: 'direct', src: url };
}

function renderFormattedText(text: string, language: 'en' | 'si' | 'ta' | 'fi') {
  const urlRegex = /(https?:\/\/[^\s]+)/g;
  const parts = text.split(urlRegex);

  return parts.map((part, i) => {
    if (part.match(urlRegex)) {
      return (
        <a
          key={i}
          href={part}
          target="_blank"
          rel="noopener noreferrer"
          className="text-indigo-600 hover:text-indigo-700 underline font-medium break-all"
        >
          {part}
        </a>
      );
    }
    return <TranslateText key={i} language={language}>{part}</TranslateText>;
  });
}

function MarkdownPreview({ content, language }: { content: string; language: 'en' | 'si' | 'ta' | 'fi' }) {
  const { t } = useTranslation('journeys');
  if (!content) return <p className="text-slate-400 italic text-sm">{t('viewer.noContent', 'No content written yet.')}</p>;

  const lines = content.split('\n');
  return (
    <div className="prose prose-sm max-w-none text-slate-700 space-y-4">
      {lines.map((line, idx) => {
        const trimmed = line.trim();
        if (trimmed.startsWith('# ')) {
          return <h1 key={idx} className="text-2xl font-bold tracking-tight border-b border-slate-200 pb-2 mt-6 text-slate-900">{renderFormattedText(trimmed.slice(2), language)}</h1>;
        }
        if (trimmed.startsWith('## ')) {
          return <h2 key={idx} className="text-xl font-semibold mt-5 text-slate-900">{renderFormattedText(trimmed.slice(3), language)}</h2>;
        }
        if (trimmed.startsWith('### ')) {
          return <h3 key={idx} className="text-lg font-semibold mt-4 text-slate-900">{renderFormattedText(trimmed.slice(4), language)}</h3>;
        }
        if (trimmed.startsWith('- ') || trimmed.startsWith('* ')) {
          return (
            <ul key={idx} className="list-disc pl-6 space-y-1 text-slate-700">
              <li>{renderFormattedText(trimmed.slice(2), language)}</li>
            </ul>
          );
        }
        if (trimmed.startsWith('> ')) {
          return <blockquote key={idx} className="border-l-4 border-indigo-600 pl-4 italic my-2 bg-slate-50 py-1 rounded-r text-slate-600">{renderFormattedText(trimmed.slice(2), language)}</blockquote>;
        }
        if (trimmed.startsWith('```')) {
          if (trimmed === '```') return null;
          return <pre key={idx} className="bg-slate-100 p-3 rounded-md font-mono text-xs overflow-x-auto border border-slate-200 text-indigo-900">{trimmed.replace(/```/g, '')}</pre>;
        }
        if (!trimmed) {
          return <div key={idx} className="h-2" />;
        }
        return <p key={idx} className="leading-relaxed text-slate-700">{renderFormattedText(trimmed, language)}</p>;
      })}
    </div>
  );
}