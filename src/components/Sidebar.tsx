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
  MessageSquare,
  PanelLeftClose,
  PanelLeftOpen,
  Receipt,
  Settings,
  ShoppingBag,
  ShoppingCart,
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
  BarChart2,
  Compass,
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

export function getNavGroups(_counts: { pendingSales: number; webOrders: number; lowStock: number }): NavGroup[] {
  return [
    {
      title: 'Operación',
      items: [
        { id: 'dashboard', label: 'Inicio', icon: Home },
        { id: 'sales', label: 'Ventas', icon: Receipt },
        { id: 'pending_sales', label: 'Ventas pendientes', icon: Clock },
        { id: 'web_orders', label: 'Pedidos web', icon: Globe },
        { id: 'quotations', label: 'Cotizaciones', icon: FileText },
      ],
    },
    {
      title: 'Punto de venta',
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
      title: 'Finanzas',
      items: [
        { id: 'accounting', label: 'Contabilidad', icon: BookOpen },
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
      title: 'Organización',
      items: [
        { id: 'customers', label: 'Clientes', icon: Users },
        { id: 'crm', label: 'Seguimiento comercial', icon: Handshake },
        { id: 'branches', label: 'Sucursales', icon: Building2 },
        { id: 'branch_comparison', label: 'Comparar sucursales', icon: GitCompare },
        { id: 'users', label: 'Usuarios', icon: UserCheck },
        { id: 'employees', label: 'Empleados', icon: Users },
        { id: 'staff_performance', label: 'Rendimiento del equipo', icon: Award },
        { id: 'tasks', label: 'Tareas y actividades', icon: CheckSquare },
      ],
    },
    {
      title: 'Análisis',
      items: [
        { id: 'analysis_ai', label: 'Asistente y guía', icon: Compass },
        { id: 'business_intelligence', label: 'Inteligencia del negocio', icon: BarChart2 },
        { id: 'sales_prediction', label: 'Proyección de ventas', icon: LineChart },
        { id: 'business_simulator', label: 'Simulador de escenarios', icon: SlidersHorizontal },
        { id: 'profitability', label: 'Rentabilidad por producto', icon: Percent },
        { id: 'business_goals', label: 'Objetivos y metas', icon: Target },
        { id: 'qr_surveys', label: 'Encuestas QR', icon: QrCode },
        { id: 'reports', label: 'Reportes', icon: FileBarChart2 },
        { id: 'statistics', label: 'Estadísticas', icon: BarChart3 },
      ],
    },
    {
      title: 'Sistema',
      items: [
        { id: 'automations', label: 'Automatizaciones', icon: Zap },
        { id: 'audit_backups', label: 'Auditoría y respaldos', icon: ShieldCheck },
        { id: 'ai', label: 'Consultas del negocio', icon: MessageSquare },
        { id: 'integrations', label: 'Conexiones web', icon: Webhook },
        { id: 'settings', label: 'Configuración', icon: Settings },
      ],
    },
  ];
}

export const MODULE_TITLES: Record<ModuleId, string> = {
  dashboard: 'Inicio',
  sales: 'Ventas',
  pending_sales: 'Ventas pendientes',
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
  employees: 'Empleados',
  reports: 'Reportes',
  statistics: 'Estadísticas',
  business_intelligence: 'Inteligencia del negocio',
  sales_prediction: 'Proyección de ventas',
  business_simulator: 'Simulador de escenarios',
  analysis_ai: 'Asistente y guía',
  ai: 'Consultas del negocio',
  integrations: 'Conexiones web',
  settings: 'Configuración',
  qr_surveys: 'Encuestas QR',
  audit_backups: 'Auditoría y respaldos',
  branch_comparison: 'Comparación de sucursales',
  automations: 'Automatizaciones',
  profitability: 'Rentabilidad por producto',
  budgets: 'Presupuestos',
  staff_performance: 'Rendimiento del equipo',
  tasks: 'Tareas y actividades',
  crm: 'Seguimiento comercial',
  quotations: 'Cotizaciones y propuestas',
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
              <span className="font-display text-[13px] font-semibold tracking-tight text-white whitespace-nowrap">
                Financial Intelligence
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
                <div className="mb-1.5 px-2.5 text-[11px] font-medium text-slate-400">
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
                          ? 'bg-[#1D4ED8] text-white'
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
          <aside className="relative z-10 h-full w-[264px] max-w-[85vw] shadow-lg">
            {renderContent(true)}
          </aside>
        </div>
      )}
    </>
  );
}
