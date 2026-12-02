import React, { useRef, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion, useScroll, useTransform } from 'motion/react';
import {
  ArrowRight,
  Building2,
  Check,
  ChevronDown,
  Globe,
  KeyRound,
  Layers,
  MapPin,
  ShieldCheck,
  Sparkles,
  Wrench,
} from 'lucide-react';
import { useApp } from '../../contexts/AppContext';
import {
  IMG_DOHA_SKYLINE,
  IMG_DUBAI_SKYLINE,
  IMG_LUXURY_INTERIOR,
  IMG_MARINA_HEIGHTS,
  IMG_WEST_BAY,
} from '../../data/mockDatabase';
import { APPLE_EASE } from '../../motion/variants';
import type { PrimaryRole } from '../../types/pma';

export const LandingPage: React.FC = () => {
  const { language, setLanguage, isRtl, setViewMode, openContactPage, switchDemoRole, addToast, properties } = useApp();
  const shouldReduceMotion = useReducedMotion();
  const heroRef = useRef<HTMLDivElement | null>(null);
  const { scrollYProgress } = useScroll({
    target: heroRef,
    offset: ['start start', 'end start'],
  });

  const skylineY = useTransform(scrollYProgress, [0, 1], ['0%', shouldReduceMotion ? '0%' : '18%']);
  const skylineScale = useTransform(scrollYProgress, [0, 1], [1.02, shouldReduceMotion ? 1.02 : 1.1]);
  const cardsY = useTransform(scrollYProgress, [0, 1], ['0%', shouldReduceMotion ? '0%' : '-6%']);
  const [heroImgError, setHeroImgError] = useState(false);
  const [openFaq, setOpenFaq] = useState<number | null>(0);
  const [showcaseMarket, setShowcaseMarket] = useState<'Qatar' | 'UAE'>('Qatar');
  const [demoForm, setDemoForm] = useState({ name: '', company: '', email: '', country: 'Qatar', message: '' });
  const [demoSubmitted, setDemoSubmitted] = useState(false);
  const [demoSubmitting, setDemoSubmitting] = useState(false);

  const headlineWords = (
    language === 'ar'
      ? 'كايزن: إدارة عقارية ذكية. ببساطة متناهية.'
      : 'Kaizen: Intelligent Property Management. Simplified.'
  ).split(' ');

  const rolesOverview: {
    role: PrimaryRole;
    title: string;
    titleAr: string;
    desc: string;
    descAr: string;
    icon: React.ReactNode;
  }[] = [
    {
      role: 'company_admin',
      title: 'Company Administrators',
      titleAr: 'مديرو الشركات',
      desc: 'Control multi-branch portfolios, RBAC permissions, CRM entitlements, compliance registers, and system health.',
      descAr: 'إدارة المحافظ متعددة الفروع، الصلاحيات، تفعيل CRM، الامتثال، وسلامة النظام.',
      icon: <ShieldCheck className="w-5 h-5" />,
    },
    {
      role: 'property_agent',
      title: 'Property Agents',
      titleAr: 'وكلاء العقارات',
      desc: 'Manage assigned portfolios, enquiries, viewings, vacancy reduction, and the integrated Broker Directory.',
      descAr: 'إدارة المحافظ الموكلة، الاستفسارات، المعاينات، تقليص الشواغر، ودليل الوسطاء المدمج.',
      icon: <Building2 className="w-5 h-5" />,
    },
    {
      role: 'owner',
      title: 'Property Owners',
      titleAr: 'ملاك العقارات',
      desc: 'Cross-property financial control, NOI profitability analytics, vendor quote selection, and asset health.',
      descAr: 'تحكم مالي عبر العقارات، تحليلات صافي الدخل التشغيلي، اعتماد عروض الموردين، وصحة الأصول.',
      icon: <Layers className="w-5 h-5" />,
    },
    {
      role: 'tenant',
      title: 'Tenants',
      titleAr: 'المستأجرون',
      desc: 'Mobile-first tenancy portal with ledger-verified monthly & yearly statements, onboarding, and maintenance tracking.',
      descAr: 'بوابة مستأجرين مرنة تشمل كشوف الحساب الشهرية والسنوية، التهيئة، وتتبع الصيانة.',
      icon: <KeyRound className="w-5 h-5" />,
    },
    {
      role: 'maintenance_provider',
      title: 'Maintenance Providers',
      titleAr: 'مزودو الصيانة',
      desc: 'Focused technician work-order dispatch, appointment scheduling, before/after evidence, and invoice submission.',
      descAr: 'إدارة أوامر العمل الموكلة، المواعيد، إثباتات ما قبل وبعد الصيانة، وتقديم الفواتير.',
      icon: <Wrench className="w-5 h-5" />,
    },
  ];

  const engines = [
    {
      num: '01',
      title: 'Property Profitability Intelligence',
      titleAr: 'ذكاء ربحية العقارات',
      desc: 'Separates billed rent from cash collected, tracks operating & maintenance ratios, and isolates QAR and AED ledgers without distortion.',
    },
    {
      num: '02',
      title: 'Vacancy Reduction Engine',
      titleAr: 'محرك تقليص الشواغر',
      desc: 'Tracks unit readiness checklists (cleaning, MEP, inspection) alongside enquiry-to-viewing and offer-to-lease conversion bottlenecks.',
    },
    {
      num: '03',
      title: 'Building Health & Asset Register',
      titleAr: 'صحة المباني وسجل الأصول',
      desc: 'QR-coded chiller, elevator, generator, and fire safety schedules with warranty alerts and recurring failure detection.',
    },
    {
      num: '04',
      title: 'Digital Property Condition Passport',
      titleAr: 'جواز حالة العقار الرقمي',
      desc: 'Room-by-room move-in and move-out checklists requiring photographic evidence for any reported issue—never pre-selecting "No Issue".',
    },
    {
      num: '05',
      title: 'Vendor Accountability Marketplace',
      titleAr: 'سوق الموردين المعتمدين',
      desc: 'Owner-controlled quotation comparison, SLA response tracking, and verified technician assignments restricted to approved vendors.',
    },
    {
      num: '06',
      title: 'GCC Compliance & AI Operations',
      titleAr: 'الامتثال الخليجي والعمليات الذكية',
      desc: 'Jurisdiction-aware checklists for Qatar, Dubai, and Abu Dhabi paired with bilingual AI summaries that respect RBAC boundaries.',
    },
  ];

  const faqs = [
    {
      q: 'How are Qatar (QAR) and UAE (AED) portfolios separated?',
      a: 'Every property, ledger entry, invoice, and statement is tagged with its jurisdiction currency. Totals are never mixed unless an explicit dated conversion is requested.',
    },
    {
      q: 'Why is Broker Directory placed inside the Property Agent workspace?',
      a: 'The platform maintains exactly five primary operational roles. Broker discovery, licence transparency, and separated owner/tenant reviews operate inside the Property Agent ecosystem without fragmenting permissions.',
    },
    {
      q: 'Can tenants select maintenance vendors or close complaints?',
      a: 'No. Tenants submit complaints and confirm or dispute completed work, while property owners retain full vendor selection, quotation approval, invoice approval, and final closure authority.',
    },
    {
      q: 'Does property reservation automatically activate a lease?',
      a: 'No. Reserving or locking a unit records an availability hold awaiting owner approval and document verification. Tenancy activation requires completing onboarding, signatures, and initial deposit recording.',
    },
  ];

  const handleDemoSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!demoForm.name.trim() || !demoForm.email.includes('@')) {
      addToast('error', 'Please enter your name and a valid work email address.');
      return;
    }
    setDemoSubmitting(true);
    try {
      const res = await fetch('/api/contact', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: demoForm.name,
          company: demoForm.company,
          email: demoForm.email,
          market: demoForm.country,
          interest: 'Enterprise Demo',
          message: demoForm.message,
        }),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        addToast('error', err?.error ?? 'Unable to record demo request.');
        return;
      }
      setDemoSubmitted(true);
      addToast('success', 'Demo request recorded. Explore the live interactive workspace immediately.');
    } catch {
      addToast('error', 'Network error recording demo request.');
    } finally {
      setDemoSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F5F6F8] text-[#17283F]">
      {/* Clean 3-Zone Top Navigation */}
      <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-md border-b border-[#E5EAF0]">
        <div className="max-w-[1320px] mx-auto px-6 h-16 flex items-center justify-between gap-8">
          <a
            href="#top"
            className="text-lg font-display font-bold tracking-tight text-[#142B49] whitespace-nowrap shrink-0"
          >
            {language === 'ar' ? 'كايزن' : 'Kaizen'}
          </a>

          <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-[#68778B]">
            <a href="#platform" className="hover:text-[#142B49] transition-colors whitespace-nowrap shrink-0">
              {language === 'ar' ? 'المنصة' : 'Platform'}
            </a>
            <a href="#solutions" className="hover:text-[#142B49] transition-colors whitespace-nowrap shrink-0">
              {language === 'ar' ? 'الحلول' : 'Solutions'}
            </a>
            <a href="#engines" className="hover:text-[#142B49] transition-colors whitespace-nowrap shrink-0">
              {language === 'ar' ? 'القدرات' : 'Capabilities'}
            </a>
            <a href="#pricing" className="hover:text-[#142B49] transition-colors whitespace-nowrap shrink-0">
              {language === 'ar' ? 'الباقات' : 'Pricing'}
            </a>
            <button
              type="button"
              onClick={() => openContactPage('General Inquiry')}
              className="hover:text-[#142B49] transition-colors whitespace-nowrap shrink-0"
            >
              {language === 'ar' ? 'تواصل معنا' : 'Contact'}
            </button>
          </nav>

          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => setLanguage(language === 'en' ? 'ar' : 'en')}
              className="px-3 py-1.5 text-xs font-medium text-[#17283F] border border-[#E5EAF0] rounded-lg hover:bg-[#F5F6F8] transition-colors whitespace-nowrap shrink-0 inline-flex items-center gap-1.5"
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

      {/* Cinematic Doha Skyline Hero */}
      <section
        id="top"
        ref={heroRef}
        className="relative min-h-[640px] lg:min-h-[700px] flex items-center overflow-hidden bg-[#142B49]"
      >
        {/* Subtle Parallax Doha Skyline Backdrop */}
        <motion.div
          style={{ y: skylineY, scale: skylineScale }}
          className="absolute inset-0 will-change-transform origin-center"
        >
          {!heroImgError ? (
            <img
              src={IMG_DOHA_SKYLINE}
              alt="Doha West Bay skyline illuminated at twilight along the Corniche"
              referrerPolicy="no-referrer"
              onError={() => setHeroImgError(true)}
              className="w-full h-full object-cover object-center"
            />
          ) : (
            <div className="w-full h-full bg-gradient-to-br from-[#142B49] via-[#203B5C] to-[#0E1E33]" />
          )}
          <div className="absolute inset-0 bg-gradient-to-r from-[#142B49]/95 via-[#142B49]/78 to-[#142B49]/38" />
          <div className="absolute inset-0 bg-gradient-to-t from-[#142B49]/65 via-transparent to-[#142B49]/25" />
        </motion.div>

        <div className="relative z-10 max-w-[1320px] mx-auto px-6 py-20 w-full grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
          <div className="lg:col-span-7 space-y-6">
            <div className="flex flex-wrap items-center gap-2.5 text-xs font-medium text-[#C5A46D]">
              <span>{language === 'ar' ? 'الدوحة · الخليج الغربي ولوسيل' : 'Doha · West Bay & Lusail'}</span>
              <span aria-hidden="true">·</span>
              <span className="text-white/80">
                {language === 'ar' ? 'العمليات العقارية في قطر والإمارات' : 'Qatar & UAE Real Estate Operations'}
              </span>
            </div>

            <h1 className="text-4xl sm:text-5xl lg:text-[52px] font-display font-bold text-white leading-[1.08] tracking-tight text-balance">
              {headlineWords.map((word, idx) => (
                <motion.span
                  key={`${word}-${idx}`}
                  initial={shouldReduceMotion ? false : { opacity: 0, y: 14 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.4, delay: shouldReduceMotion ? 0 : idx * 0.055, ease: APPLE_EASE }}
                  className={`inline-block me-3 ${idx === 0 ? 'text-[#E3C691]' : 'text-white'}`}
                >
                  {word}
                </motion.span>
              ))}
            </h1>

            <p className="text-sm sm:text-base text-white/85 max-w-xl leading-relaxed">
              {language === 'ar'
                ? 'منصة متصلة واحدة لإدارة العقارات والملاك والمستأجرين والتأجير والصيانة والمستندات والعمليات المالية.'
                : 'One intelligent platform to manage properties, owners, tenants, leasing, maintenance, documents and financial performance.'}
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-2">
              <button
                type="button"
                onClick={() => switchDemoRole('company_admin')}
                className="px-6 py-3 text-sm font-semibold text-[#142B49] bg-white rounded-xl hover:bg-[#F5F6F8] transition-all active:scale-[0.99] inline-flex items-center gap-2 whitespace-nowrap"
              >
                <span>{language === 'ar' ? 'استكشف المنصة' : 'Explore Platform'}</span>
                <ArrowRight className={`w-4 h-4 ${isRtl ? 'rotate-180' : ''}`} />
              </button>
              <button
                type="button"
                onClick={() => openContactPage('Enterprise Demo')}
                className="px-5 py-3 text-sm font-semibold text-white border border-white/30 rounded-xl hover:bg-white/10 transition-colors whitespace-nowrap"
              >
                {language === 'ar' ? 'اطلب عرضاً توضيحياً' : 'Request a Demo'}
              </button>
              <button
                type="button"
                onClick={() => setViewMode('auth')}
                className="px-5 py-3 text-sm font-semibold text-[#E3C691] hover:text-white transition-colors whitespace-nowrap"
              >
                {language === 'ar' ? 'ابدأ الآن' : 'Get Started'}
              </button>
            </div>
          </div>

          {/* Floating Architectural Preview Cards with Subtle Counter-Parallax */}
          <motion.div style={{ y: cardsY }} className="lg:col-span-5 space-y-4 will-change-transform">
            {properties.slice(0, 2).map((prop, i) => (
              <motion.div
                key={prop.id}
                initial={shouldReduceMotion ? false : { opacity: 0, y: 18 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.45, delay: 0.16 + i * 0.12, ease: APPLE_EASE }}
                className="bg-white/95 backdrop-blur-md border border-white/30 rounded-2xl p-4 shadow-xl flex items-center gap-4 hover:-translate-y-0.5 transition-transform duration-200"
              >
                <img
                  src={i === 0 ? IMG_WEST_BAY : IMG_MARINA_HEIGHTS}
                  alt={prop.name}
                  referrerPolicy="no-referrer"
                  className="w-24 h-20 rounded-xl object-cover shrink-0"
                />
                <div className="min-w-0 flex-1">
                  <div className="text-xs font-medium text-[#68778B] flex items-center gap-1.5">
                    <span>{prop.id}</span>
                    <span>·</span>
                    <span>{prop.currency}</span>
                  </div>
                  <h3 className="text-sm font-display font-bold text-[#17283F] truncate mt-0.5">
                    {language === 'ar' ? prop.nameAr : prop.name}
                  </h3>
                  <p className="text-xs text-[#68778B] flex items-center gap-1 mt-0.5 truncate">
                    <MapPin className="w-3 h-3 shrink-0" />
                    <span>{prop.area}, {prop.city}</span>
                  </p>
                  <div className="mt-2 flex items-center justify-between text-xs tabular-nums">
                    <span className="font-semibold text-[#142B49]">
                      {prop.occupiedUnits}/{prop.totalUnits} Units
                    </span>
                    <span className="font-semibold text-[#21966A]">{prop.occupancyRate}% Occupied</span>
                  </div>
                </div>
              </motion.div>
            ))}
          </motion.div>
        </div>
      </section>

      {/* Portfolio Scope Strip (Real Sample Portfolio Numbers) */}
      <section className="bg-white border-b border-[#E5EAF0]">
        <div className="max-w-[1320px] mx-auto px-6 py-8 grid grid-cols-2 lg:grid-cols-4 gap-6">
          <div>
            <div className="text-xs font-medium text-[#68778B]">Sample Portfolio Scope</div>
            <div className="text-2xl font-display font-bold text-[#17283F] tabular-nums mt-1">
              {properties.length} Properties
            </div>
            <div className="text-xs text-[#68778B] mt-0.5">Doha, Lusail, Al Wakrah & Dubai</div>
          </div>
          <div>
            <div className="text-xs font-medium text-[#68778B]">Managed Units (Demo)</div>
            <div className="text-2xl font-display font-bold text-[#17283F] tabular-nums mt-1">
              {properties.reduce((s, p) => s + p.totalUnits, 0)} Units
            </div>
            <div className="text-xs text-[#68778B] mt-0.5">Unit-level readiness & ledgers</div>
          </div>
          <div>
            <div className="text-xs font-medium text-[#68778B]">Primary Operational Roles</div>
            <div className="text-2xl font-display font-bold text-[#17283F] tabular-nums mt-1">5 Roles</div>
            <div className="text-xs text-[#68778B] mt-0.5">Strict RBAC & ownership boundaries</div>
          </div>
          <div>
            <div className="text-xs font-medium text-[#68778B]">Isolated GCC Currencies</div>
            <div className="text-2xl font-display font-bold text-[#17283F] tabular-nums mt-1">QAR / AED</div>
            <div className="text-xs text-[#68778B] mt-0.5">Never mixed in statements</div>
          </div>
        </div>
      </section>

      {/* Five Primary Role Experiences */}
      <section id="platform" className="max-w-[1320px] mx-auto px-6 py-20">
        <div className="max-w-2xl mb-12">
          <p className="text-xs font-semibold text-[#C5A46D] mb-2">Role-Driven Operations</p>
          <h2 className="text-3xl font-display font-bold text-[#17283F] tracking-tight text-balance">
            Five Primary Workspaces. One Reconciled Ledger.
          </h2>
          <p className="text-sm text-[#68778B] mt-3 leading-relaxed">
            Every stakeholder operates inside an authorised workspace tailored to their responsibilities.
            Broker discovery and professional profiles live natively inside the Property Agent ecosystem.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {rolesOverview.map((item) => (
            <div
              key={item.role}
              className="bg-white border border-[#E5EAF0] rounded-2xl p-6 flex flex-col justify-between hover:border-[#142B49]/30 transition-all"
            >
              <div>
                <div className="w-10 h-10 rounded-xl bg-[#F5F6F8] text-[#142B49] flex items-center justify-center mb-4">
                  {item.icon}
                </div>
                <h3 className="text-base font-display font-bold text-[#17283F]">
                  {language === 'ar' ? item.titleAr : item.title}
                </h3>
                <p className="text-xs text-[#68778B] mt-2 leading-relaxed">
                  {language === 'ar' ? item.descAr : item.desc}
                </p>
              </div>
              <button
                type="button"
                onClick={() => switchDemoRole(item.role)}
                className="mt-6 text-xs font-semibold text-[#142B49] hover:text-[#203B5C] inline-flex items-center gap-1.5 w-fit"
              >
                <span>Open {item.title} Demo</span>
                <ArrowRight className={`w-3.5 h-3.5 ${isRtl ? 'rotate-180' : ''}`} />
              </button>
            </div>
          ))}

          {/* Interactive Map Spotlight Card */}
          <div className="bg-[#142B49] text-white rounded-2xl p-6 flex flex-col justify-between">
            <div>
              <div className="w-10 h-10 rounded-xl bg-white/10 text-[#C5A46D] flex items-center justify-center mb-4">
                <Sparkles className="w-5 h-5" />
              </div>
              <h3 className="text-base font-display font-bold">Interactive Property Explorer</h3>
              <p className="text-xs text-white/80 mt-2 leading-relaxed">
                Synchronised split-screen Google Maps explorer across West Bay, Lusail, The Pearl, Al Wakrah,
                Dubai Marina, Downtown Dubai, and Business Bay.
              </p>
            </div>
            <button
              type="button"
              onClick={() => switchDemoRole('property_agent')}
              className="mt-6 px-4 py-2 text-xs font-semibold text-[#142B49] bg-white rounded-lg hover:bg-[#F5F6F8] w-fit transition-colors"
            >
              Launch Map Explorer
            </button>
          </div>
        </div>
      </section>

      {/* Doha & Dubai Architectural Showcase */}
      <section className="max-w-[1320px] mx-auto px-6 pb-20">
        <div className="bg-white border border-[#E5EAF0] rounded-3xl overflow-hidden shadow-sm">
          <div className="p-6 sm:p-8 border-b border-[#E5EAF0] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <p className="text-xs font-semibold text-[#C5A46D]">GCC Architectural Portfolio</p>
              <h2 className="text-2xl font-display font-bold text-[#17283F] mt-1">
                {language === 'ar' ? 'إدارة الأصول في الدوحة ودبي' : 'Signature Assets Across Doha & Dubai'}
              </h2>
            </div>
            <div className="flex items-center gap-1 p-1 bg-[#F5F6F8] rounded-xl w-fit">
              {(['Qatar', 'UAE'] as const).map((mkt) => (
                <button
                  key={mkt}
                  type="button"
                  onClick={() => setShowcaseMarket(mkt)}
                  className={`px-4 py-1.5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 ${
                    showcaseMarket === mkt
                      ? 'bg-[#142B49] text-white'
                      : 'text-[#68778B] hover:text-[#17283F]'
                  }`}
                >
                  {mkt === 'Qatar' ? 'Doha · Lusail (QAR)' : 'Dubai · DIFC (AED)'}
                </button>
              ))}
            </div>
          </div>

          <AnimatePresence mode="wait">
            <motion.div
              key={showcaseMarket}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.28, ease: APPLE_EASE }}
              className="p-6 sm:p-8 space-y-6"
            >
              <div className="relative h-64 sm:h-80 rounded-2xl overflow-hidden border border-[#E5EAF0]">
                <img
                  src={showcaseMarket === 'Qatar' ? IMG_DOHA_SKYLINE : IMG_DUBAI_SKYLINE}
                  alt={
                    showcaseMarket === 'Qatar'
                      ? 'Doha West Bay Corniche skyline'
                      : 'Dubai Downtown and Marina skyline'
                  }
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-[#142B49]/85 via-[#142B49]/25 to-transparent flex flex-col justify-end p-6">
                  <div className="text-xs font-semibold text-[#C5A46D]">
                    {showcaseMarket === 'Qatar' ? 'Qatar Operations · QAR Ledger' : 'UAE Operations · AED Ledger'}
                  </div>
                  <div className="text-xl sm:text-2xl font-display font-bold text-white mt-1">
                    {showcaseMarket === 'Qatar'
                      ? 'West Bay · Lusail Marina · The Pearl · Al Wakrah'
                      : 'Dubai Marina · Downtown Boulevard · Business Bay'}
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                {properties
                  .filter((p) => p.country === showcaseMarket)
                  .map((prop) => (
                    <div
                      key={prop.id}
                      onClick={() => switchDemoRole('property_agent')}
                      className="group rounded-2xl border border-[#E5EAF0] bg-[#F5F6F8]/40 overflow-hidden cursor-pointer hover:border-[#142B49]/40 transition-all"
                    >
                      <div className="h-40 overflow-hidden bg-[#E5EAF0]">
                        <img
                          src={prop.images[0]}
                          alt={prop.name}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                        />
                      </div>
                      <div className="p-4">
                        <div className="text-[11px] font-mono-data text-[#68778B]">
                          {prop.id} · {prop.currency}
                        </div>
                        <h3 className="text-sm font-display font-bold text-[#17283F] truncate mt-0.5">
                          {language === 'ar' ? prop.nameAr : prop.name}
                        </h3>
                        <p className="text-xs text-[#68778B] mt-0.5 truncate">
                          {prop.area} · {prop.totalUnits} Units
                        </p>
                      </div>
                    </div>
                  ))}
              </div>
            </motion.div>
          </AnimatePresence>
        </div>
      </section>

      {/* Core USP Engines */}
      <section id="engines" className="bg-white border-y border-[#E5EAF0] py-20">
        <div className="max-w-[1320px] mx-auto px-6">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-start">
            <div className="lg:col-span-5 space-y-5">
              <p className="text-xs font-semibold text-[#C5A46D]">Operational Intelligence</p>
              <h2 className="text-3xl font-display font-bold text-[#17283F] tracking-tight text-balance">
                Built for measurable financial and operational clarity.
              </h2>
              <p className="text-sm text-[#68778B] leading-relaxed">
                Designed around real Qatar and UAE property workflows—from owner-approved maintenance quotations
                and condition passports to jurisdiction-specific compliance registers.
              </p>
              <img
                src={IMG_LUXURY_INTERIOR}
                alt="Luxury Gulf residence interior"
                referrerPolicy="no-referrer"
                className="w-full h-64 object-cover rounded-2xl border border-[#E5EAF0]"
              />
            </div>

            <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-6">
              {engines.map((eng) => (
                <div key={eng.num} className="p-5 rounded-xl border border-[#E5EAF0] bg-[#F5F6F8]/50">
                  <div className="text-xs font-mono-data font-semibold text-[#C5A46D] mb-2">{eng.num}</div>
                  <h3 className="text-sm font-display font-bold text-[#17283F]">
                    {language === 'ar' ? eng.titleAr : eng.title}
                  </h3>
                  <p className="text-xs text-[#68778B] mt-2 leading-relaxed">{eng.desc}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Pricing & Solutions */}
      <section id="pricing" className="max-w-[1320px] mx-auto px-6 py-20">
        <div id="solutions" className="max-w-2xl mb-12">
          <p className="text-xs font-semibold text-[#C5A46D] mb-2">Deployment Tiers</p>
          <h2 className="text-3xl font-display font-bold text-[#17283F] tracking-tight">
            Structured for Single Portfolios and Regional Groups.
          </h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {[
            {
              name: 'For Growing Agencies',
              tier: 'Core Operations',
              price: 'QAR 1,800 / mo',
              limits: 'Up to 150 units · 1 Jurisdiction',
              items: [
                'All 5 Primary Role Portals',
                'Interactive Property Explorer',
                'Maintenance & Owner Approval Workflow',
                'Monthly & Yearly Ledger Statements',
              ],
            },
            {
              name: 'For Established Portfolios',
              tier: 'Enterprise GCC',
              price: 'QAR 4,200 / mo',
              limits: 'Up to 1,000 units · Qatar & UAE',
              items: [
                'Dual Currency Separation (QAR & AED)',
                'Profitability & Vacancy Reduction Engines',
                'Building Health QR Asset Register',
                'Administrator-Controlled Optional CRM',
              ],
              featured: true,
            },
            {
              name: 'For Institutional Groups',
              tier: 'Private Deployment',
              price: 'Custom Contract',
              limits: 'Unlimited units · Dedicated FastAPI + PostGIS',
              items: [
                'Multi-Entity Isolation & Custom RBAC',
                'GCC Compliance Rule Configuration',
                'Data Migration & Accounting Webhooks',
                'AI Operations Assistant & Audit Logs',
              ],
            },
          ].map((plan) => (
            <div
              key={plan.tier}
              className={`rounded-2xl p-6 border flex flex-col justify-between ${
                plan.featured
                  ? 'bg-[#142B49] text-white border-[#142B49]'
                  : 'bg-white text-[#17283F] border-[#E5EAF0]'
              }`}
            >
              <div>
                <div className={`text-xs font-medium ${plan.featured ? 'text-[#C5A46D]' : 'text-[#68778B]'}`}>
                  {plan.name}
                </div>
                <h3 className="text-xl font-display font-bold mt-1">{plan.tier}</h3>
                <div className="text-2xl font-display font-bold tabular-nums mt-4">{plan.price}</div>
                <div className={`text-xs mt-1 ${plan.featured ? 'text-white/75' : 'text-[#68778B]'}`}>
                  {plan.limits}
                </div>
                <ul className="mt-6 space-y-2.5 text-xs">
                  {plan.items.map((it) => (
                    <li key={it} className="flex items-start gap-2">
                      <Check className={`w-4 h-4 shrink-0 ${plan.featured ? 'text-[#C5A46D]' : 'text-[#21966A]'}`} />
                      <span>{it}</span>
                    </li>
                  ))}
                </ul>
              </div>
              <button
                type="button"
                onClick={() => openContactPage(plan.tier)}
                className={`mt-8 w-full py-2.5 rounded-xl text-xs font-semibold transition-colors ${
                  plan.featured
                    ? 'bg-white text-[#142B49] hover:bg-[#F5F6F8]'
                    : 'bg-[#142B49] text-white hover:bg-[#203B5C]'
                }`}
              >
                Request Walkthrough
              </button>
            </div>
          ))}
        </div>
      </section>

      {/* FAQ & Contact Section */}
      <section id="contact" className="bg-white border-t border-[#E5EAF0] py-20">
        <div className="max-w-[1320px] mx-auto px-6 grid grid-cols-1 lg:grid-cols-12 gap-12">
          <div className="lg:col-span-6">
            <h2 className="text-2xl font-display font-bold text-[#17283F] mb-6">
              Architecture & Governance FAQ
            </h2>
            <div className="divide-y divide-[#E5EAF0] border-y border-[#E5EAF0]">
              {faqs.map((f, idx) => (
                <div key={f.q} className="py-4">
                  <button
                    type="button"
                    onClick={() => setOpenFaq(openFaq === idx ? null : idx)}
                    className="w-full flex items-center justify-between gap-4 text-start text-sm font-semibold text-[#17283F]"
                  >
                    <span>{f.q}</span>
                    <ChevronDown
                      className={`w-4 h-4 text-[#68778B] shrink-0 transition-transform ${
                        openFaq === idx ? 'rotate-180' : ''
                      }`}
                    />
                  </button>
                  {openFaq === idx && (
                    <p className="mt-2.5 text-xs text-[#68778B] leading-relaxed">{f.a}</p>
                  )}
                </div>
              ))}
            </div>
          </div>

          <div className="lg:col-span-6">
            <div className="bg-[#F5F6F8] border border-[#E5EAF0] rounded-2xl p-6 sm:p-8">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <h3 className="text-xl font-display font-bold text-[#17283F]">Request Enterprise Demo</h3>
                  <p className="text-xs text-[#68778B] mt-1">
                    Schedule a guided walkthrough for your Doha or Dubai portfolio team.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => openContactPage('Enterprise Demo')}
                  className="text-xs font-semibold text-[#142B49] hover:underline whitespace-nowrap shrink-0"
                >
                  Open Full Contact Page →
                </button>
              </div>

              {demoSubmitted ? (
                <div className="mt-6 p-5 bg-white border border-[#21966A]/30 rounded-xl space-y-3">
                  <div className="text-sm font-semibold text-[#21966A]">Demo Enquiry Recorded</div>
                  <p className="text-xs text-[#68778B]">
                    Thank you, {demoForm.name}. You can explore all five role portals immediately using the interactive
                    prototype workspace.
                  </p>
                  <button
                    type="button"
                    onClick={() => switchDemoRole('company_admin')}
                    className="px-4 py-2 text-xs font-semibold text-white bg-[#142B49] rounded-lg"
                  >
                    Enter Interactive Workspace
                  </button>
                </div>
              ) : (
                <form onSubmit={handleDemoSubmit} className="mt-5 space-y-4">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-medium text-[#17283F] mb-1">Full Name</label>
                      <input
                        type="text"
                        required
                        value={demoForm.name}
                        onChange={(e) => setDemoForm({ ...demoForm, name: e.target.value })}
                        placeholder="e.g. Khalid Al-Suwaidi"
                        className="w-full px-3.5 py-2.5 text-xs bg-white border border-[#E5EAF0] rounded-xl focus:outline-none focus:border-[#142B49]"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-[#17283F] mb-1">Company</label>
                      <input
                        type="text"
                        value={demoForm.company}
                        onChange={(e) => setDemoForm({ ...demoForm, company: e.target.value })}
                        placeholder="Real Estate Holdings"
                        className="w-full px-3.5 py-2.5 text-xs bg-white border border-[#E5EAF0] rounded-xl focus:outline-none focus:border-[#142B49]"
                      />
                    </div>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-medium text-[#17283F] mb-1">Work Email</label>
                      <input
                        type="email"
                        required
                        value={demoForm.email}
                        onChange={(e) => setDemoForm({ ...demoForm, email: e.target.value })}
                        placeholder="name@company.example"
                        className="w-full px-3.5 py-2.5 text-xs bg-white border border-[#E5EAF0] rounded-xl focus:outline-none focus:border-[#142B49]"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-[#17283F] mb-1">Primary Market</label>
                      <select
                        value={demoForm.country}
                        onChange={(e) => setDemoForm({ ...demoForm, country: e.target.value })}
                        className="w-full px-3.5 py-2.5 text-xs bg-white border border-[#E5EAF0] rounded-xl focus:outline-none focus:border-[#142B49]"
                      >
                        <option value="Qatar">Qatar (Doha / Lusail)</option>
                        <option value="UAE">UAE (Dubai / Abu Dhabi)</option>
                        <option value="Both">Both Qatar & UAE</option>
                      </select>
                    </div>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#17283F] mb-1">Portfolio Notes</label>
                    <textarea
                      rows={3}
                      value={demoForm.message}
                      onChange={(e) => setDemoForm({ ...demoForm, message: e.target.value })}
                      placeholder="Number of properties, units, or key workflows..."
                      className="w-full px-3.5 py-2.5 text-xs bg-white border border-[#E5EAF0] rounded-xl focus:outline-none focus:border-[#142B49]"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={demoSubmitting}
                    className="w-full py-2.5 text-xs font-semibold text-white bg-[#142B49] rounded-xl hover:bg-[#203B5C] disabled:opacity-60 transition-colors"
                  >
                    {demoSubmitting ? 'Submitting...' : 'Submit Demo Request'}
                  </button>
                </form>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* Quiet Footer */}
      <footer className="bg-[#142B49] text-white/80 py-10 px-6">
        <div className="max-w-[1320px] mx-auto flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6 text-xs">
          <div>
            <div className="font-display font-bold text-white text-sm">Kaizen</div>
            <p className="mt-1 text-white/65">
              Enterprise Property Operations Platform · Qatar & UAE Portfolios · Prototype Demonstration Data
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-5">
            <a href="#top" className="hover:text-white">Home</a>
            <a href="#platform" className="hover:text-white">Property Management</a>
            <a href="#engines" className="hover:text-white">Maintenance</a>
            <a href="#pricing" className="hover:text-white">Pricing</a>
            <button
              type="button"
              onClick={() => openContactPage('General Inquiry')}
              className="hover:text-white"
            >
              Contact
            </button>
            <button type="button" onClick={() => setViewMode('auth')} className="text-[#C5A46D] hover:text-white font-semibold">
              Sign In
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
};
