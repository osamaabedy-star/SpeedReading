import React, { useState, useEffect, useRef, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "./AuthContext";
import { Lesson, ReaderConfig, ReadingSession } from "./types";
import { cn, toIndianNumbers, formatTime } from "./utils";
import { Play, Pause, Square, Plus, Minus, ZoomIn, ZoomOut, ArrowUpDown, Maximize, AlertCircle, CheckCircle, Loader2, Home, HelpCircle, Zap } from "lucide-react";
import { addDoc, collection } from "firebase/firestore";
import { db } from "./firebase";

export default function Reader() {
  const { user, profile } = useAuth();
  const navigate = useNavigate();
  
  const [config, setConfig] = useState<ReaderConfig | null>(null);
  const [lesson, setLesson] = useState<Lesson | null>(null);
  const [words, setWords] = useState<string[]>([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [startTime, setStartTime] = useState<number | null>(null);
  const [elapsedTime, setElapsedTime] = useState(0);
  const [countdown, setCountdown] = useState<number | null>(null);
  const [speed, setSpeed] = useState(150);
  const [fontSize, setFontSize] = useState(32);
  const [lineHeight, setLineHeight] = useState(1.8);
  const [errorWords, setErrorWords] = useState<string[]>([]);
  const [showToast, setShowToast] = useState(false);
  const [finished, setFinished] = useState(false);
  const [loading, setLoading] = useState(true);

  const timerRef = useRef<NodeJS.Timeout | null>(null);
  const rsvpTimerRef = useRef<NodeJS.Timeout | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const scrollRafRef = useRef<number | null>(null);
  const scrollLastTimestampRef = useRef<number>(0);
  const scrollCurrentYRef = useRef<number>(0);

  useEffect(() => {
    const savedConfig = sessionStorage.getItem("reader_config");
    if (!savedConfig) {
      navigate("/");
      return;
    }
    const parsedConfig: ReaderConfig = JSON.parse(savedConfig);
    setConfig(parsedConfig);
    setSpeed(parsedConfig.speed);
    setFontSize(parsedConfig.fontSize);

    const loadLesson = async () => {
      try {
        const files = ["primary_first.json", "primary_second.json", "upper_first.json", "upper_second.json"];
        for (const file of files) {
          const res = await fetch(`/${file}`);
          if (res.ok) {
            const data: Lesson[] = await res.json();
            const found = data.find(l => l.id === parsedConfig.lessonId);
            if (found) {
              setLesson(found);
              setWords(found.content.trim().split(/\s+/));
              break;
            }
          }
        }
      } catch (error) {
        console.error("Failed to load lesson:", error);
      } finally {
        setLoading(false);
      }
    };
    loadLesson();
  }, [navigate]);

  const startCountdown = useCallback(() => {
    let count = 3;
    setCountdown(count);
    const interval = setInterval(() => {
      count--;
      if (count >= 0) {
        setCountdown(count);
      } else {
        clearInterval(interval);
        setCountdown(null);
        startReading();
      }
    }, 1000);
  }, []);

  const startReading = () => {
    setIsPlaying(true);
    setStartTime(Date.now());
  };

  useEffect(() => {
    if (lesson && !finished) {
      startCountdown();
    }
  }, [lesson, startCountdown]);

  // Timer Effect
  useEffect(() => {
    if (isPlaying && !finished) {
      timerRef.current = setInterval(() => {
        setElapsedTime(prev => prev + 1);
      }, 1000);
    } else {
      if (timerRef.current) clearInterval(timerRef.current);
    }
    return () => { if (timerRef.current) clearInterval(timerRef.current); };
  }, [isPlaying, finished]);

  // RSVP Effect
  useEffect(() => {
    if (config?.mode === "rsvp" && isPlaying && !finished) {
      const wordTimeMs = 60000 / speed;
      const currentWord = words[currentIndex];
      let delay = wordTimeMs;
      if (/[.!?،؛:]$/.test(currentWord)) delay *= 1.5;

      rsvpTimerRef.current = setTimeout(() => {
        if (currentIndex < words.length - 1) {
          setCurrentIndex(prev => prev + 1);
        } else {
          handleFinish();
        }
      }, delay);
    }
    return () => { if (rsvpTimerRef.current) clearTimeout(rsvpTimerRef.current); };
  }, [isPlaying, currentIndex, speed, words, config, finished]);

  // Scroll Effect
  const scrollStep = useCallback((timestamp: number) => {
    if (!isPlaying || finished) return;
    if (!scrollLastTimestampRef.current) scrollLastTimestampRef.current = timestamp;
    
    const elapsed = (timestamp - scrollLastTimestampRef.current) / 1000;
    const totalSeconds = (words.length / speed) * 60;
    const viewportHeight = window.innerHeight;
    const textHeight = scrollRef.current?.offsetHeight || 0;
    const totalDistance = textHeight + viewportHeight;
    const pixelsPerSecond = totalDistance / totalSeconds;
    
    scrollCurrentYRef.current -= pixelsPerSecond * elapsed;
    if (scrollRef.current) {
      scrollRef.current.style.transform = `translateY(${scrollCurrentYRef.current}px)`;
    }
    
    scrollLastTimestampRef.current = timestamp;
    
    if (-scrollCurrentYRef.current < totalDistance - viewportHeight) {
      scrollRafRef.current = requestAnimationFrame(scrollStep);
    } else {
      handleFinish();
    }
  }, [isPlaying, finished, words.length, speed]);

  useEffect(() => {
    if (config?.mode === "scroll" && isPlaying && !finished) {
      if (scrollCurrentYRef.current === 0) scrollCurrentYRef.current = window.innerHeight;
      scrollLastTimestampRef.current = 0;
      scrollRafRef.current = requestAnimationFrame(scrollStep);
    } else {
      if (scrollRafRef.current) cancelAnimationFrame(scrollRafRef.current);
    }
    return () => { if (scrollRafRef.current) cancelAnimationFrame(scrollRafRef.current); };
  }, [config, isPlaying, finished, scrollStep]);

  const handleFinish = async () => {
    setIsPlaying(false);
    setFinished(true);
    
    if (!user || !lesson) return;

    const wordsRead = config?.mode === "scroll" ? Math.round(words.length * Math.min(1, Math.max(0, (-scrollCurrentYRef.current) / (scrollRef.current?.offsetHeight || 1)))) : currentIndex + 1;
    const session: ReadingSession = {
      userId: user.uid,
      username: profile?.username || user.email || "Unknown",
      lessonId: lesson.id,
      lessonTitle: lesson.title,
      date: new Date().toISOString(),
      speed: Math.round(wordsRead / (elapsedTime / 60)) || speed,
      errors: errorWords.length,
      duration: elapsedTime,
      wordsRead,
      totalWords: words.length,
      completed: wordsRead >= words.length,
      errorWords: errorWords
    };

    try {
      await addDoc(collection(db, "reading_sessions"), session);
      sessionStorage.setItem("currentReadingSession", JSON.stringify({
        ...session,
        questions: lesson.questions
      }));
    } catch (error) {
      console.error("Failed to save session:", error);
    }
  };

  const recordError = () => {
    if (!isPlaying || finished) return;
    const currentWord = words[currentIndex];
    if (!errorWords.includes(currentWord)) {
      setErrorWords(prev => [...prev, currentWord]);
    }
    setShowToast(true);
    setTimeout(() => setShowToast(false), 1500);
  };

  const toggleWordError = (word: string) => {
    if (finished) return;
    setErrorWords(prev => prev.includes(word) ? prev.filter(w => w !== word) : [...prev, word]);
    setShowToast(true);
    setTimeout(() => setShowToast(false), 1500);
  };

  const renderRSVP = () => {
    const word = words[currentIndex] || "";
    const pivotIdx = Math.floor(word.length / 2);
    const before = word.substring(0, pivotIdx);
    const pivot = word[pivotIdx];
    const after = word.substring(pivotIdx + 1);
    return (
      <div style={{ fontFamily: config?.font, fontSize: `${fontSize}px` }} className="text-center font-bold transition-all">
        {before}<span className="text-[var(--accent)]">{pivot}</span>{after}
      </div>
    );
  };

  if (loading) return <div className="min-h-screen flex items-center justify-center bg-[var(--bg)]"><Loader2 className="animate-spin text-[var(--primary)]" size={48} /></div>;

  return (
    <div className="fixed inset-0 bg-[var(--bg)] text-[var(--text)] flex flex-col overflow-hidden select-none">
      {/* Top Bar */}
      <div className="bg-[var(--panel)] backdrop-blur-md border-b border-[var(--border)] p-4 flex items-center justify-between z-50">
        <div className="flex items-center gap-4 relative">
          <img src="https://www.wzufa.com/wp-content/uploads/2022/07/Riyadh-Al-Ebdaa-Schools.png" alt="Logo" className="h-10 w-auto rounded-lg" />
          <span className="text-xl font-bold text-[var(--primary)]">{lesson?.title}</span>
          <div className={cn("absolute top-1/2 -right-40 -translate-y-1/2 bg-[var(--accent)] text-white px-4 py-2 rounded-full text-sm font-bold shadow-lg transition-all duration-300 pointer-events-none flex items-center gap-2", showToast ? "opacity-100 translate-x-0" : "opacity-0 translate-x-4")}>
            <CheckCircle size={16} />
            <span>تم تسجيل خطأ</span>
          </div>
        </div>

        <div className="flex items-center gap-6 bg-[var(--bg)] px-6 py-2 rounded-full border border-[var(--border)] shadow-sm">
          <div className="flex items-center gap-2 font-bold"><Home size={18} className="text-[var(--primary)]" /> <span>{formatTime(elapsedTime)}</span></div>
          <div className="flex items-center gap-2 font-bold"><Zap size={18} className="text-[var(--primary)]" /> <span>{toIndianNumbers(speed)}</span></div>
          <div className="flex items-center gap-2 font-bold"><ZoomIn size={18} className="text-[var(--primary)]" /> <span>{toIndianNumbers(fontSize)}</span></div>
        </div>

        <div className="absolute bottom-0 left-0 w-full h-1 bg-[var(--border)]">
          <div className="h-full bg-[var(--primary)] transition-all duration-100" style={{ width: `${(currentIndex / words.length) * 100}%` }}></div>
        </div>
      </div>

      {/* Viewport */}
      <div className="flex-1 relative flex items-center justify-center overflow-hidden" onClick={() => config?.mode === "rsvp" && !finished && setIsPlaying(!isPlaying)}>
        {countdown !== null && (
          <div className="absolute inset-0 flex items-center justify-center z-[100] bg-[var(--bg)]/50 backdrop-blur-sm">
            <span className="text-9xl font-black text-[var(--primary)] animate-pulse">{countdown === 0 ? "انطلق!" : toIndianNumbers(countdown)}</span>
          </div>
        )}

        {config?.mode === "rsvp" && (
          <div className="w-full px-8">{renderRSVP()}</div>
        )}

        {config?.mode === "scroll" && (
          <div ref={scrollRef} style={{ fontFamily: config.font, fontSize: `${fontSize}px`, lineHeight }} className="absolute top-0 w-full max-w-4xl px-8 text-justify rtl whitespace-pre-line transition-all">
            {words.map((w, i) => (
              <span key={i} onClick={(e) => { e.stopPropagation(); toggleWordError(w); }} className={cn("cursor-pointer hover:bg-primary/10 transition-colors", errorWords.includes(w) && "bg-red-100 border-b-2 border-red-500")}>
                {w}{" "}
              </span>
            ))}
          </div>
        )}

        {config?.mode === "static" && (
          <div className="w-full max-w-5xl h-[80vh] overflow-y-auto bg-[var(--panel)] rounded-[var(--radius-lg)] p-12 shadow-xl border border-[var(--border)]" style={{ fontFamily: config.font, fontSize: `${fontSize - 4}px`, lineHeight }}>
            {words.map((w, i) => (
              <span key={i} onClick={() => toggleWordError(w)} className={cn("cursor-pointer hover:bg-primary/10 transition-colors", errorWords.includes(w) && "bg-red-100 border-b-2 border-red-500")}>
                {w}{" "}
              </span>
            ))}
          </div>
        )}
      </div>

      {/* Controls */}
      <div className="fixed right-4 top-1/2 -translate-y-1/2 bg-[var(--panel)] backdrop-blur-md rounded-full p-2 flex flex-col gap-4 items-center shadow-xl border border-[var(--border)] z-[100]">
        <button onClick={() => setIsPlaying(!isPlaying)} disabled={finished} className="w-10 h-10 rounded-full flex items-center justify-center hover:bg-[var(--primary)] hover:text-white transition-all">
          {isPlaying ? <Pause size={20} /> : <Play size={20} />}
        </button>
        <button onClick={handleFinish} disabled={finished} className="w-10 h-10 rounded-full flex items-center justify-center hover:bg-[var(--accent)] hover:text-white transition-all">
          <Square size={20} />
        </button>
        
        <div className="w-full h-px bg-[var(--border)]"></div>
        
        <span className="text-[10px] font-bold text-[var(--primary)]">{toIndianNumbers(speed)}</span>
        <button onClick={() => setSpeed(s => Math.min(400, s + 10))} className="w-8 h-8 rounded-full flex items-center justify-center hover:bg-[var(--primary)] hover:text-white transition-all"><Plus size={16} /></button>
        <button onClick={() => setSpeed(s => Math.max(10, s - 10))} className="w-8 h-8 rounded-full flex items-center justify-center hover:bg-[var(--primary)] hover:text-white transition-all"><Minus size={16} /></button>
        
        <div className="w-full h-px bg-[var(--border)]"></div>
        
        <button onClick={() => setFontSize(s => Math.min(96, s + 4))} className="w-8 h-8 rounded-full flex items-center justify-center hover:bg-[var(--primary)] hover:text-white transition-all"><ZoomIn size={16} /></button>
        <button onClick={() => setFontSize(s => Math.max(12, s - 4))} className="w-8 h-8 rounded-full flex items-center justify-center hover:bg-[var(--primary)] hover:text-white transition-all"><ZoomOut size={16} /></button>
        <button onClick={() => setLineHeight(l => Math.min(3, l + 0.2))} className="w-8 h-8 rounded-full flex items-center justify-center hover:bg-[var(--primary)] hover:text-white transition-all"><ArrowUpDown size={16} /></button>
        <button onClick={() => setLineHeight(l => Math.max(1, l - 0.2))} className="w-8 h-8 rounded-full flex items-center justify-center hover:bg-[var(--primary)] hover:text-white transition-all"><Maximize size={16} className="rotate-45" /></button>
      </div>

      {/* Error Button */}
      {config?.mode === "rsvp" && !finished && (
        <button onClick={recordError} className="fixed bottom-8 left-8 bg-[var(--accent)] text-white px-8 py-4 rounded-full font-bold shadow-2xl hover:scale-105 transition-all flex items-center gap-3 z-[100]">
          <AlertCircle size={24} />
          <span>سجل خطأ</span>
        </button>
      )}

      {/* Finish Modal */}
      {finished && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-md flex items-center justify-center z-[200] p-4">
          <div className="bg-[var(--panel)] rounded-[var(--radius-lg)] p-10 max-w-xl w-full text-center border-2 border-[var(--primary)] shadow-2xl space-y-8 animate-in zoom-in duration-300">
            <div className="w-20 h-20 bg-[var(--primary)]/10 text-[var(--primary)] rounded-full flex items-center justify-center mx-auto">
              <CheckCircle size={48} />
            </div>
            <h2 className="text-3xl font-bold">تقرير القراءة</h2>
            
            <div className="grid grid-cols-3 gap-4 bg-[var(--bg)] p-6 rounded-[var(--radius-md)] border border-[var(--border)]">
              <div className="space-y-1">
                <span className="text-xs text-[var(--text-light)]">السرعة</span>
                <div className="text-xl font-bold text-[var(--primary)]">{toIndianNumbers(Math.round((currentIndex + 1) / (elapsedTime / 60)) || speed)}</div>
              </div>
              <div className="space-y-1">
                <span className="text-xs text-[var(--text-light)]">الكلمات</span>
                <div className="text-xl font-bold text-[var(--primary)]">{toIndianNumbers(words.length)}</div>
              </div>
              <div className="space-y-1">
                <span className="text-xs text-[var(--text-light)]">الأخطاء</span>
                <div className="text-xl font-bold text-[var(--accent)]">{toIndianNumbers(errorWords.length)}</div>
              </div>
            </div>

            {errorWords.length > 0 && (
              <div className="text-right space-y-2">
                <span className="font-bold text-sm">الكلمات الخاطئة:</span>
                <div className="flex flex-wrap gap-2 max-h-32 overflow-y-auto p-4 bg-[var(--bg)] rounded-2xl border border-[var(--border)]">
                  {errorWords.map((w, i) => <span key={i} className="bg-[var(--accent)] text-white px-3 py-1 rounded-full text-xs">{w}</span>)}
                </div>
              </div>
            )}

            <div className="flex gap-4">
              <button onClick={() => navigate("/quiz")} className="flex-1 py-4 bg-[var(--primary)] text-white rounded-full font-bold hover:shadow-lg transition-all flex items-center justify-center gap-2">
                <HelpCircle size={20} />
                <span>انتقل إلى الأسئلة</span>
              </button>
              <button onClick={() => navigate("/")} className="flex-1 py-4 bg-[var(--border)] text-[var(--text)] rounded-full font-bold hover:bg-gray-200 transition-all">العودة للرئيسية</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
