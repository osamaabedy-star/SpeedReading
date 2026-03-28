import React, { useState } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import { signInWithPopup, createUserWithEmailAndPassword, signInWithEmailAndPassword } from "firebase/auth";
import { doc, getDoc, setDoc } from "firebase/firestore";
import { auth, db, googleProvider } from "./firebase";
import { useAuth } from "./AuthContext";
import { cn, toIndianNumbers } from "./utils";
import { LogIn, UserPlus, Users, Info } from "lucide-react";

export default function Login() {
  const [tab, setTab] = useState<"login" | "register">("login");
  const [emailOrPhone, setEmailOrPhone] = useState("");
  const [password, setPassword] = useState("");
  const [username, setUsername] = useState("");
  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("");
  const [grade, setGrade] = useState("");
  const [section, setSection] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  
  const navigate = useNavigate();
  const location = useLocation();
  const { refreshProfile } = useAuth();

  const from = location.state?.from?.pathname || "/";

  const handleGoogleLogin = async () => {
    setLoading(true);
    setError("");
    try {
      const result = await signInWithPopup(auth, googleProvider);
      const user = result.user;
      
      const docRef = doc(db, "users", user.uid);
      const docSnap = await getDoc(docRef);
      
      if (!docSnap.exists()) {
        const isAdminEmail = user.email === "osamaabedy@gmail.com";
        await setDoc(docRef, {
          username: user.displayName || user.email?.split("@")[0],
          fullName: user.displayName,
          role: isAdminEmail ? "admin" : "user",
          approved: true,
          createdAt: new Date().toISOString(),
        });
      }
      
      await refreshProfile();
      navigate(from, { replace: true });
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const getAuthEmail = (input: string) => {
    if (input.includes("@")) return input;
    // If it's a phone number (digits only or starts with +), append domain
    const clean = input.replace(/\s+/g, "");
    if (/^\+?\d+$/.test(clean)) {
      return `${clean}@fastreading.com`;
    }
    return input;
  };

  const handleEmailLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError("");
    try {
      const authEmail = getAuthEmail(emailOrPhone);
      await signInWithEmailAndPassword(auth, authEmail, password);
      await refreshProfile();
      navigate(from, { replace: true });
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError("");
    try {
      const authEmail = getAuthEmail(emailOrPhone);
      const result = await createUserWithEmailAndPassword(auth, authEmail, password);
      const user = result.user;
      
      const isAdminEmail = authEmail === "osamaabedy@gmail.com";
      await setDoc(doc(db, "users", user.uid), {
        username,
        fullName,
        phone: phone || (emailOrPhone.includes("@") ? "" : emailOrPhone),
        grade,
        section,
        role: isAdminEmail ? "admin" : "user",
        approved: isAdminEmail ? true : false, // Manual approval required for others
        createdAt: new Date().toISOString(),
      });
      
      if (isAdminEmail) {
        setError("تم تسجيلك كمسؤول بنجاح! يمكنك الآن تسجيل الدخول.");
      } else {
        setError("تم التسجيل بنجاح! يرجى انتظار تفعيل الحساب من قبل الإدارة.");
      }
      setTab("login");
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-[var(--bg)] p-4">
      <div className="bg-[var(--card-bg)] rounded-[var(--radius-lg)] p-8 max-w-md w-full shadow-lg border border-[var(--border)] relative">
        <h1 className="text-3xl font-bold text-center text-[var(--primary)] mb-8">📚 منصة القراءة السريعة</h1>
        
        <div className="flex gap-2 mb-8">
          <button onClick={() => setTab("login")} className={cn("flex-1 py-3 rounded-full font-semibold border border-[var(--border)] transition-all", tab === "login" ? "bg-[var(--primary)] text-white border-[var(--primary)]" : "bg-[var(--bg)] text-[var(--text)]")}>تسجيل الدخول</button>
          <button onClick={() => setTab("register")} className={cn("flex-1 py-3 rounded-full font-semibold border border-[var(--border)] transition-all", tab === "register" ? "bg-[var(--primary)] text-white border-[var(--primary)]" : "bg-[var(--bg)] text-[var(--text)]")}>تسجيل جديد</button>
        </div>

        {error && (
          <div className={cn("mb-6 p-4 rounded-2xl text-sm text-center border", error.includes("نجاح") ? "bg-green-50 text-green-600 border-green-200" : "bg-red-50 text-red-600 border-red-200")}>
            {error}
          </div>
        )}

        {tab === "login" ? (
          <form onSubmit={handleEmailLogin} className="space-y-4">
            <input type="text" placeholder="البريد الإلكتروني أو رقم الهاتف" value={emailOrPhone} onChange={(e) => setEmailOrPhone(e.target.value)} required className="w-full px-6 py-4 rounded-full border border-[var(--border)] bg-[var(--bg)] text-[var(--text)] outline-none focus:border-[var(--primary)] transition-all" />
            <input type="password" placeholder="كلمة المرور" value={password} onChange={(e) => setPassword(e.target.value)} required className="w-full px-6 py-4 rounded-full border border-[var(--border)] bg-[var(--bg)] text-[var(--text)] outline-none focus:border-[var(--primary)] transition-all" />
            <button type="submit" disabled={loading} className="w-full py-4 bg-gradient-to-r from-[var(--primary)] to-[var(--primary-dark)] text-white rounded-full font-bold text-lg hover:shadow-lg hover:-translate-y-0.5 transition-all disabled:opacity-50">دخول</button>
            
            <div className="relative my-8">
              <div className="absolute inset-0 flex items-center"><span className="w-full border-t border-[var(--border)]"></span></div>
              <div className="relative flex justify-center text-xs uppercase"><span className="bg-[var(--card-bg)] px-2 text-[var(--text-light)]">أو</span></div>
            </div>

            <button type="button" onClick={handleGoogleLogin} disabled={loading} className="w-full py-4 bg-white text-gray-700 border border-gray-300 rounded-full font-bold flex items-center justify-center gap-3 hover:bg-gray-50 transition-all disabled:opacity-50">
              <img src="https://www.gstatic.com/firebasejs/ui/2.0.0/images/auth/google.svg" alt="Google" className="w-6 h-6" />
              الدخول عبر جوجل
            </button>
          </form>
        ) : (
          <form onSubmit={handleRegister} className="space-y-4">
            <input type="text" placeholder="اسم المستخدم *" value={username} onChange={(e) => setUsername(e.target.value)} required className="w-full px-6 py-4 rounded-full border border-[var(--border)] bg-[var(--bg)] text-[var(--text)] outline-none focus:border-[var(--primary)] transition-all" />
            <input type="text" placeholder="البريد الإلكتروني أو رقم الهاتف *" value={emailOrPhone} onChange={(e) => setEmailOrPhone(e.target.value)} required className="w-full px-6 py-4 rounded-full border border-[var(--border)] bg-[var(--bg)] text-[var(--text)] outline-none focus:border-[var(--primary)] transition-all" />
            <input type="password" placeholder="كلمة المرور *" value={password} onChange={(e) => setPassword(e.target.value)} required className="w-full px-6 py-4 rounded-full border border-[var(--border)] bg-[var(--bg)] text-[var(--text)] outline-none focus:border-[var(--primary)] transition-all" />
            <input type="text" placeholder="الاسم الكامل" value={fullName} onChange={(e) => setFullName(e.target.value)} className="w-full px-6 py-4 rounded-full border border-[var(--border)] bg-[var(--bg)] text-[var(--text)] outline-none focus:border-[var(--primary)] transition-all" />
            
            <div className="grid grid-cols-2 gap-4">
              <select value={grade} onChange={(e) => setGrade(e.target.value)} required className="w-full px-6 py-4 rounded-full border border-[var(--border)] bg-[var(--bg)] text-[var(--text)] outline-none focus:border-[var(--primary)] transition-all">
                <option value="">الصف *</option>
                {[1, 2, 3, 4, 5, 6].map(g => <option key={g} value={g.toString()}>{toIndianNumbers(g)}</option>)}
              </select>
              <select value={section} onChange={(e) => setSection(e.target.value)} required className="w-full px-6 py-4 rounded-full border border-[var(--border)] bg-[var(--bg)] text-[var(--text)] outline-none focus:border-[var(--primary)] transition-all">
                <option value="">الفصل *</option>
                {["أ", "ب", "ج", "د"].map(s => <option key={s} value={s}>{s}</option>)}
              </select>
            </div>
            
            <button type="submit" disabled={loading} className="w-full py-4 bg-gradient-to-r from-[var(--primary)] to-[var(--primary-dark)] text-white rounded-full font-bold text-lg hover:shadow-lg hover:-translate-y-0.5 transition-all disabled:opacity-50">تسجيل</button>
          </form>
        )}
      </div>
    </div>
  );
}
