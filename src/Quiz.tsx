import React, { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "./AuthContext";
import { QuizQuestion, QuizResult, ReadingSession } from "./types";
import { cn, toIndianNumbers, formatTime } from "./utils";
import { HelpCircle, ArrowRight, ArrowLeft, CheckCircle, XCircle, Trophy, ThumbsUp, Target, Clock, AlertTriangle, Home, BookOpen, Loader2 } from "lucide-react";
import { addDoc, collection } from "firebase/firestore";
import { db } from "./firebase";

export default function Quiz() {
  const { user, profile } = useAuth();
  const navigate = useNavigate();
  
  const [session, setSession] = useState<ReadingSession | null>(null);
  const [questions, setQuestions] = useState<QuizQuestion[]>([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [userAnswers, setUserAnswers] = useState<(number | string[])[]>([]);
  const [submitted, setSubmitted] = useState(false);
  const [score, setScore] = useState(0);
  const [correctCount, setCorrectCount] = useState(0);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const savedSession = sessionStorage.getItem("currentReadingSession");
    if (!savedSession) {
      navigate("/");
      return;
    }
    const parsedSession = JSON.parse(savedSession);
    setSession(parsedSession);
    
    // Select up to 10 random questions
    const allQuestions: QuizQuestion[] = parsedSession.questions || [];
    const shuffled = [...allQuestions].sort(() => 0.5 - Math.random());
    const selected = shuffled.slice(0, 10);
    setQuestions(selected);
    setUserAnswers(new Array(selected.length).fill(null));
    setLoading(false);
  }, [navigate]);

  const handleAnswer = (answer: number | string[]) => {
    if (submitted) return;
    const newAnswers = [...userAnswers];
    newAnswers[currentIndex] = answer;
    setUserAnswers(newAnswers);
  };

  const handleSubmit = async () => {
    if (submitted) return;
    if (!confirm("هل أنت متأكد من تسليم الإجابات؟")) return;

    let correct = 0;
    questions.forEach((q, i) => {
      const ans = userAnswers[i];
      if (q.type === "multiple") {
        if (ans === q.correct) correct++;
      } else if (q.type === "order") {
        const correctOrder = q.correctOrder?.map(idx => q.items?.[idx]) || [];
        if (JSON.stringify(ans) === JSON.stringify(correctOrder)) correct++;
      }
    });

    const finalScore = Math.round((correct / questions.length) * 100);
    setScore(finalScore);
    setCorrectCount(correct);
    setSubmitted(true);

    if (user && session) {
      const result: QuizResult = {
        userId: user.uid,
        username: profile?.username || user.email || "Unknown",
        lessonId: session.lessonId,
        lessonTitle: session.lessonTitle,
        date: new Date().toISOString(),
        score: finalScore,
        correctAnswers: correct,
        totalQuestions: questions.length
      };
      try {
        await addDoc(collection(db, "quiz_results"), result);
      } catch (error) {
        console.error("Failed to save quiz result:", error);
      }
    }
  };

  if (loading) return <div className="min-h-screen flex items-center justify-center bg-[var(--bg)]"><Loader2 className="animate-spin text-[var(--primary)]" size={48} /></div>;

  const currentQuestion = questions[currentIndex];
  const isLast = currentIndex === questions.length - 1;
  const allAnswered = userAnswers.every(a => a !== null);

  return (
    <div className="max-w-4xl mx-auto mt-8 px-4 pb-20">
      <div className="bg-[var(--card-bg)] rounded-[var(--radius-lg)] p-6 border border-[var(--border)] shadow-md flex items-center justify-between mb-8">
        <div className="flex items-center gap-3 text-[var(--primary)] font-bold">
          <HelpCircle size={24} />
          <span>اختبر نفسك</span>
        </div>
        <div className="bg-[var(--bg)] px-4 py-1 rounded-full text-sm font-bold border border-[var(--border)]">
          {session?.lessonTitle}
        </div>
        <button onClick={() => navigate("/")} className="text-sm font-bold flex items-center gap-2 hover:text-[var(--primary)] transition-all">
          <Home size={18} />
          <span>الرئيسية</span>
        </button>
      </div>

      {!submitted ? (
        <div className="space-y-8">
          <div className="flex items-center justify-between">
            <h3 className="text-xl font-bold flex items-center gap-3">
              <BookOpen size={24} className="text-[var(--primary)]" />
              <span>أجب عن الأسئلة</span>
            </h3>
            <span className="bg-[var(--primary)] text-white px-4 py-1 rounded-full text-xs font-bold">
              {toIndianNumbers(currentIndex + 1)} / {toIndianNumbers(questions.length)}
            </span>
          </div>

          <div className="w-full h-2 bg-[var(--border)] rounded-full overflow-hidden">
            <div className="h-full bg-[var(--primary)] transition-all duration-300" style={{ width: `${((currentIndex + 1) / questions.length) * 100}%` }}></div>
          </div>

          <div className="bg-[var(--card-bg)] rounded-[var(--radius-md)] p-8 border border-[var(--border)] shadow-lg space-y-8">
            <div className="text-xl font-bold leading-relaxed">{currentIndex + 1}. {currentQuestion.text}</div>

            {currentQuestion.type === "multiple" ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {currentQuestion.options?.map((opt, i) => (
                  <button key={i} onClick={() => handleAnswer(i)} className={cn("p-6 rounded-[var(--radius-sm)] border-2 text-right font-bold transition-all hover:scale-[1.02]", userAnswers[currentIndex] === i ? "bg-[var(--primary)] text-white border-[var(--primary)]" : "bg-[var(--bg)] text-[var(--text)] border-[var(--border)] hover:border-[var(--primary)] hover:bg-primary/5")}>
                    {opt}
                  </button>
                ))}
              </div>
            ) : (
              <div className="space-y-3">
                <p className="text-xs text-[var(--text-light)] italic">قم بترتيب الأحداث (هذا الوضع يتطلب السحب والإفلات في النسخة الكاملة، هنا نستخدم النقر للاختيار بالترتيب)</p>
                {/* Simplified order logic for React demo */}
                <div className="flex flex-wrap gap-3">
                  {currentQuestion.items?.map((item, i) => {
                    const orderIdx = (userAnswers[currentIndex] as string[] || []).indexOf(item);
                    return (
                      <button key={i} onClick={() => {
                        const currentOrder = (userAnswers[currentIndex] as string[] || []);
                        if (orderIdx === -1) {
                          handleAnswer([...currentOrder, item]);
                        } else {
                          handleAnswer(currentOrder.filter(it => it !== item));
                        }
                      }} className={cn("px-6 py-3 rounded-full border-2 font-bold transition-all flex items-center gap-3", orderIdx !== -1 ? "bg-[var(--primary)] text-white border-[var(--primary)]" : "bg-[var(--bg)] text-[var(--text)] border-[var(--border)]")}>
                        {orderIdx !== -1 && <span className="w-6 h-6 bg-white text-[var(--primary)] rounded-full flex items-center justify-center text-xs">{toIndianNumbers(orderIdx + 1)}</span>}
                        {item}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>

          <div className="flex justify-between gap-4">
            <button onClick={() => setCurrentIndex(prev => prev - 1)} disabled={currentIndex === 0} className="flex-1 py-4 bg-[var(--bg)] text-[var(--text)] rounded-full font-bold border border-[var(--border)] hover:bg-gray-100 transition-all disabled:opacity-30 flex items-center justify-center gap-2">
              <ArrowRight size={20} />
              <span>السابق</span>
            </button>
            <button onClick={() => setCurrentIndex(prev => prev + 1)} disabled={isLast} className="flex-1 py-4 bg-[var(--bg)] text-[var(--text)] rounded-full font-bold border border-[var(--border)] hover:bg-gray-100 transition-all disabled:opacity-30 flex items-center justify-center gap-2">
              <span>التالي</span>
              <ArrowLeft size={20} />
            </button>
          </div>

          <button onClick={handleSubmit} disabled={!allAnswered} className="w-full py-5 bg-[var(--success)] text-white rounded-full font-bold text-xl hover:shadow-xl hover:-translate-y-1 transition-all disabled:opacity-50 disabled:translate-y-0">سلم الإجابات</button>
        </div>
      ) : (
        <div className="bg-[var(--card-bg)] rounded-[var(--radius-lg)] p-12 border-2 border-[var(--primary)] shadow-2xl text-center space-y-8 animate-in zoom-in duration-300">
          <h2 className="text-3xl font-bold">📊 تقرير الأداء</h2>
          
          <div className="flex justify-around bg-[var(--bg)] p-6 rounded-[var(--radius-md)] border border-[var(--border)] flex-wrap gap-4">
            <div className="flex items-center gap-2 font-bold"><Target size={20} className="text-[var(--primary)]" /> السرعة: {toIndianNumbers(session?.speed || 0)} ك/د</div>
            <div className="flex items-center gap-2 font-bold"><AlertTriangle size={20} className="text-[var(--accent)]" /> الأخطاء: {toIndianNumbers(session?.errors || 0)}</div>
            <div className="flex items-center gap-2 font-bold"><Clock size={20} className="text-[var(--primary)]" /> الزمن: {toIndianNumbers(session?.duration || 0)} ث</div>
          </div>

          <div className="space-y-2">
            <div className="text-6xl">{score >= 85 ? "🏆" : score >= 65 ? "👍" : "💪"}</div>
            <div className="text-5xl font-black text-[var(--primary)]">{toIndianNumbers(score)}%</div>
            <div className="text-[var(--text-light)] font-bold">أجبت صحيحاً على {toIndianNumbers(correctCount)} من {toIndianNumbers(questions.length)}</div>
          </div>

          <div className="flex justify-center gap-4">
            <div className="flex items-center gap-2 text-sm font-bold"><span className="w-4 h-4 rounded-full bg-[var(--success)]"></span> {toIndianNumbers(correctCount)} صحيح</div>
            <div className="flex items-center gap-2 text-sm font-bold"><span className="w-4 h-4 rounded-full bg-[var(--border)]"></span> {toIndianNumbers(questions.length - correctCount)} خطأ</div>
          </div>

          <div className="space-y-4 pt-8 border-t border-[var(--border)]">
            <button onClick={() => navigate("/")} className="w-full py-4 bg-[var(--primary)] text-white rounded-full font-bold hover:shadow-lg transition-all flex items-center justify-center gap-2">
              <BookOpen size={20} />
              <span>نص آخر</span>
            </button>
            <button onClick={() => navigate("/reports")} className="w-full py-4 bg-[var(--bg)] text-[var(--text)] rounded-full font-bold border border-[var(--border)] hover:bg-gray-100 transition-all">عرض تقاريري</button>
          </div>
        </div>
      )}
    </div>
  );
}
