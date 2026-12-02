import React, { useState } from 'react';
import { motion } from 'motion/react';
import { ArrowLeft, CheckCircle2, Lock, Mail, ShieldCheck, Smartphone } from 'lucide-react';
import { useApp } from '../../contexts/AppContext';
import { ROLE_LABELS } from '../../i18n/translations';
import { pageVariants } from '../../motion/variants';
import type { PrimaryRole } from '../../types/pma';

type AuthTab = 'login' | 'register' | 'invite' | 'forgot' | 'mfa';

export const AuthPortal: React.FC = () => {
  const { language, setLanguage, isRtl, setViewMode, switchDemoRole, signInWithEmail, users, addToast } = useApp();
  const [tab, setTab] = useState<AuthTab>('login');
  const [email, setEmail] = useState('admin@kaizen.example');
  const [password, setPassword] = useState('••••••••••••');
  const [mfaCode, setMfaCode] = useState('482910');
  const [regName, setRegName] = useState('');
  const [regEmail, setRegEmail] = useState('');
  const [regPhone, setRegPhone] = useState('');
  const [regSubmitted, setRegSubmitted] = useState(false);

  const handleLogin = (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.includes('@') || password.length < 4) {
      addToast('error', 'Enter a valid email and password.');
      return;
    }
    setTab('mfa');
  };

  const handleMfaVerify = (e: React.FormEvent) => {
    e.preventDefault();
    if (mfaCode.trim().length !== 6) {
      addToast('error', 'Enter the 6-digit verification code.');
      return;
    }
    const ok = signInWithEmail(email);
    if (!ok) {
      signInWithEmail(users[0].email);
    }
  };

  const handleRegister = (e: React.FormEvent) => {
    e.preventDefault();
    if (!regName.trim() || !regEmail.includes('@')) {
      addToast('error', 'Full name and valid email are required.');
      return;
    }
    setRegSubmitted(true);
    addToast(
      'info',
      'Standard applicant profile created. Privileged roles require Company Administrator authorisation.'
    );
  };

  const primaryRoles: PrimaryRole[] = [
    'company_admin',
    'property_agent',
    'owner',
    'tenant',
    'maintenance_provider',
  ];

  return (
    <motion.div
      variants={pageVariants}
      initial="initial"
      animate="animate"
      className="min-h-screen bg-[#F5F6F8] flex flex-col justify-between p-4 sm:p-8"
    >
      <div className="max-w-5xl w-full mx-auto flex items-center justify-between">
        <button
          type="button"
          onClick={() => setViewMode('landing')}
          className="inline-flex items-center gap-2 text-xs font-semibold text-[#142B49] hover:text-[#203B5C]"
        >
          <ArrowLeft className={`w-4 h-4 ${isRtl ? 'rotate-180' : ''}`} />
          <span>{language === 'ar' ? 'العودة إلى الرئيسية' : 'Back to Kaizen Home'}</span>
        </button>
        <button
          type="button"
          onClick={() => setLanguage(language === 'en' ? 'ar' : 'en')}
          className="px-3 py-1.5 text-xs font-medium bg-white border border-[#E5EAF0] rounded-lg"
        >
          {language === 'en' ? 'العربية' : 'English'}
        </button>
      </div>

      <div className="max-w-5xl w-full mx-auto my-8 grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Left Auth Card */}
        <div className="lg:col-span-7 bg-white border border-[#E5EAF0] rounded-2xl p-6 sm:p-8 shadow-sm">
          <div className="flex items-center justify-between mb-6">
            <div>
              <h1 className="text-2xl font-display font-bold text-[#17283F]">
                {language === 'ar' ? 'بوابة الدخول الآمن' : 'Enterprise Access Portal'}
              </h1>
              <p className="text-xs text-[#68778B] mt-1">
                Role-based access with session verification & company data isolation.
              </p>
            </div>
            <ShieldCheck className="w-6 h-6 text-[#142B49]" />
          </div>

          <div className="flex flex-wrap gap-1.5 p-1 bg-[#F5F6F8] rounded-xl mb-6">
            {(
              [
                ['login', 'Sign In'],
                ['register', 'Register'],
                ['invite', 'Accept Invite'],
                ['forgot', 'Reset Password'],
              ] as [AuthTab, string][]
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                onClick={() => setTab(id)}
                className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap ${
                  tab === id || (tab === 'mfa' && id === 'login')
                    ? 'bg-white text-[#142B49] shadow-sm'
                    : 'text-[#68778B] hover:text-[#17283F]'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          {tab === 'login' && (
            <form onSubmit={handleLogin} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-[#17283F] mb-1">Work Email</label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-[#68778B] absolute top-3 start-3.5" />
                  <input
                    type="email"
                    dir="ltr"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="w-full ps-10 pe-3.5 py-2.5 text-xs border border-[#E5EAF0] rounded-xl focus:outline-none focus:border-[#142B49]"
                    required
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium text-[#17283F] mb-1">Password</label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-[#68778B] absolute top-3 start-3.5" />
                  <input
                    type="password"
                    dir="ltr"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="w-full ps-10 pe-3.5 py-2.5 text-xs border border-[#E5EAF0] rounded-xl focus:outline-none focus:border-[#142B49]"
                    required
                  />
                </div>
              </div>
              <button
                type="submit"
                className="w-full py-2.5 text-xs font-semibold text-white bg-[#142B49] rounded-xl hover:bg-[#203B5C] transition-colors"
              >
                Continue to MFA Verification
              </button>
            </form>
          )}

          {tab === 'mfa' && (
            <form onSubmit={handleMfaVerify} className="space-y-4">
              <div className="p-4 bg-[#F5F6F8] rounded-xl text-xs text-[#17283F] flex items-start gap-3">
                <Smartphone className="w-4 h-4 text-[#142B49] shrink-0 mt-0.5" />
                <div>
                  <div className="font-semibold">Two-Factor Authentication (Demo)</div>
                  <p className="text-[#68778B] mt-0.5">
                    Enter the 6-digit verification code for <span dir="ltr" className="font-mono-data">{email}</span>.
                  </p>
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium text-[#17283F] mb-1">6-Digit OTP Code</label>
                <input
                  type="text"
                  dir="ltr"
                  maxLength={6}
                  value={mfaCode}
                  onChange={(e) => setMfaCode(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm font-mono-data tracking-widest border border-[#E5EAF0] rounded-xl focus:outline-none focus:border-[#142B49]"
                />
              </div>
              <div className="flex gap-3">
                <button
                  type="button"
                  onClick={() => setTab('login')}
                  className="px-4 py-2.5 text-xs font-semibold text-[#68778B] border border-[#E5EAF0] rounded-xl"
                >
                  Back
                </button>
                <button
                  type="submit"
                  className="flex-1 py-2.5 text-xs font-semibold text-white bg-[#142B49] rounded-xl hover:bg-[#203B5C]"
                >
                  Verify & Enter Workspace
                </button>
              </div>
            </form>
          )}

          {tab === 'register' && (
            <form onSubmit={handleRegister} className="space-y-4">
              {regSubmitted ? (
                <div className="p-5 bg-[#21966A]/10 border border-[#21966A]/30 rounded-xl space-y-2 text-xs">
                  <div className="flex items-center gap-2 font-semibold text-[#21966A]">
                    <CheckCircle2 className="w-4 h-4" />
                    <span>Onboarding Verification Pending</span>
                  </div>
                  <p className="text-[#17283F]">
                    Self-registration opens a limited Tenant Onboarding account only. Company Administrator,
                    Property Agent, Owner, and Maintenance Provider roles require authorised invitation & verification.
                  </p>
                </div>
              ) : (
                <>
                  <div className="p-3 bg-[#F5F6F8] border border-[#E5EAF0] rounded-xl text-xs text-[#68778B]">
                    Security rule: Self-registration never grants privileged company or owner roles. Role elevation requires administrator invitation.
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#17283F] mb-1">Full Name</label>
                    <input
                      type="text"
                      value={regName}
                      onChange={(e) => setRegName(e.target.value)}
                      required
                      className="w-full px-3.5 py-2.5 text-xs border border-[#E5EAF0] rounded-xl"
                    />
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-medium text-[#17283F] mb-1">Email</label>
                      <input
                        type="email"
                        dir="ltr"
                        value={regEmail}
                        onChange={(e) => setRegEmail(e.target.value)}
                        required
                        className="w-full px-3.5 py-2.5 text-xs border border-[#E5EAF0] rounded-xl"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-[#17283F] mb-1">Mobile (Qatar / UAE)</label>
                      <input
                        type="tel"
                        dir="ltr"
                        value={regPhone}
                        onChange={(e) => setRegPhone(e.target.value)}
                        placeholder="+974 5500 0000"
                        className="w-full px-3.5 py-2.5 text-xs border border-[#E5EAF0] rounded-xl"
                      />
                    </div>
                  </div>
                  <button
                    type="submit"
                    className="w-full py-2.5 text-xs font-semibold text-white bg-[#142B49] rounded-xl hover:bg-[#203B5C]"
                  >
                    Create Standard Account
                  </button>
                </>
              )}
            </form>
          )}

          {tab === 'invite' && (
            <div className="space-y-4 text-xs">
              <p className="text-[#68778B]">
                Enter the invitation token issued by your Company Administrator to activate your assigned role and property scope.
              </p>
              <input
                type="text"
                dir="ltr"
                defaultValue="INV-QAT-2026-8841"
                className="w-full px-3.5 py-2.5 font-mono-data border border-[#E5EAF0] rounded-xl"
              />
              <button
                type="button"
                onClick={() => {
                  addToast('success', 'Invitation verified. Redirecting to Property Agent workspace.');
                  switchDemoRole('property_agent');
                }}
                className="w-full py-2.5 font-semibold text-white bg-[#142B49] rounded-xl hover:bg-[#203B5C]"
              >
                Activate Invited Account
              </button>
            </div>
          )}

          {tab === 'forgot' && (
            <div className="space-y-4 text-xs">
              <p className="text-[#68778B]">
                Request a time-limited password reset link to your registered corporate or resident email.
              </p>
              <input
                type="email"
                dir="ltr"
                defaultValue={email}
                className="w-full px-3.5 py-2.5 border border-[#E5EAF0] rounded-xl"
              />
              <button
                type="button"
                onClick={() => addToast('info', 'Reset link flow triggered (demonstration mode).')}
                className="w-full py-2.5 font-semibold text-white bg-[#142B49] rounded-xl hover:bg-[#203B5C]"
              >
                Send Password Reset Link
              </button>
            </div>
          )}
        </div>

        {/* Right 5-Role Demonstration Switcher */}
        <div className="lg:col-span-5 bg-white border border-[#E5EAF0] rounded-2xl p-6 space-y-4">
          <div>
            <div className="text-xs font-semibold text-[#C5A46D]">Five Primary Roles</div>
            <h2 className="text-lg font-display font-bold text-[#17283F] mt-0.5">
              Authorised Role Evaluation
            </h2>
            <p className="text-xs text-[#68778B] mt-1 leading-relaxed">
              Test strict role isolation across all five primary accounts. Broker Directory is embedded inside Property Agent.
            </p>
          </div>

          <div className="space-y-2.5">
            {primaryRoles.map((role) => {
              const user = users.find((u) => u.role === role);
              return (
                <button
                  key={role}
                  type="button"
                  onClick={() => switchDemoRole(role)}
                  className="w-full text-start p-3.5 rounded-xl border border-[#E5EAF0] hover:border-[#142B49] hover:bg-[#F5F6F8]/60 transition-all group"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-[#142B49]">
                      {ROLE_LABELS[role][language]}
                    </span>
                    <span className="text-[11px] font-medium text-[#68778B] group-hover:text-[#142B49]">
                      Enter →
                    </span>
                  </div>
                  {user && (
                    <div className="text-[11px] text-[#68778B] mt-1 flex items-center justify-between gap-2">
                      <span className="truncate">{language === 'ar' ? user.nameAr : user.name}</span>
                      <span dir="ltr" className="font-mono-data truncate">{user.email}</span>
                    </div>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      <div className="max-w-5xl w-full mx-auto text-center text-[11px] text-[#68778B]">
        Kaizen Enterprise Security Architecture · Private Dashboards Non-Indexed · Demonstration Environment
      </div>
    </motion.div>
  );
};
