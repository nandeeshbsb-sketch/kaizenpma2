import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Bot,
  ChevronDown,
  ChevronUp,
  RefreshCw,
  Send,
  ShieldCheck,
  Sparkles,
  ThumbsDown,
  ThumbsUp,
  X,
} from 'lucide-react';
import { useApp } from '../../contexts/AppContext';
import { ROLE_LABELS } from '../../i18n/translations';
import {
  buildLocalRoleChatReply,
  buildVerifiedRoleContextSummary,
  classifyAiRequestClient,
  safeParseJsonText,
} from '../../services/aiClientEngine';
import type { AIExplainabilityPayload, PrimaryRole } from '../../types/pma';

/* ---------------- Shared Reusable Explainability & Feedback UI ---------------- */

export const AIExplainabilityBlock: React.FC<{
  explainability: AIExplainabilityPayload;
  defaultOpen?: boolean;
}> = ({ explainability, defaultOpen = false }) => {
  const [open, setOpen] = useState(defaultOpen);
  const { language } = useApp();

  return (
    <div className="mt-2 rounded-xl border border-[#E5EAF0] bg-[#F5F6F8] text-[11px]">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className="w-full px-3 py-2 flex items-center justify-between gap-2 text-start font-semibold text-[#142B49]"
      >
        <span className="inline-flex items-center gap-1.5">
          <ShieldCheck className="w-3.5 h-3.5 text-[#C5A46D]" />
          <span>
            {language === 'ar' ? 'الشفافية والبيانات الداعمة' : 'Explainability & Evidence'}
          </span>
          <span className="font-mono-data text-[10px] text-[#68778B]">
            ({explainability.confidence})
          </span>
        </span>
        {open ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
      </button>
      {open && (
        <div className="px-3 pb-3 pt-1 space-y-1.5 border-t border-[#E5EAF0] text-[#68778B] leading-relaxed">
          <div>
            <strong className="text-[#17283F]">What:</strong> {explainability.what}
          </div>
          <div>
            <strong className="text-[#17283F]">Why:</strong> {explainability.why}
          </div>
          <div>
            <strong className="text-[#17283F]">Supporting Data:</strong> {explainability.supportingData}
          </div>
          <div>
            <strong className="text-[#17283F]">Period:</strong> {explainability.period}
          </div>
          <div>
            <strong className="text-[#17283F]">Assumptions:</strong> {explainability.assumptions}
          </div>
          <div>
            <strong className="text-[#17283F]">Limitations:</strong> {explainability.limitations}
          </div>
          <div className="pt-1 text-[#142B49] font-medium">
            {explainability.governanceNotice}
          </div>
        </div>
      )}
    </div>
  );
};

export const AIFeedbackBar: React.FC<{
  moduleId: string;
  targetId?: string;
}> = ({ moduleId, targetId }) => {
  const { submitAiFeedback, language } = useApp();
  const [submittedRating, setSubmittedRating] = useState<'helpful' | 'not_helpful' | 'inaccurate' | null>(null);
  const [flagOpen, setFlagOpen] = useState(false);
  const [note, setNote] = useState('');

  const handleRate = (rating: 'helpful' | 'not_helpful') => {
    setSubmittedRating(rating);
    submitAiFeedback({ moduleId, targetId, rating, comment: '' });
  };

  return (
    <div className="mt-2 space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#68778B]">
        <span>{language === 'ar' ? 'تقييم فائدة التحليل:' : 'Was this AI insight helpful?'}</span>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => handleRate('helpful')}
            className={`px-2 py-1 rounded-lg border inline-flex items-center gap-1 whitespace-nowrap shrink-0 transition-colors ${
              submittedRating === 'helpful'
                ? 'bg-[#21966A]/10 border-[#21966A] text-[#21966A] font-semibold'
                : 'bg-white border-[#E5EAF0] hover:border-[#142B49]'
            }`}
          >
            <ThumbsUp className="w-3 h-3" />
            <span>{language === 'ar' ? 'مفيد' : 'Helpful'}</span>
          </button>
          <button
            type="button"
            onClick={() => handleRate('not_helpful')}
            className={`px-2 py-1 rounded-lg border inline-flex items-center gap-1 whitespace-nowrap shrink-0 transition-colors ${
              submittedRating === 'not_helpful'
                ? 'bg-[#D94B4B]/10 border-[#D94B4B] text-[#D94B4B] font-semibold'
                : 'bg-white border-[#E5EAF0] hover:border-[#142B49]'
            }`}
          >
            <ThumbsDown className="w-3 h-3" />
            <span>{language === 'ar' ? 'غير مفيد' : 'Not Helpful'}</span>
          </button>
          <button
            type="button"
            onClick={() => setFlagOpen((v) => !v)}
            className={`px-2 py-1 rounded-lg border inline-flex items-center gap-1 whitespace-nowrap shrink-0 transition-colors ${
              submittedRating === 'inaccurate'
                ? 'bg-[#E5AA32]/15 border-[#E5AA32] text-[#17283F] font-semibold'
                : 'bg-white border-[#E5EAF0] hover:border-[#142B49]'
            }`}
          >
            <AlertTriangle className="w-3 h-3" />
            <span>{language === 'ar' ? 'إبلاغ عن خطأ' : 'Report Inaccuracy'}</span>
          </button>
        </div>
      </div>

      {flagOpen && (
        <div className="flex items-center gap-2">
          <input
            type="text"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder={language === 'ar' ? 'أوضح الملاحظة أو عدم الدقة...' : 'Specify which figure or statement needs review...'}
            className="flex-1 px-2.5 py-1.5 text-xs bg-white border border-[#E5EAF0] rounded-lg"
          />
          <button
            type="button"
            onClick={() => {
              setSubmittedRating('inaccurate');
              submitAiFeedback({
                moduleId,
                targetId,
                rating: 'inaccurate',
                comment: note.trim() || 'User flagged possible inaccuracy.',
              });
              setNote('');
              setFlagOpen(false);
            }}
            className="px-3 py-1.5 text-xs font-semibold bg-[#142B49] text-white rounded-lg whitespace-nowrap shrink-0"
          >
            {language === 'ar' ? 'إرسال' : 'Submit Flag'}
          </button>
        </div>
      )}
    </div>
  );
};

/* ---------------- Role-Specific Quick Prompts ---------------- */

const QUICK_PROMPTS: Record<PrimaryRole, { en: string[]; ar: string[] }> = {
  company_admin: {
    en: [
      'Compare Qatar (QAR) vs UAE (AED) portfolio occupancy and open work orders.',
      'Which jurisdiction or category needs vacancy reduction action first?',
      'Summarize verified vendor SLA and dispute compliance across the company.',
    ],
    ar: [
      'قارن نسبة الإشغال وأوامر الصيانة المفتوحة بين قطر والإمارات.',
      'ما السوق أو الفئة التي تحتاج إلى خطة لتقليص الشواغر أولاً؟',
      'لخّص التزام الموردين المعتمدين بمستوى الخدمة SLA والنزاعات.',
    ],
  },
  property_agent: {
    en: [
      'List all vacant units assigned to me with asking rent and readiness.',
      'Which expiring leases need renewal follow-up outreach this week?',
      'Draft an enquiry follow-up summary for my active pipeline.',
    ],
    ar: [
      'اعرض جميع الوحدات الشاغرة المسندة لي مع الإيجار المطلوب.',
      'ما العقود التي تقترب من الانتهاء وتحتاج متابعة هذا الأسبوع؟',
      'أعد مسودة متابعة لاستفسارات المستأجرين الحالية.',
    ],
  },
  owner: {
    en: [
      'Summarize my Qatar and UAE portfolio financial performance and NOI.',
      'Which open work orders or predictive alerts need my decision now?',
      'Identify actions to improve occupancy across my vacant units.',
    ],
    ar: [
      'لخّص الأداء المالي وصافي الدخل التشغيلي لعقاراتي في قطر والإمارات.',
      'ما أوامر العمل أو التنبيهات التنبؤية التي تتطلب قراري الآن؟',
      'ما الخطوات المقترحة لتحسين إشغال الوحدات الشاغرة لدي؟',
    ],
  },
  tenant: {
    en: [
      'What is the status of my active lease, rent balance, and maintenance tickets?',
      'Help me shortlist available 2BHK residences near West Bay or Marina.',
      'Explain my Condition Passport inspection status and next steps.',
    ],
    ar: [
      'ما حالة عقد الإيجار الخاص بي وطلبات الصيانة الحالية؟',
      'ساعدني في اختيار شقة غرفتين مناسبة قرب الخليج الغربي أو المارينا.',
      'اشرح حالة تقرير جواز حالة العقار الخاص بوحدتي.',
    ],
  },
  maintenance_provider: {
    en: [
      'Summarize diagnostic steps and safety checks for my assigned work orders.',
      'Which assigned jobs still require completion notes or invoice submission?',
      'Draft structured technical completion notes for my active HVAC job.',
    ],
    ar: [
      'لخّص خطوات التشخيص وإجراءات السلامة لأوامر العمل المسندة لي.',
      'ما المهام المسندة التي لا تزال بانتظار ملاحظات الإنجاز أو الفاتورة؟',
      'أعد مسودة ملاحظات إكمال فنية لأمر صيانة التكييف النشط.',
    ],
  },
};

interface ChatEntry {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  model?: string;
  intentCategory?: string;
  explainability?: AIExplainabilityPayload;
  timestamp: string;
}

/* ---------------- Persistent Expandable Contextual AI Drawer ---------------- */

export const ContextualAIAssistant: React.FC = () => {
  const {
    currentUser,
    activeModule,
    selectedPropertyId,
    properties,
    units,
    leases,
    workOrders,
    inspections,
    ledger,
    vendors,
    predictiveAlerts,
    savedLocations,
    aiDrawerOpen,
    setAiDrawerOpen,
    addAiAuditLog,
    language,
    t,
  } = useApp();

  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [messages, setMessages] = useState<ChatEntry[]>([]);

  const selectedProp = useMemo(
    () => properties.find((p) => p.id === selectedPropertyId) ?? null,
    [properties, selectedPropertyId]
  );

  const prompts = QUICK_PROMPTS[currentUser.role][language];

  const liveRoleContextSummary = useMemo(
    () =>
      buildVerifiedRoleContextSummary({
        user: currentUser,
        activeModule,
        selectedPropertyId,
        properties,
        units,
        leases,
        workOrders,
        inspections,
        ledger,
        vendors,
        predictiveAlerts,
        savedLocations,
      }),
    [
      currentUser,
      activeModule,
      selectedPropertyId,
      properties,
      units,
      leases,
      workOrders,
      inspections,
      ledger,
      vendors,
      predictiveAlerts,
      savedLocations,
    ]
  );

  const liveRoleSnapshot = useMemo(
    () =>
      buildLocalRoleChatReply({
        query: `Summarize verified workspace priorities for ${currentUser.role}`,
        language,
        role: currentUser.role,
        moduleId: activeModule,
        contextSummary: liveRoleContextSummary,
      }),
    [currentUser.role, language, activeModule, liveRoleContextSummary]
  );

  useEffect(() => {
    setMessages([]);
    setInput('');
    setLoading(false);
  }, [currentUser.id, currentUser.role]);

  const refreshRoleBrief = () => {
    setMessages([]);
    setInput('');
    void sendQuery(prompts[0]);
  };

  const sendQuery = async (promptText: string) => {
    const clean = promptText.trim();
    if (!clean || loading) return;

    const userMsg: ChatEntry = {
      id: `MSG-U-${Date.now()}`,
      role: 'user',
      text: clean,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    };
    setMessages((prev) => [...prev, userMsg]);
    setInput('');
    setLoading(true);

    const contextSummary = liveRoleContextSummary;
    const localAnswer = buildLocalRoleChatReply({
      query: clean,
      language,
      role: currentUser.role,
      moduleId: activeModule,
      contextSummary,
    });
    const localIntent = classifyAiRequestClient(clean);

    const appendVerifiedLocalFallback = (reasonNote: string) => {
      addAiAuditLog({
        userId: currentUser.id,
        role: currentUser.role,
        serviceName: 'ContextualAIAssistant',
        action: `${localIntent} (Verified Session Fallback)`,
        model: 'kaizen-deterministic-orchestrator',
        summary: clean.slice(0, 120),
      });
      setMessages((prev) => [
        ...prev,
        {
          id: `MSG-A-${Date.now()}`,
          role: 'assistant',
          text: localAnswer,
          model: 'kaizen-deterministic-orchestrator',
          intentCategory: localIntent,
          explainability: {
            what: `${localIntent} tailored strictly to ${ROLE_LABELS[currentUser.role].en}`,
            why: 'Guarantees uninterrupted role-scoped decision support directly from verified active session registers.',
            supportingData: `Role: ${currentUser.role} · Module: ${t(activeModule)}${selectedProp ? ` · ${selectedProp.name}` : ''}`,
            period: 'Current active session',
            assumptions: 'Derived strictly from in-session verified registers without external fabrication.',
            limitations: reasonNote,
            confidence: 'High',
            governanceNotice:
              'Human approval required: AI never executes payments, contract signatures, rent updates, or vendor awards.',
          },
          timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        },
      ]);
    };

    try {
      const resp = await fetch('/api/v1/ai/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          query: clean,
          language,
          role: currentUser.role,
          userId: currentUser.id,
          moduleId: activeModule,
          contextSummary,
        }),
      });
      const rawText = await resp.text();
      const data = safeParseJsonText(rawText);

      if (!resp.ok || typeof data.answer !== 'string' || !data.answer.trim()) {
        appendVerifiedLocalFallback(
          typeof data.error === 'string' && data.error
            ? data.error
            : 'Synthesized directly from verified role-scoped operational registers.'
        );
      } else {
        addAiAuditLog({
          userId: currentUser.id,
          role: currentUser.role,
          serviceName: 'ContextualAIAssistant',
          action: typeof data.intentCategory === 'string' ? data.intentCategory : 'Assistant Query',
          model: typeof data.model === 'string' ? data.model : 'configured-llm',
          summary: clean.slice(0, 120),
        });
        setMessages((prev) => [
          ...prev,
          {
            id: `MSG-A-${Date.now()}`,
            role: 'assistant',
            text: data.answer as string,
            model: typeof data.model === 'string' ? data.model : undefined,
            intentCategory: typeof data.intentCategory === 'string' ? data.intentCategory : undefined,
            explainability: data.explainability as AIExplainabilityPayload | undefined,
            timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
          },
        ]);
      }
    } catch {
      appendVerifiedLocalFallback(
        'Synthesized from verified local session registers while server AI channel reconnects.'
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
      {/* Persistent Quick Trigger Button when Drawer is Closed */}
      {!aiDrawerOpen && (
        <button
          type="button"
          onClick={() => setAiDrawerOpen(true)}
          className="fixed bottom-5 end-5 z-40 px-4 py-2.5 rounded-xl bg-[#142B49] text-white border border-[#C5A46D]/60 shadow-lg hover:bg-[#203B5C] transition-colors inline-flex items-center gap-2 text-xs font-semibold whitespace-nowrap shrink-0 no-print"
          aria-label="Open Kaizen AI Property Intelligence Assistant"
        >
          <Sparkles className="w-4 h-4 text-[#C5A46D]" />
          <span>{language === 'ar' ? 'مساعد الذكاء العقاري' : 'Kaizen AI Assistant'}</span>
        </button>
      )}

      {/* Expandable Contextual AI Assistant Panel */}
      {aiDrawerOpen && (
        <aside
          aria-label="Contextual AI Property Intelligence Assistant"
          className="fixed top-0 end-0 bottom-0 z-50 w-full sm:w-[420px] bg-white border-s border-[#E5EAF0] shadow-2xl flex flex-col no-print"
        >
          {/* Drawer Header */}
          <div className="px-4 py-3.5 bg-[#142B49] text-white flex items-center justify-between gap-3 shrink-0">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-8 h-8 rounded-xl bg-[#203B5C] border border-[#C5A46D]/40 flex items-center justify-center shrink-0">
                <Bot className="w-4 h-4 text-[#C5A46D]" />
              </div>
              <div className="min-w-0">
                <div className="text-xs font-display font-bold truncate">
                  {language === 'ar' ? 'مساعد الذكاء العقاري' : 'Kaizen AI Intelligence'}
                </div>
                <div className="text-[11px] text-[#C5A46D] truncate">
                  {ROLE_LABELS[currentUser.role][language]} · {t(activeModule)}
                </div>
              </div>
            </div>
            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                onClick={refreshRoleBrief}
                disabled={loading}
                className="p-1.5 rounded-lg text-white/75 hover:text-white hover:bg-white/10"
                title={language === 'ar' ? 'تحديث سياق الدور' : 'Refresh Role AI Brief'}
                aria-label="Refresh Role AI Brief"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
              </button>
              <button
                type="button"
                onClick={() => setAiDrawerOpen(false)}
                className="p-1.5 rounded-lg text-white/75 hover:text-white hover:bg-white/10"
                aria-label="Close AI Assistant"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Active Context & Governance Bar */}
          <div className="px-4 py-2.5 bg-[#F5F6F8] border-b border-[#E5EAF0] text-[11px] space-y-1 shrink-0">
            <div className="flex items-center justify-between gap-2 text-[#17283F]">
              <span className="font-semibold truncate">
                {language === 'ar' ? 'السياق الموثق:' : 'Scoped Context:'} {t(activeModule)}
                {selectedProp ? ` · ${selectedProp.name}` : ''}
              </span>
              <span className="font-mono-data text-[10px] text-[#68778B] shrink-0">RBAC Locked</span>
            </div>
            <div className="text-[#68778B] flex items-center gap-1.5">
              <ShieldCheck className="w-3.5 h-3.5 text-[#21966A] shrink-0" />
              <span>
                {language === 'ar'
                  ? 'القرارات التنفيذية والمالية تتطلب موافقة بشرية صريحة.'
                  : 'Advisory only — human approval required for contracts, rent, vendors & payments.'}
              </span>
            </div>
          </div>

          {/* Conversation Stream */}
          <div className="flex-1 overflow-y-auto p-4 space-y-4">
            {messages.length === 0 && (
              <div className="space-y-3">
                <div className="p-3.5 rounded-xl bg-[#F5F6F8] border border-[#E5EAF0] text-xs text-[#17283F] leading-relaxed space-y-2">
                  <div className="flex items-center justify-between gap-2 text-[11px] font-semibold text-[#142B49]">
                    <span className="inline-flex items-center gap-1.5">
                      <Sparkles className="w-3.5 h-3.5 text-[#C5A46D]" />
                      <span>
                        {language === 'ar'
                          ? `ملخص الذكاء للدور (${ROLE_LABELS[currentUser.role].ar})`
                          : `Live ${ROLE_LABELS[currentUser.role].en} AI Snapshot`}
                      </span>
                    </span>
                    <span className="font-mono-data text-[10px] text-[#21966A]">Role Refreshed</span>
                  </div>
                  <div className="whitespace-pre-wrap text-[11px] text-[#68778B] leading-relaxed">
                    {liveRoleSnapshot}
                  </div>
                </div>
                <div className="space-y-2">
                  <div className="text-[11px] font-semibold text-[#68778B]">
                    {language === 'ar' ? 'أسئلة مقترحة لدورك' : 'Role-Contextual Prompts'}
                  </div>
                  {prompts.map((p) => (
                    <button
                      key={p}
                      type="button"
                      onClick={() => void sendQuery(p)}
                      className="w-full text-start p-3 rounded-xl border border-[#E5EAF0] hover:border-[#142B49] hover:bg-[#F5F6F8] text-xs text-[#17283F] transition-colors"
                    >
                      {p}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {messages.map((m) => (
              <div
                key={m.id}
                className={`rounded-xl p-3.5 text-xs ${
                  m.role === 'user'
                    ? 'bg-[#142B49] text-white ms-6'
                    : 'bg-white border border-[#E5EAF0] text-[#17283F] me-2'
                }`}
              >
                <div className="flex items-center justify-between gap-2 text-[10px] opacity-75 mb-1">
                  <span className="font-semibold">
                    {m.role === 'user'
                      ? currentUser.name
                      : `${m.intentCategory ?? 'Kaizen AI'} ${m.model ? `· ${m.model}` : ''}`}
                  </span>
                  <span className="font-mono-data">{m.timestamp}</span>
                </div>
                <div className="whitespace-pre-wrap leading-relaxed">{m.text}</div>
                {m.role === 'assistant' && m.explainability && (
                  <AIExplainabilityBlock explainability={m.explainability} />
                )}
                {m.role === 'assistant' && (
                  <AIFeedbackBar moduleId={activeModule} targetId={m.id} />
                )}
              </div>
            ))}

            {loading && (
              <div className="p-3 rounded-xl bg-[#F5F6F8] border border-[#E5EAF0] text-xs text-[#68778B]">
                {language === 'ar'
                  ? 'جاري تحليل السجلات المصرح بها...'
                  : 'Analyzing role-permitted registers...'}
              </div>
            )}
          </div>

          {/* Input Composer */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void sendQuery(input);
            }}
            className="p-3.5 border-t border-[#E5EAF0] bg-white flex items-center gap-2 shrink-0"
          >
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder={
                language === 'ar' ? 'اسأل المساعد الذكي ضمن صلاحياتك...' : 'Ask AI about your active workspace...'
              }
              className="flex-1 px-3 py-2 text-xs bg-[#F5F6F8] border border-[#E5EAF0] rounded-xl focus:outline-none focus:border-[#142B49]"
            />
            <button
              type="submit"
              disabled={loading || !input.trim()}
              className="px-3.5 py-2 rounded-xl bg-[#142B49] text-white hover:bg-[#203B5C] disabled:opacity-40 inline-flex items-center gap-1.5 text-xs font-semibold whitespace-nowrap shrink-0"
            >
              <Send className="w-3.5 h-3.5" />
              <span>{language === 'ar' ? 'إرسال' : 'Send'}</span>
            </button>
          </form>
        </aside>
      )}
    </>
  );
};
