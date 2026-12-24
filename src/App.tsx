import { useEffect, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import { CheckCircle2, Info, Loader2, XCircle } from 'lucide-react';
import { ModuleId, Sale } from './types/erp';
import { useOnlineStatus } from './hooks/useOnlineStatus';
import { useErpStore } from './store/useErpStore';
import { auth, signOutUser } from './lib/firebase';
import { getProductStock } from './utils/format';
import { AuthGate } from './components/AuthGate';
import { Sidebar } from './components/Sidebar';
import { Topbar } from './components/Topbar';
import { SectionIntro } from './components/SectionIntro';
import { ReceiptModal } from './components/ReceiptModal';
import { ThankYouQrModal } from './components/ThankYouQrModal';
import { FeedbackSurveyPage } from './components/FeedbackSurveyPage';
import { DashboardView } from './components/DashboardView';
import { PosView } from './components/PosView';
import { PendingSalesView, SalesHistoryView, WebOrdersView } from './components/SalesViews';
import { InventoryView, ProductsView, TaxonomyView } from './components/CatalogViews';
import { PurchasesView, SupplierExpensesView, SuppliersView } from './components/PurchasesViews';
import { FinanceViews } from './components/FinanceViews';
import { BranchesView, CustomersView, EmployeesView, UsersView } from './components/OrganizationViews';
import { ReportsView, StatisticsView } from './components/AnalyticsViews';
import { BusinessIntelligenceView } from './components/BusinessIntelligenceView';
import { SalesPredictionView } from './components/SalesPredictionView';
import { BusinessSimulatorView } from './components/BusinessSimulatorView';
import { AnalysisAiGuideView } from './components/AnalysisAiGuideView';
import { AiAssistantView } from './components/AiAssistantView';
import { IntegrationsView } from './components/IntegrationsView';
import { SettingsView } from './components/SettingsView';
import { OnboardingModal } from './components/OnboardingModal';
import { QrSurveysView } from './components/QrSurveysView';
import { AuditBackupsView } from './components/AuditBackupsView';
import { BranchComparisonView } from './components/BranchComparisonView';
import { AutomationsView, BudgetsView, ProfitabilityView } from './components/EnterpriseIntelligenceView';
import { StaffPerformanceView, TasksView } from './components/OperationsSuiteView';
import { CrmView, QuotationsView } from './components/CommercialSuiteView';
import { BusinessGoalsView, FinancialCalendarView } from './components/PlanningSuiteView';

const ONBOARDING_KEY = 'fi_onboarding_done_v1';

export default function App() {
  const isSurveyMode =
    typeof window !== 'undefined' &&
    new URLSearchParams(window.location.search).get('encuesta') === '1';

  const [authReady, setAuthReady] = useState(false);
  const [cloudUser, setCloudUser] = useState<User | null>(null);

  useEffect(() => {
    if (isSurveyMode) {
      setAuthReady(true);
      return;
    }
    const unsub = onAuthStateChanged(auth, (user) => {
      setCloudUser(user);
      setAuthReady(true);
    });
    return unsub;
  }, [isSurveyMode]);

  if (isSurveyMode) {
    return <FeedbackSurveyPage />;
  }

  if (!authReady) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#F4F6F9] p-6">
        <div className="flex items-center gap-3 rounded-2xl border border-slate-200 bg-white px-5 py-4 text-sm font-medium text-slate-700 shadow-sm">
          <Loader2 className="h-5 w-5 animate-spin text-[#1D4ED8]" />
          <span>Cargando tu cuenta...</span>
        </div>
      </div>
    );
  }

  if (!cloudUser) {
    return <AuthGate />;
  }

  return <AuthenticatedApp cloudUser={cloudUser} />;
}

function AuthenticatedApp({ cloudUser }: { cloudUser: User }) {
  const isOnline = useOnlineStatus();
  const store = useErpStore(isOnline, cloudUser);

  const [activeModule, setActiveModule] = useState<ModuleId>('dashboard');
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [receiptSale, setReceiptSale] = useState<Sale | null>(null);
  const [thankYouSale, setThankYouSale] = useState<Sale | null>(null);
  const [focusedProductId, setFocusedProductId] = useState<string | undefined>(undefined);
  const [onboardingDismissed, setOnboardingDismissed] = useState<boolean>(() => {
    try {
      return localStorage.getItem(ONBOARDING_KEY) === '1';
    } catch {
      return false;
    }
  });

  const completeOnboarding = () => {
    try {
      localStorage.setItem(ONBOARDING_KEY, '1');
    } catch {
      // ignore storage errors
    }
    setOnboardingDismissed(true);
  };

  if (!store.cloudReady) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#F4F6F9] p-6">
        <div className="flex items-center gap-3 rounded-2xl border border-slate-200 bg-white px-5 py-4 text-sm font-medium text-slate-700 shadow-sm">
          <Loader2 className="h-5 w-5 animate-spin text-[#1D4ED8]" />
          <span>Cargando tus productos y ventas desde la nube...</span>
        </div>
      </div>
    );
  }

  const showOnboarding = !onboardingDismissed && !store.hasCloudCompany;

  const navigateWithProduct = (module: ModuleId, productId?: string) => {
    setFocusedProductId(productId);
    setActiveModule(module);
  };

  const { activeCompany, activeUser, scoped, db } = store;
  const permissions = activeUser.permissions;

  const badgeCounts = {
    pendingSales: scoped.pendingSales.filter((p) => p.status === 'Pendiente' || p.status === 'En proceso').length,
    webOrders: scoped.webOrders.filter((w) => w.status !== 'Completado').length,
    lowStock: scoped.products.filter((p) => getProductStock(p, db.activeBranchId) <= p.minStock).length,
  };

  const renderModule = () => {
    switch (activeModule) {
      case 'dashboard':
        return (
          <DashboardView
            company={activeCompany}
            branches={scoped.branches}
            activeBranchId={db.activeBranchId}
            permissions={permissions}
            sales={scoped.sales}
            transactions={scoped.transactions}
            products={scoped.products}
            receivablesPayables={scoped.receivablesPayables}
            pendingSalesCount={badgeCounts.pendingSales}
            onNavigate={setActiveModule}
          />
        );
      case 'pos':
        return (
          <PosView
            company={activeCompany}
            branches={scoped.branches}
            activeBranchId={db.activeBranchId}
            users={scoped.users}
            activeUser={activeUser}
            products={scoped.products}
            customers={scoped.customers}
            accounts={scoped.accounts}
            cashRegisters={scoped.cashRegisters}
            sales={scoped.sales}
            onRegisterSale={store.registerSale}
            onSavePending={store.createPendingSale}
            onOpenCash={store.openCashRegister}
            onCashMove={store.addCashMovement}
            onCloseCash={store.closeCashRegister}
            onShowReceipt={setReceiptSale}
            onSaleCompleted={setThankYouSale}
          />
        );
      case 'sales':
        return (
          <SalesHistoryView
            company={activeCompany}
            branches={scoped.branches}
            sales={scoped.sales}
            permissions={permissions}
            onShowReceipt={setReceiptSale}
            onCancelSale={store.cancelSale}
            onGoPos={() => setActiveModule('pos')}
          />
        );
      case 'pending_sales':
        return (
          <PendingSalesView
            company={activeCompany}
            branches={scoped.branches}
            accounts={scoped.accounts}
            pendingSales={scoped.pendingSales}
            permissions={permissions}
            onUpdateStatus={store.updatePendingSaleStatus}
            onComplete={store.completePendingSale}
          />
        );
      case 'web_orders':
        return (
          <WebOrdersView
            company={activeCompany}
            branches={scoped.branches}
            accounts={scoped.accounts}
            webOrders={scoped.webOrders}
            onConvertOrder={store.convertWebOrderToSale}
            onGoIntegrations={() => setActiveModule('integrations')}
          />
        );
      case 'products':
        return (
          <ProductsView
            company={activeCompany}
            branches={scoped.branches}
            activeBranchId={db.activeBranchId}
            categories={scoped.categories}
            departments={scoped.departments}
            suppliers={scoped.suppliers}
            products={scoped.products}
            permissions={permissions}
            onSaveProduct={store.saveProduct}
            onDeleteProduct={store.deleteProduct}
          />
        );
      case 'inventory':
        return (
          <InventoryView
            company={activeCompany}
            branches={scoped.branches}
            activeBranchId={db.activeBranchId}
            products={scoped.products}
            movements={scoped.inventoryMovements}
            accounts={scoped.accounts}
            customers={scoped.customers}
            permissions={permissions}
            onRegisterMovement={store.registerInventoryMovement}
            onQuickSellFromInventory={({ product, branchId, quantity, customerId, customerName, accountId, method, notes }) => {
              const unitCost = product.purchasePrice + (product.extraUnitCost || 0);
              const total = product.salePrice * quantity;
              const fallbackAccId = accountId || scoped.accounts[0]?.id || '';
              return store.registerSale({
                branchId,
                customerId,
                customerName,
                sellerId: activeUser.id,
                sellerName: activeUser.name,
                items: [
                  {
                    productId: product.id,
                    productName: product.name,
                    sku: product.sku,
                    quantity,
                    unitPrice: product.salePrice,
                    unitCost,
                    discount: 0,
                    total,
                  },
                ],
                discount: 0,
                payments: fallbackAccId
                  ? [{ method, accountId: fallbackAccId, amount: total }]
                  : [],
                channel: 'Manual',
                notes: notes || 'Venta rápida desde Inventario',
              });
            }}
            onShowReceipt={setReceiptSale}
          />
        );
      case 'categories':
        return (
          <TaxonomyView
            title="Categorías"
            items={scoped.categories}
            onSave={store.saveCategory}
            onDelete={store.deleteCategory}
          />
        );
      case 'departments':
        return (
          <TaxonomyView
            title="Departamentos"
            items={scoped.departments}
            onSave={store.saveDepartment}
            onDelete={store.deleteDepartment}
          />
        );
      case 'purchases':
        return (
          <PurchasesView
            company={activeCompany}
            branches={scoped.branches}
            suppliers={scoped.suppliers}
            products={scoped.products}
            accounts={scoped.accounts}
            purchases={scoped.purchases}
            permissions={permissions}
            onCreatePurchase={store.createPurchase}
            onReceivePurchase={store.receivePurchase}
            onSetPurchaseApproval={store.setPurchaseApproval}
          />
        );
      case 'suppliers':
        return (
          <SuppliersView
            suppliers={scoped.suppliers}
            purchases={scoped.purchases}
            company={activeCompany}
            supplierEvaluations={scoped.supplierEvaluations}
            supplierPrices={scoped.supplierPrices}
            receivablesPayables={scoped.receivablesPayables}
            onSaveSupplier={store.saveSupplier}
            onSaveEvaluation={store.saveSupplierEvaluation}
          />
        );
      case 'supplier_expenses':
        return (
          <SupplierExpensesView
            company={activeCompany}
            branches={scoped.branches}
            suppliers={scoped.suppliers}
            accounts={scoped.accounts}
            transactions={scoped.transactions}
            onRecord={store.recordTransaction}
          />
        );
      case 'expenses':
      case 'accounting':
      case 'finance':
      case 'accounts':
      case 'income':
      case 'costs':
      case 'receivables':
      case 'payables':
      case 'equity':
      case 'cash_flow':
        return (
          <FinanceViews
            mode={activeModule}
            company={activeCompany}
            branches={scoped.branches}
            activeBranchId={db.activeBranchId}
            accounts={scoped.accounts}
            transactions={scoped.transactions}
            receivablesPayables={scoped.receivablesPayables}
            products={scoped.products}
            permissions={permissions}
            onSaveAccount={store.saveAccount}
            onRecordTx={store.recordTransaction}
            onCreateArAp={store.createArAp}
            onPayArAp={store.registerArApPayment}
          />
        );
      case 'customers':
        return (
          <CustomersView
            company={activeCompany}
            customers={scoped.customers}
            sales={scoped.sales}
            loyaltyTransactions={scoped.loyaltyTransactions}
            onSaveCustomer={store.saveCustomer}
            onAdjustPoints={(customerId, type, points, reason) =>
              store.adjustCustomerPoints({ customerId, type, points, reason })
            }
            onUpdateCompany={store.updateCompanySettings}
          />
        );
      case 'branches':
        return (
          <BranchesView
            company={activeCompany}
            branches={scoped.branches}
            sales={scoped.sales}
            onSaveBranch={store.saveBranch}
          />
        );
      case 'users':
        return (
          <UsersView
            users={scoped.users}
            branches={scoped.branches}
            activePermissions={permissions}
            onSaveUser={store.saveUserMember}
          />
        );
      case 'employees':
        return (
          <EmployeesView
            company={activeCompany}
            branches={scoped.branches}
            accounts={scoped.accounts}
            employees={scoped.employees}
            employeeExpenses={scoped.employeeExpenses}
            permissions={permissions}
            onSaveEmployee={store.saveEmployee}
            onRegisterExpense={store.registerEmployeeExpense}
            onPayExpense={store.payEmployeeExpense}
          />
        );
      case 'statistics':
        return (
          <StatisticsView
            company={activeCompany}
            branches={scoped.branches}
            sales={scoped.sales}
            transactions={scoped.transactions}
            products={scoped.products}
            permissions={permissions}
          />
        );
      case 'reports':
        return (
          <ReportsView
            company={activeCompany}
            activeBranchId={db.activeBranchId}
            sales={scoped.sales}
            transactions={scoped.transactions}
            products={scoped.products}
            purchases={scoped.purchases}
            customers={scoped.customers}
            employeeExpenses={scoped.employeeExpenses}
            permissions={permissions}
          />
        );
      case 'business_intelligence':
        return (
          <BusinessIntelligenceView
            company={activeCompany}
            branches={scoped.branches}
            activeBranchId={db.activeBranchId}
            activeUser={activeUser}
            categories={scoped.categories}
            sales={scoped.sales}
            transactions={scoped.transactions}
            products={scoped.products}
            accounts={scoped.accounts}
            receivablesPayables={scoped.receivablesPayables}
            onNavigate={(mod, productId) => navigateWithProduct(mod, productId)}
          />
        );
      case 'sales_prediction':
        return (
          <SalesPredictionView
            company={activeCompany}
            branches={scoped.branches}
            activeBranchId={db.activeBranchId}
            sales={scoped.sales}
            products={scoped.products}
            highlightedProductId={focusedProductId}
            onSimulateProduct={(productId) => navigateWithProduct('business_simulator', productId)}
          />
        );
      case 'business_simulator':
        return (
          <BusinessSimulatorView
            company={activeCompany}
            activeBranchId={db.activeBranchId}
            activeUser={activeUser}
            sales={scoped.sales}
            transactions={scoped.transactions}
            products={scoped.products}
            accounts={scoped.accounts}
            savedSimulations={scoped.savedSimulations}
            initialProductId={focusedProductId}
            onSaveSimulation={store.saveSimulation}
            onDeleteSimulation={store.deleteSimulation}
          />
        );
      case 'analysis_ai':
        return (
          <AnalysisAiGuideView
            company={activeCompany}
            activeUser={activeUser}
            sales={scoped.sales}
            transactions={scoped.transactions}
            products={scoped.products}
            accounts={scoped.accounts}
            onNavigate={setActiveModule}
          />
        );
      case 'ai':
        return (
          <AiAssistantView
            company={activeCompany}
            branches={scoped.branches}
            activeBranchId={db.activeBranchId}
            activeUser={activeUser}
            sales={scoped.sales}
            transactions={scoped.transactions}
            products={scoped.products}
            accounts={scoped.accounts}
            receivablesPayables={scoped.receivablesPayables}
            messages={scoped.aiMessages}
            onAppendMessage={store.appendAiMessage}
            onClearMessages={store.clearAiMessages}
          />
        );
      case 'integrations':
        return (
          <IntegrationsView
            company={activeCompany}
            branches={scoped.branches}
            integrations={scoped.webIntegrations}
            syncLogs={scoped.syncLogs}
            permissions={permissions}
            onAddIntegration={store.addWebIntegration}
            onUpdateIntegration={store.updateWebIntegration}
            onIngestOrder={store.ingestWebOrder}
          />
        );
      case 'settings':
        return (
          <SettingsView
            companies={db.companies}
            activeCompany={activeCompany}
            auditLogs={scoped.auditLogs}
            onUpdateCompany={store.updateCompanySettings}
            onSelectCompany={store.setActiveCompany}
            onCreateCompany={store.createCompany}
            onExportBackup={store.exportBackupJson}
            onImportBackup={store.importBackupJson}
          />
        );
      case 'qr_surveys':
        return (
          <QrSurveysView
            company={activeCompany}
            branches={scoped.branches}
            activeBranchId={db.activeBranchId}
          />
        );
      case 'audit_backups':
        return (
          <AuditBackupsView
            auditLogs={scoped.auditLogs}
            backupHistory={scoped.backupHistory}
            permissions={permissions}
            onCreateBackup={store.createBackupSnapshot}
            onRestoreBackup={store.restoreBackupSnapshot}
            onDeleteBackup={store.deleteBackupSnapshot}
            onExportJson={store.exportBackupJson}
            onImportJson={store.importBackupJson}
          />
        );
      case 'branch_comparison':
        return (
          <BranchComparisonView
            company={activeCompany}
            branches={scoped.branches}
            sales={db.sales.filter((s) => s.companyId === activeCompany.id)}
            transactions={db.transactions.filter((t) => t.companyId === activeCompany.id)}
            products={scoped.products}
          />
        );
      case 'automations':
        return (
          <AutomationsView
            company={activeCompany}
            rules={scoped.automationRules}
            events={scoped.automationEvents}
            onSaveRule={store.saveAutomationRule}
            onToggleRule={store.toggleAutomationRule}
            onDeleteRule={store.deleteAutomationRule}
            onRunChecks={store.runAutomationChecks}
          />
        );
      case 'profitability':
        return (
          <ProfitabilityView
            company={activeCompany}
            products={scoped.products}
            sales={scoped.sales}
            onSaveProduct={store.saveProduct}
          />
        );
      case 'budgets':
        return (
          <BudgetsView
            company={activeCompany}
            budgets={scoped.budgets}
            transactions={scoped.transactions}
            sales={scoped.sales}
            onSaveBudget={store.saveBudget}
            onDeleteBudget={store.deleteBudget}
          />
        );
      case 'staff_performance':
        return (
          <StaffPerformanceView
            company={activeCompany}
            branches={scoped.branches}
            employees={scoped.employees}
            sales={scoped.sales}
            auditLogs={scoped.auditLogs}
            permissions={permissions}
          />
        );
      case 'tasks':
        return (
          <TasksView
            branches={scoped.branches}
            employees={scoped.employees}
            tasks={scoped.tasks}
            onSaveTask={store.saveTask}
            onUpdateStatus={store.updateTaskStatus}
            onDeleteTask={store.deleteTask}
          />
        );
      case 'crm':
        return (
          <CrmView
            company={activeCompany}
            leads={scoped.crmLeads}
            onSaveLead={store.saveCrmLead}
            onMoveStage={store.moveCrmStage}
            onAddActivity={store.addCrmActivity}
            onConvertLead={store.convertLeadToCustomer}
            onDeleteLead={store.deleteCrmLead}
          />
        );
      case 'quotations':
        return (
          <QuotationsView
            company={activeCompany}
            branches={scoped.branches}
            customers={scoped.customers}
            products={scoped.products}
            accounts={scoped.accounts}
            quotations={scoped.quotations}
            onSaveQuotation={store.saveQuotation}
            onUpdateStatus={store.updateQuotationStatus}
            onConvertToSale={store.convertQuotationToSale}
            onDeleteQuotation={store.deleteQuotation}
          />
        );
      case 'financial_calendar':
        return (
          <FinancialCalendarView
            company={activeCompany}
            branches={scoped.branches}
            receivablesPayables={scoped.receivablesPayables}
            events={scoped.calendarEvents}
            onSaveEvent={store.saveCalendarEvent}
            onToggleEvent={store.toggleCalendarEvent}
            onDeleteEvent={store.deleteCalendarEvent}
          />
        );
      case 'business_goals':
        return (
          <BusinessGoalsView
            company={activeCompany}
            branches={scoped.branches}
            employees={scoped.employees}
            sales={scoped.sales}
            transactions={scoped.transactions}
            goals={scoped.businessGoals}
            onSaveGoal={store.saveBusinessGoal}
            onDeleteGoal={store.deleteBusinessGoal}
          />
        );
    }
  };

  return (
    <div className="flex min-h-screen w-full bg-[#F4F6F9] text-slate-900">
      <Sidebar
        activeModule={activeModule}
        onSelect={setActiveModule}
        collapsed={sidebarCollapsed}
        onToggleCollapse={() => setSidebarCollapsed((c) => !c)}
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
        counts={badgeCounts}
        companyLogo={activeCompany.logoUrl}
      />

      <div className="flex min-w-0 flex-1 flex-col">
        <Topbar
          activeModule={activeModule}
          companies={db.companies}
          activeCompany={activeCompany}
          onSelectCompany={store.setActiveCompany}
          branches={scoped.branches}
          activeBranchId={db.activeBranchId}
          onSelectBranch={store.setActiveBranch}
          users={scoped.users}
          activeUser={activeUser}
          onSelectUser={store.setActiveUser}
          isOnline={isOnline}
          offlineQueueCount={db.offlineQueue.length}
          onOpenMobileMenu={() => setMobileMenuOpen(true)}
          onGoToPos={() => setActiveModule('pos')}
          cloudStatus={store.cloudStatus}
          userEmail={cloudUser.displayName || activeUser.name}
          onSignOut={() => {
            void signOutUser();
          }}
        />

        <main className="mx-auto w-full max-w-[1440px] flex-1 p-4 lg:p-6">
          <SectionIntro moduleId={activeModule} />
          {renderModule()}
        </main>
      </div>

      <ReceiptModal
        sale={receiptSale}
        company={activeCompany}
        branch={receiptSale ? scoped.branches.find((b) => b.id === receiptSale.branchId) : undefined}
        onClose={() => setReceiptSale(null)}
      />

      <ThankYouQrModal
        sale={thankYouSale}
        company={activeCompany}
        branch={thankYouSale ? scoped.branches.find((b) => b.id === thankYouSale.branchId) : undefined}
        onClose={() => setThankYouSale(null)}
        onOpenReceipt={(sale) => setReceiptSale(sale)}
      />

      <OnboardingModal
        open={showOnboarding}
        onCreateCompany={(data) => {
          store.createCompany(data);
          completeOnboarding();
          setActiveModule('dashboard');
        }}
      />

      {store.toast && (
        <div
          role="status"
          className={`no-print fixed bottom-5 right-5 z-50 flex items-center gap-2 rounded-lg px-4 py-2.5 text-xs font-medium text-white shadow-lg ${
            store.toast.type === 'error'
              ? 'bg-red-700'
              : store.toast.type === 'info'
              ? 'bg-[#0F1D32]'
              : 'bg-emerald-700'
          }`}
        >
          {store.toast.type === 'error' ? (
            <XCircle className="h-4 w-4 shrink-0" />
          ) : store.toast.type === 'info' ? (
            <Info className="h-4 w-4 shrink-0" />
          ) : (
            <CheckCircle2 className="h-4 w-4 shrink-0" />
          )}
          <span>{store.toast.message}</span>
        </div>
      )}
    </div>
  );
}
