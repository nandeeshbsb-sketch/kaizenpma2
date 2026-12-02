import React, { useEffect, useState } from 'react';
import { motion } from 'motion/react';
import {
  ArrowLeft,
  ArrowRight,
  Building2,
  CalendarClock,
  CheckCircle2,
  Clock,
  Globe,
  Mail,
  MapPin,
  Phone,
  ShieldCheck,
} from 'lucide-react';
import { useApp } from '../../contexts/AppContext';
import { IMG_DOHA_SKYLINE, IMG_DUBAI_SKYLINE } from '../../data/mockDatabase';
import { pageVariants } from '../../motion/variants';

interface ContactReceipt {
  referenceId: string;
  submittedAt: string;
  name: string;
  email: string;
  interest: string;
  market: string;
}

export const ContactPage: React.FC = () => {
  const { language, setLanguage, isRtl, setViewMode, contactInterest, switchDemoRole, addToast } = useApp();

  const [name, setName] = useState('');
  const [company, setCompany] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [market, setMarket] = useState('Qatar');
  const [interest, setInterest] = useState(contactInterest || 'Enterprise Demo');
  const [portfolioSize, setPortfolioSize] = useState('51–250 Units');
  const [preferredWindow, setPreferredWindow] = useState('Morning (09:00–12:00 AST)');
  const [message, setMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [receipt, setReceipt] = useState<ContactReceipt | null>(null);

  useEffect(() => {
    if (contactInterest) {
      setInterest(contactInterest);
    }
  }, [contactInterest]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !email.includes('@')) {
      addToast(
        'error',
        language === 'ar'
          ? 'يرجى إدخال الاسم الكامل وبريد العمل الإلكتروني الصحيح.'
          : 'Please enter your full name and a valid work email address.'
      );
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch('/api/contact', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name,
          company,
          email,
          phone,
          market,
          interest,
          portfolioSize,
          preferredWindow,
          message,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        addToast('error', data?.error ?? 'Unable to submit demo request.');
        return;
      }

      setReceipt({
        referenceId: data.referenceId ?? 'KZN-DEMO-1001',
        submittedAt: data.submittedAt ?? new Date().toISOString(),
        name: name.trim(),
        email: email.trim(),
        interest,
        market,
      });
      addToast(
        'success',
        language === 'ar'
          ? 'تم تسجيل طلب العرض التوضيحي بنجاح.'
          : 'Demo request submitted. Our GCC onboarding team will follow up shortly.'
      );
    } catch {
      addToast('error', 'Network error submitting demo request. Please retry.');
    } finally {
      setSubmitting(false);
    }
  };

  const resetForm = () => {
    setReceipt(null);
    setMessage('');
  };

  return (
    <motion.div
      variants={pageVariants}
      initial="initial"
      animate="animate"
      className="min-h-screen bg-[#F5F6F8] text-[#17283F] flex flex-col justify-between"
    >
      {/* Top Navigation */}
      <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-md border-b border-[#E5EAF0]">
        <div className="max-w-[1320px] mx-auto px-6 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <button
              type="button"
              onClick={() => setViewMode('landing')}
              className="inline-flex items-center gap-2 text-xs font-semibold text-[#142B49] hover:text-[#203B5C] whitespace-nowrap shrink-0"
            >
              <ArrowLeft className={`w-4 h-4 ${isRtl ? 'rotate-180' : ''}`} />
              <span>{language === 'ar' ? 'العودة إلى الرئيسية' : 'Back to Kaizen'}</span>
            </button>
            <span className="text-[#E5EAF0] hidden sm:inline">|</span>
            <span className="text-sm font-display font-bold text-[#142B49] hidden sm:inline">
              {language === 'ar' ? 'تواصل وطلب عرض توضيحي' : 'Contact & Demo Scheduling'}
            </span>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => setLanguage(language === 'en' ? 'ar' : 'en')}
              className="px-3 py-1.5 text-xs font-medium text-[#17283F] bg-white border border-[#E5EAF0] rounded-lg hover:bg-[#F5F6F8] transition-colors whitespace-nowrap shrink-0 inline-flex items-center gap-1.5"
            >
              <Globe className="w-3.5 h-3.5 text-[#68778B]" />
              <span>{language === 'en' ? 'العربية' : 'EN'}</span>
            </button>
            <button
              type="button"
              onClick={() => setViewMode('auth')}
              className="px-4 py-2 text-xs font-semibold text-white bg-[#142B49] rounded-lg hover:bg-[#203B5C] transition-colors whitespace-nowrap shrink-0"
            >
              {language === 'ar' ? 'دخول المنصة' : 'Login'}
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="max-w-[1320px] w-full mx-auto px-6 py-12 lg:py-16 grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
        {/* Left Column: Direct Channels, Regional Offices & Walkthrough Process */}
        <div className="lg:col-span-5 space-y-6">
          <div>
            <p className="text-xs font-semibold text-[#C5A46D] mb-2">
              {language === 'ar' ? 'فريق كايزن للمؤسسات' : 'Kaizen Enterprise Advisory'}
            </p>
            <h1 className="text-3xl sm:text-4xl font-display font-bold text-[#17283F] tracking-tight text-balance">
              {language === 'ar'
                ? 'احجز عرضاً توضيحياً مخصصاً لمحفظتك العقارية'
                : 'Schedule a Tailored Walkthrough for Your Portfolio'}
            </h1>
            <p className="text-sm text-[#68778B] mt-3 leading-relaxed">
              {language === 'ar'
                ? 'تواصل مع مختصي العمليات العقارية في الدوحة ودبي لمراجعة هيكل الأدوار الخمسة، وفصل العملات (QAR و AED)، والربط مع منظومتك المالية.'
                : 'Connect directly with our Doha and Dubai real estate operations specialists to review five-role access control, QAR/AED ledger isolation, and deployment options.'}
            </p>
          </div>

          {/* Regional Offices */}
          <div className="bg-white border border-[#E5EAF0] rounded-2xl p-6 space-y-5">
            <h2 className="text-sm font-display font-bold text-[#17283F]">
              {language === 'ar' ? 'المكاتب الإقليمية وقنوات التواصل' : 'Regional Offices & Direct Channels'}
            </h2>

            <div className="space-y-4 text-xs">
              <div className="flex items-start gap-3">
                <img
                  src={IMG_DOHA_SKYLINE}
                  alt="Doha West Bay headquarters"
                  referrerPolicy="no-referrer"
                  className="w-16 h-14 rounded-xl object-cover shrink-0 border border-[#E5EAF0]"
                />
                <div className="min-w-0">
                  <div className="font-semibold text-[#17283F] flex items-center gap-1.5">
                    <MapPin className="w-3.5 h-3.5 text-[#142B49] shrink-0" />
                    <span>Doha Headquarters · Qatar</span>
                  </div>
                  <div className="text-[#68778B] mt-0.5">
                    Al Corniche Diplomatic Tower, Floor 18, West Bay, Doha
                  </div>
                  <div dir="ltr" className="text-[#142B49] font-mono-data mt-1 flex items-center gap-1.5">
                    <Phone className="w-3 h-3 text-[#C5A46D]" />
                    <span>+974 4400 8120</span>
                  </div>
                </div>
              </div>

              <div className="flex items-start gap-3 pt-3 border-t border-[#E5EAF0]">
                <img
                  src={IMG_DUBAI_SKYLINE}
                  alt="Dubai DIFC regional office"
                  referrerPolicy="no-referrer"
                  className="w-16 h-14 rounded-xl object-cover shrink-0 border border-[#E5EAF0]"
                />
                <div className="min-w-0">
                  <div className="font-semibold text-[#17283F] flex items-center gap-1.5">
                    <Building2 className="w-3.5 h-3.5 text-[#142B49] shrink-0" />
                    <span>Dubai Regional Office · UAE</span>
                  </div>
                  <div className="text-[#68778B] mt-0.5">
                    Gate Village Building 04, Level 5, DIFC, Dubai
                  </div>
                  <div dir="ltr" className="text-[#142B49] font-mono-data mt-1 flex items-center gap-1.5">
                    <Phone className="w-3 h-3 text-[#C5A46D]" />
                    <span>+971 4 510 9240</span>
                  </div>
                </div>
              </div>

              <div className="flex items-start gap-3 pt-3 border-t border-[#E5EAF0]">
                <div className="w-8 h-8 rounded-lg bg-[#F5F6F8] text-[#142B49] flex items-center justify-center shrink-0">
                  <Mail className="w-4 h-4" />
                </div>
                <div>
                  <div className="font-semibold text-[#17283F]">Enterprise Desk & Support</div>
                  <div dir="ltr" className="text-[#142B49] font-mono-data mt-0.5">
                    enterprise@kaizen-pma.example
                  </div>
                  <div className="text-[#68778B] mt-1 flex items-center gap-1.5">
                    <Clock className="w-3 h-3 text-[#C5A46D]" />
                    <span>Sun – Thu · 08:30 – 18:00 AST / GST</span>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Walkthrough Timeline & Instant Live Sandbox CTA */}
          <div className="bg-[#142B49] text-white rounded-2xl p-6 space-y-4">
            <div className="flex items-center gap-2 text-xs font-semibold text-[#C5A46D]">
              <ShieldCheck className="w-4 h-4" />
              <span>{language === 'ar' ? 'ماذا تتوقع في الجلسة؟' : 'What Happens Next'}</span>
            </div>
            <ol className="space-y-2.5 text-xs text-white/85">
              <li className="flex items-start gap-2.5">
                <span className="font-mono-data text-[#C5A46D] font-bold">01</span>
                <span>15-minute portfolio discovery across your properties, owners, and vendor workflows.</span>
              </li>
              <li className="flex items-start gap-2.5">
                <span className="font-mono-data text-[#C5A46D] font-bold">02</span>
                <span>Live 5-role walkthrough covering QAR/AED reconciliation, leasing steps, and Google Maps Explorer.</span>
              </li>
              <li className="flex items-start gap-2.5">
                <span className="font-mono-data text-[#C5A46D] font-bold">03</span>
                <span>Deployment and data onboarding blueprint tailored for your Doha or Dubai team.</span>
              </li>
            </ol>

            <div className="pt-2 border-t border-white/15 flex flex-wrap items-center justify-between gap-3">
              <span className="text-[11px] text-white/75">Want to inspect immediately?</span>
              <button
                type="button"
                onClick={() => switchDemoRole('company_admin')}
                className="px-4 py-2 text-xs font-semibold text-[#142B49] bg-white rounded-xl hover:bg-[#F5F6F8] inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
              >
                <span>Launch Interactive Demo</span>
                <ArrowRight className={`w-3.5 h-3.5 ${isRtl ? 'rotate-180' : ''}`} />
              </button>
            </div>
          </div>
        </div>

        {/* Right Column: Interactive Demo & Contact Form */}
        <div className="lg:col-span-7 bg-white border border-[#E5EAF0] rounded-2xl p-6 sm:p-8 shadow-sm">
          {receipt ? (
            <div className="py-6 space-y-6">
              <div className="w-12 h-12 rounded-2xl bg-[#21966A]/10 text-[#21966A] flex items-center justify-center">
                <CheckCircle2 className="w-6 h-6" />
              </div>

              <div>
                <div className="text-xs font-mono-data font-semibold text-[#21966A]">
                  Reference · {receipt.referenceId}
                </div>
                <h2 className="text-2xl font-display font-bold text-[#17283F] mt-1">
                  {language === 'ar' ? 'تم استلام طلب العرض التوضيحي' : 'Demo Request Confirmed'}
                </h2>
                <p className="text-xs text-[#68778B] mt-2 leading-relaxed">
                  Thank you, <span className="font-semibold text-[#17283F]">{receipt.name}</span>. Your walkthrough request for{' '}
                  <span className="font-semibold text-[#17283F]">{receipt.interest}</span> ({receipt.market}) has been logged for{' '}
                  <span dir="ltr" className="font-mono-data text-[#142B49]">{receipt.email}</span>.
                </p>
              </div>

              <div className="p-4 bg-[#F5F6F8] border border-[#E5EAF0] rounded-xl grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
                <div>
                  <div className="text-[#68778B]">Interest</div>
                  <div className="font-semibold text-[#17283F] mt-0.5">{receipt.interest}</div>
                </div>
                <div>
                  <div className="text-[#68778B]">Market</div>
                  <div className="font-semibold text-[#17283F] mt-0.5">{receipt.market}</div>
                </div>
                <div>
                  <div className="text-[#68778B]">Submitted</div>
                  <div className="font-semibold text-[#17283F] mt-0.5 tabular-nums">
                    {new Date(receipt.submittedAt).toLocaleDateString()}
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => switchDemoRole('company_admin')}
                  className="px-5 py-2.5 text-xs font-semibold text-white bg-[#142B49] rounded-xl hover:bg-[#203B5C] inline-flex items-center gap-2 whitespace-nowrap shrink-0"
                >
                  <span>Explore Interactive Workspace Now</span>
                  <ArrowRight className={`w-4 h-4 ${isRtl ? 'rotate-180' : ''}`} />
                </button>
                <button
                  type="button"
                  onClick={resetForm}
                  className="px-4 py-2.5 text-xs font-semibold text-[#142B49] border border-[#E5EAF0] rounded-xl hover:bg-[#F5F6F8] whitespace-nowrap shrink-0"
                >
                  Submit Another Request
                </button>
              </div>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-5">
              <div className="flex items-start justify-between gap-4 pb-4 border-b border-[#E5EAF0]">
                <div>
                  <h2 className="text-xl font-display font-bold text-[#17283F]">
                    {language === 'ar' ? 'نموذج طلب العرض التوضيحي والتواصل' : 'Request a Demo & Contact Form'}
                  </h2>
                  <p className="text-xs text-[#68778B] mt-1">
                    Tell us about your portfolio structure so we can configure a focused session.
                  </p>
                </div>
                <CalendarClock className="w-5 h-5 text-[#C5A46D] shrink-0" />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-[#17283F] mb-1.5">Full Name *</label>
                  <input
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="e.g. Khalid Al-Suwaidi"
                    className="w-full px-3.5 py-2.5 text-xs bg-[#F5F6F8]/60 border border-[#E5EAF0] rounded-xl focus:outline-none focus:bg-white focus:border-[#142B49]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#17283F] mb-1.5">Company / Holdings</label>
                  <input
                    type="text"
                    value={company}
                    onChange={(e) => setCompany(e.target.value)}
                    placeholder="e.g. Lusail Heritage Holdings"
                    className="w-full px-3.5 py-2.5 text-xs bg-[#F5F6F8]/60 border border-[#E5EAF0] rounded-xl focus:outline-none focus:bg-white focus:border-[#142B49]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-[#17283F] mb-1.5">Work Email *</label>
                  <input
                    type="email"
                    dir="ltr"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="name@company.example"
                    className="w-full px-3.5 py-2.5 text-xs bg-[#F5F6F8]/60 border border-[#E5EAF0] rounded-xl focus:outline-none focus:bg-white focus:border-[#142B49]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#17283F] mb-1.5">Phone / WhatsApp</label>
                  <input
                    type="tel"
                    dir="ltr"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="+974 5500 0000 / +971 50 000 0000"
                    className="w-full px-3.5 py-2.5 text-xs bg-[#F5F6F8]/60 border border-[#E5EAF0] rounded-xl focus:outline-none focus:bg-white focus:border-[#142B49]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-[#17283F] mb-1.5">Walkthrough Topic / Tier</label>
                  <select
                    value={interest}
                    onChange={(e) => setInterest(e.target.value)}
                    className="w-full px-3.5 py-2.5 text-xs bg-[#F5F6F8]/60 border border-[#E5EAF0] rounded-xl focus:outline-none focus:bg-white focus:border-[#142B49]"
                  >
                    <option value="Enterprise Demo">Enterprise Platform Demo</option>
                    <option value="Core Operations">Core Operations Tier (Up to 150 Units)</option>
                    <option value="Enterprise GCC">Enterprise GCC Tier (Up to 1,000 Units)</option>
                    <option value="Private Deployment">Private Institutional Deployment</option>
                    <option value="General Inquiry">General Contact & Partnership</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#17283F] mb-1.5">Primary Market</label>
                  <select
                    value={market}
                    onChange={(e) => setMarket(e.target.value)}
                    className="w-full px-3.5 py-2.5 text-xs bg-[#F5F6F8]/60 border border-[#E5EAF0] rounded-xl focus:outline-none focus:bg-white focus:border-[#142B49]"
                  >
                    <option value="Qatar">Qatar (Doha / Lusail / Al Wakrah)</option>
                    <option value="UAE">UAE (Dubai / Abu Dhabi)</option>
                    <option value="Both Qatar & UAE">Both Qatar & UAE (Dual Ledger)</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-[#17283F] mb-1.5">Managed Portfolio Scale</label>
                  <select
                    value={portfolioSize}
                    onChange={(e) => setPortfolioSize(e.target.value)}
                    className="w-full px-3.5 py-2.5 text-xs bg-[#F5F6F8]/60 border border-[#E5EAF0] rounded-xl focus:outline-none focus:bg-white focus:border-[#142B49]"
                  >
                    <option value="1–50 Units">1–50 Units</option>
                    <option value="51–250 Units">51–250 Units</option>
                    <option value="251–1,000 Units">251–1,000 Units</option>
                    <option value="1,000+ Units">1,000+ Units (Multi-Branch)</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#17283F] mb-1.5">Preferred Time Window</label>
                  <select
                    value={preferredWindow}
                    onChange={(e) => setPreferredWindow(e.target.value)}
                    className="w-full px-3.5 py-2.5 text-xs bg-[#F5F6F8]/60 border border-[#E5EAF0] rounded-xl focus:outline-none focus:bg-white focus:border-[#142B49]"
                  >
                    <option value="Morning (09:00–12:00 AST)">Morning (09:00–12:00 AST/GST)</option>
                    <option value="Afternoon (13:00–17:00 AST)">Afternoon (13:00–17:00 AST/GST)</option>
                    <option value="Flexible / Asynchronous Deck">Flexible / Send Architecture Brief First</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-[#17283F] mb-1.5">Portfolio Notes & Key Workflows</label>
                <textarea
                  rows={4}
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  placeholder="Share property count, current ERP/accounting tools, or priority modules (Leasing, Maintenance Vendor Approvals, Condition Passport, QAR/AED Statements)..."
                  className="w-full px-3.5 py-2.5 text-xs bg-[#F5F6F8]/60 border border-[#E5EAF0] rounded-xl focus:outline-none focus:bg-white focus:border-[#142B49]"
                />
              </div>

              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pt-2">
                <span className="text-[11px] text-[#68778B]">
                  Response SLA: Within 1 business day (Sun–Thu).
                </span>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-6 py-3 text-xs font-semibold text-white bg-[#142B49] rounded-xl hover:bg-[#203B5C] disabled:opacity-60 transition-colors whitespace-nowrap shrink-0"
                >
                  {submitting ? 'Submitting Request...' : 'Submit Demo & Contact Request'}
                </button>
              </div>
            </form>
          )}
        </div>
      </main>

      <footer className="bg-white border-t border-[#E5EAF0] py-6 px-6">
        <div className="max-w-[1320px] mx-auto flex flex-col sm:flex-row items-center justify-between gap-4 text-[11px] text-[#68778B]">
          <span>Kaizen Enterprise Real Estate Operations · Qatar & UAE</span>
          <div className="flex items-center gap-4">
            <button type="button" onClick={() => setViewMode('landing')} className="hover:text-[#142B49]">
              Home
            </button>
            <button type="button" onClick={() => setViewMode('auth')} className="hover:text-[#142B49]">
              Sign In
            </button>
          </div>
        </div>
      </footer>
    </motion.div>
  );
};
