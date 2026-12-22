import React from 'react';
import {
  BarChart3,
  BookOpen,
  Boxes,
  Building2,
  Calculator,
  Clock,
  CreditCard,
  FileBarChart2,
  Globe,
  Home,
  Layers,
  PanelLeftClose,
  PanelLeftOpen,
  Receipt,
  Settings,
  ShoppingBag,
  ShoppingCart,
  Sparkles,
  Tag,
  TrendingDown,
  TrendingUp,
  Truck,
  UserCheck,
  Users,
  Wallet,
  Webhook,
  X,
  ArrowDownCircle,
  ArrowUpCircle,
  Scale,
  Banknote,
  Activity,
  Bot,
  BrainCircuit,
  LineChart,
  SlidersHorizontal,
  Award,
  CalendarDays,
  CheckSquare,
  FileText,
  GitCompare,
  Handshake,
  Percent,
  PieChart,
  QrCode,
  ShieldCheck,
  Target,
  Zap,
} from 'lucide-react';
import { ModuleId } from '../types/erp';

export interface NavItem {
  id: ModuleId;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  badge?: number;
}

export interface NavGroup {
  title: string;
  items: NavItem[];
}

export function getNavGroups(counts: { pendingSales: number; webOrders: number; lowStock: number }): NavGroup[] {
  return [
    {
      title: 'OPERACIÓN',
      items: [
        { id: 'dashboard', label: 'Inicio', icon: Home },
        { id: 'sales', label: 'Ventas', icon: Receipt },
        { id: 'pending_sales', label: 'Ventas pendientes', icon: Clock },
        { id: 'web_orders', label: 'Pedidos web', icon: Globe },
        { id: 'quotations', label: 'Cotizaciones PDF', icon: FileText },
      ],
    },
    {
      title: 'PUNTO DE VENTA',
      items: [
        { id: 'pos', label: 'Punto de venta', icon: ShoppingCart },
        { id: 'products', label: 'Productos', icon: ShoppingBag },
        { id: 'inventory', label: 'Inventario', icon: Boxes },
        { id: 'categories', label: 'Categorías', icon: Tag },
        { id: 'departments', label: 'Departamentos', icon: Layers },
        { id: 'purchases', label: 'Compras', icon: Truck },
        { id: 'suppliers', label: 'Proveedores', icon: Building2 },
        { id: 'expenses', label: 'Gastos', icon: TrendingDown },
        { id: 'supplier_expenses', label: 'Gastos de proveedores', icon: Banknote },
      ],
    },
    {
      title: 'FINANZAS',
      items: [
        { id: 'accounting', label: 'Contabilidad administrativa', icon: BookOpen },
        { id: 'finance', label: 'Finanzas', icon: Calculator },
        { id: 'accounts', label: 'Cuentas', icon: Wallet },
        { id: 'income', label: 'Ingresos', icon: TrendingUp },
        { id: 'costs', label: 'Costos', icon: CreditCard },
        { id: 'receivables', label: 'Cuentas por cobrar', icon: ArrowDownCircle },
        { id: 'payables', label: 'Cuentas por pagar', icon: ArrowUpCircle },
        { id: 'equity', label: 'Saldos y patrimonio', icon: Scale },
        { id: 'cash_flow', label: 'Flujo de caja', icon: Activity },
        { id: 'budgets', label: 'Presupuestos', icon: PieChart },
        { id: 'financial_calendar', label: 'Calendario financiero', icon: CalendarDays },
      ],
    },
    {
      title: 'ORGANIZACIÓN',
      items: [
        { id: 'customers', label: 'Clientes y fidelización', icon: Users },
        { id: 'crm', label: 'CRM comercial', icon: Handshake },
        { id: 'branches', label: 'Sucursales', icon: Building2 },
        { id: 'branch_comparison', label: 'Comparar sucursales', icon: GitCompare },
        { id: 'users', label: 'Usuarios e integrantes', icon: UserCheck },
        { id: 'employees', label: 'Empleados', icon: Users },
        { id: 'staff_performance', label: 'Rendimiento personal', icon: Award },
        { id: 'tasks', label: 'Tareas y actividades', icon: CheckSquare },
      ],
    },
    {
      title: 'ANÁLISIS',
      items: [
        { id: 'analysis_ai', label: 'Asistente IA y Guía', icon: Bot },
        { id: 'business_intelligence', label: 'Inteligencia empresarial', icon: BrainCircuit },
        { id: 'sales_prediction', label: 'Predicción de ventas', icon: LineChart },
        { id: 'business_simulator', label: 'Simulador empresarial', icon: SlidersHorizontal },
        { id: 'profitability', label: 'Rentabilidad productos', icon: Percent },
        { id: 'business_goals', label: 'Objetivos y metas', icon: Target },
        { id: 'qr_surveys', label: 'Encuestas QR', icon: QrCode },
        { id: 'reports', label: 'Reportes', icon: FileBarChart2 },
        { id: 'statistics', label: 'Estadísticas', icon: BarChart3 },
      ],
    },
    {
      title: 'SISTEMA',
      items: [
        { id: 'automations', label: 'Automatizaciones', icon: Zap },
        { id: 'audit_backups', label: 'Auditoría y respaldos', icon: ShieldCheck },
        { id: 'ai', label: 'Inteligencia artificial', icon: Sparkles },
        { id: 'integrations', label: 'Integraciones web', icon: Webhook },
        { id: 'settings', label: 'Configuración', icon: Settings },
      ],
    },
  ];
}

export const MODULE_TITLES: Record<ModuleId, string> = {
  dashboard: 'Inicio',
  sales: 'Ventas',
  pending_sales: 'Ventas pendientes (F3)',
  web_orders: 'Pedidos web',
  pos: 'Punto de venta',
  products: 'Productos',
  inventory: 'Inventario',
  categories: 'Categorías',
  departments: 'Departamentos',
  purchases: 'Compras',
  suppliers: 'Proveedores',
  expenses: 'Gastos',
  supplier_expenses: 'Gastos de proveedores',
  accounting: 'Contabilidad administrativa',
  finance: 'Finanzas',
  accounts: 'Cuentas',
  income: 'Ingresos',
  costs: 'Costos',
  receivables: 'Cuentas por cobrar',
  payables: 'Cuentas por pagar',
  equity: 'Saldos y patrimonio',
  cash_flow: 'Flujo de caja',
  customers: 'Clientes',
  branches: 'Sucursales',
  users: 'Usuarios e integrantes',
  employees: 'Empleados y gastos asociados',
  reports: 'Reportes',
  statistics: 'Estadísticas (F4)',
  business_intelligence: 'BUSINESS INTELLIGENCE',
  sales_prediction: 'SALES PREDICTION AI',
  business_simulator: 'BUSINESS SIMULATOR AI',
  analysis_ai: 'Asistente IA, Evaluador y Guía',
  ai: 'Inteligencia artificial (F5)',
  integrations: 'Integraciones web (F6)',
  settings: 'Configuración',
  qr_surveys: 'Encuestas QR',
  audit_backups: 'Auditoría y respaldos',
  branch_comparison: 'Comparación de sucursales',
  automations: 'Automatizaciones empresariales',
  profitability: 'Rentabilidad por producto',
  budgets: 'Presupuestos inteligentes',
  staff_performance: 'Rendimiento de empleados',
  tasks: 'Tareas y actividades',
  crm: 'CRM comercial',
  quotations: 'Cotizaciones y propuestas PDF',
  financial_calendar: 'Calendario financiero',
  business_goals: 'Objetivos y metas',
};

interface SidebarProps {
  activeModule: ModuleId;
  onSelect: (id: ModuleId) => void;
  collapsed: boolean;
  onToggleCollapse: () => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
  counts: { pendingSales: number; webOrders: number; lowStock: number };
  companyLogo?: string;
}

export function Sidebar({
  activeModule,
  onSelect,
  collapsed,
  onToggleCollapse,
  mobileOpen,
  onCloseMobile,
  counts,
  companyLogo,
}: SidebarProps) {
  const groups = getNavGroups(counts);

  const handleSelect = (id: ModuleId) => {
    onSelect(id);
    onCloseMobile();
  };

  const renderContent = (isMobile: boolean) => {
    const isNarrow = !isMobile && collapsed;
    return (
      <div className="flex h-full flex-col bg-[#0F1D32] text-slate-200 select-none">
        {/* Brand lockup */}
        <div
          className={`flex h-16 shrink-0 items-center border-b border-white/10 ${
            isNarrow ? 'justify-center px-2' : 'justify-between px-4'
          }`}
        >
          <button
            type="button"
            onClick={() => handleSelect('dashboard')}
            className="flex items-center gap-2.5 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-400 rounded-md"
            title="FINANCIAL INTELLIGENCE"
          >
            <img
              src={companyLogo || '/icon.svg'}
              alt="Logo Financial Intelligence"
              className="h-8 w-8 shrink-0 rounded-lg bg-white/10 object-cover"
            />
            {!isNarrow && (
              <span className="font-display text-xs font-bold tracking-wide text-white whitespace-nowrap">
                FINANCIAL INTELLIGENCE
              </span>
            )}
          </button>

          {isMobile && (
            <button
              type="button"
              onClick={onCloseMobile}
              aria-label="Cerrar menú"
              className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-slate-300 hover:bg-white/10 hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>

        {/* Navigation sections */}
        <nav
          aria-label="Menú principal"
          className="sidebar-scroll flex-1 space-y-5 overflow-y-auto px-2.5 py-4"
        >
          {groups.map((group) => (
            <div key={group.title}>
              {!isNarrow && (
                <div className="mb-1.5 px-2.5 text-[10px] font-semibold tracking-wider text-slate-400">
                  {group.title}
                </div>
              )}
              <div className="space-y-0.5">
                {group.items.map((item) => {
                  const Icon = item.icon;
                  const active = activeModule === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => handleSelect(item.id)}
                      title={isNarrow ? item.label : undefined}
                      className={`group flex w-full items-center rounded-lg px-2.5 py-2 text-[13px] font-medium transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-400 ${
                        isNarrow ? 'justify-center' : 'justify-between gap-2'
                      } ${
                        active
                          ? 'bg-[#1D4ED8] text-white shadow-sm'
                          : 'text-slate-300 hover:bg-white/[0.07] hover:text-white'
                      }`}
                    >
                      <span className="flex min-w-0 items-center gap-2.5">
                        <Icon
                          className={`h-4 w-4 shrink-0 ${
                            active ? 'text-white' : 'text-slate-400 group-hover:text-white'
                          }`}
                        />
                        {!isNarrow && <span className="truncate whitespace-nowrap">{item.label}</span>}
                      </span>
                      {!isNarrow && typeof item.badge === 'number' && item.badge > 0 && (
                        <span
                          className={`font-mono text-[11px] tabular-nums ${
                            active ? 'text-blue-100' : 'text-amber-300'
                          }`}
                        >
                          {item.badge}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </nav>

        {/* Collapse control on desktop */}
        {!isMobile && (
          <div className="shrink-0 border-t border-white/10 p-2.5">
            <button
              type="button"
              onClick={onToggleCollapse}
              className={`flex w-full items-center rounded-lg px-2.5 py-2 text-xs font-medium text-slate-300 transition-colors hover:bg-white/10 hover:text-white ${
                isNarrow ? 'justify-center' : 'justify-between'
              }`}
              title={isNarrow ? 'Expandir menú' : 'Contraer menú'}
            >
              {!isNarrow && <span className="whitespace-nowrap">Contraer menú</span>}
              {isNarrow ? (
                <PanelLeftOpen className="h-4 w-4 shrink-0" />
              ) : (
                <PanelLeftClose className="h-4 w-4 shrink-0" />
              )}
            </button>
          </div>
        )}
      </div>
    );
  };

  return (
    <>
      <aside
        className={`no-print hidden h-screen shrink-0 transition-[width] duration-200 lg:sticky lg:top-0 lg:block ${
          collapsed ? 'w-[68px]' : 'w-[252px]'
        }`}
      >
        {renderContent(false)}
      </aside>

      {mobileOpen && (
        <div className="no-print fixed inset-0 z-50 flex lg:hidden" role="dialog" aria-modal="true">
          <div
            className="fixed inset-0 bg-slate-950/50 backdrop-blur-[1px]"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <aside className="relative z-10 h-full w-[264px] max-w-[85vw] shadow-2xl">
            {renderContent(true)}
          </aside>
        </div>
      )}
    </>
  );
}
