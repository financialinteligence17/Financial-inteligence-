export type ModuleId =
  | 'dashboard'
  | 'sales'
  | 'pending_sales'
  | 'web_orders'
  | 'pos'
  | 'products'
  | 'inventory'
  | 'categories'
  | 'departments'
  | 'purchases'
  | 'suppliers'
  | 'expenses'
  | 'supplier_expenses'
  | 'accounting'
  | 'finance'
  | 'accounts'
  | 'income'
  | 'costs'
  | 'receivables'
  | 'payables'
  | 'equity'
  | 'cash_flow'
  | 'customers'
  | 'branches'
  | 'users'
  | 'employees'
  | 'reports'
  | 'statistics'
  | 'business_intelligence'
  | 'sales_prediction'
  | 'business_simulator'
  | 'analysis_ai'
  | 'ai'
  | 'integrations'
  | 'settings';

export type PeriodPreset =
  | 'today'
  | 'yesterday'
  | 'this_week'
  | 'this_month'
  | 'last_month'
  | 'last_30_days'
  | 'last_90_days'
  | 'this_year'
  | 'custom';

export enum RoleKey {
  OWNER = 'owner',
  ADMIN = 'admin',
  ACCOUNTANT = 'accountant',
  SELLER = 'seller',
  INVENTORY_MANAGER = 'inventory_manager',
  SUPERVISOR = 'supervisor',
  VIEWER = 'viewer',
}

export interface PermissionSet {
  viewSales: boolean;
  createSales: boolean;
  cancelSales: boolean;
  viewCosts: boolean;
  viewProfits: boolean;
  manageExpenses: boolean;
  manageProducts: boolean;
  adjustInventory: boolean;
  viewReports: boolean;
  manageEmployees: boolean;
  manageUsers: boolean;
  configureIntegrations: boolean;
}

export type PaymentMethodType = 'Efectivo' | 'Tarjeta' | 'Transferencia' | 'Nequi' | 'Otro';

export interface Company {
  id: string;
  name: string;
  tradeId: string;
  country: string;
  currency: string;
  timezone: string;
  address: string;
  phone: string;
  email: string;
  logoUrl?: string;
  receiptFooter: string;
  allowNegativeStock: boolean;
  banks: string[];
  customPaymentMethods: string[];
  isDemoData: boolean;
  createdAt: string;
}

export interface Branch {
  id: string;
  companyId: string;
  name: string;
  address: string;
  phone: string;
  managerName: string;
  active: boolean;
  createdAt: string;
}

export interface UserMember {
  id: string;
  companyId: string;
  name: string;
  email: string;
  role: RoleKey;
  branchId: string | 'all';
  active: boolean;
  permissions: PermissionSet;
  createdAt: string;
}

export interface Category {
  id: string;
  companyId: string;
  name: string;
  description: string;
  active: boolean;
}

export interface Department {
  id: string;
  companyId: string;
  name: string;
  description: string;
  active: boolean;
}

export interface Product {
  id: string;
  companyId: string;
  name: string;
  sku: string;
  barcode: string;
  description: string;
  imageUrl?: string;
  categoryId: string;
  departmentId: string;
  supplierId: string;
  purchasePrice: number;
  salePrice: number;
  /** Stock per branchId */
  stockByBranch: Record<string, number>;
  minStock: number;
  unit: string;
  active: boolean;
  createdAt: string;
}

export type InventoryMovementType =
  | 'ENTRADA'
  | 'SALIDA'
  | 'AJUSTE'
  | 'DEVOLUCION'
  | 'TRASLADO_SALIDA'
  | 'TRASLADO_ENTRADA';

export interface InventoryMovement {
  id: string;
  companyId: string;
  productId: string;
  productName: string;
  branchId: string;
  type: InventoryMovementType;
  quantity: number;
  previousStock: number;
  newStock: number;
  reason: string;
  referenceId?: string;
  userId: string;
  userName: string;
  createdAt: string;
}

export interface Supplier {
  id: string;
  companyId: string;
  name: string;
  identification: string;
  phone: string;
  email: string;
  address: string;
  contactName: string;
  active: boolean;
  createdAt: string;
}

export type PurchaseStatus = 'Pendiente' | 'Recibida' | 'Pagada' | 'Parcialmente pagada' | 'Cancelada';

export interface PurchaseItem {
  productId: string;
  productName: string;
  quantity: number;
  unitCost: number;
  total: number;
}

export interface Purchase {
  id: string;
  number: string;
  companyId: string;
  branchId: string;
  supplierId: string;
  supplierName: string;
  items: PurchaseItem[];
  subtotal: number;
  discount: number;
  total: number;
  amountPaid: number;
  paymentMethod: PaymentMethodType;
  status: PurchaseStatus;
  inventoryReceived: boolean;
  notes: string;
  createdAt: string;
}

export interface Customer {
  id: string;
  companyId: string;
  name: string;
  identification: string;
  phone: string;
  email: string;
  address: string;
  notes: string;
  active: boolean;
  createdAt: string;
}

export interface Employee {
  id: string;
  companyId: string;
  name: string;
  identification: string;
  roleTitle: string;
  branchId: string;
  phone: string;
  email: string;
  hireDate: string;
  baseSalary: number;
  active: boolean;
  createdAt: string;
}

export type EmployeeExpenseConcept =
  | 'Salarios'
  | 'Transporte'
  | 'Bonificaciones'
  | 'Comisiones'
  | 'Horas extras'
  | 'Alimentación'
  | 'Uniformes'
  | 'Salud'
  | 'Seguridad social'
  | 'Otros gastos';

export type PaymentProgressStatus = 'Pendiente' | 'Parcialmente pagado' | 'Pagado';

export interface EmployeeExpense {
  id: string;
  companyId: string;
  employeeId: string;
  employeeName: string;
  branchId: string;
  concept: EmployeeExpenseConcept;
  amount: number;
  amountPaid: number;
  period: string;
  date: string;
  paymentMethod: PaymentMethodType;
  accountId: string;
  status: PaymentProgressStatus;
  responsibleName: string;
  notes: string;
  createdAt: string;
}

export type AccountType = 'Caja' | 'Banco' | 'Nequi' | 'Otro';

export interface Account {
  id: string;
  companyId: string;
  name: string;
  type: AccountType;
  bankName?: string;
  currency: string;
  balance: number;
  active: boolean;
  createdAt: string;
}

export type TransactionKind = 'INGRESO' | 'GASTO' | 'COSTO';

export interface FinancialTransaction {
  id: string;
  companyId: string;
  branchId: string;
  accountId: string;
  accountName: string;
  kind: TransactionKind;
  category: string;
  concept: string;
  amount: number;
  paymentMethod: PaymentMethodType;
  bankName?: string;
  referenceType?: 'sale' | 'purchase' | 'employee_expense' | 'supplier_expense' | 'ar_ap' | 'manual' | 'web_order';
  referenceId?: string;
  supplierId?: string;
  responsibleName: string;
  description: string;
  date: string;
  createdAt: string;
}

export type ArApKind = 'CXC' | 'CXP';
export type ArApStatus = 'Pendiente' | 'Parcial' | 'Pagada' | 'Vencida' | 'Cancelada';

export interface ArApPayment {
  id: string;
  amount: number;
  accountId: string;
  paymentMethod: PaymentMethodType;
  date: string;
  notes: string;
}

export interface ReceivablePayable {
  id: string;
  companyId: string;
  branchId: string;
  kind: ArApKind;
  thirdPartyName: string;
  thirdPartyId?: string;
  concept: string;
  totalAmount: number;
  paidAmount: number;
  dueDate: string;
  status: ArApStatus;
  payments: ArApPayment[];
  referenceId?: string;
  createdAt: string;
}

export interface SaleItem {
  productId: string;
  productName: string;
  sku: string;
  quantity: number;
  unitPrice: number;
  unitCost: number;
  discount: number;
  total: number;
}

export interface SalePayment {
  id: string;
  method: PaymentMethodType;
  bankName?: string;
  accountId: string;
  amount: number;
  confirmed: boolean;
  paidAt: string;
}

export type SaleStatus = 'Pagada' | 'Parcial' | 'Pendiente' | 'Cancelada';

export interface Sale {
  id: string;
  number: string;
  idempotencyKey: string;
  companyId: string;
  branchId: string;
  customerId: string | null;
  customerName: string;
  sellerId: string;
  sellerName: string;
  items: SaleItem[];
  subtotal: number;
  discount: number;
  total: number;
  totalCost: number;
  payments: SalePayment[];
  amountPaid: number;
  status: SaleStatus;
  channel: 'POS' | 'Web' | 'Manual';
  notes: string;
  createdAt: string;
}

export type PendingSaleStatus = 'Pendiente' | 'En proceso' | 'Pagada' | 'Cancelada' | 'Con error';

export interface PendingSaleHistoryEntry {
  at: string;
  status: PendingSaleStatus;
  note: string;
  userName: string;
}

export interface PendingSale {
  id: string;
  number: string;
  companyId: string;
  branchId: string;
  customerId: string | null;
  customerName: string;
  sellerId: string;
  sellerName: string;
  items: SaleItem[];
  subtotal: number;
  discount: number;
  total: number;
  expectedPaymentMethod: PaymentMethodType;
  status: PendingSaleStatus;
  notes: string;
  convertedSaleId?: string;
  history: PendingSaleHistoryEntry[];
  createdAt: string;
}

export interface CashMovement {
  id: string;
  type: 'APERTURA' | 'VENTA' | 'ENTRADA' | 'SALIDA' | 'CIERRE';
  amount: number;
  description: string;
  userName: string;
  createdAt: string;
}

export interface CashRegister {
  id: string;
  companyId: string;
  branchId: string;
  responsibleId: string;
  responsibleName: string;
  openingBalance: number;
  expectedBalance: number;
  countedBalance: number | null;
  difference: number | null;
  status: 'Abierta' | 'Cerrada';
  openedAt: string;
  closedAt: string | null;
  movements: CashMovement[];
}

export type IntegrationConnectionStatus = 'Pendiente de validar' | 'Requiere API / Webhook' | 'Webhook listo' | 'Error';

export interface WebIntegration {
  id: string;
  companyId: string;
  name: string;
  siteUrl: string;
  webhookToken: string;
  syncProducts: boolean;
  syncOrders: boolean;
  syncCustomers: boolean;
  syncInventory: boolean;
  status: IntegrationConnectionStatus;
  lastCheckedAt: string | null;
  lastMessage: string;
  createdAt: string;
}

export type WebOrderStatus = 'Pendiente de envío' | 'Recibido' | 'En proceso' | 'Completado' | 'Error';

export interface WebOrder {
  id: string;
  externalOrderId: string;
  integrationId: string;
  sourceName: string;
  companyId: string;
  branchId: string;
  customerName: string;
  customerEmail?: string;
  customerPhone?: string;
  items: Array<{ sku?: string; name: string; quantity: number; unitPrice: number }>;
  total: number;
  paymentMethod: string;
  status: WebOrderStatus;
  syncState: 'Sincronizado' | 'Pendiente' | 'Error';
  linkedSaleId?: string;
  receivedAt: string;
}

export interface SyncLog {
  id: string;
  companyId: string;
  integrationId: string;
  direction: 'entrada' | 'validacion' | 'salida';
  status: 'ok' | 'warning' | 'error';
  message: string;
  createdAt: string;
}

export interface AuditLog {
  id: string;
  companyId: string;
  userName: string;
  action: string;
  entity: string;
  reference: string;
  detail: string;
  createdAt: string;
}

export interface AiConversationMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  periodLabel?: string;
  createdAt: string;
  isError?: boolean;
}

export interface OfflineQueueItem {
  id: string;
  action: string;
  summary: string;
  createdAt: string;
}

export interface SavedSimulation {
  id: string;
  companyId: string;
  name: string;
  category: 'precios' | 'gastos' | 'contratacion' | 'inventario' | 'crecimiento';
  notes: string;
  assumptionsSummary: string;
  projectedIncome: number;
  projectedExpenses: number;
  projectedCosts: number;
  projectedProfit: number;
  cashImpact: number;
  createdBy: string;
  createdAt: string;
}

export interface ErpDatabaseState {
  activeCompanyId: string;
  activeUserId: string;
  activeBranchId: string | 'all';
  companies: Company[];
  branches: Branch[];
  users: UserMember[];
  categories: Category[];
  departments: Department[];
  products: Product[];
  inventoryMovements: InventoryMovement[];
  suppliers: Supplier[];
  purchases: Purchase[];
  customers: Customer[];
  employees: Employee[];
  employeeExpenses: EmployeeExpense[];
  accounts: Account[];
  transactions: FinancialTransaction[];
  receivablesPayables: ReceivablePayable[];
  sales: Sale[];
  pendingSales: PendingSale[];
  cashRegisters: CashRegister[];
  webIntegrations: WebIntegration[];
  webOrders: WebOrder[];
  syncLogs: SyncLog[];
  auditLogs: AuditLog[];
  aiMessagesByCompany: Record<string, AiConversationMessage[]>;
  savedSimulations?: SavedSimulation[];
  offlineQueue: OfflineQueueItem[];
}
