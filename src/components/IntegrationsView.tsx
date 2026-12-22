import { useState } from 'react';
import { Check, Copy, Globe, RefreshCw, Webhook } from 'lucide-react';
import { Branch, Company, PermissionSet, SyncLog, WebIntegration, WebOrder } from '../types/erp';
import { formatDateTime } from '../utils/format';
import { Modal } from './Modal';

interface IntegrationsViewProps {
  company: Company;
  branches: Branch[];
  integrations: WebIntegration[];
  syncLogs: SyncLog[];
  permissions: PermissionSet;
  onAddIntegration: (payload: {
    name: string;
    siteUrl: string;
    syncProducts: boolean;
    syncOrders: boolean;
    syncCustomers: boolean;
    syncInventory: boolean;
    status: WebIntegration['status'];
    lastMessage: string;
  }) => WebIntegration;
  onUpdateIntegration: (id: string, patch: Partial<WebIntegration>, logMsg?: string) => void;
  onIngestOrder: (order: Omit<WebOrder, 'id' | 'companyId' | 'receivedAt'>) => boolean;
}

export function IntegrationsView({
  company,
  branches,
  integrations,
  syncLogs,
  permissions,
  onAddIntegration,
  onUpdateIntegration,
  onIngestOrder,
}: IntegrationsViewProps) {
  const [connectOpen, setConnectOpen] = useState(false);
  const [name, setName] = useState('');
  const [siteUrl, setSiteUrl] = useState('');
  const [syncProducts, setSyncProducts] = useState(true);
  const [syncOrders, setSyncOrders] = useState(true);
  const [syncCustomers, setSyncCustomers] = useState(true);
  const [syncInventory, setSyncInventory] = useState(true);
  const [validating, setValidating] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  if (!permissions.configureIntegrations) {
    return (
      <div className="rounded-xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-600">
        Tu rol actual no tiene permisos para administrar integraciones web.
      </div>
    );
  }

  const validateUrlServer = async (targetUrl: string) => {
    try {
      const resp = await fetch('/api/integrations/validate-url', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ url: targetUrl }),
      });
      return await resp.json();
    } catch {
      return {
        valid: false,
        status: 'error',
        message: 'No se pudo consultar el servicio de validación.',
      };
    }
  };

  const registerTokenOnServer = async (integrationId: string, token: string) => {
    try {
      await fetch('/api/integrations/register-token', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ integrationId, token }),
      });
    } catch {
      // Ignore if offline
    }
  };

  const handleConnectSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!siteUrl.trim()) return;
    setValidating(true);
    const result = await validateUrlServer(siteUrl.trim());
    setValidating(false);

    const status: WebIntegration['status'] = !result.valid
      ? 'Error'
      : result.status === 'api_detected'
      ? 'Webhook listo'
      : 'Requiere API / Webhook';

    const created = onAddIntegration({
      name: name.trim() || siteUrl.trim(),
      siteUrl: siteUrl.trim(),
      syncProducts,
      syncOrders,
      syncCustomers,
      syncInventory,
      status,
      lastMessage: result.message || 'URL validada.',
    });
    await registerTokenOnServer(created.id, created.webhookToken);

    setConnectOpen(false);
    setName('');
    setSiteUrl('');
  };

  const handleRevalidate = async (integ: WebIntegration) => {
    const result = await validateUrlServer(integ.siteUrl);
    await registerTokenOnServer(integ.id, integ.webhookToken);
    const nextStatus: WebIntegration['status'] = !result.valid
      ? 'Error'
      : result.status === 'api_detected'
      ? 'Webhook listo'
      : 'Requiere API / Webhook';
    onUpdateIntegration(
      integ.id,
      { status: nextStatus, lastCheckedAt: new Date().toISOString(), lastMessage: result.message },
      result.message
    );
  };

  const handleCopy = async (text: string, id: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      window.setTimeout(() => setCopiedId(null), 1800);
    } catch {
      // Ignore clipboard failures
    }
  };

  const handleTestWebhookOrder = (integ: WebIntegration) => {
    onIngestOrder({
      externalOrderId: `TEST-${Math.floor(1000 + Math.random() * 9000)}`,
      integrationId: integ.id,
      sourceName: `${integ.name} (Prueba local)`,
      branchId: branches[0]?.id || '',
      customerName: 'Cliente Prueba Webhook',
      customerEmail: 'prueba@ejemplo.co',
      items: [{ sku: 'TEC-K801', name: 'Teclado Mecánico Inalámbrico K8', quantity: 1, unitPrice: 229000 }],
      total: 229000,
      paymentMethod: 'Transferencia',
      status: 'Recibido',
      syncState: 'Sincronizado',
    });
  };

  const origin = typeof window !== 'undefined' ? window.location.origin : 'https://tu-instancia.app';

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-5">
        <div>
          <h2 className="font-display text-base font-semibold text-slate-900">Integraciones web universales (F6)</h2>
          <p className="mt-0.5 max-w-2xl text-xs text-slate-500">
            Conecta cualquier página web propia o tienda en línea mediante API REST y webhooks seguros con prevención de duplicados. No solicitamos contraseñas de tu sitio.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setConnectOpen(true)}
          className="inline-flex items-center gap-1.5 rounded-lg bg-[#1D4ED8] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#1E40AF] whitespace-nowrap shrink-0"
        >
          <Globe className="h-4 w-4" />
          Conectar mi página web
        </button>
      </div>

      <div className="space-y-4">
        {integrations.map((integ) => {
          const webhookUrl = `${origin}/api/webhooks/orders/${integ.id}`;
          return (
            <div key={integ.id} className="rounded-xl border border-slate-200 bg-white p-5 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
              <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 pb-4">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="font-display text-sm font-semibold text-slate-900">{integ.name}</h3>
                    <span className="text-xs text-slate-400">·</span>
                    <span
                      className={`text-xs font-medium ${
                        integ.status === 'Webhook listo'
                          ? 'text-emerald-700'
                          : integ.status === 'Error'
                          ? 'text-red-700'
                          : 'text-amber-700'
                      }`}
                    >
                      {integ.status}
                    </span>
                  </div>
                  <p className="mt-0.5 font-mono text-xs text-slate-500">{integ.siteUrl}</p>
                </div>

                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => handleRevalidate(integ)}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                  >
                    <RefreshCw className="h-3.5 w-3.5" />
                    Validar URL
                  </button>
                  <button
                    type="button"
                    onClick={() => handleTestWebhookOrder(integ)}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-blue-200 bg-blue-50/60 px-3 py-1.5 text-xs font-medium text-blue-700 hover:bg-blue-50"
                  >
                    <Webhook className="h-3.5 w-3.5" />
                    Probar pedido (demo)
                  </button>
                </div>
              </div>

              <p className="mt-3 text-xs text-slate-600">{integ.lastMessage}</p>

              <div className="mt-4 grid grid-cols-1 gap-3 lg:grid-cols-2">
                <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-slate-700">Endpoint Webhook (POST)</span>
                    <button
                      type="button"
                      onClick={() => handleCopy(webhookUrl, `${integ.id}_url`)}
                      className="inline-flex items-center gap-1 text-blue-700 hover:underline"
                    >
                      {copiedId === `${integ.id}_url` ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
                      {copiedId === `${integ.id}_url` ? 'Copiado' : 'Copiar'}
                    </button>
                  </div>
                  <p className="mt-1 break-all font-mono text-[11px] text-slate-600">{webhookUrl}</p>
                </div>

                <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-slate-700">Header X-FI-Token</span>
                    <button
                      type="button"
                      onClick={() => handleCopy(integ.webhookToken, `${integ.id}_tok`)}
                      className="inline-flex items-center gap-1 text-blue-700 hover:underline"
                    >
                      {copiedId === `${integ.id}_tok` ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
                      {copiedId === `${integ.id}_tok` ? 'Copiado' : 'Copiar'}
                    </button>
                  </div>
                  <p className="mt-1 break-all font-mono text-[11px] text-slate-600">{integ.webhookToken}</p>
                </div>
              </div>

              <div className="mt-3 flex flex-wrap gap-4 text-[11px] text-slate-500">
                <span>Productos: {integ.syncProducts ? 'Sí' : 'No'}</span>
                <span>Pedidos: {integ.syncOrders ? 'Sí' : 'No'}</span>
                <span>Clientes: {integ.syncCustomers ? 'Sí' : 'No'}</span>
                <span>Existencias: {integ.syncInventory ? 'Sí' : 'No'}</span>
              </div>
            </div>
          );
        })}
      </div>

      {/* Sync logs */}
      <div className="rounded-xl border border-slate-200 bg-white p-5">
        <h3 className="font-display text-sm font-semibold text-slate-900">Historial de validación y sincronización</h3>
        <div className="mt-3 divide-y divide-slate-100 text-xs">
          {syncLogs.slice(0, 12).map((log) => (
            <div key={log.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5">
              <span className="text-slate-700">
                <strong className={log.status === 'error' ? 'text-red-700' : log.status === 'ok' ? 'text-emerald-700' : 'text-amber-700'}>
                  {log.direction.toUpperCase()}
                </strong>{' '}
                — {log.message}
              </span>
              <span className="font-mono text-[11px] text-slate-400">{formatDateTime(log.createdAt)}</span>
            </div>
          ))}
        </div>
      </div>

      <div className="rounded-xl border border-slate-200 bg-white p-5 text-xs text-slate-600">
        <h3 className="font-display text-sm font-semibold text-slate-900">Guía técnica rápida para {company.name}</h3>
        <p className="mt-1">
          Si tu página web fue hecha a medida, WordPress, Wix, Webflow o cualquier otro sistema, envía una solicitud <code className="font-mono">POST</code> con el encabezado <code className="font-mono">X-FI-Token</code> y este cuerpo JSON (el campo <code className="font-mono">externalOrderId</code> garantiza idempotencia sin duplicar pedidos):
        </p>
        <pre className="mt-3 overflow-x-auto rounded-lg bg-[#0F1D32] p-3 font-mono text-[11px] text-slate-100">
{`{
  "externalOrderId": "WEB-1045",
  "customerName": "Ana Pérez",
  "customerEmail": "ana@cliente.co",
  "paymentMethod": "Nequi",
  "total": 129000,
  "items": [{ "sku": "ENE-C065", "name": "Cargador Rápido 65W", "quantity": 1, "unitPrice": 129000 }]
}`}
        </pre>
      </div>

      <Modal open={connectOpen} title="Conectar mi página web" subtitle="Validaremos la dirección de forma segura antes de asociarla." onClose={() => setConnectOpen(false)}>
        <form onSubmit={handleConnectSubmit} className="space-y-4 text-xs">
          <div>
            <label className="font-medium text-slate-700">Nombre de la tienda / canal</label>
            <input
              required
              placeholder="Ej. Tienda Online Principal"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2"
            />
          </div>
          <div>
            <label className="font-medium text-slate-700">URL de tu página web</label>
            <input
              required
              type="url"
              placeholder="https://mitienda.com"
              value={siteUrl}
              onChange={(e) => setSiteUrl(e.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 font-mono"
            />
          </div>
          <div className="grid grid-cols-2 gap-2">
            <label className="flex items-center gap-2 text-slate-700">
              <input type="checkbox" checked={syncProducts} onChange={(e) => setSyncProducts(e.target.checked)} />
              Sincronizar productos
            </label>
            <label className="flex items-center gap-2 text-slate-700">
              <input type="checkbox" checked={syncOrders} onChange={(e) => setSyncOrders(e.target.checked)} />
              Sincronizar pedidos
            </label>
            <label className="flex items-center gap-2 text-slate-700">
              <input type="checkbox" checked={syncCustomers} onChange={(e) => setSyncCustomers(e.target.checked)} />
              Sincronizar clientes
            </label>
            <label className="flex items-center gap-2 text-slate-700">
              <input type="checkbox" checked={syncInventory} onChange={(e) => setSyncInventory(e.target.checked)} />
              Sincronizar existencias
            </label>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setConnectOpen(false)} className="rounded-lg px-4 py-2 text-slate-600 hover:bg-slate-100">
              Cancelar
            </button>
            <button
              type="submit"
              disabled={validating}
              className="rounded-lg bg-[#1D4ED8] px-4 py-2 font-semibold text-white hover:bg-[#1E40AF] disabled:opacity-50"
            >
              {validating ? 'Validando URL...' : 'Validar y crear conexión'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
