import React, { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "./AuthContext";
import { UserProfile } from "./types";
import { cn, toIndianNumbers } from "./utils";
import { ShieldCheck, Users, UserCheck, Trash2, ToggleLeft, ToggleRight, RefreshCw, Loader2, Home, Search, Filter, UserPlus, GraduationCap, BookOpen, X, Cloud, FolderPlus } from "lucide-react";
import { collection, getDocs, updateDoc, deleteDoc, doc, query, orderBy, setDoc } from "firebase/firestore";
import { initializeApp, getApp, getApps } from "firebase/app";
import { getAuth, createUserWithEmailAndPassword, signOut } from "firebase/auth";
import { db, auth as firebaseAuth } from "./firebase";
import firebaseConfig from "../firebase-applet-config.json";

export default function Admin() {
  const { profile } = useAuth();
  const navigate = useNavigate();
  
  const [users, setUsers] = useState<UserProfile[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState("");
  const [filter, setFilter] = useState<"all" | "pending" | "approved" | "teacher" | "user">("all");
  const [showCreateModal, setShowCreateModal] = useState(false);
  
  // Create User Form State
  const [newEmail, setNewEmail] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [newUsername, setNewUsername] = useState("");
  const [newRole, setNewRole] = useState<"user" | "teacher">("user");
  const [newGrade, setNewGrade] = useState("");
  const [newSection, setNewSection] = useState("");
  const [createLoading, setCreateLoading] = useState(false);

  const [driveTokens, setDriveTokens] = useState<any>(null);

  useEffect(() => {
    const savedTokens = localStorage.getItem("google_drive_tokens");
    if (savedTokens) {
      setDriveTokens(JSON.parse(savedTokens));
    }

    const handleMessage = (event: MessageEvent) => {
      if (event.data?.type === 'GOOGLE_AUTH_SUCCESS') {
        setDriveTokens(event.data.tokens);
        localStorage.setItem("google_drive_tokens", JSON.stringify(event.data.tokens));
      }
    };
    window.addEventListener('message', handleMessage);
    return () => window.removeEventListener('message', handleMessage);
  }, []);

  const handleConnectDrive = async () => {
    try {
      const response = await fetch('/api/auth/google/url');
      const { url } = await response.json();
      window.open(url, 'google_auth', 'width=600,height=700');
    } catch (error) {
      alert("فشل الحصول على رابط المصادقة: " + error);
    }
  };

  const handleCreateReportsFolder = async () => {
    if (!driveTokens) return;
    try {
      const response = await fetch('/api/drive/upload', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          tokens: driveTokens,
          fileName: "README.txt",
          content: "هذا المجلد مخصص لحفظ تقارير الطلاب.",
          folderName: "تقارير الطلاب - منصة القراءة"
        })
      });
      const data = await response.json();
      if (data.folderId) {
        alert("تم إنشاء مجلد التقارير بنجاح في Google Drive");
      }
    } catch (error) {
      alert("فشل إنشاء المجلد: " + error);
    }
  };

  const fetchUsers = async () => {
    setLoading(true);
    try {
      // Use a simpler query first to ensure we get all users, then sort in memory if needed
      // This avoids issues where users without createdAt are hidden
      const usersSnap = await getDocs(collection(db, "users"));
      const usersData = usersSnap.docs.map(doc => ({ uid: doc.id, ...doc.data() } as UserProfile));
      
      // Sort in memory
      usersData.sort((a, b) => {
        const dateA = a.createdAt ? new Date(a.createdAt).getTime() : 0;
        const dateB = b.createdAt ? new Date(b.createdAt).getTime() : 0;
        return dateB - dateA;
      });
      
      setUsers(usersData);
    } catch (error) {
      console.error("Failed to fetch users:", error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchUsers();
  }, []);

  const handleCreateUser = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreateLoading(true);
    try {
      // Create a secondary app to avoid logging out the current admin
      const secondaryAppName = "SecondaryApp";
      const secondaryApp = getApps().find(app => app.name === secondaryAppName) || initializeApp(firebaseConfig, secondaryAppName);
      const secondaryAuth = getAuth(secondaryApp);
      
      const result = await createUserWithEmailAndPassword(secondaryAuth, newEmail, newPassword);
      const user = result.user;
      
      await setDoc(doc(db, "users", user.uid), {
        username: newUsername,
        role: newRole,
        grade: newGrade,
        section: newSection,
        approved: true,
        needsPasswordChange: true,
        createdAt: new Date().toISOString(),
      });
      
      // Sign out from secondary app
      await signOut(secondaryAuth);
      
      setShowCreateModal(false);
      setNewEmail("");
      setNewPassword("");
      setNewUsername("");
      fetchUsers();
      alert("تم إنشاء الحساب بنجاح");
    } catch (error: any) {
      alert("فشل إنشاء الحساب: " + error.message);
    } finally {
      setCreateLoading(false);
    }
  };

  const handleToggleApproval = async (uid: string, currentStatus: boolean) => {
    try {
      await updateDoc(doc(db, "users", uid), { approved: !currentStatus });
      setUsers(prev => prev.map(u => u.uid === uid ? { ...u, approved: !currentStatus } : u));
    } catch (error) {
      console.error("Failed to toggle approval:", error);
    }
  };

  const handleDeleteUser = async (uid: string) => {
    try {
      await deleteDoc(doc(db, "users", uid));
      setUsers(prev => prev.filter(u => u.uid !== uid));
    } catch (error) {
      console.error("Failed to delete user:", error);
    }
  };

  const handleUpdateRole = async (uid: string, role: "user" | "teacher" | "admin") => {
    try {
      await updateDoc(doc(db, "users", uid), { role });
      setUsers(prev => prev.map(u => u.uid === uid ? { ...u, role } : u));
    } catch (error) {
      console.error("Failed to update role:", error);
    }
  };

  const handleToggleClass = async (uid: string, grade: string, section: string, currentClasses: string[] = []) => {
    const classKey = `${grade}-${section}`;
    let newClasses = [...currentClasses];
    if (newClasses.includes(classKey)) {
      newClasses = newClasses.filter(c => c !== classKey);
    } else {
      newClasses.push(classKey);
    }
    
    try {
      await updateDoc(doc(db, "users", uid), { assignedClasses: newClasses });
      setUsers(prev => prev.map(u => u.uid === uid ? { ...u, assignedClasses: newClasses } : u));
    } catch (error) {
      alert("فشل تحديث الفصول: " + error);
    }
  };

  const filteredUsers = users.filter(u => {
    const searchMatch = !searchTerm || u.username.toLowerCase().includes(searchTerm.toLowerCase()) || u.fullName?.toLowerCase().includes(searchTerm.toLowerCase()) || u.phone?.includes(searchTerm);
    const filterMatch = filter === "all" || 
                       (filter === "approved" ? u.approved : 
                        filter === "pending" ? !u.approved : 
                        filter === "teacher" ? u.role === "teacher" : 
                        u.role === "user");
    return searchMatch && filterMatch;
  });

  return (
    <div className="space-y-8 mt-8">
      {/* Header */}
      <div className="bg-[var(--card-bg)] rounded-[var(--radius-lg)] p-6 border border-[var(--border)] shadow-md flex items-center justify-between flex-wrap gap-4">
        <div className="flex items-center gap-3 text-[var(--primary)] font-bold">
          <ShieldCheck size={32} />
          <div>
            <h2 className="text-2xl font-bold">لوحة التحكم</h2>
            <p className="text-xs text-[var(--text-light)]">إدارة المستخدمين والمعلمين</p>
          </div>
        </div>
        <div className="flex gap-4">
          <button onClick={() => setShowCreateModal(true)} className="bg-[var(--primary)] text-white px-6 py-2 rounded-full font-bold hover:shadow-lg transition-all flex items-center gap-2">
            <UserPlus size={18} />
            <span>إنشاء حساب</span>
          </button>
          <button onClick={fetchUsers} className="bg-[var(--bg)] text-[var(--text)] px-6 py-2 rounded-full font-bold border border-[var(--border)] hover:bg-gray-100 transition-all flex items-center gap-2">
            <RefreshCw size={18} className={cn(loading && "animate-spin")} />
            <span>تحديث</span>
          </button>
        </div>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
        <div className="bg-[var(--card-bg)] rounded-[var(--radius-md)] p-6 border border-[var(--border)] shadow-md flex items-center gap-6">
          <div className="w-14 h-14 bg-primary/10 text-[var(--primary)] rounded-full flex items-center justify-center"><Users size={28} /></div>
          <div>
            <div className="text-3xl font-black text-[var(--primary-dark)]">{toIndianNumbers(users.length)}</div>
            <div className="text-xs text-[var(--text-light)] font-bold">إجمالي المستخدمين</div>
          </div>
        </div>
        <div className="bg-[var(--card-bg)] rounded-[var(--radius-md)] p-6 border border-[var(--border)] shadow-md flex items-center gap-6">
          <div className="w-14 h-14 bg-green-50 text-green-500 rounded-full flex items-center justify-center"><UserCheck size={28} /></div>
          <div>
            <div className="text-3xl font-black text-green-600">{toIndianNumbers(users.filter(u => u.approved).length)}</div>
            <div className="text-xs text-[var(--text-light)] font-bold">مفعلين</div>
          </div>
        </div>
        <div className="bg-[var(--card-bg)] rounded-[var(--radius-md)] p-6 border border-[var(--border)] shadow-md flex items-center gap-6">
          <div className="w-14 h-14 bg-orange-50 text-orange-500 rounded-full flex items-center justify-center"><Filter size={28} /></div>
          <div>
            <div className="text-3xl font-black text-orange-600">{toIndianNumbers(users.filter(u => !u.approved).length)}</div>
            <div className="text-xs text-[var(--text-light)] font-bold">بانتظار التفعيل</div>
          </div>
        </div>
        <div className="bg-[var(--card-bg)] rounded-[var(--radius-md)] p-6 border border-[var(--border)] shadow-md flex items-center gap-6">
          <div className="w-14 h-14 bg-purple-50 text-purple-500 rounded-full flex items-center justify-center"><GraduationCap size={28} /></div>
          <div>
            <div className="text-3xl font-black text-purple-600">{toIndianNumbers(users.filter(u => u.role === "teacher").length)}</div>
            <div className="text-xs text-[var(--text-light)] font-bold">المعلمين</div>
          </div>
        </div>
      </div>

      {/* Google Drive Integration */}
      <div className="bg-[var(--card-bg)] rounded-[var(--radius-md)] p-6 border border-[var(--border)] shadow-md flex items-center justify-between flex-wrap gap-4">
        <div className="flex items-center gap-4">
          <div className="w-12 h-12 bg-blue-50 text-blue-600 rounded-full flex items-center justify-center">
            <Cloud size={24} />
          </div>
          <div>
            <h3 className="font-bold text-lg">تكامل Google Drive</h3>
            <p className="text-xs text-[var(--text-light)]">اربط حسابك لحفظ تقارير الطلاب تلقائياً</p>
          </div>
        </div>
        <div className="flex gap-3">
          {!driveTokens ? (
            <div className="flex flex-col items-end gap-2">
              <button onClick={handleConnectDrive} className="bg-blue-600 text-white px-6 py-2 rounded-full font-bold hover:shadow-lg transition-all flex items-center gap-2">
                <Cloud size={18} />
                <span>ربط Google Drive</span>
              </button>
              <div className="text-[10px] text-blue-600 bg-blue-50 p-2 rounded-lg border border-blue-100 max-w-[300px] text-right">
                <strong>تنبيه:</strong> تأكد من إضافة هذا الرابط في Google Cloud Console كـ Redirect URI:
                <code className="block mt-1 bg-white p-1 rounded border break-all select-all">
                  {window.location.origin}/api/auth/google/callback
                </code>
              </div>
            </div>
          ) : (
            <div className="flex gap-3">
              <button onClick={handleCreateReportsFolder} className="bg-green-600 text-white px-6 py-2 rounded-full font-bold hover:shadow-lg transition-all flex items-center gap-2">
                <FolderPlus size={18} />
                <span>إنشاء مجلد التقارير</span>
              </button>
              <button onClick={() => { localStorage.removeItem("google_drive_tokens"); setDriveTokens(null); }} className="bg-red-50 text-red-600 px-6 py-2 rounded-full font-bold border border-red-100 hover:bg-red-100 transition-all">
                قطع الاتصال
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Users Table */}
      <div className="bg-[var(--card-bg)] rounded-[var(--radius-md)] p-8 border border-[var(--border)] shadow-md space-y-8">
        <div className="flex items-center justify-between flex-wrap gap-6">
          <h3 className="text-xl font-bold text-[var(--primary)] flex items-center gap-2"><Users size={24} /> قائمة المستخدمين</h3>
          <div className="flex items-center gap-4 flex-wrap w-full sm:w-auto">
            <div className="flex items-center gap-3 bg-[var(--bg)] px-4 py-2 rounded-full border border-[var(--border)] flex-1 sm:w-64">
              <Search size={18} className="text-[var(--text-light)]" />
              <input type="text" placeholder="بحث..." value={searchTerm} onChange={(e) => setSearchTerm(e.target.value)} className="bg-transparent border-none outline-none text-sm w-full" />
            </div>
            <select value={filter} onChange={(e) => setFilter(e.target.value as any)} className="bg-[var(--bg)] px-4 py-2 rounded-full border border-[var(--border)] text-sm font-bold outline-none focus:border-[var(--primary)]">
              <option value="all">الكل</option>
              <option value="approved">مفعل</option>
              <option value="pending">غير مفعل</option>
              <option value="teacher">المعلمين</option>
              <option value="user">الطلاب</option>
            </select>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-center text-sm">
            <thead>
              <tr className="bg-[var(--bg)] text-[var(--text)] border-b-2 border-[var(--border)]">
                <th className="p-4 font-bold">المستخدم</th>
                <th className="p-4 font-bold">الرتبة</th>
                <th className="p-4 font-bold">الصف/الفصل</th>
                <th className="p-4 font-bold">الفصول المسندة (للمعلمين)</th>
                <th className="p-4 font-bold">الحالة</th>
                <th className="p-4 font-bold">الإجراءات</th>
              </tr>
            </thead>
            <tbody>
              {filteredUsers.length === 0 ? (
                <tr>
                  <td colSpan={6} className="p-12 text-center text-[var(--text-light)]">
                    <div className="flex flex-col items-center gap-2">
                      <Users size={48} className="opacity-20" />
                      <p>لا يوجد مستخدمين يطابقون البحث</p>
                    </div>
                  </td>
                </tr>
              ) : (
                filteredUsers.map(u => (
                  <tr key={u.uid} className="border-b border-[var(--border)] hover:bg-primary/5 transition-all">
                    <td className="p-4">
                      <div className="flex items-center gap-3 justify-center">
                        {u.photoURL ? (
                          <img src={u.photoURL} alt="" className="w-8 h-8 rounded-full object-cover border border-[var(--border)]" />
                        ) : (
                          <div className="w-8 h-8 rounded-full bg-[var(--bg)] flex items-center justify-center text-[var(--primary)] font-bold">
                            {u.username[0].toUpperCase()}
                          </div>
                        )}
                        <div className="text-right">
                          <div className="font-bold">{u.username}</div>
                          <div className="text-[10px] text-[var(--text-light)]">{u.fullName || "—"}</div>
                        </div>
                      </div>
                    </td>
                    <td className="p-4">
                      <select 
                        value={u.role} 
                        onChange={(e) => handleUpdateRole(u.uid, e.target.value as any)}
                        className="bg-transparent border-none text-xs font-bold text-[var(--primary)] cursor-pointer"
                      >
                        <option value="user">طالب</option>
                        <option value="teacher">معلم</option>
                        <option value="admin">مسؤول</option>
                      </select>
                    </td>
                    <td className="p-4">
                      {u.role === "user" ? (
                        <div className="text-xs">
                          {u.grade ? `الصف ${toIndianNumbers(u.grade)}` : "—"} / {u.section ? `فصل ${u.section}` : "—"}
                        </div>
                      ) : "—"}
                    </td>
                    <td className="p-4">
                      {u.role === "teacher" ? (
                        <div className="flex flex-wrap gap-1 justify-center max-w-[200px] mx-auto">
                          {[1, 2, 3, 4, 5, 6].map(g => (
                            ["أ", "ب", "ج", "د"].map(s => {
                              const key = `${g}-${s}`;
                              const active = u.assignedClasses?.includes(key);
                              return (
                                <button 
                                  key={key} 
                                  onClick={() => handleToggleClass(u.uid, g.toString(), s, u.assignedClasses)}
                                  className={cn("text-[8px] px-1.5 py-0.5 rounded-full border transition-all", active ? "bg-[var(--primary)] text-white border-[var(--primary)]" : "bg-[var(--bg)] text-[var(--text-light)] border-[var(--border)]")}
                                >
                                  {toIndianNumbers(g)}-{s}
                                </button>
                              );
                            })
                          ))}
                        </div>
                      ) : "—"}
                    </td>
                    <td className="p-4">
                      <span className={cn("px-3 py-1 rounded-full text-[10px] font-bold text-white", u.approved ? "bg-[var(--success)]" : "bg-[var(--warning)]")}>
                        {u.approved ? "مفعل" : "غير مفعل"}
                      </span>
                    </td>
                    <td className="p-4">
                      <div className="flex items-center justify-center gap-3">
                        <button onClick={() => handleToggleApproval(u.uid, u.approved)} className={cn("transition-all hover:scale-110", u.approved ? "text-[var(--success)]" : "text-[var(--warning)]")}>
                          {u.approved ? <ToggleRight size={24} /> : <ToggleLeft size={24} />}
                        </button>
                        <button onClick={() => handleDeleteUser(u.uid)} className="text-[var(--accent)] hover:scale-110 transition-all">
                          <Trash2 size={20} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Create User Modal */}
      {showCreateModal && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="bg-[var(--card-bg)] rounded-[var(--radius-lg)] p-8 max-w-md w-full shadow-2xl border border-[var(--border)] relative animate-in fade-in zoom-in duration-200">
            <button onClick={() => setShowCreateModal(false)} className="absolute top-4 left-4 text-[var(--text-light)] hover:text-[var(--accent)]"><X size={24} /></button>
            <h3 className="text-2xl font-bold text-[var(--primary)] mb-6 flex items-center gap-2"><UserPlus /> إنشاء حساب جديد</h3>
            
            <form onSubmit={handleCreateUser} className="space-y-4">
              <input type="text" placeholder="اسم المستخدم" value={newUsername} onChange={(e) => setNewUsername(e.target.value)} required className="w-full px-6 py-3 rounded-full border border-[var(--border)] bg-[var(--bg)] outline-none focus:border-[var(--primary)]" />
              <input type="email" placeholder="البريد الإلكتروني" value={newEmail} onChange={(e) => setNewEmail(e.target.value)} required className="w-full px-6 py-3 rounded-full border border-[var(--border)] bg-[var(--bg)] outline-none focus:border-[var(--primary)]" />
              <input type="password" placeholder="كلمة المرور المؤقتة" value={newPassword} onChange={(e) => setNewPassword(e.target.value)} required className="w-full px-6 py-3 rounded-full border border-[var(--border)] bg-[var(--bg)] outline-none focus:border-[var(--primary)]" />
              
              <div className="flex gap-4">
                <button type="button" onClick={() => setNewRole("user")} className={cn("flex-1 py-2 rounded-full border font-bold text-sm", newRole === "user" ? "bg-[var(--primary)] text-white" : "bg-[var(--bg)]")}>طالب</button>
                <button type="button" onClick={() => setNewRole("teacher")} className={cn("flex-1 py-2 rounded-full border font-bold text-sm", newRole === "teacher" ? "bg-[var(--primary)] text-white" : "bg-[var(--bg)]")}>معلم</button>
              </div>

              {newRole === "user" && (
                <div className="grid grid-cols-2 gap-4">
                  <select value={newGrade} onChange={(e) => setNewGrade(e.target.value)} className="px-4 py-2 rounded-full border bg-[var(--bg)]">
                    <option value="">الصف</option>
                    {[1,2,3,4,5,6].map(g => <option key={g} value={g.toString()}>{toIndianNumbers(g)}</option>)}
                  </select>
                  <select value={newSection} onChange={(e) => setNewSection(e.target.value)} className="px-4 py-2 rounded-full border bg-[var(--bg)]">
                    <option value="">الفصل</option>
                    {["أ", "ب", "ج", "د"].map(s => <option key={s} value={s}>{s}</option>)}
                  </select>
                </div>
              )}

              <button type="submit" disabled={createLoading} className="w-full py-4 bg-[var(--primary)] text-white rounded-full font-bold hover:shadow-lg transition-all disabled:opacity-50">
                {createLoading ? <Loader2 className="animate-spin mx-auto" /> : "إنشاء الحساب"}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
