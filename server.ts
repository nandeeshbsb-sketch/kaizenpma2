import 'dotenv/config';
import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI, ThinkingLevel } from '@google/genai';
import { createServer as createViteServer } from 'vite';
import {
  ALLOWED_ROLES,
  buildExplainabilityResponse,
  classifyAiRequest,
  computeRoutesMatrixGoogle,
  generateMaintenanceDiagnosisServer,
  generateMarketingStrategyServer,
  generateDeterministicChatReply,
  geocodeAddressGoogle,
  getConfiguredAiModel,
  getRecentAiAuditLogs,
  logAiAudit,
  parsePropertySearchIntentServer,
  recordAiFeedback,
  validateRoleAndScope,
} from './server/aiOrchestrator';
import type { PrimaryRole, TravelModeOption } from './src/types/pma';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = 3000;

async function startServer() {
  const app = express();
  app.disable('x-powered-by');
  app.use(express.json({ limit: '1mb' }));

  // Operational health endpoint (demonstration + live server runtime metrics, never exposes secrets)
  app.get('/api/health', (_req, res) => {
    const mem = process.memoryUsage();
    res.json({
      status: 'healthy',
      mode: 'prototype_demonstration',
      uptimeSeconds: Math.round(process.uptime()),
      memoryMb: Math.round(mem.rss / 1024 / 1024),
      aiConfigured: Boolean(process.env.GEMINI_API_KEY),
      aiModel: getConfiguredAiModel(),
      mapsConfigured: Boolean(process.env.GOOGLE_MAPS_API_KEY || process.env.VITE_GOOGLE_MAPS_API_KEY),
      timestamp: new Date().toISOString(),
    });
  });

  interface DemoInquiry {
    referenceId: string;
    name: string;
    email: string;
    company: string;
    phone: string;
    market: string;
    interest: string;
    portfolioSize: string;
    preferredWindow: string;
    message: string;
    submittedAt: string;
  }
  const demoInquiries: DemoInquiry[] = [];

  app.post('/api/contact', (req, res) => {
    const body = (req.body ?? {}) as Record<string, unknown>;
    const clean = (val: unknown, max = 300) =>
      typeof val === 'string' ? val.trim().slice(0, max) : '';

    const name = clean(body.name, 120);
    const email = clean(body.email, 160);
    const company = clean(body.company, 160);
    const phone = clean(body.phone, 40);
    const market = clean(body.market, 60) || 'Qatar';
    const interest = clean(body.interest, 80) || 'Enterprise Demo';
    const portfolioSize = clean(body.portfolioSize, 60) || '51-250 Units';
    const preferredWindow = clean(body.preferredWindow, 80) || 'Morning (09:00-12:00)';
    const message = clean(body.message, 2000);

    if (!name || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return res.status(400).json({ error: 'Valid full name and work email are required.' });
    }

    const referenceId = `KZN-DEMO-${String(1000 + demoInquiries.length + 1)}`;
    const submittedAt = new Date().toISOString();

    demoInquiries.push({
      referenceId,
      name,
      email,
      company,
      phone,
      market,
      interest,
      portfolioSize,
      preferredWindow,
      message,
      submittedAt,
    });

    if (demoInquiries.length > 200) {
      demoInquiries.shift();
    }

    return res.status(201).json({
      status: 'received',
      referenceId,
      submittedAt,
    });
  });

  // Multilingual AI Operations Assistant endpoint (configurable Gemini model, server-side only)
  const handleAiChat = async (req: express.Request, res: express.Response) => {
    try {
      const { query, language, role, userId, moduleId, contextSummary } = req.body ?? {};
      if (typeof query !== 'string' || !query.trim()) {
        return res.status(400).json({ error: 'Query text is required.' });
      }
      if (query.length > 2000) {
        return res.status(400).json({ error: 'Query exceeds maximum length of 2000 characters.' });
      }

      const safeRole: PrimaryRole =
        typeof role === 'string' && ALLOWED_ROLES.has(role as PrimaryRole)
          ? (role as PrimaryRole)
          : 'tenant';
      const safeLang = language === 'ar' ? 'Arabic' : 'English';
      const safeContext =
        typeof contextSummary === 'string'
          ? contextSummary.slice(0, 14000)
          : 'No portfolio context supplied.';
      const intentCategory = classifyAiRequest(query);
      const modelName = getConfiguredAiModel();

      const safeLanguage: 'en' | 'ar' = language === 'ar' ? 'ar' : 'en';
      const apiKey = process.env.GEMINI_API_KEY?.trim();

      if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
        const deterministicAnswer = generateDeterministicChatReply({
          query: query.trim(),
          language: safeLanguage,
          role: safeRole,
          moduleId: typeof moduleId === 'string' ? moduleId : 'general',
          intentCategory,
          contextSummary: safeContext,
        });
        logAiAudit({
          userId: typeof userId === 'string' ? userId : 'anonymous',
          role: safeRole,
          serviceName: 'ContextualAIAssistant',
          action: `${intentCategory} (Deterministic Guard)`,
          model: 'kaizen-deterministic-orchestrator',
          summary: query.trim().slice(0, 140),
        });
        return res.json({
          answer: deterministicAnswer,
          model: 'kaizen-deterministic-orchestrator',
          role: safeRole,
          intentCategory,
          explainability: buildExplainabilityResponse({
            what: `${intentCategory} summary tailored strictly to ${safeRole.replace('_', ' ')}`,
            supportingData: 'Role-scoped verified operational registers from active Kaizen session.',
            limitations:
              'Using verified deterministic register synthesis (configure server GEMINI_API_KEY for conversational LLM expansion).',
            confidence: 'High',
          }),
          timestamp: new Date().toISOString(),
        });
      }

      const ai = new GoogleGenAI({
        apiKey,
        httpOptions: {
          headers: {
            'User-Agent': 'aistudio-build',
          },
        },
      });

      const systemInstruction = `You are Kaizen AI Property Intelligence Assistant supporting Qatar and UAE property operations.
Respond strictly in ${safeLang}.
Active user role: ${safeRole}.
Active module context: ${typeof moduleId === 'string' ? moduleId : 'general'}.
Classified request intent: ${intentCategory}.
Mandatory governance rules:
1. Only cite figures, property IDs, unit numbers, leases, maintenance records, and compliance items present in the provided verified context. Never invent financial performance, ROI, occupancy numbers, distances, or legal conclusions.
2. Obey role permissions strictly:
   - Never reveal another owner's private data to an owner.
   - Never expose private owner financials, internal vendor cost structures, or vendor approval controls to a tenant.
   - Never expose tenant private saved workplace/school locations to owners, agents, or vendors.
   - Never expose unassigned property data or invoice approval powers to a maintenance provider.
3. Explicitly clarify that you cannot approve leases, sign contracts, change rent, approve invoices/payments, select vendors, or alter RBAC permissions—those require human approval.
4. Keep currencies (QAR and AED) strictly separated unless a verified FX reference note is explicitly supplied.
5. Structure answers concisely with clear bullets, citing exact IDs and time periods.`;

      try {
        const response = await ai.models.generateContent({
          model: modelName,
          contents: `Verified Role-Scoped Operational Context:\n${safeContext}\n\nUser Question:\n${query.trim()}`,
          config: {
            systemInstruction,
            thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          },
        });

        logAiAudit({
          userId: typeof userId === 'string' ? userId : 'anonymous',
          role: safeRole,
          serviceName: 'ContextualAIAssistant',
          action: intentCategory,
          model: modelName,
          summary: query.trim().slice(0, 140),
        });

        return res.json({
          answer: response.text ?? '',
          model: modelName,
          role: safeRole,
          intentCategory,
          explainability: buildExplainabilityResponse({
            what: `${intentCategory} response tailored to ${safeRole.replace('_', ' ')}`,
            supportingData: 'Role-scoped verified operational registers from active Kaizen session.',
            confidence: 'High',
          }),
          timestamp: new Date().toISOString(),
        });
      } catch (llmErr) {
        console.warn(
          'Gemini live chat fell back to deterministic orchestration:',
          llmErr instanceof Error ? llmErr.message : llmErr
        );
        const fallbackAnswer = generateDeterministicChatReply({
          query: query.trim(),
          language: safeLanguage,
          role: safeRole,
          moduleId: typeof moduleId === 'string' ? moduleId : 'general',
          intentCategory,
          contextSummary: safeContext,
        });
        return res.json({
          answer: fallbackAnswer,
          model: 'kaizen-deterministic-orchestrator',
          role: safeRole,
          intentCategory,
          explainability: buildExplainabilityResponse({
            what: `${intentCategory} deterministic synthesis for ${safeRole.replace('_', ' ')}`,
            supportingData: 'Role-scoped verified operational registers from active Kaizen session.',
            limitations: 'Live LLM call fell back to verified deterministic register synthesis.',
            confidence: 'High',
          }),
          timestamp: new Date().toISOString(),
        });
      }
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Unexpected AI service error.';
      console.error('AI assistant error:', message);
      return res.status(500).json({
        error: 'Unable to process AI request payload. Please retry.',
      });
    }
  };

  app.post('/api/ai/assistant', handleAiChat);
  app.post('/api/v1/ai/chat', handleAiChat);

  // Tenant AI Natural-Language Property Search Parser
  app.post('/api/v1/ai/property-search', async (req, res) => {
    const body = (req.body ?? {}) as Record<string, unknown>;
    const auth = validateRoleAndScope(body.role ?? 'tenant', ['tenant', 'property_agent', 'owner', 'company_admin']);
    if (!auth.ok) return res.status(403).json({ error: auth.error });

    const query = typeof body.query === 'string' ? body.query.trim() : '';
    if (!query) return res.status(400).json({ error: 'Search query is required.' });

    const intent = await parsePropertySearchIntentServer({
      rawQuery: query,
      userId: typeof body.userId === 'string' ? body.userId : 'tenant-session',
      role: auth.role,
    });
    return res.json({
      intent,
      explainability: buildExplainabilityResponse({
        what: 'Structured real-estate search criteria extracted from natural language query.',
        why: 'Enables verified database matching, budget checks, and multi-location commute scoring.',
        supportingData: `Query tokens parsed via ${intent.parserSource}.`,
        confidence: intent.areaKeywords.length > 0 || intent.bedrooms !== null || intent.maxBudget ? 'High' : 'Moderate',
      }),
    });
  });

  // Server-Side Google Maps Geocoding Proxy (never browser fetch to googleapis.com)
  app.post('/api/v1/locations/geocode', async (req, res) => {
    const body = (req.body ?? {}) as Record<string, unknown>;
    const address = typeof body.address === 'string' ? body.address.trim() : '';
    const regionCode = typeof body.regionCode === 'string' ? body.regionCode.trim() : undefined;
    if (!address || address.length < 3) {
      return res.status(400).json({ error: 'Address string must be at least 3 characters.' });
    }
    const result = await geocodeAddressGoogle(address, regionCode);
    if ('quotaExceeded' in result && result.quotaExceeded) {
      return res.status(429).json(result);
    }
    return res.json(result);
  });

  // Server-Side Google Maps Routes Matrix Proxy (distinguishes real road routes vs straight-line distance)
  app.post('/api/v1/locations/routes', async (req, res) => {
    const body = (req.body ?? {}) as Record<string, unknown>;
    const origin = body.origin as { lat?: number; lng?: number } | undefined;
    const destinations = Array.isArray(body.destinations)
      ? (body.destinations as Array<{ id: string; lat: number; lng: number }>)
      : [];
    const travelMode = (
      ['DRIVE', 'WALK', 'BICYCLE', 'TRANSIT'].includes(String(body.travelMode))
        ? body.travelMode
        : 'DRIVE'
    ) as TravelModeOption;

    if (!origin || typeof origin.lat !== 'number' || typeof origin.lng !== 'number') {
      return res.status(400).json({ error: 'Valid origin coordinates (lat, lng) are required.' });
    }

    const matrix = await computeRoutesMatrixGoogle({
      origin: { lat: origin.lat, lng: origin.lng },
      destinations,
      travelMode,
    });
    if ('quotaExceeded' in matrix && matrix.quotaExceeded) {
      return res.status(429).json(matrix);
    }
    return res.json(matrix);
  });

  // Maintenance AI Ticket Assessment (Role-Validated)
  app.post('/api/v1/ai/maintenance-assessment', async (req, res) => {
    const body = (req.body ?? {}) as Record<string, unknown>;
    const auth = validateRoleAndScope(body.role, [
      'company_admin',
      'owner',
      'tenant',
      'property_agent',
      'maintenance_provider',
    ]);
    if (!auth.ok) return res.status(403).json({ error: auth.error });

    const workOrder = body.workOrder as {
      id: string;
      propertyId: string;
      unitNumber: string;
      category: string;
      priority: string;
      description: string;
      beforeNotes: string;
    };
    if (!workOrder?.id || !workOrder?.description) {
      return res.status(400).json({ error: 'Work order details are required.' });
    }

    const assessment = await generateMaintenanceDiagnosisServer({
      workOrder,
      historyCount: Number(body.historyCount ?? 0),
      vendorNames: Array.isArray(body.vendorNames) ? (body.vendorNames as string[]) : [],
      userId: typeof body.userId === 'string' ? body.userId : 'session',
      role: auth.role,
    });

    return res.json({
      assessment,
      explainability: buildExplainabilityResponse({
        what: `Maintenance AI assessment for work order ${workOrder.id} (${workOrder.category}).`,
        why: 'Helps speed up triage while reserving vendor selection and cost approval for the Owner.',
        supportingData: `${Number(body.historyCount ?? 0)} linked historical ticket(s) & asset records reviewed.`,
        confidence: 'High',
      }),
    });
  });

  // Company Admin AI Marketing Strategy Generator (Admin Only)
  app.post('/api/v1/ai/marketing-strategy', async (req, res) => {
    const body = (req.body ?? {}) as Record<string, unknown>;
    const auth = validateRoleAndScope(body.role, ['company_admin']);
    if (!auth.ok) return res.status(403).json({ error: auth.error });

    const draft = await generateMarketingStrategyServer({
      jurisdiction: String(body.jurisdiction ?? 'Qatar'),
      propertyCategory: String(body.propertyCategory ?? 'Residential'),
      currency: String(body.currency ?? 'QAR'),
      budgetAmount: Number(body.budgetAmount ?? 15000),
      objective: String(body.objective ?? 'Reduce Vacancy'),
      portfolioEvidence: String(body.portfolioEvidence ?? 'Verified vacant unit queue.'),
      userId: typeof body.userId === 'string' ? body.userId : 'admin',
      role: auth.role,
    });
    return res.json({ draft });
  });

  // AI Feedback & Audit Endpoints
  app.post('/api/v1/ai/feedback', (req, res) => {
    const body = (req.body ?? {}) as Record<string, unknown>;
    const auth = validateRoleAndScope(body.role, [
      'company_admin',
      'property_agent',
      'owner',
      'tenant',
      'maintenance_provider',
    ]);
    if (!auth.ok) return res.status(403).json({ error: auth.error });

    const saved = recordAiFeedback({
      userId: typeof body.userId === 'string' ? body.userId : 'session',
      role: auth.role,
      moduleId: typeof body.moduleId === 'string' ? body.moduleId : 'general',
      targetId: typeof body.targetId === 'string' ? body.targetId : undefined,
      rating:
        body.rating === 'not_helpful' || body.rating === 'inaccurate' ? body.rating : 'helpful',
      comment: typeof body.comment === 'string' ? body.comment.slice(0, 600) : '',
    });
    return res.status(201).json({ feedback: saved });
  });

  app.get('/api/v1/ai/audit', (req, res) => {
    const role = String(req.query.role ?? 'company_admin') as PrimaryRole;
    if (!ALLOWED_ROLES.has(role)) return res.status(403).json({ error: 'Invalid role' });
    const logs = getRecentAiAuditLogs(role, typeof req.query.userId === 'string' ? req.query.userId : undefined);
    return res.json({ logs });
  });

  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true, hmr: false },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Kaizen server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer();
