import crypto from 'crypto';
import dns from 'dns/promises';
import dotenv from 'dotenv';
import express, { Request, Response } from 'express';
import net from 'net';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI } from '@google/genai';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const isProduction = process.env.NODE_ENV === 'production';

// Shared server-side Gemini client (GEMINI_API_KEY is never exposed to browser)
function getGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) return null;
  return new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });
}

// In-memory webhook buffer for F6 external web integrations (per runtime instance)
interface IncomingWebhookOrder {
  id: string;
  integrationId: string;
  externalOrderId: string;
  customerName: string;
  customerEmail?: string;
  customerPhone?: string;
  items: Array<{ sku?: string; name: string; quantity: number; unitPrice: number }>;
  total: number;
  paymentMethod: string;
  status: string;
  receivedAt: string;
}

const integrationTokens = new Map<string, string>();
const webhookOrdersStore = new Map<string, IncomingWebhookOrder[]>();

function isPrivateIp(ip: string): boolean {
  if (net.isIPv4(ip)) {
    const parts = ip.split('.').map(Number);
    if (parts[0] === 10) return true;
    if (parts[0] === 127) return true;
    if (parts[0] === 0) return true;
    if (parts[0] === 169 && parts[1] === 254) return true;
    if (parts[0] === 172 && parts[1] >= 16 && parts[1] <= 31) return true;
    if (parts[0] === 192 && parts[1] === 168) return true;
    if (parts[0] >= 224) return true;
    return false;
  }
  if (net.isIPv6(ip)) {
    const normalized = ip.toLowerCase();
    if (normalized === '::1' || normalized === '::') return true;
    if (normalized.startsWith('fc') || normalized.startsWith('fd') || normalized.startsWith('fe80')) return true;
    if (normalized.startsWith('::ffff:')) {
      return isPrivateIp(normalized.replace('::ffff:', ''));
    }
    return false;
  }
  return true;
}

function safeCompare(a: string, b: string): boolean {
  const bufA = Buffer.from(a, 'utf8');
  const bufB = Buffer.from(b, 'utf8');
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

async function startServer() {
  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '1mb' }));

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({
      ok: true,
      service: 'FINANCIAL INTELLIGENCE API',
      aiConfigured: Boolean(process.env.GEMINI_API_KEY?.trim()),
      persistenceMode: 'local-browser-plus-server-webhooks',
    });
  });

  // F5 — Server-side Gemini Financial Intelligence Assistant
  app.post('/api/ai/analyze', async (req: Request, res: Response) => {
    try {
      const { question, contextSnapshot, roleName, periodLabel, companyName, currency, mode } = req.body ?? {};
      const isAdvisor = mode === 'advisor';

      if (typeof question !== 'string' || !question.trim()) {
        res.status(400).json({ error: 'Escribe una pregunta válida para analizar.' });
        return;
      }

      if (question.length > 2000) {
        res.status(400).json({ error: 'La pregunta excede el límite permitido (2.000 caracteres).' });
        return;
      }

      const ai = getGeminiClient();
      if (!ai) {
        res.status(503).json({
          error:
            'El asistente de IA requiere configurar la clave GEMINI_API_KEY en Settings > Secrets del entorno.',
        });
        return;
      }

      const serializedContext = JSON.stringify(contextSnapshot ?? {}, null, 0).slice(0, 28000);

      const systemInstruction = isAdvisor
        ? `Eres el asesor estratégico y financiero de FINANCIAL INTELLIGENCE para la empresa "${String(
            companyName || 'Empresa'
          )}".
Rol autorizado del usuario actual: "${String(roleName || 'Usuario')}".
Moneda: ${String(currency || 'COP')}.

REGLAS:
1. Responde exclusivamente en español claro, cercano, práctico y bien estructurado con viñetas.
2. Puedes responder cualquier pregunta empresarial: evaluar nuevos productos, fijar precios, calcular utilidades proyectadas (1 día, 5 días, 1 semana, 1 mes, 1 año), ventajas, desventajas, riesgos, marketing, reducción de gastos o crecimiento.
3. Cuando menciones cifras reales del negocio, utiliza ÚNICAMENTE las que estén en el JSON adjunto.
4. Cuando hagas proyecciones hipotéticas o cálculos de un nuevo producto, aclara explícitamente que son ESTIMACIONES basadas en los supuestos del usuario (nunca resultados garantizados).
5. Nunca inventes ventas reales ni afirmes haber modificado datos o creado productos.
6. Nunca menciones impuestos tributarios, DIAN, facturación electrónica ni nómina electrónica.
7. Usa formato de moneda colombiana ($ X.XXX COP) para los montos.`
        : `Eres el asistente empresarial integrado de FINANCIAL INTELLIGENCE para la empresa "${String(
            companyName || 'Empresa'
          )}".
Rol autorizado del usuario actual: "${String(roleName || 'Usuario')}".
Período consultado: "${String(periodLabel || 'Período activo')}".
Moneda: ${String(currency || 'COP')}.

REGLAS ESTRICTAS:
1. Responde exclusivamente en español claro, profesional y accionable.
2. Utiliza ÚNICAMENTE las cifras presentes en el snapshot de datos JSON proporcionado abajo.
3. NUNCA inventes números, promedios ni proyecciones como si fueran reales.
4. Si un dato no está presente o el rol del usuario no tiene permiso para verlo (aparece como null o restringido), dilo explícitamente.
5. Cita siempre el período consultado y explica brevemente de qué módulo/sección provienen las cifras (ventas, inventario, gastos, cuentas por cobrar/pagar, flujo de caja).
6. Nunca afirmes que ejecutaste pagos, modificaciones ni cambios financieros: solo analizas y recomiendas.
7. Nunca menciones impuestos tributarios, DIAN, facturación electrónica ni nómina electrónica.
8. Usa formato de moneda colombiana ($ X.XXX COP) cuando correspondan montos. Mantén respuestas concisas, bien estructuradas con viñetas cortas cuando ayude a la lectura.`;

      const interaction = await ai.interactions.create({
        model: 'gemini-helium',
        system_instruction: systemInstruction,
        input: `Pregunta del usuario: ${question.trim()}\n\nContexto disponible (JSON):\n${serializedContext}`,
        store: false,
      });

      const answer = interaction.output_text?.trim();
      if (!answer) {
        res.status(502).json({
          error: 'El modelo no devolvió una respuesta de texto. Intenta reformular la pregunta.',
        });
        return;
      }

      res.json({
        answer,
        periodLabel: String(periodLabel || 'Período activo'),
        roleName: String(roleName || 'Usuario'),
        generatedAt: new Date().toISOString(),
      });
    } catch (error: unknown) {
      const errObj = error as { status?: number; message?: string };
      console.error('AI analysis error:', errObj?.message || error);
      const status = errObj?.status;
      if (status === 429) {
        res.status(429).json({
          error:
            'Se alcanzó el límite temporal de solicitudes de IA. Espera unos segundos o revisa tu plan en Settings > Secrets.',
        });
        return;
      }
      if (status === 401 || status === 403) {
        res.status(403).json({
          error: 'No se pudo autenticar la solicitud de IA. Verifica la clave configurada en Settings > Secrets.',
        });
        return;
      }
      res.status(500).json({
        error: 'Ocurrió un error al consultar el asistente empresarial. Intenta nuevamente.',
      });
    }
  });

  // Customer satisfaction feedback store (QR post-sale survey)
  interface CustomerFeedbackEntry {
    id: string;
    saleNumber: string;
    companyName: string;
    branchName: string;
    rating: number;
    serviceRating: number;
    qualityRating: number;
    speedRating: number;
    priceRating: number;
    tags: string[];
    customerName: string;
    customerEmail: string;
    comment: string;
    targetEmail: string;
    createdAt: string;
  }

  const FEEDBACK_TARGET_EMAIL = process.env.FEEDBACK_EMAIL?.trim() || 'smartsolutionsbusiness.web@gmail.com';
  const feedbackStore: CustomerFeedbackEntry[] = [];
  const clampStar = (v: unknown, fallback: number) => {
    const n = Math.round(Number(v));
    return Number.isFinite(n) && n >= 1 && n <= 5 ? n : fallback;
  };

  app.post('/api/feedback', (req: Request, res: Response) => {
    try {
      const {
        saleNumber,
        companyName,
        branchName,
        rating,
        serviceRating,
        qualityRating,
        speedRating,
        priceRating,
        tags,
        customerName,
        customerEmail,
        comment,
      } = req.body ?? {};
      const numRating = Math.round(Number(rating));
      if (!Number.isFinite(numRating) || numRating < 1 || numRating > 5) {
        res.status(400).json({ error: 'Selecciona una calificación entre 1 y 5 estrellas.' });
        return;
      }

      const entry: CustomerFeedbackEntry = {
        id: `fb_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
        saleNumber: typeof saleNumber === 'string' ? saleNumber.slice(0, 40) : '',
        companyName: typeof companyName === 'string' ? companyName.slice(0, 120) : 'FINANCIAL INTELLIGENCE',
        branchName: typeof branchName === 'string' ? branchName.slice(0, 120) : '',
        rating: numRating,
        serviceRating: clampStar(serviceRating, numRating),
        qualityRating: clampStar(qualityRating, numRating),
        speedRating: clampStar(speedRating, numRating),
        priceRating: clampStar(priceRating, numRating),
        tags: Array.isArray(tags) ? tags.filter((t): t is string => typeof t === 'string').slice(0, 10) : [],
        customerName: typeof customerName === 'string' ? customerName.trim().slice(0, 120) : 'Anónimo',
        customerEmail: typeof customerEmail === 'string' ? customerEmail.trim().slice(0, 160) : '',
        comment: typeof comment === 'string' ? comment.trim().slice(0, 1500) : '',
        targetEmail: FEEDBACK_TARGET_EMAIL,
        createdAt: new Date().toISOString(),
      };

      feedbackStore.unshift(entry);
      if (feedbackStore.length > 500) feedbackStore.pop();

      res.status(201).json({
        ok: true,
        entry,
        targetEmail: FEEDBACK_TARGET_EMAIL,
        emailDispatched: false,
      });
    } catch {
      res.status(500).json({ error: 'No se pudo guardar la calificación.' });
    }
  });

  app.get('/api/feedback', (req: Request, res: Response) => {
    const companyFilter = typeof req.query.company === 'string' ? req.query.company.trim().toLowerCase() : '';
    const branchFilter = typeof req.query.branch === 'string' ? req.query.branch.trim().toLowerCase() : '';
    const items = feedbackStore
      .filter((it) => {
        if (companyFilter && it.companyName.toLowerCase() !== companyFilter) return false;
        if (branchFilter && branchFilter !== 'all' && it.branchName.toLowerCase() !== branchFilter) return false;
        return true;
      })
      .slice(0, 200);
    res.json({
      targetEmail: FEEDBACK_TARGET_EMAIL,
      items,
      storageNotice: 'Las respuestas en el servidor se conservan en memoria mientras el servicio esté activo.',
    });
  });

  // F6 — SSRF-safe URL validation & connectivity check for "Conectar mi página web"
  app.post('/api/integrations/validate-url', async (req: Request, res: Response) => {
    try {
      const { url } = req.body ?? {};
      if (typeof url !== 'string' || !url.trim()) {
        res.status(400).json({ valid: false, message: 'Introduce una dirección web válida.' });
        return;
      }

      let parsed: URL;
      try {
        parsed = new URL(url.trim());
      } catch {
        res.status(400).json({ valid: false, message: 'El formato de la URL no es válido (usa https://...).' });
        return;
      }

      if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
        res.status(400).json({
          valid: false,
          message: 'Solo se permiten direcciones con protocolo HTTP o HTTPS.',
        });
        return;
      }

      const hostname = parsed.hostname.toLowerCase();
      if (
        hostname === 'localhost' ||
        hostname.endsWith('.localhost') ||
        hostname.endsWith('.local') ||
        hostname.endsWith('.internal')
      ) {
        res.status(400).json({
          valid: false,
          message: 'Por seguridad, no se permiten direcciones locales ni privadas.',
        });
        return;
      }

      // Resolve DNS to block SSRF to internal networks
      try {
        const lookup = await dns.lookup(hostname);
        if (isPrivateIp(lookup.address)) {
          res.status(400).json({
            valid: false,
            message: 'La dirección resuelve a una red privada no permitida.',
          });
          return;
        }
      } catch {
        res.json({
          valid: true,
          reachable: false,
          status: 'requires_api',
          message:
            'El formato URL es válido, pero no fue posible resolver el dominio desde el servidor. Verifica el DNS o utiliza el webhook REST para conectar tu tienda.',
        });
        return;
      }

      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 4500);
      try {
        const response = await fetch(parsed.toString(), {
          method: 'HEAD',
          redirect: 'manual',
          signal: controller.signal,
          headers: { 'User-Agent': 'FinancialIntelligence-Connector/1.0' },
        });
        clearTimeout(timeout);
        const contentType = response.headers.get('content-type') || '';
        const isJsonApi = contentType.includes('application/json');
        res.json({
          valid: true,
          reachable: response.status < 500,
          httpStatus: response.status,
          contentType,
          status: isJsonApi ? 'api_detected' : 'requires_webhook',
          message: isJsonApi
            ? `Respuesta HTTP ${response.status} con JSON detectada. Configura el token de webhook y el mapeo de productos/pedidos para completar la sincronización.`
            : `Dominio accesible (HTTP ${response.status}). Al ser una página web estándar sin endpoint JSON público, requiere integrar nuestro webhook REST con el token generado.`,
        });
      } catch {
        clearTimeout(timeout);
        res.json({
          valid: true,
          reachable: false,
          status: 'requires_webhook',
          message:
            'URL válida, pero no respondió en el tiempo esperado. Esto es común si el sitio bloquea solicitudes HEAD o no expone API pública; usa el webhook REST para enviar pedidos.',
        });
      }
    } catch {
      res.status(500).json({ valid: false, message: 'No fue posible validar la dirección en este momento.' });
    }
  });

  // Register integration token in runtime memory for webhook verification
  app.post('/api/integrations/register-token', (req: Request, res: Response) => {
    const { integrationId, token } = req.body ?? {};
    if (
      typeof integrationId !== 'string' ||
      !/^[a-zA-Z0-9_-]{3,80}$/.test(integrationId) ||
      typeof token !== 'string' ||
      token.length < 16 ||
      token.length > 160
    ) {
      res.status(400).json({ error: 'Identificador de integración o token inválido.' });
      return;
    }
    integrationTokens.set(integrationId, token);
    res.json({ ok: true, integrationId });
  });

  // F6 — External Webhook receiver for incoming web orders (idempotent)
  app.post('/api/webhooks/orders/:integrationId', (req: Request, res: Response) => {
    const integrationId = String(req.params.integrationId || '');
    if (!/^[a-zA-Z0-9_-]{3,80}$/.test(integrationId)) {
      res.status(400).json({ error: 'Identificador de integración inválido.' });
      return;
    }

    const expectedToken = integrationTokens.get(integrationId);
    const providedToken = String(req.headers['x-fi-token'] || '');
    if (!expectedToken || !providedToken || !safeCompare(expectedToken, providedToken)) {
      res.status(401).json({ error: 'Token de integración ausente o inválido.' });
      return;
    }

    const body = req.body ?? {};
    const externalOrderId = typeof body.externalOrderId === 'string' ? body.externalOrderId.trim() : '';
    const customerName = typeof body.customerName === 'string' ? body.customerName.trim() : 'Cliente web';
    const items = Array.isArray(body.items) ? body.items : [];
    const total = Number(body.total);

    if (!externalOrderId || items.length === 0 || !Number.isFinite(total) || total < 0) {
      res.status(400).json({
        error: 'Payload inválido. Requiere externalOrderId, items[] y total numérico >= 0.',
      });
      return;
    }

    const existing = webhookOrdersStore.get(integrationId) || [];
    if (existing.some((o) => o.externalOrderId === externalOrderId)) {
      res.status(409).json({
        ok: false,
        duplicate: true,
        message: 'Pedido duplicado omitido por idempotencia.',
        externalOrderId,
      });
      return;
    }

    const order: IncomingWebhookOrder = {
      id: `wh_${crypto.randomBytes(6).toString('hex')}`,
      integrationId,
      externalOrderId: externalOrderId.slice(0, 80),
      customerName: customerName.slice(0, 120),
      customerEmail: typeof body.customerEmail === 'string' ? body.customerEmail.slice(0, 120) : undefined,
      customerPhone: typeof body.customerPhone === 'string' ? body.customerPhone.slice(0, 40) : undefined,
      items: items.slice(0, 100).map((it: Record<string, unknown>) => ({
        sku: typeof it.sku === 'string' ? it.sku.slice(0, 60) : undefined,
        name: String(it.name || 'Producto').slice(0, 120),
        quantity: Math.max(1, Number(it.quantity) || 1),
        unitPrice: Math.max(0, Number(it.unitPrice) || 0),
      })),
      total,
      paymentMethod: typeof body.paymentMethod === 'string' ? body.paymentMethod.slice(0, 40) : 'Por confirmar',
      status: 'Recibido',
      receivedAt: new Date().toISOString(),
    };

    webhookOrdersStore.set(integrationId, [order, ...existing].slice(0, 200));
    res.status(201).json({ ok: true, order });
  });

  app.get('/api/webhooks/orders/:integrationId', (req: Request, res: Response) => {
    const integrationId = String(req.params.integrationId || '');
    const expectedToken = integrationTokens.get(integrationId);
    const providedToken = String(req.headers['x-fi-token'] || '');
    if (!expectedToken || !providedToken || !safeCompare(expectedToken, providedToken)) {
      res.status(401).json({ error: 'Token de integración ausente o inválido.' });
      return;
    }
    res.json({ orders: webhookOrdersStore.get(integrationId) || [] });
  });

  if (!isProduction) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true, hmr: false, ws: false },
      appType: 'spa',
    });
    // HMR WebSockets are disabled in this preview environment; keep @vite/client
    // style/module exports intact while skipping the failing ws connect().
    app.get('/@vite/client', async (_req: Request, res: Response, next) => {
      try {
        const result = await vite.transformRequest('/@vite/client');
        if (!result?.code) return next();
        const patched = result.code.replace(
          'transport.connect(createHMRHandler(handleMessage));',
          '/* HMR WebSocket disabled in preview environment */'
        );
        res.setHeader('Cache-Control', 'no-cache');
        res.type('text/javascript').send(patched);
      } catch (err) {
        next(err);
      }
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`FINANCIAL INTELLIGENCE server listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
