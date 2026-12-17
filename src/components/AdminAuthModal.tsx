import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  Eye,
  EyeOff,
  Info,
  KeyRound,
  Loader2,
  LogIn,
  LogOut,
  Mail,
  Pencil,
  Phone,
  Save,
  Settings,
  ShieldCheck,
  Trash2,
  User,
  UserCheck,
  UserPlus,
  X,
} from 'lucide-react';
import { useStore } from '../context/StoreContext';

type AuthSubMode = 'login' | 'register';

export const AdminAuthModal: React.FC = () => {
  const {
    isAdminAuthOpen,
    setIsAdminAuthOpen,
    authModalTab,
    setAuthModalTab,
    isAdminAuthenticated,
    adminUser,
    authenticatedUserProfile,
    authenticateAdminWithEmail,
    registerCustomerWithEmail,
    logoutAdmin,
    logoutCustomerAccount,
    updateOwnCustomerProfile,
    openAdminPanelAt,
    userProfile,
    isUserProfileSaved,
    saveUserProfile,
    clearUserProfile,
  } = useStore();

  // State profil cepat & profil pelanggan aktif
  const [userNameInput, setUserNameInput] = useState('');
  const [userWhatsappInput, setUserWhatsappInput] = useState('');
  const [userError, setUserError] = useState('');
  const [isSavingUser, setIsSavingUser] = useState(false);

  // State sub-mode Masuk vs Daftar Akun Kirana Art
  const [authSubMode, setAuthSubMode] = useState<AuthSubMode>('login');

  // Form Login Akun
  const [loginEmail, setLoginEmail] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [showLoginPassword, setShowLoginPassword] = useState(false);

  // Form Daftar Akun Pelanggan
  const [registerName, setRegisterName] = useState('');
  const [registerWhatsapp, setRegisterWhatsapp] = useState('');
  const [registerEmail, setRegisterEmail] = useState('');
  const [registerPassword, setRegisterPassword] = useState('');
  const [showRegisterPassword, setShowRegisterPassword] = useState(false);

  // Pesan status & loading auth
  const [authError, setAuthError] = useState('');
  const [authSuccessNotice, setAuthSuccessNotice] = useState('');
  const [customerNotice, setCustomerNotice] = useState('');
  const [isSubmittingAuth, setIsSubmittingAuth] = useState(false);

  useEffect(() => {
    if (!isAdminAuthOpen) {
      setLoginPassword('');
      setRegisterPassword('');
      setShowLoginPassword(false);
      setShowRegisterPassword(false);
      setAuthError('');
      setAuthSuccessNotice('');
      setCustomerNotice('');
      setUserError('');
      setIsSubmittingAuth(false);
      setIsSavingUser(false);
      setAuthSubMode('login');
      return;
    }

    if (authenticatedUserProfile) {
      setUserNameInput(authenticatedUserProfile.full_name || userProfile?.name || '');
      setUserWhatsappInput(authenticatedUserProfile.whatsapp || userProfile?.whatsapp || '');
    } else {
      setUserNameInput(userProfile?.name ?? '');
      setUserWhatsappInput(userProfile?.whatsapp ?? '');
    }
    setUserError('');
    setAuthError('');
    setAuthSuccessNotice('');

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setIsAdminAuthOpen(false);
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isAdminAuthOpen, userProfile, authenticatedUserProfile, setIsAdminAuthOpen]);

  if (!isAdminAuthOpen) return null;

  const isSignedInCustomer =
    Boolean(authenticatedUserProfile) &&
    authenticatedUserProfile?.role === 'pelanggan' &&
    !isAdminAuthenticated;

  const isManagerView = isAdminAuthenticated;
  const isAuthFormView = !isManagerView && !isSignedInCustomer && authModalTab === 'admin';

  const handleSaveUser = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedName = userNameInput.trim();
    const trimmedWa = userWhatsappInput.trim();

    if (!trimmedName) {
      setUserError('Mohon masukkan nama lengkap atau instansi Anda.');
      return;
    }

    if (trimmedWa) {
      const digitsOnly = trimmedWa.replace(/\D/g, '');
      if (digitsOnly.length < 8 || digitsOnly.length > 16) {
        setUserError('Nomor WhatsApp tidak valid (minimal 8 digit angka).');
        return;
      }
    }

    setUserError('');

    if (isSignedInCustomer && authenticatedUserProfile) {
      setIsSavingUser(true);
      try {
        const res = await updateOwnCustomerProfile(trimmedName, trimmedWa);
        if (!res.ok) {
          setUserError(res.message || 'Gagal memperbarui profil pelanggan.');
          return;
        }
        setCustomerNotice('');
        setIsAdminAuthOpen(false);
      } finally {
        setIsSavingUser(false);
      }
      return;
    }

    saveUserProfile({
      name: trimmedName,
      whatsapp: trimmedWa,
    });
    setIsAdminAuthOpen(false);
  };

  const handleClearUser = () => {
    clearUserProfile();
    setUserNameInput('');
    setUserWhatsappInput('');
    setUserError('');
  };

  const handleSubmitLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedEmail = loginEmail.trim();
    if (!trimmedEmail) {
      setAuthError('Masukkan alamat email akun.');
      return;
    }
    if (!loginPassword.trim()) {
      setAuthError('Masukkan kata sandi akun.');
      return;
    }

    setIsSubmittingAuth(true);
    setAuthError('');
    setAuthSuccessNotice('');
    setCustomerNotice('');

    try {
      const result = await authenticateAdminWithEmail(trimmedEmail, loginPassword);
      if (result.role === 'pelanggan') {
        setLoginPassword('');
        setCustomerNotice(
          result.message ||
            'Akun Anda terdaftar sebagai Pelanggan. Anda dapat memperbarui nama dan nomor WhatsApp langsung di bawah.'
        );
      } else if (!result.ok) {
        setAuthError(
          result.message || 'Gagal masuk. Periksa kembali email dan kata sandi Anda.'
        );
      } else {
        setLoginPassword('');
      }
    } catch (err: any) {
      setAuthError(err?.message || 'Terjadi gangguan saat memproses login. Silakan coba lagi.');
    } finally {
      setIsSubmittingAuth(false);
    }
  };

  const handleSubmitRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError('');
    setAuthSuccessNotice('');
    setIsSubmittingAuth(true);

    try {
      const res = await registerCustomerWithEmail({
        fullName: registerName,
        whatsapp: registerWhatsapp,
        email: registerEmail,
        password: registerPassword,
      });

      if (!res.ok) {
        setAuthError(res.message || 'Gagal mendaftarkan akun baru.');
        return;
      }

      setRegisterPassword('');
      if (res.requiresEmailConfirmation) {
        setAuthSuccessNotice(
          res.message ||
            'Pendaftaran berhasil! Silakan periksa inbox email Anda untuk konfirmasi sebelum masuk.'
        );
        setAuthSubMode('login');
        setLoginEmail(registerEmail.trim().toLowerCase());
      } else {
        setRegisterName('');
        setRegisterWhatsapp('');
        setRegisterEmail('');
      }
    } finally {
      setIsSubmittingAuth(false);
    }
  };

  const headerTitle = isManagerView
    ? 'Akun Pengelola Kirana Art'
    : isSignedInCustomer
      ? 'Profil Pelanggan'
      : isAuthFormView
        ? authSubMode === 'register'
          ? 'Daftar Akun Kirana Art'
          : 'Masuk Akun Kirana Art'
        : 'Pusat Akun & Profil Pemesan';

  const headerSubtitle = isManagerView
    ? adminUser?.role === 'superadmin'
      ? 'Akses Superadmin aktif'
      : 'Akses Admin pengelola aktif'
    : isSignedInCustomer
      ? authenticatedUserProfile?.email || 'Akun pelanggan terhubung ke Supabase'
      : isAuthFormView
        ? authSubMode === 'register'
          ? 'Buat akun pelanggan untuk sinkronisasi profil otomatis'
          : 'Masuk sebagai Pelanggan, Admin, atau Superadmin'
        : 'Masuk akun atau simpan data checkout cepat tanpa login';

  const managerDisplayName =
    authenticatedUserProfile?.full_name?.trim() ||
    adminUser?.fullName?.trim() ||
    'Pengelola Kirana Art';

  const managerEmail = adminUser?.email || authenticatedUserProfile?.email || '';
  const managerRoleLabel = adminUser?.role === 'superadmin' ? 'Superadmin' : 'Admin';

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-xs"
      onClick={() => setIsAdminAuthOpen(false)}
      role="dialog"
      aria-modal="true"
      aria-labelledby="account-auth-title"
    >
      <div
        className="w-full max-w-md max-h-[90dvh] flex flex-col rounded-2xl bg-[#111622] border border-white/15 shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header Modal */}
        <div className="px-5 pt-5 pb-4 border-b border-white/[0.08] flex items-start justify-between gap-3 bg-[#0D111A]">
          <div className="flex items-center gap-3 min-w-0">
            <div
              className={`w-10 h-10 rounded-xl border flex items-center justify-center shrink-0 ${
                isManagerView || isAuthFormView
                  ? 'bg-[#D4AF37]/15 border-[#D4AF37]/35 text-[#D4AF37]'
                  : 'bg-[#38BDF8]/15 border-[#38BDF8]/35 text-[#38BDF8]'
              }`}
            >
              {isManagerView ? (
                <ShieldCheck className="w-5 h-5" />
              ) : isAuthFormView ? (
                authSubMode === 'register' ? (
                  <UserPlus className="w-5 h-5" />
                ) : (
                  <LogIn className="w-5 h-5" />
                )
              ) : isSignedInCustomer || isUserProfileSaved ? (
                <UserCheck className="w-5 h-5" />
              ) : (
                <User className="w-5 h-5" />
              )}
            </div>

            <div className="min-w-0">
              <h2
                id="account-auth-title"
                className="font-display text-lg font-semibold text-slate-50 truncate"
              >
                {headerTitle}
              </h2>
              <p className="text-xs text-slate-400 truncate">{headerSubtitle}</p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setIsAdminAuthOpen(false)}
            aria-label="Tutup dialog akun"
            className="w-11 h-11 -mr-2 -mt-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/[0.06] flex items-center justify-center transition-colors shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body Konten */}
        <div className="flex-1 overflow-y-auto px-5 py-5">
          {isManagerView ? (
            /* ========================================================= */
            /* STATE 3: SUDAH LOGIN SEBAGAI ADMIN / SUPERADMIN           */
            /* ========================================================= */
            <div className="space-y-4">
              <div className="p-4 rounded-xl bg-[#D4AF37]/10 border border-[#D4AF37]/30 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <ShieldCheck className="w-4 h-4 text-[#D4AF37] shrink-0" />
                    <span className="text-sm font-semibold text-slate-100 truncate">
                      {managerDisplayName}
                    </span>
                  </div>
                  <span
                    className={`text-[11px] font-semibold uppercase tracking-wider shrink-0 ${
                      adminUser?.role === 'superadmin' ? 'text-[#EAB308]' : 'text-[#38BDF8]'
                    }`}
                  >
                    {managerRoleLabel}
                  </span>
                </div>

                {managerEmail && (
                  <p className="text-xs text-slate-200 font-mono truncate">{managerEmail}</p>
                )}

                {authenticatedUserProfile?.whatsapp && (
                  <p className="text-xs text-slate-300 tabular-nums">
                    WhatsApp: {authenticatedUserProfile.whatsapp}
                  </p>
                )}

                <p className="text-xs text-slate-300/90 leading-relaxed pt-1 border-t border-white/[0.08]">
                  {adminUser?.role === 'superadmin'
                    ? 'Anda masuk sebagai Superadmin dengan akses penuh katalog, banner, toko, serta manajemen akun pengguna.'
                    : 'Anda memiliki akses pengelola untuk katalog produk, banner acara & workshop, pesanan, serta pengaturan toko.'}
                </p>
              </div>

              <div className="space-y-2.5 pt-1">
                <button
                  type="button"
                  onClick={() => openAdminPanelAt('products-list')}
                  className="w-full h-11 rounded-xl bg-[#D4AF37] hover:bg-[#E5C158] text-[#0B0E14] text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors whitespace-nowrap"
                >
                  <Settings className="w-4 h-4 shrink-0" />
                  <span>Buka Portal Admin</span>
                </button>

                <button
                  type="button"
                  onClick={() => openAdminPanelAt('settings-profile')}
                  className="w-full h-11 rounded-xl bg-[#161E2E] hover:bg-[#1E2A40] border border-[#38BDF8]/35 text-xs sm:text-sm font-semibold text-[#38BDF8] inline-flex items-center justify-center gap-2 transition-colors whitespace-nowrap"
                >
                  <Pencil className="w-4 h-4 shrink-0" />
                  <span>Edit Profil Pengelola di Portal Admin</span>
                </button>

                <button
                  type="button"
                  onClick={async () => {
                    await logoutAdmin();
                    setIsAdminAuthOpen(false);
                  }}
                  className="w-full h-11 rounded-xl bg-[#182030] hover:bg-rose-500/15 border border-white/[0.08] hover:border-rose-500/35 text-xs font-semibold text-slate-300 hover:text-rose-300 inline-flex items-center justify-center gap-2 transition-colors whitespace-nowrap"
                >
                  <LogOut className="w-4 h-4 shrink-0" />
                  <span>Keluar Akun</span>
                </button>
              </div>
            </div>
          ) : isSignedInCustomer && authenticatedUserProfile ? (
            /* ========================================================= */
            /* STATE 2: SUDAH LOGIN SEBAGAI PELANGGAN                    */
            /* ========================================================= */
            <form onSubmit={handleSaveUser} className="space-y-4">
              <div className="p-4 rounded-xl bg-[#38BDF8]/10 border border-[#38BDF8]/30 space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <UserCheck className="w-4 h-4 text-[#38BDF8] shrink-0" />
                    <span className="text-xs font-semibold text-slate-100 truncate">
                      Akun Pelanggan Aktif
                    </span>
                  </div>
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-[#38BDF8] shrink-0">
                    Pelanggan
                  </span>
                </div>
                <p className="text-xs text-slate-200 font-mono truncate">
                  {authenticatedUserProfile.email}
                </p>
              </div>

              {customerNotice && (
                <div className="p-3 rounded-xl bg-[#0B0E14]/80 border border-[#38BDF8]/25 flex items-start gap-2.5 text-xs text-sky-200">
                  <Info className="w-4 h-4 text-[#38BDF8] shrink-0 mt-0.5" />
                  <p className="leading-relaxed">{customerNotice}</p>
                </div>
              )}

              <div>
                <label
                  htmlFor="user-profile-name"
                  className="block text-xs font-medium text-slate-300 mb-1.5"
                >
                  Nama Lengkap / Sanggar / Instansi <span className="text-rose-400">*</span>
                </label>
                <div className="relative">
                  <User className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    id="user-profile-name"
                    type="text"
                    value={userNameInput}
                    onChange={(e) => {
                      setUserNameInput(e.target.value);
                      if (userError) setUserError('');
                    }}
                    placeholder="Contoh: Ibu Rina / Sanggar Tari Cirebon"
                    disabled={isSavingUser}
                    className="w-full h-11 pl-10 pr-3.5 rounded-lg bg-[#0B0E14] border border-white/15 text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-[#38BDF8] disabled:opacity-50"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="user-profile-wa"
                  className="block text-xs font-medium text-slate-300 mb-1.5"
                >
                  Nomor WhatsApp Aktif
                </label>
                <div className="relative">
                  <Phone className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    id="user-profile-wa"
                    type="tel"
                    inputMode="tel"
                    value={userWhatsappInput}
                    onChange={(e) => {
                      setUserWhatsappInput(e.target.value);
                      if (userError) setUserError('');
                    }}
                    placeholder="Contoh: 081234567890"
                    disabled={isSavingUser}
                    className="w-full h-11 pl-10 pr-3.5 rounded-lg bg-[#0B0E14] border border-white/15 text-sm text-slate-100 placeholder:text-slate-500 tabular-nums focus:outline-none focus:border-[#38BDF8] disabled:opacity-50"
                  />
                </div>
              </div>

              <p className="text-[11px] text-slate-400 leading-relaxed">
                Perubahan nama dan nomor WhatsApp disimpan langsung ke akun Anda dan otomatis
                mengisi formulir checkout maupun Pesan Kustom.
              </p>

              {userError && (
                <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 flex items-start gap-2 text-xs text-rose-300">
                  <AlertCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
                  <p>{userError}</p>
                </div>
              )}

              <div className="space-y-2.5 pt-1">
                <button
                  type="submit"
                  disabled={isSavingUser}
                  className="w-full h-11 rounded-xl bg-[#38BDF8] hover:bg-[#60CEF9] text-[#0B0E14] text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors disabled:opacity-60 whitespace-nowrap"
                >
                  {isSavingUser ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin shrink-0" />
                      <span>Menyimpan...</span>
                    </>
                  ) : (
                    <>
                      <Save className="w-4 h-4 shrink-0" />
                      <span>Simpan Perubahan Profil</span>
                    </>
                  )}
                </button>

                <button
                  type="button"
                  onClick={async () => {
                    await logoutCustomerAccount();
                    setIsAdminAuthOpen(false);
                  }}
                  className="w-full h-11 rounded-xl bg-[#182030] hover:bg-rose-500/15 border border-white/[0.08] hover:border-rose-500/35 text-xs font-semibold text-slate-300 hover:text-rose-300 inline-flex items-center justify-center gap-2 transition-colors whitespace-nowrap"
                >
                  <LogOut className="w-4 h-4 shrink-0" />
                  <span>Keluar Akun</span>
                </button>
              </div>
            </form>
          ) : isAuthFormView ? (
            /* ========================================================= */
            /* STATE 1B: FORM MASUK / DAFTAR AKUN KIRANA ART             */
            /* ========================================================= */
            <div className="space-y-4">
              <div className="flex items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setAuthModalTab('user');
                    setAuthError('');
                    setAuthSuccessNotice('');
                  }}
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-300 hover:text-[#38BDF8] transition-colors whitespace-nowrap"
                >
                  <ArrowLeft className="w-3.5 h-3.5 shrink-0" />
                  <span>Kembali ke Profil Pemesan</span>
                </button>
              </div>

              <div
                role="tablist"
                aria-label="Mode masuk atau daftar akun"
                className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-[#0B0E14] border border-white/[0.08]"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={authSubMode === 'login'}
                  onClick={() => {
                    setAuthSubMode('login');
                    setAuthError('');
                  }}
                  className={`h-10 px-3 rounded-lg text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap ${
                    authSubMode === 'login'
                      ? 'bg-[#D4AF37]/15 text-[#D4AF37] border border-[#D4AF37]/35'
                      : 'text-slate-400 hover:text-slate-200 border border-transparent'
                  }`}
                >
                  <LogIn className="w-3.5 h-3.5 shrink-0" />
                  <span>Masuk Akun</span>
                </button>

                <button
                  type="button"
                  role="tab"
                  aria-selected={authSubMode === 'register'}
                  onClick={() => {
                    setAuthSubMode('register');
                    setAuthError('');
                    setAuthSuccessNotice('');
                  }}
                  className={`h-10 px-3 rounded-lg text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap ${
                    authSubMode === 'register'
                      ? 'bg-[#38BDF8]/15 text-[#38BDF8] border border-[#38BDF8]/35'
                      : 'text-slate-400 hover:text-slate-200 border border-transparent'
                  }`}
                >
                  <UserPlus className="w-3.5 h-3.5 shrink-0" />
                  <span>Daftar Pelanggan</span>
                </button>
              </div>

              {authSuccessNotice && (
                <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-400/30 flex items-start gap-2.5 text-xs text-emerald-200">
                  <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                  <p className="leading-relaxed">{authSuccessNotice}</p>
                </div>
              )}

              {authSubMode === 'login' ? (
                <form onSubmit={handleSubmitLogin} className="space-y-4">
                  <div>
                    <label
                      htmlFor="account-email-input"
                      className="block text-xs font-medium text-slate-300 mb-1.5"
                    >
                      Alamat Email
                    </label>
                    <div className="relative">
                      <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        id="account-email-input"
                        type="email"
                        autoFocus
                        autoComplete="username"
                        value={loginEmail}
                        onChange={(e) => {
                          setLoginEmail(e.target.value);
                          if (authError) setAuthError('');
                        }}
                        placeholder="email@kiranaart.id"
                        disabled={isSubmittingAuth}
                        className="w-full h-11 pl-10 pr-3.5 rounded-lg bg-[#0B0E14] border border-white/15 text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-[#D4AF37] disabled:opacity-50"
                      />
                    </div>
                  </div>

                  <div>
                    <label
                      htmlFor="account-password-input"
                      className="block text-xs font-medium text-slate-300 mb-1.5"
                    >
                      Kata Sandi
                    </label>
                    <div className="relative">
                      <KeyRound className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        id="account-password-input"
                        type={showLoginPassword ? 'text' : 'password'}
                        autoComplete="current-password"
                        value={loginPassword}
                        onChange={(e) => {
                          setLoginPassword(e.target.value);
                          if (authError) setAuthError('');
                        }}
                        placeholder="Masukkan kata sandi"
                        disabled={isSubmittingAuth}
                        className="w-full h-11 pl-10 pr-11 rounded-lg bg-[#0B0E14] border border-white/15 text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-[#D4AF37] disabled:opacity-50"
                      />
                      <button
                        type="button"
                        onClick={() => setShowLoginPassword((s) => !s)}
                        aria-label={
                          showLoginPassword ? 'Sembunyikan kata sandi' : 'Tampilkan kata sandi'
                        }
                        className="absolute right-2 top-1/2 -translate-y-1/2 w-9 h-9 flex items-center justify-center text-slate-400 hover:text-slate-200"
                      >
                        {showLoginPassword ? (
                          <EyeOff className="w-4 h-4" />
                        ) : (
                          <Eye className="w-4 h-4" />
                        )}
                      </button>
                    </div>
                  </div>

                  {authError && (
                    <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 flex items-start gap-2.5 text-xs text-rose-300">
                      <AlertCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
                      <p className="leading-relaxed">{authError}</p>
                    </div>
                  )}

                  <div className="flex items-center gap-2.5 pt-1">
                    <button
                      type="button"
                      onClick={() => setIsAdminAuthOpen(false)}
                      disabled={isSubmittingAuth}
                      className="flex-1 h-11 rounded-xl bg-[#182030] hover:bg-[#202B40] text-sm font-medium text-slate-200 transition-colors disabled:opacity-50 whitespace-nowrap"
                    >
                      Batal
                    </button>
                    <button
                      type="submit"
                      disabled={isSubmittingAuth}
                      className="flex-1 h-11 rounded-xl bg-[#D4AF37] hover:bg-[#E5C158] text-[#0B0E14] text-sm font-semibold transition-colors inline-flex items-center justify-center gap-2 disabled:opacity-60 whitespace-nowrap"
                    >
                      {isSubmittingAuth ? (
                        <>
                          <Loader2 className="w-4 h-4 animate-spin shrink-0" />
                          <span>Memverifikasi...</span>
                        </>
                      ) : (
                        <span>Masuk Akun</span>
                      )}
                    </button>
                  </div>
                </form>
              ) : (
                <form onSubmit={handleSubmitRegister} className="space-y-3.5">
                  <div>
                    <label
                      htmlFor="reg-fullname-input"
                      className="block text-xs font-medium text-slate-300 mb-1.5"
                    >
                      Nama Lengkap <span className="text-rose-400">*</span>
                    </label>
                    <div className="relative">
                      <User className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        id="reg-fullname-input"
                        type="text"
                        required
                        value={registerName}
                        onChange={(e) => {
                          setRegisterName(e.target.value);
                          if (authError) setAuthError('');
                        }}
                        placeholder="Nama lengkap atau sanggar"
                        disabled={isSubmittingAuth}
                        className="w-full h-11 pl-10 pr-3.5 rounded-lg bg-[#0B0E14] border border-white/15 text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-[#38BDF8] disabled:opacity-50"
                      />
                    </div>
                  </div>

                  <div>
                    <label
                      htmlFor="reg-wa-input"
                      className="block text-xs font-medium text-slate-300 mb-1.5"
                    >
                      Nomor WhatsApp Aktif
                    </label>
                    <div className="relative">
                      <Phone className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        id="reg-wa-input"
                        type="tel"
                        inputMode="tel"
                        value={registerWhatsapp}
                        onChange={(e) => {
                          setRegisterWhatsapp(e.target.value);
                          if (authError) setAuthError('');
                        }}
                        placeholder="Contoh: 081234567890"
                        disabled={isSubmittingAuth}
                        className="w-full h-11 pl-10 pr-3.5 rounded-lg bg-[#0B0E14] border border-white/15 text-sm text-slate-100 placeholder:text-slate-500 tabular-nums focus:outline-none focus:border-[#38BDF8] disabled:opacity-50"
                      />
                    </div>
                  </div>

                  <div>
                    <label
                      htmlFor="reg-email-input"
                      className="block text-xs font-medium text-slate-300 mb-1.5"
                    >
                      Alamat Email <span className="text-rose-400">*</span>
                    </label>
                    <div className="relative">
                      <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        id="reg-email-input"
                        type="email"
                        required
                        autoComplete="email"
                        value={registerEmail}
                        onChange={(e) => {
                          setRegisterEmail(e.target.value);
                          if (authError) setAuthError('');
                        }}
                        placeholder="nama@email.com"
                        disabled={isSubmittingAuth}
                        className="w-full h-11 pl-10 pr-3.5 rounded-lg bg-[#0B0E14] border border-white/15 text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-[#38BDF8] disabled:opacity-50"
                      />
                    </div>
                  </div>

                  <div>
                    <label
                      htmlFor="reg-password-input"
                      className="block text-xs font-medium text-slate-300 mb-1.5"
                    >
                      Kata Sandi (Min. 6 Karakter) <span className="text-rose-400">*</span>
                    </label>
                    <div className="relative">
                      <KeyRound className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        id="reg-password-input"
                        type={showRegisterPassword ? 'text' : 'password'}
                        required
                        minLength={6}
                        autoComplete="new-password"
                        value={registerPassword}
                        onChange={(e) => {
                          setRegisterPassword(e.target.value);
                          if (authError) setAuthError('');
                        }}
                        placeholder="Buat kata sandi"
                        disabled={isSubmittingAuth}
                        className="w-full h-11 pl-10 pr-11 rounded-lg bg-[#0B0E14] border border-white/15 text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-[#38BDF8] disabled:opacity-50"
                      />
                      <button
                        type="button"
                        onClick={() => setShowRegisterPassword((s) => !s)}
                        aria-label={
                          showRegisterPassword ? 'Sembunyikan kata sandi' : 'Tampilkan kata sandi'
                        }
                        className="absolute right-2 top-1/2 -translate-y-1/2 w-9 h-9 flex items-center justify-center text-slate-400 hover:text-slate-200"
                      >
                        {showRegisterPassword ? (
                          <EyeOff className="w-4 h-4" />
                        ) : (
                          <Eye className="w-4 h-4" />
                        )}
                      </button>
                    </div>
                  </div>

                  {authError && (
                    <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 flex items-start gap-2.5 text-xs text-rose-300">
                      <AlertCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
                      <p className="leading-relaxed">{authError}</p>
                    </div>
                  )}

                  <button
                    type="submit"
                    disabled={isSubmittingAuth}
                    className="w-full h-11 rounded-xl bg-[#38BDF8] hover:bg-[#60CEF9] text-[#0B0E14] text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors disabled:opacity-60 whitespace-nowrap"
                  >
                    {isSubmittingAuth ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin shrink-0" />
                        <span>Mendaftarkan...</span>
                      </>
                    ) : (
                      <>
                        <UserPlus className="w-4 h-4 shrink-0" />
                        <span>Daftar Akun Pelanggan</span>
                      </>
                    )}
                  </button>
                </form>
              )}
            </div>
          ) : (
            /* ========================================================= */
            /* STATE 1A: BELUM LOGIN — TOMBOL MASUK/DAFTAR + FORM CEPAT  */
            /* ========================================================= */
            <div className="space-y-5">
              {/* Kartu CTA Masuk / Daftar Akun Kirana Art */}
              <div className="p-4 rounded-xl bg-[#0D131F] border border-[#D4AF37]/30 space-y-3">
                <div className="space-y-1">
                  <p className="text-xs font-semibold text-slate-100">
                    Akun Terdaftar Kirana Art
                  </p>
                  <p className="text-xs text-slate-400 leading-relaxed">
                    Masuk sebagai pelanggan untuk menyinkronkan profil lintas perangkat, atau masuk
                    ke portal pengelola.
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    setAuthSubMode('login');
                    setAuthModalTab('admin');
                    setUserError('');
                  }}
                  className="w-full h-11 rounded-xl bg-[#D4AF37] hover:bg-[#E5C158] text-[#0B0E14] text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors whitespace-nowrap"
                >
                  <LogIn className="w-4 h-4 shrink-0" />
                  <span>Masuk / Daftar Akun Kirana Art</span>
                </button>
              </div>

              <div className="border-t border-white/[0.08] pt-4 space-y-3.5">
                <div>
                  <h3 className="text-sm font-semibold text-slate-100">
                    Profil Pemesan Cepat
                  </h3>
                  <p className="text-xs text-slate-400 mt-0.5 leading-relaxed">
                    Simpan nama dan nomor WhatsApp aktif untuk mengisi formulir checkout tanpa perlu
                    login.
                  </p>
                </div>

                {isUserProfileSaved && userProfile && (
                  <div className="p-3 rounded-xl bg-[#38BDF8]/10 border border-[#38BDF8]/30 flex items-start gap-2.5">
                    <CheckCircle2 className="w-4 h-4 text-[#38BDF8] shrink-0 mt-0.5" />
                    <div className="min-w-0 text-xs">
                      <p className="font-semibold text-slate-100">Data Pemesan Tersimpan</p>
                      <p className="text-slate-300 mt-0.5 truncate">
                        {userProfile.name}
                        {userProfile.whatsapp ? ` · ${userProfile.whatsapp}` : ''}
                      </p>
                    </div>
                  </div>
                )}

                <form onSubmit={handleSaveUser} className="space-y-3.5">
                  <div>
                    <label
                      htmlFor="user-profile-name"
                      className="block text-xs font-medium text-slate-300 mb-1.5"
                    >
                      Nama Lengkap / Instansi <span className="text-rose-400">*</span>
                    </label>
                    <div className="relative">
                      <User className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        id="user-profile-name"
                        type="text"
                        value={userNameInput}
                        onChange={(e) => {
                          setUserNameInput(e.target.value);
                          if (userError) setUserError('');
                        }}
                        placeholder="Contoh: Ibu Rina / Sanggar Tari Cirebon"
                        className="w-full h-11 pl-10 pr-3.5 rounded-lg bg-[#0B0E14] border border-white/15 text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-[#38BDF8]"
                      />
                    </div>
                  </div>

                  <div>
                    <label
                      htmlFor="user-profile-wa"
                      className="block text-xs font-medium text-slate-300 mb-1.5"
                    >
                      Nomor WhatsApp Aktif
                    </label>
                    <div className="relative">
                      <Phone className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        id="user-profile-wa"
                        type="tel"
                        inputMode="tel"
                        value={userWhatsappInput}
                        onChange={(e) => {
                          setUserWhatsappInput(e.target.value);
                          if (userError) setUserError('');
                        }}
                        placeholder="Contoh: 081234567890"
                        className="w-full h-11 pl-10 pr-3.5 rounded-lg bg-[#0B0E14] border border-white/15 text-sm text-slate-100 placeholder:text-slate-500 tabular-nums focus:outline-none focus:border-[#38BDF8]"
                      />
                    </div>
                  </div>

                  {userError && (
                    <p className="text-xs font-medium text-rose-400 bg-rose-500/10 border border-rose-500/30 rounded-lg px-3 py-2">
                      {userError}
                    </p>
                  )}

                  <div className="space-y-2 pt-1">
                    <button
                      type="submit"
                      className="w-full h-11 rounded-xl bg-[#38BDF8] hover:bg-[#60CEF9] text-[#0B0E14] text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors whitespace-nowrap"
                    >
                      <Save className="w-4 h-4 shrink-0" />
                      <span>
                        {isUserProfileSaved ? 'Perbarui Profil Pemesan' : 'Simpan Profil Pemesan'}
                      </span>
                    </button>

                    {isUserProfileSaved && (
                      <button
                        type="button"
                        onClick={handleClearUser}
                        className="w-full h-10 rounded-xl bg-[#182030] hover:bg-rose-500/15 border border-white/[0.08] hover:border-rose-500/35 text-xs font-medium text-slate-300 hover:text-rose-300 inline-flex items-center justify-center gap-2 transition-colors whitespace-nowrap"
                      >
                        <Trash2 className="w-3.5 h-3.5 shrink-0" />
                        <span>Hapus Data Pemesan Tersimpan</span>
                      </button>
                    )}
                  </div>
                </form>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
