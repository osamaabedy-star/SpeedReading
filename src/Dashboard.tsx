import React, { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "./AuthContext";
import { Lesson, ReaderConfig, UserProfile } from "./types";
import { cn, toIndianNumbers } from "./utils";
import { Sliders, Book, Search, Play, Zap, Scroll, BookOpen, Calendar, CalendarCheck, ChevronRight, FileText, Lock, ChartLine, User, Camera, Loader2, Save, X } from "lucide-react";
import { doc, updateDoc } from "firebase/firestore";
import { ref, uploadBytes, getDownloadURL } from "firebase/storage";
import { updatePassword } from "firebase/auth";
import { db, storage, auth } from "./firebase";

export default function Dashboard() {
  const { profile, refreshProfile, user } = useAuth();
  const navigate = useNavigate();
  
  const [lessons, setLessons] = useState<Lesson[]>([]);
  const [selectedLessonId, setSelectedLessonId] = useState<string | null>(null);
  const [font, setFont] = useState("'Amiri', serif");
  const [mode, setMode] = useState<"rsvp" | "scroll" | "static">("rsvp");
  const [speed, setSpeed] = useState(150);
  const [grade, setGrade] = useState<string | null>(profile?.grade || null);
  const [fontSize, setFontSize] = useState(28);
  const [searchTerm, setSearchTerm] = useState("");
  const [loading, setLoading] = useState(true);
  
  // Profile Edit State
  const [showProfileModal, setShowProfileModal] = useState(false);
  const [editFirstName, setEditFirstName] = useState("");
  const [editLastName, setEditLastName] = useState("");
  const [editGrade, setEditGrade] = useState(profile?.grade || "");
  const [editSection, setEditSection] = useState(profile?.section || "");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);

  const isFirstLogin = profile?.needsPasswordChange || !profile?.fullName;

  useEffect(() => {
    if (profile && isFirstLogin && !showProfileModal) {
      setShowProfileModal(true);
    }
    if (profile) {
      const names = profile.fullName?.split(" ") || ["", ""];
      setEditFirstName(names[0] || "");
      setEditLastName(names.slice(1).join(" ") || "");
      setEditGrade(profile.grade || "");
      setEditSection(profile.section || "");
    }
  }, [profile]);

  useEffect(() => {
    const loadLessons = async () => {
      const files = ["primary_first.json", "primary_second.json", "upper_first.json", "upper_second.json"];
      let allLessons: Lesson[] = [];
      try {
        for (const file of files) {
          const res = await fetch(`/${file}`);
          if (res.ok) {
            const data = await res.json();
            allLessons = [...allLessons, ...data];
          }
        }
        setLessons(allLessons);
      } catch (error) {
        console.error("Failed to load lessons:", error);
      } finally {
        setLoading(false);
      }
    };
    loadLessons();
  }, []);

  const filteredLessons = lessons.filter(l => {
    const gradeMatch = !grade || l.grade.includes(grade === "1" ? "الأول" : grade === "2" ? "الثاني" : grade === "3" ? "الثالث" : grade === "4" ? "الرابع" : grade === "5" ? "الخامس" : "السادس");
    const searchMatch = !searchTerm || l.title.includes(searchTerm);
    return gradeMatch && searchMatch;
  });

  const handleLaunch = () => {
    if (!selectedLessonId) return;
    const config: ReaderConfig = {
      lessonId: selectedLessonId,
      speed,
      mode,
      font,
      theme: localStorage.getItem("theme") || "light",
      fontSize
    };
    sessionStorage.setItem("reader_config", JSON.stringify(config));
    navigate("/read");
  };

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !profile) return;

    setUploading(true);
    try {
      const storageRef = ref(storage, `profiles/${profile.uid}`);
      await uploadBytes(storageRef, file);
      const url = await getDownloadURL(storageRef);
      await updateDoc(doc(db, "users", profile.uid), { photoURL: url });
      await refreshProfile();
      alert("تم تحديث الصورة بنجاح");
    } catch (error) {
      console.error("Upload failed:", error);
      alert("فشل رفع الصورة");
    } finally {
      setUploading(false);
    }
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!profile || !user) return;
    
    if (newPassword && newPassword !== confirmPassword) {
      alert("كلمات المرور غير متطابقة");
      return;
    }

    setSaving(true);
    try {
      // Update Password if provided
      if (newPassword) {
        await updatePassword(user, newPassword);
      }

      // Update Profile in Firestore
      await updateDoc(doc(db, "users", profile.uid), {
        fullName: `${editFirstName} ${editLastName}`.trim(),
        grade: editGrade,
        section: editSection,
        needsPasswordChange: false // Mark as completed
      });

      await refreshProfile();
      setShowProfileModal(false);
      alert("تم تحديث البيانات بنجاح");
    } catch (error: any) {
      console.error("Update failed:", error);
      if (error.code === "auth/requires-recent-login") {
        alert("يرجى تسجيل الخروج ثم الدخول مرة أخرى لتغيير كلمة المرور لدواعي أمنية");
      } else {
        alert("فشل تحديث البيانات: " + error.message);
      }
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-[1fr_1.5fr] gap-8 mt-8">
      {/* Settings Card */}
      <div className="bg-[var(--card-bg)] rounded-[var(--radius-lg)] p-6 border border-[var(--border)] shadow-md sticky top-8 h-fit space-y-8">
        <div className="flex items-center justify-between pb-4 border-b-2 border-[var(--border)]">
          <h3 className="text-xl font-bold text-[var(--primary)] flex items-center gap-2">
            <Sliders size={20} />
            <span>الإعدادات</span>
          </h3>
          <button onClick={() => setShowProfileModal(true)} className="text-xs font-bold text-[var(--primary)] hover:underline flex items-center gap-1">
            <User size={14} />
            تعديل الملف الشخصي
          </button>
        </div>

        <div className="space-y-6">
          {/* Font Selector */}
          <div className="flex gap-2 overflow-x-auto pb-2 scrollbar-hide">
            {["'Amiri', serif", "'Cairo', sans-serif", "'Almarai', sans-serif", "'Readex Pro', sans-serif"].map(f => (
              <button key={f} onClick={() => setFont(f)} className={cn("px-4 py-2 rounded-full border border-[var(--border)] whitespace-nowrap text-sm transition-all", font === f ? "bg-[var(--primary)] text-white border-[var(--primary)]" : "bg-[var(--card-bg)] text-[var(--text)] hover:bg-[var(--bg)]")}>
                {f.split("'")[1]}
              </button>
            ))}
          </div>

          {/* Font Size */}
          <div className="flex items-center gap-4 bg-[var(--bg)] p-2 rounded-full border border-[var(--border)] w-fit">
            <button onClick={() => setFontSize(Math.max(12, fontSize - 2))} className="w-8 h-8 rounded-full bg-[var(--card-bg)] flex items-center justify-center">-</button>
            <span className="font-bold min-w-[2rem] text-center">{toIndianNumbers(fontSize)}</span>
            <button onClick={() => setFontSize(Math.min(96, fontSize + 2))} className="w-8 h-8 rounded-full bg-[var(--card-bg)] flex items-center justify-center">+</button>
          </div>

          {/* Preview */}
          <div className="bg-[var(--bg)] rounded-[var(--radius-md)] p-6 border border-[var(--border)] text-center">
            <p className="text-xs text-[var(--text-light)] mb-2">معاينة الخط</p>
            <div style={{ fontFamily: font, fontSize: `${fontSize}px` }} className="text-[var(--primary)] font-bold transition-all">
              {profile?.fullName || profile?.username || "معاينة الخط"}
            </div>
          </div>

          {/* Mode Selector */}
          <div className="grid grid-cols-3 gap-2">
            {[
              { id: "rsvp", icon: Zap, label: "كلمة بكلمة" },
              { id: "scroll", icon: Scroll, label: "تمرير انسيابي" },
              { id: "static", icon: BookOpen, label: "نص ثابت" }
            ].map(m => (
              <button key={m.id} onClick={() => setMode(m.id as any)} className={cn("flex flex-col items-center gap-2 p-4 rounded-[var(--radius-sm)] border border-[var(--border)] transition-all", mode === m.id ? "bg-[var(--primary)] text-white border-[var(--primary)]" : "bg-[var(--bg)] text-[var(--text)] hover:bg-[var(--card-bg)]")}>
                <m.icon size={24} />
                <span className="text-[10px] font-bold">{m.label}</span>
              </button>
            ))}
          </div>

          {/* Speed Slider */}
          <div className="space-y-2">
            <div className="flex justify-between items-center">
              <span className="flex items-center gap-2 text-sm font-bold"><Zap size={16} /> السرعة</span>
              <span className="text-2xl font-bold text-[var(--primary)]">{toIndianNumbers(speed)}</span>
            </div>
            <input type="range" min="10" max="400" step="10" value={speed} onChange={(e) => setSpeed(parseInt(e.target.value))} className="w-full h-1.5 bg-[var(--border)] rounded-lg appearance-none cursor-pointer accent-[var(--primary)]" />
          </div>

          {/* Grade Selector */}
          <div className="space-y-4">
            <div className="grid grid-cols-3 gap-2">
              {["1", "2", "3", "4", "5", "6"].map(g => (
                <button key={g} onClick={() => setGrade(g)} className={cn("flex flex-col items-center justify-center p-3 rounded-2xl border border-[var(--border)] transition-all", grade === g ? "bg-[var(--primary)] text-white border-[var(--primary)]" : "bg-[var(--bg)] text-[var(--text)]")}>
                  <span className="text-xl font-bold">{toIndianNumbers(g)}</span>
                  <span className="text-[10px]">الصف</span>
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Lessons List */}
      <div className="bg-[var(--card-bg)] rounded-[var(--radius-lg)] p-8 border border-[var(--border)] shadow-md space-y-8 h-fit">
        <div className="flex items-center justify-between flex-wrap gap-4">
          <h3 className="text-xl font-bold text-[var(--primary)] flex items-center gap-2">
            <Book size={24} />
            <span>النصوص المتاحة</span>
          </h3>
          <div className="flex items-center gap-3 bg-[var(--bg)] px-4 py-2 rounded-full border border-[var(--border)] w-full sm:w-auto">
            <Search size={18} className="text-[var(--text-light)]" />
            <input type="text" placeholder="بحث..." value={searchTerm} onChange={(e) => setSearchTerm(e.target.value)} className="bg-transparent border-none outline-none text-sm w-full" />
          </div>
        </div>

        {loading ? (
          <div className="flex flex-col items-center justify-center py-20 gap-4 text-[var(--primary)]">
            <Zap className="animate-spin" size={48} />
            <span className="font-bold">جاري تحميل الدروس...</span>
          </div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-4 gap-4 max-h-[600px] overflow-y-auto p-2 scrollbar-hide">
            {filteredLessons.map(l => (
              <button key={l.id} onClick={() => setSelectedLessonId(l.id)} className={cn("relative flex flex-col items-center gap-3 p-4 rounded-[var(--radius-sm)] border border-[var(--border)] transition-all hover:-translate-y-1", selectedLessonId === l.id ? "bg-primary/10 border-[var(--primary)] ring-2 ring-[var(--primary)] ring-offset-2" : "bg-[var(--bg)] text-[var(--text)]")}>
                <span className="absolute top-2 left-2 bg-[var(--primary)] text-white text-[10px] px-2 py-0.5 rounded-full">
                  {toIndianNumbers(l.content.split(/\s+/).length)}
                </span>
                <FileText size={32} className="text-[var(--primary)]" />
                <span className="text-xs font-bold line-clamp-2 text-center">{l.title}</span>
              </button>
            ))}
            {filteredLessons.length === 0 && (
              <div className="col-span-full text-center py-20 text-[var(--text-light)]">
                لا توجد نصوص تطابق اختياراتك
              </div>
            )}
          </div>
        )}

        <div className="pt-8 border-t border-[var(--border)] space-y-4">
          <button onClick={handleLaunch} disabled={!selectedLessonId} className="w-full py-5 bg-gradient-to-r from-[var(--primary)] to-[var(--primary-dark)] text-white rounded-full font-bold text-xl flex items-center justify-center gap-3 hover:shadow-xl hover:-translate-y-1 transition-all disabled:opacity-50 disabled:translate-y-0">
            <Play size={24} />
            <span>ابدأ القراءة</span>
          </button>
          
          <div className="flex justify-center gap-8 text-sm">
            <button onClick={() => navigate("/reports")} className="text-[var(--text-light)] hover:text-[var(--primary)] flex items-center gap-2">
              <ChartLine size={16} />
              <span>تقاريري</span>
            </button>
            {profile?.role === "admin" && (
              <button onClick={() => navigate("/admin")} className="text-[var(--text-light)] hover:text-[var(--primary)] flex items-center gap-2">
                <Lock size={16} />
                <span>لوحة الإدارة</span>
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Profile Modal */}
      {showProfileModal && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-[200] p-4">
          <div className="bg-[var(--card-bg)] rounded-[var(--radius-lg)] p-8 max-w-md w-full shadow-2xl border border-[var(--border)] relative animate-in fade-in zoom-in duration-200">
            {!isFirstLogin && (
              <button onClick={() => setShowProfileModal(false)} className="absolute top-4 left-4 text-[var(--text-light)] hover:text-[var(--accent)]"><X size={24} /></button>
            )}
            <h3 className="text-2xl font-bold text-[var(--primary)] mb-6 flex items-center gap-2">
              <User /> 
              {isFirstLogin ? "إكمال الملف الشخصي" : "تعديل الملف الشخصي"}
            </h3>
            
            <div className="flex flex-col items-center mb-8">
              <div className="relative group">
                {profile?.photoURL ? (
                  <img src={profile.photoURL} alt="" className="w-24 h-24 rounded-full object-cover border-4 border-[var(--primary)] shadow-lg" />
                ) : (
                  <div className="w-24 h-24 rounded-full bg-[var(--bg)] flex items-center justify-center text-[var(--primary)] text-3xl font-bold border-4 border-[var(--primary)]">
                    {profile?.username?.[0].toUpperCase()}
                  </div>
                )}
                <label className="absolute bottom-0 right-0 bg-[var(--primary)] text-white p-2 rounded-full cursor-pointer shadow-md hover:scale-110 transition-all">
                  <Camera size={16} />
                  <input type="file" accept="image/*" onChange={handlePhotoUpload} className="hidden" />
                </label>
                {uploading && (
                  <div className="absolute inset-0 bg-black/20 rounded-full flex items-center justify-center">
                    <Loader2 className="animate-spin text-white" />
                  </div>
                )}
              </div>
              <p className="mt-2 text-sm font-bold text-[var(--text-light)]">@{profile?.username}</p>
              {isFirstLogin && <p className="text-[10px] text-[var(--accent)] font-bold mt-1">يرجى إكمال بياناتك وتغيير كلمة المرور للمتابعة</p>}
            </div>

            <form onSubmit={handleSaveProfile} className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1">
                  <label className="text-xs font-bold text-[var(--text-light)] px-2">الاسم الأول</label>
                  <input type="text" placeholder="الاسم الأول" value={editFirstName} onChange={(e) => setEditFirstName(e.target.value)} required className="w-full px-4 py-3 rounded-full border border-[var(--border)] bg-[var(--bg)] outline-none focus:border-[var(--primary)]" />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-bold text-[var(--text-light)] px-2">الاسم الأخير</label>
                  <input type="text" placeholder="الاسم الأخير" value={editLastName} onChange={(e) => setEditLastName(e.target.value)} required className="w-full px-4 py-3 rounded-full border border-[var(--border)] bg-[var(--bg)] outline-none focus:border-[var(--primary)]" />
                </div>
              </div>

              {profile?.role === "user" && (
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-1">
                    <label className="text-xs font-bold text-[var(--text-light)] px-2">الصف</label>
                    <select value={editGrade} onChange={(e) => setEditGrade(e.target.value)} required className="w-full px-4 py-3 rounded-full border bg-[var(--bg)]">
                      <option value="">الصف</option>
                      {[1,2,3,4,5,6].map(g => <option key={g} value={g}>{toIndianNumbers(g)}</option>)}
                    </select>
                  </div>
                  <div className="space-y-1">
                    <label className="text-xs font-bold text-[var(--text-light)] px-2">الفصل</label>
                    <select value={editSection} onChange={(e) => setEditSection(e.target.value)} required className="w-full px-4 py-3 rounded-full border bg-[var(--bg)]">
                      <option value="">الفصل</option>
                      {["أ", "ب", "ج", "د"].map(s => <option key={s} value={s}>{s}</option>)}
                    </select>
                  </div>
                </div>
              )}

              <div className="space-y-3 pt-2 border-t border-[var(--border)]">
                <p className="text-xs font-bold text-[var(--primary)] px-2">تغيير كلمة المرور {isFirstLogin && "(إلزامي)"}</p>
                <input type="password" placeholder="كلمة المرور الجديدة" value={newPassword} onChange={(e) => setNewPassword(e.target.value)} required={isFirstLogin} className="w-full px-6 py-3 rounded-full border border-[var(--border)] bg-[var(--bg)] outline-none focus:border-[var(--primary)]" />
                <input type="password" placeholder="تأكيد كلمة المرور" value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} required={isFirstLogin} className="w-full px-6 py-3 rounded-full border border-[var(--border)] bg-[var(--bg)] outline-none focus:border-[var(--primary)]" />
              </div>

              <button type="submit" disabled={saving} className="w-full py-4 bg-[var(--primary)] text-white rounded-full font-bold hover:shadow-lg transition-all flex items-center justify-center gap-2 disabled:opacity-50">
                {saving ? <Loader2 className="animate-spin" /> : <Save size={18} />}
                <span>{isFirstLogin ? "حفظ وإكمال الدخول" : "حفظ التغييرات"}</span>
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
