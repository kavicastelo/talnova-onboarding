import React, { useState, useEffect, useRef } from 'react';
import { useAppNavigate } from '../utils/navigation';
import { useKbArticles } from '../hooks/useKnowledgeBase';
import { Button } from '../components/Button';
import { Card, CardContent } from '../components/Card';
import { 
  Play, 
  Pause, 
  ChevronLeft, 
  ChevronRight, 
  X, 
  Maximize2, 
  Minimize2, 
  RefreshCw,
  Clock,
  BookOpen
} from 'lucide-react';
import { toast } from 'sonner';
import { useTranslation } from 'react-i18next';

export function KnowledgeBaseSlideshow() {
  const navigate = useAppNavigate();
  const { t } = useTranslation('kb');
  const { data: articles = [], isLoading, isError } = useKbArticles({ status: 'published' });
  
  const [selectedArticleIndex, setSelectedArticleIndex] = useState<number>(0);
  const [currentSlideIndex, setCurrentSlideIndex] = useState<number>(0);
  const [isPlaying, setIsPlaying] = useState<boolean>(true);
  const [intervalMs, setIntervalMs] = useState<number>(5000); // default 5 seconds
  const [isFullscreen, setIsFullscreen] = useState<boolean>(false);
  const [progress, setProgress] = useState<number>(0);
  const [isHovered, setIsHovered] = useState<boolean>(false);
  
  const containerRef = useRef<HTMLDivElement>(null);
  const progressIntervalRef = useRef<any>(null);
  const elapsedRef = useRef<number>(0);

  const isHeld = !isPlaying || isHovered;

  const selectedArticle = articles[selectedArticleIndex];

  // Generate slides for the selected article
  const slides = React.useMemo(() => {
    if (!selectedArticle) return [];
    
    // First slide is Title & Summary
    const list: any[] = [
      {
        type: 'title',
        title: selectedArticle.title,
        category: selectedArticle.category,
        summary: selectedArticle.summary || t('slideshow.defaultSummary'),
      }
    ];

    // Followed by each content block
    if (selectedArticle.blocks && selectedArticle.blocks.length > 0) {
      selectedArticle.blocks.forEach((block: any) => {
        list.push({
          type: 'content',
          contentType: block.type,
          content: block.content,
          embedUrl: block.embedUrl
        });
      });
    } else if (selectedArticle.content) {
      // Fallback if no blocks
      selectedArticle.content.split('\n\n').forEach((para: string) => {
        if (para.trim()) {
          list.push({
            type: 'content',
            contentType: 'text',
            content: para.trim()
          });
        }
      });
    }

    return list;
  }, [selectedArticle, t]);

  // Handle slide transitions and autoplay progress
  useEffect(() => {
    if (slides.length === 0) {
      setProgress(0);
      if (progressIntervalRef.current) clearInterval(progressIntervalRef.current);
      return;
    }

    const stepMs = 50;
    
    progressIntervalRef.current = setInterval(() => {
      // Pause if not playing or if hovered (holding autoplay progress)
      if (!isPlaying || isHovered) {
        return;
      }

      elapsedRef.current += stepMs;
      const pct = Math.min((elapsedRef.current / intervalMs) * 100, 100);
      setProgress(pct);

      if (elapsedRef.current >= intervalMs) {
        elapsedRef.current = 0;
        setProgress(0);
        // Advance to next slide
        setCurrentSlideIndex((prev) => {
          if (prev < slides.length - 1) {
            return prev + 1;
          } else {
            // End of slides for this article, move to next article
            setSelectedArticleIndex((prevArticleIdx) => {
              const nextArticleIdx = (prevArticleIdx + 1) % articles.length;
              return nextArticleIdx;
            });
            return 0; // Reset slide index for next article
          }
        });
      }
    }, stepMs);

    return () => {
      if (progressIntervalRef.current) clearInterval(progressIntervalRef.current);
    };
  }, [isPlaying, isHovered, intervalMs, slides.length, articles.length]);

  // Keyboard shortcut (Spacebar) to hold/resume play
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'Space') {
        const activeEl = document.activeElement;
        if (
          activeEl &&
          (activeEl.tagName === 'INPUT' ||
            activeEl.tagName === 'TEXTAREA' ||
            activeEl.tagName === 'SELECT')
        ) {
          return;
        }
        e.preventDefault();
        setIsPlaying((prev) => {
          const nextState = !prev;
          toast.success(nextState ? t('slideshow.toasts.resumed') : t('slideshow.toasts.held'), { duration: 1500 });
          return nextState;
        });
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [t]);

  // Reset slide index when changing articles manually
  const handleSelectArticle = (index: number) => {
    setSelectedArticleIndex(index);
    setCurrentSlideIndex(0);
    elapsedRef.current = 0;
    setProgress(0);
  };

  const handleNext = () => {
    elapsedRef.current = 0;
    setProgress(0);
    if (currentSlideIndex < slides.length - 1) {
      setCurrentSlideIndex(currentSlideIndex + 1);
    } else {
      setSelectedArticleIndex((prevArticleIdx) => (prevArticleIdx + 1) % articles.length);
      setCurrentSlideIndex(0);
    }
  };

  const handlePrev = () => {
    elapsedRef.current = 0;
    setProgress(0);
    if (currentSlideIndex > 0) {
      setCurrentSlideIndex(currentSlideIndex - 1);
    } else {
      // Go to previous article's last slide
      const prevArticleIdx = selectedArticleIndex > 0 ? selectedArticleIndex - 1 : articles.length - 1;
      setSelectedArticleIndex(prevArticleIdx);
      setCurrentSlideIndex(0);
    }
  };

  const toggleFullscreen = () => {
    if (!containerRef.current) return;
    
    if (!document.fullscreenElement) {
      containerRef.current.requestFullscreen().then(() => {
        setIsFullscreen(true);
      }).catch(err => {
        console.error("Fullscreen request failed", err);
      });
    } else {
      document.exitFullscreen();
      setIsFullscreen(false);
    }
  };

  useEffect(() => {
    const handleFullscreenChange = () => {
      setIsFullscreen(!!document.fullscreenElement);
    };
    document.addEventListener('fullscreenchange', handleFullscreenChange);
    return () => document.removeEventListener('fullscreenchange', handleFullscreenChange);
  }, []);

  if (isLoading) {
    return (
      <div className="flex h-screen w-screen flex-col items-center justify-center bg-slate-50 text-slate-900">
        <RefreshCw className="h-10 w-10 animate-spin text-primary" />
        <p className="mt-4 text-slate-500 text-sm">{t('slideshow.loading')}</p>
      </div>
    );
  }

  if (isError || articles.length === 0) {
    return (
      <div className="flex h-screen w-screen flex-col items-center justify-center bg-slate-50 text-slate-900 p-6 text-center">
        <BookOpen className="h-16 w-16 text-slate-400 mb-4" />
        <h2 className="text-2xl font-bold">{t('slideshow.emptyTitle')}</h2>
        <p className="text-slate-500 max-w-md mt-2">
          {t('slideshow.emptySubtitle')}
        </p>
        <Button onClick={() => navigate('/kb')} className="mt-6">
          {t('slideshow.backToKb')}
        </Button>
      </div>
    );
  }

  const currentSlide = slides[currentSlideIndex];

  return (
    <div 
      ref={containerRef}
      className="flex h-screen w-screen flex-col bg-slate-100 text-slate-900 overflow-hidden font-sans select-none"
    >
      {/* Top Header */}
      <div className="flex h-16 shrink-0 items-center justify-between border-b border-slate-200 bg-white/95 px-6 backdrop-blur-md z-10 shadow-2xs">
        <div className="flex items-center gap-3">
          <BookOpen className="h-5 w-5 text-indigo-600" />
          <span className="text-sm font-semibold tracking-wider uppercase text-slate-500">
            {t('slideshow.displayBoard')}
          </span>
        </div>

        {/* Article Selector Dropdown */}
        <div className="flex items-center gap-4">
          <select 
            data-testid="slideshow-article-select"
            value={selectedArticleIndex}
            onChange={(e) => handleSelectArticle(Number(e.target.value))}
            className="bg-slate-50 text-slate-800 border border-slate-200 rounded-md px-3 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/50"
          >
            {articles.map((art: any, i: number) => (
              <option key={art.id} value={i}>
                [{art.category}] {art.title}
              </option>
            ))}
          </select>

          {/* Slide speed selector */}
          <div className="flex items-center gap-1.5 bg-slate-50 px-3 py-1.5 rounded-md border border-slate-200">
            <Clock className="h-4 w-4 text-slate-400" />
            <select 
              value={intervalMs}
              onChange={(e) => {
                setIntervalMs(Number(e.target.value));
                elapsedRef.current = 0;
                setProgress(0);
              }}
              className="bg-transparent text-slate-700 text-xs focus:outline-none cursor-pointer"
            >
              <option value={3000}>3s</option>
              <option value={5000}>5s</option>
              <option value={8000}>8s</option>
              <option value={10000}>10s</option>
              <option value={15000}>15s</option>
            </select>
          </div>
        </div>

        {/* Toolbar Buttons */}
        <div className="flex items-center gap-2">
          <Button 
            variant="ghost" 
            size="icon" 
            onClick={toggleFullscreen}
            className="text-slate-500 hover:text-slate-900 hover:bg-slate-100"
            title={t('slideshow.toggleFullscreen')}
          >
            {isFullscreen ? <Minimize2 className="h-5 w-5" /> : <Maximize2 className="h-5 w-5" />}
          </Button>
          <Button 
            data-testid="slideshow-exit-btn"
            variant="ghost" 
            size="icon" 
            onClick={() => navigate('/kb')}
            className="text-slate-500 hover:text-slate-900 hover:bg-slate-100"
            title={t('slideshow.exitSlideshow')}
          >
            <X className="h-5 w-5" />
          </Button>
        </div>
      </div>

      {/* Progress Bar */}
      <div className="h-1 w-full bg-slate-200 shrink-0">
        <div 
          className={`h-full transition-all duration-75 ease-linear ${isHeld ? 'bg-amber-500' : 'bg-indigo-600'}`}
          style={{ width: `${progress}%` }}
        />
      </div>

      {/* Main Presentation Area */}
      <div className="flex-1 flex items-center justify-center p-8 relative bg-gradient-to-br from-slate-100 via-slate-50 to-slate-100">
        
        {/* Navigation - Left Arrow */}
        <button 
          data-testid="slideshow-prev-btn"
          aria-label={t('slideshow.prevSlide')}
          onClick={handlePrev}
          className="absolute left-6 w-14 h-14 rounded-full flex items-center justify-center bg-white/80 border border-slate-200 text-slate-600 hover:text-slate-900 hover:bg-white shadow-md transition-all hover:scale-105 z-10"
        >
          <ChevronLeft className="h-8 w-8" />
        </button>

        {/* Slide Frame */}
        <div className="w-full max-w-5xl aspect-[16/9] flex items-center justify-center">
          <Card 
            data-testid="slideshow-card"
            onMouseEnter={() => setIsHovered(true)}
            onMouseLeave={() => setIsHovered(false)}
            className="w-full h-full border border-slate-200/90 bg-white shadow-xl relative flex flex-col justify-center px-16 py-12 rounded-2xl"
          >
            
            {/* Background branding accent */}
            <div className="absolute top-0 left-0 w-2 h-full bg-indigo-600 rounded-l-2xl" />
            
            {/* Pulsing HOLD ACTIVE or PAUSED Badge */}
            {isHeld && (
              <div className="absolute top-6 right-6 flex items-center gap-2 bg-amber-50 border border-amber-200 px-3 py-1 rounded-full text-xs font-semibold text-amber-700 animate-pulse uppercase tracking-wider z-20">
                <span className="h-2 w-2 rounded-full bg-amber-500 animate-ping" />
                {isHovered ? t('slideshow.holdActive') : t('slideshow.paused')}
              </div>
            )}
            
            <CardContent className="flex flex-col justify-center items-center h-full text-center p-0">
              
              {currentSlide?.type === 'title' ? (
                // Slide 0: Title Cover
                <div className="space-y-6 animate-fade-in max-w-3xl">
                  <span className="inline-flex items-center rounded-full bg-indigo-50 px-3 py-1 text-xs font-semibold text-indigo-700 ring-1 ring-inset ring-indigo-200">
                    {currentSlide.category}
                  </span>
                  <h1 data-testid="slideshow-slide-title" className="text-4xl md:text-5xl lg:text-6xl font-extrabold tracking-tight text-slate-900 leading-tight">
                    {currentSlide.title}
                  </h1>
                  <div className="h-1 w-24 bg-indigo-600/30 mx-auto" />
                  <p className="text-lg md:text-xl text-slate-600 font-light leading-relaxed">
                    {currentSlide.summary}
                  </p>
                </div>
              ) : (
                // Slides 1..N: Content
                <div className="space-y-6 animate-fade-in max-w-3xl w-full">
                  <span className="text-xs uppercase tracking-widest text-slate-400 font-semibold">
                    {selectedArticle?.title}
                  </span>

                  {currentSlide?.contentType === 'callout' ? (
                    <div className="rounded-lg bg-indigo-50/70 border border-indigo-100 p-8 text-left">
                      <p className="text-xl md:text-2xl text-indigo-900 font-medium leading-relaxed italic">
                        "{currentSlide.content}"
                      </p>
                    </div>
                  ) : currentSlide?.contentType === 'code' ? (
                    <pre className="rounded-lg bg-slate-900 p-6 text-left border border-slate-800 overflow-x-auto font-mono text-sm text-emerald-400">
                      <code>{currentSlide.content}</code>
                    </pre>
                  ) : currentSlide?.contentType === 'image' ? (
                    <div className="space-y-4">
                      <img 
                        src={currentSlide.embedUrl || '/placeholder.png'} 
                        alt={t('slideshow.slideAsset')} 
                        className="max-h-[350px] mx-auto rounded-lg border border-slate-200 object-contain shadow-md"
                      />
                      {currentSlide.content && (
                        <p className="text-lg text-slate-600 font-light leading-relaxed">
                          {currentSlide.content}
                        </p>
                      )}
                    </div>
                  ) : (
                    // Regular Text/Markdown block
                    <p className="text-2xl md:text-3xl text-slate-800 font-light leading-relaxed tracking-wide text-center whitespace-pre-line">
                      {currentSlide?.content}
                    </p>
                  )}
                </div>
              )}
            </CardContent>

            {/* Slide counter */}
            <div className="absolute bottom-6 right-8 text-xs font-mono text-slate-400">
              {t('slideshow.slideCounter', { current: currentSlideIndex + 1, total: slides.length })}
            </div>
            
            <div className="absolute bottom-6 left-8 text-xs font-semibold text-slate-400 uppercase tracking-widest">
              Talnova
            </div>
          </Card>
        </div>

        {/* Navigation - Right Arrow */}
        <button 
          data-testid="slideshow-next-btn"
          aria-label={t('slideshow.nextSlide')}
          onClick={handleNext}
          className="absolute right-6 w-14 h-14 rounded-full flex items-center justify-center bg-white/80 border border-slate-200 text-slate-600 hover:text-slate-900 hover:bg-white shadow-md transition-all hover:scale-105 z-10"
        >
          <ChevronRight className="h-8 w-8" />
        </button>
      </div>

      {/* Control Bar */}
      <div className="h-16 shrink-0 flex items-center justify-between border-t border-slate-200 bg-white/95 px-8 z-10">
        <div className="text-xs text-slate-500 font-mono">
          {t('slideshow.autoAdvance', { seconds: intervalMs / 1000 })}
        </div>

        <div className="flex items-center gap-4">
          <Button 
            data-testid="slideshow-play-pause-btn"
            variant="outline" 
            size="icon" 
            onClick={() => setIsPlaying(!isPlaying)}
            className="w-12 h-12 rounded-full border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100 hover:text-slate-900 shadow-2xs"
          >
            {isPlaying ? <Pause className="h-5 w-5" /> : <Play className="h-5 w-5" />}
          </Button>
        </div>

        <div className="text-xs text-slate-500 font-medium">
          {t('slideshow.articleCounter', { current: selectedArticleIndex + 1, total: articles.length })}
        </div>
      </div>
    </div>
  );
}

export default KnowledgeBaseSlideshow;
