import React from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "./AuthContext";
import { auth } from "./firebase";
import { LogOut, Home, ChartLine, ShieldCheck, Sun, Moon, Leaf } from "lucide-react";
import { cn } from "./utils";

export function Layout({ children }: { children: React.ReactNode }) {
  const { user, profile } = useAuth();
  const navigate = useNavigate();
  const [theme, setTheme] = React.useState(localStorage.getItem("theme") || "light");

  React.useEffect(() => {
    document.body.setAttribute("data-theme", theme);
    localStorage.setItem("theme", theme);
  }, [theme]);

  const handleLogout = async () => {
    await auth.signOut();
    navigate("/login");
  };

  return (
    <div className="min-h-screen bg-[var(--bg)] text-[var(--text)] transition-colors duration-300">
      <header className="container mx-auto px-4 py-4">
        <div className="bg-[var(--card-bg)] rounded-[var(--radius-lg)] p-4 flex items-center justify-between shadow-sm border border-[var(--border)] flex-wrap gap-4">
          <div className="flex items-center gap-4">
            <Link to="/" className="flex items-center gap-3 text-[var(--primary)] hover:opacity-80">
              <ChartLine size={32} />
              <h1 className="text-2xl font-bold">منصة القراءة</h1>
            </Link>
          </div>

          <div className="flex items-center gap-4 flex-wrap">
            {user && (
              <div className="flex items-center gap-2">
                <Link to="/" className="flex items-center gap-2 px-4 py-2 rounded-full hover:bg-[var(--bg)] transition-all">
                  <Home size={18} />
                  <span>الرئيسية</span>
                </Link>
                <Link to="/reports" className="flex items-center gap-2 px-4 py-2 rounded-full hover:bg-[var(--bg)] transition-all">
                  <ChartLine size={18} />
                  <span>التقارير</span>
                </Link>
              </div>
            )}

            {user && (
              <div className="flex items-center gap-4 bg-[var(--bg)] px-4 py-2 rounded-full border border-[var(--border)]">
                <span className="font-semibold text-[var(--primary)]">{profile?.username || user.email}</span>
                <button onClick={handleLogout} className="text-[var(--accent)] hover:opacity-80 flex items-center gap-2">
                  <LogOut size={18} />
                  <span>خروج</span>
                </button>
              </div>
            )}

            {profile?.role === "admin" && (
              <Link to="/admin" className="flex items-center gap-2 bg-[var(--primary)] text-white px-4 py-2 rounded-full hover:opacity-90 transition-all">
                <ShieldCheck size={18} />
                <span>لوحة الإدارة</span>
              </Link>
            )}

            <div className="flex gap-2">
              <button onClick={() => setTheme("light")} className={cn("w-10 h-10 rounded-full flex items-center justify-center border border-[var(--border)] bg-[var(--card-bg)] hover:bg-[var(--primary)] hover:text-white transition-all", theme === "light" && "bg-[var(--primary)] text-white")}>
                <Sun size={20} />
              </button>
              <button onClick={() => setTheme("dark")} className={cn("w-10 h-10 rounded-full flex items-center justify-center border border-[var(--border)] bg-[var(--card-bg)] hover:bg-[var(--primary)] hover:text-white transition-all", theme === "dark" && "bg-[var(--primary)] text-white")}>
                <Moon size={20} />
              </button>
              <button onClick={() => setTheme("comfort")} className={cn("w-10 h-10 rounded-full flex items-center justify-center border border-[var(--border)] bg-[var(--card-bg)] hover:bg-[var(--primary)] hover:text-white transition-all", theme === "comfort" && "bg-[var(--primary)] text-white")}>
                <Leaf size={20} />
              </button>
            </div>
          </div>
        </div>
      </header>

      <main className="container mx-auto px-4 pb-12">
        {children}
      </main>

      <footer className="container mx-auto px-4 py-8 text-center text-[var(--text-light)] text-sm border-t border-[var(--border)]">
        <div className="flex items-center justify-center gap-2">
          <ChartLine size={16} />
          <span>إحصائيات مبنية على أدائك</span>
        </div>
      </footer>
    </div>
  );
}
