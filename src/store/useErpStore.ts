import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { User } from 'firebase/auth';
import {
  Account,
  AiConversationMessage,
  ArApKind,
  Branch,
  Category,
  Company,
  Customer,
  Department,
  Employee,
  EmployeeExpense,
  EmployeeExpenseConcept,
  ErpDatabaseState,
  FinancialTransaction,
  InventoryMovement,
  InventoryMovementType,
  PaymentMethodType,
  PendingSale,
  PendingSaleStatus,
  PermissionSet,
  Product,
  Purchase,
  PurchaseItem,
  ReceivablePayable,
  RoleKey,
  Sale,
  SaleItem,
  SalePayment,
  SavedSimulation,
  Supplier,
  UserMember,
  AutomationEvent,
  AutomationRule,
  BackupSnapshotRecord,
  BudgetPlan,
  BusinessGoal,
  BusinessTask,
  CalendarEvent,
  CrmLead,
  CrmStage,
  LoyaltyPointTransaction,
  PurchaseStatus,
  Quotation,
  QuotationStatus,
  SupplierEvaluation,
  SupplierPriceRecord,
  TaskStatus,
  WebIntegration,
  WebOrder,
} from '../types/erp';
import { createEmptyCompanyBundle, createEmptyDatabase, EMPTY_COMPANY_ID } from '../data/seed';
import { createId, generateToken, toIsoDateInput } from '../utils/format';
import { getDefaultPermissionsForRole } from '../utils/permissions';
import {
  createEmptySnapshot,
  loadWorkspaceFromCloud,
  saveWorkspaceDiffToCloud,
} from '../lib/cloudSync';
import { isQuotaExceededError } from '../lib/firebase';

const STORAGE_KEY = 'financial_intelligence_db_v1';
const getScopedStorageKey = (uid?: string) => (uid ? `${STORAGE_KEY}_${uid}` : STORAGE_KEY);

function stripDemoCompanies(state: ErpDatabaseState): ErpDatabaseState {
  const demoIds = new Set(
    state.companies
      .filter((c) => c.id === 'cmp_demo_01' || c.isDemoData)
      .map((c) => c.id)
  );
  if (demoIds.size === 0) return state;

  const remainingCompanies = state.companies.filter((c) => !demoIds.has(c.id));
  if (remainingCompanies.length === 0) {
    return createEmptyDatabase();
  }

  const keep = <T extends { companyId: string }>(arr?: T[]): T[] =>
    Array.isArray(arr) ? arr.filter((item) => !demoIds.has(item.companyId)) : [];

  const nextActiveCompanyId = demoIds.has(state.activeCompanyId)
    ? remainingCompanies[0].id
    : state.activeCompanyId;
  const remainingUsers = keep(state.users);
  const nextActiveUserId =
    remainingUsers.find((u) => u.id === state.activeUserId && u.companyId === nextActiveCompanyId)?.id ||
    remainingUsers.find((u) => u.companyId === nextActiveCompanyId)?.id ||
    remainingUsers[0]?.id ||
    state.activeUserId;

  const nextAiMessages: Record<string, AiConversationMessage[]> = {};
  for (const [cid, msgs] of Object.entries(state.aiMessagesByCompany || {})) {
    if (!demoIds.has(cid)) nextAiMessages[cid] = msgs;
  }

  return {
    ...state,
    activeCompanyId: nextActiveCompanyId,
    activeUserId: nextActiveUserId,
    activeBranchId: demoIds.has(state.activeCompanyId) ? 'all' : state.activeBranchId,
    companies: remainingCompanies,
    branches: keep(state.branches),
    users: remainingUsers,
    categories: keep(state.categories),
    departments: keep(state.departments),
    products: keep(state.products),
    inventoryMovements: keep(state.inventoryMovements),
    suppliers: keep(state.suppliers),
    purchases: keep(state.purchases),
    customers: keep(state.customers),
    employees: keep(state.employees),
    employeeExpenses: keep(state.employeeExpenses),
    accounts: keep(state.accounts),
    transactions: keep(state.transactions),
    receivablesPayables: keep(state.receivablesPayables),
    sales: keep(state.sales),
    pendingSales: keep(state.pendingSales),
    cashRegisters: keep(state.cashRegisters),
    webIntegrations: keep(state.webIntegrations),
    webOrders: keep(state.webOrders),
    syncLogs: keep(state.syncLogs),
    auditLogs: keep(state.auditLogs),
    savedSimulations: keep(state.savedSimulations),
    aiMessagesByCompany: nextAiMessages,
  };
}

function loadState(uid?: string): ErpDatabaseState {
  try {
    const key = getScopedStorageKey(uid);
    const raw = window.localStorage.getItem(key) || (uid ? window.localStorage.getItem(STORAGE_KEY) : null);
    if (!raw) return createEmptyDatabase();
    const parsed = JSON.parse(raw) as ErpDatabaseState;
    if (!parsed || !Array.isArray(parsed.companies) || parsed.companies.length === 0) {
      return createEmptyDatabase();
    }
    return stripDemoCompanies(parsed);
  } catch {
    return createEmptyDatabase();
  }
}

export type CloudSyncStatus = 'local' | 'loading' | 'saving' | 'saved' | 'error';

export function useErpStore(isOnline: boolean, cloudUser: User | null = null) {
  const uid = cloudUser?.uid;
  const [db, setDb] = useState<ErpDatabaseState>(() => loadState(uid));
  const [toast, setToast] = useState<{ message: string; type: 'success' | 'error' | 'info' } | null>(null);
  const [cloudStatus, setCloudStatus] = useState<CloudSyncStatus>(cloudUser ? 'loading' : 'local');
  const [cloudReady, setCloudReady] = useState<boolean>(!cloudUser);
  const [hasCloudCompany, setHasCloudCompany] = useState<boolean>(false);

  const snapshotRef = useRef(createEmptySnapshot());
  const workspaceExistsRef = useRef(false);
  const hydratedUidRef = useRef<string | null>(null);
  const savingRef = useRef(false);
  const pendingSaveRef = useRef(false);

  const notify = useCallback((message: string, type: 'success' | 'error' | 'info' = 'success') => {
    setToast({ message, type });
    window.setTimeout(() => {
      setToast((prev) => (prev?.message === message ? null : prev));
    }, 3600);
  }, []);

  // Persist locally scoped per authenticated user for instant reload & offline resilience
  useEffect(() => {
    try {
      window.localStorage.setItem(getScopedStorageKey(uid), JSON.stringify(db));
    } catch {
      // Ignore quota errors in restricted browsing contexts
    }
  }, [db, uid]);

  // Hydrate workspace from Firestore once per signed-in user
  useEffect(() => {
    if (!cloudUser) {
      hydratedUidRef.current = null;
      snapshotRef.current = createEmptySnapshot();
      workspaceExistsRef.current = false;
      setCloudStatus('local');
      setCloudReady(true);
      setHasCloudCompany(false);
      return;
    }

    if (hydratedUidRef.current === cloudUser.uid) return;
    let cancelled = false;
    setCloudReady(false);
    setCloudStatus('loading');

    (async () => {
      try {
        const result = await loadWorkspaceFromCloud(cloudUser);
        if (cancelled) return;
        snapshotRef.current = result.snapshot;
        workspaceExistsRef.current = result.workspaceExists;
        hydratedUidRef.current = cloudUser.uid;

        if (result.state) {
          setDb(result.state);
          const hasNamedCompany = result.state.companies.some(
            (c) => c.id !== EMPTY_COMPANY_ID || c.name.trim() !== ''
          );
          setHasCloudCompany(
            hasNamedCompany ||
              result.state.products.length > 0 ||
              result.state.sales.length > 0
          );
          setCloudStatus('saved');
        } else {
          // First time in cloud: check local cache to migrate existing work without losing it
          const localSeed = loadState(cloudUser.uid);
          const hasLocalWork =
            localSeed.products.length > 0 ||
            localSeed.sales.length > 0 ||
            localSeed.customers.length > 0 ||
            localSeed.companies.some((c) => c.id !== EMPTY_COMPANY_ID);
          setDb(localSeed);
          setHasCloudCompany(hasLocalWork);
          if (hasLocalWork) {
            const saved = await saveWorkspaceDiffToCloud(
              cloudUser,
              localSeed,
              snapshotRef.current,
              workspaceExistsRef.current
            );
            if (cancelled) return;
            snapshotRef.current = saved.nextSnapshot;
            workspaceExistsRef.current = saved.workspaceExists;
            notify('Tus datos locales se guardaron automáticamente en la nube.', 'info');
          }
          setCloudStatus('saved');
        }
      } catch (err) {
        if (cancelled) return;
        console.error('Error loading cloud workspace:', err);
        setCloudStatus('error');
        if (isQuotaExceededError(err)) {
          notify('Se alcanzó la cuota diaria de la base de datos. Se reinicia mañana.', 'error');
        } else {
          notify('No se pudo sincronizar con la nube ahora. Tus datos siguen en este equipo.', 'error');
        }
      } finally {
        if (!cancelled) setCloudReady(true);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [cloudUser, notify]);

  // Debounced diff-based cloud persistence on state changes (never writes inside onSnapshot)
  useEffect(() => {
    if (!cloudUser || !cloudReady || !isOnline) return;
    if (hydratedUidRef.current !== cloudUser.uid) return;

    const timer = window.setTimeout(async () => {
      if (savingRef.current) {
        pendingSaveRef.current = true;
        return;
      }
      savingRef.current = true;
      setCloudStatus('saving');
      try {
        const res = await saveWorkspaceDiffToCloud(
          cloudUser,
          db,
          snapshotRef.current,
          workspaceExistsRef.current
        );
        snapshotRef.current = res.nextSnapshot;
        workspaceExistsRef.current = res.workspaceExists;
        setCloudStatus('saved');
      } catch (err) {
        console.error('Error saving cloud workspace:', err);
        setCloudStatus('error');
        if (isQuotaExceededError(err)) {
          notify('Límite diario de guardados alcanzado en la nube. Intenta mañana.', 'error');
        }
      } finally {
        savingRef.current = false;
        if (pendingSaveRef.current) {
          pendingSaveRef.current = false;
        }
      }
    }, 1200);

    return () => window.clearTimeout(timer);
  }, [db, cloudUser, cloudReady, isOnline, notify]);

  // Automatically flush offline queue indicator when back online
  useEffect(() => {
    if (isOnline && db.offlineQueue.length > 0) {
      const count = db.offlineQueue.length;
      setDb((prev) => ({
        ...prev,
        offlineQueue: [],
      }));
      notify(`Conexión restablecida. ${count} operación(es) locales consolidadas.`, 'info');
    }
  }, [isOnline, db.offlineQueue.length, notify]);

  const activeCompany = useMemo(
    () => db.companies.find((c) => c.id === db.activeCompanyId) || db.companies[0],
    [db.companies, db.activeCompanyId]
  );

  const companyUsers = useMemo(
    () => db.users.filter((u) => u.companyId === activeCompany.id),
    [db.users, activeCompany.id]
  );

  const activeUser = useMemo(
    () => companyUsers.find((u) => u.id === db.activeUserId) || companyUsers[0],
    [companyUsers, db.activeUserId]
  );

  const companyBranches = useMemo(
    () => db.branches.filter((b) => b.companyId === activeCompany.id),
    [db.branches, activeCompany.id]
  );

  // Scoped data strictly isolated by activeCompany.id
  const scoped = useMemo(() => {
    const cid = activeCompany.id;
    const bid = db.activeBranchId;
    const matchBranch = (branchId: string) => bid === 'all' || branchId === bid;

    return {
      branches: companyBranches,
      users: companyUsers,
      categories: db.categories.filter((c) => c.companyId === cid),
      departments: db.departments.filter((d) => d.companyId === cid),
      products: db.products.filter((p) => p.companyId === cid),
      inventoryMovements: db.inventoryMovements.filter((m) => m.companyId === cid && matchBranch(m.branchId)),
      suppliers: db.suppliers.filter((s) => s.companyId === cid),
      purchases: db.purchases.filter((p) => p.companyId === cid && matchBranch(p.branchId)),
      customers: db.customers.filter((c) => c.companyId === cid),
      employees: db.employees.filter((e) => e.companyId === cid && matchBranch(e.branchId)),
      employeeExpenses: db.employeeExpenses.filter((e) => e.companyId === cid && matchBranch(e.branchId)),
      accounts: db.accounts.filter((a) => a.companyId === cid),
      transactions: db.transactions.filter((t) => t.companyId === cid && matchBranch(t.branchId)),
      receivablesPayables: db.receivablesPayables.filter((r) => r.companyId === cid && matchBranch(r.branchId)),
      sales: db.sales.filter((s) => s.companyId === cid && matchBranch(s.branchId)),
      pendingSales: db.pendingSales.filter((p) => p.companyId === cid && matchBranch(p.branchId)),
      cashRegisters: db.cashRegisters.filter((c) => c.companyId === cid && matchBranch(c.branchId)),
      webIntegrations: db.webIntegrations.filter((w) => w.companyId === cid),
      webOrders: db.webOrders.filter((w) => w.companyId === cid && matchBranch(w.branchId)),
      syncLogs: db.syncLogs.filter((l) => l.companyId === cid),
      auditLogs: db.auditLogs.filter((l) => l.companyId === cid),
      aiMessages: db.aiMessagesByCompany[cid] || [],
      savedSimulations: (db.savedSimulations || []).filter((s) => s.companyId === cid),
      loyaltyTransactions: (db.loyaltyTransactions || []).filter((l) => l.companyId === cid),
      backupHistory: (db.backupHistory || []).filter((b) => b.companyId === cid),
      automationRules: (db.automationRules || []).filter((r) => r.companyId === cid),
      automationEvents: (db.automationEvents || []).filter((e) => e.companyId === cid),
      budgets: (db.budgets || []).filter((b) => b.companyId === cid),
      supplierEvaluations: (db.supplierEvaluations || []).filter((e) => e.companyId === cid),
      supplierPrices: (db.supplierPrices || []).filter((p) => p.companyId === cid),
      tasks: (db.tasks || []).filter((t) => t.companyId === cid && matchBranch(t.branchId)),
      crmLeads: (db.crmLeads || []).filter((l) => l.companyId === cid),
      quotations: (db.quotations || []).filter((q) => q.companyId === cid && matchBranch(q.branchId)),
      calendarEvents: (db.calendarEvents || []).filter((e) => e.companyId === cid && matchBranch(e.branchId)),
      businessGoals: (db.businessGoals || []).filter((g) => g.companyId === cid),
    };
  }, [db, activeCompany.id, db.activeBranchId, companyBranches, companyUsers]);

  const appendAudit = (
    state: ErpDatabaseState,
    action: string,
    entity: string,
    reference: string,
    detail: string
  ): ErpDatabaseState => {
    const actor = state.users.find((u) => u.id === state.activeUserId)?.name || 'Usuario';
    const nextQueue = !isOnline
      ? [
          {
            id: createId('off'),
            action,
            summary: `${entity}: ${reference}`,
            createdAt: new Date().toISOString(),
          },
          ...state.offlineQueue,
        ].slice(0, 100)
      : state.offlineQueue;

    return {
      ...state,
      offlineQueue: nextQueue,
      auditLogs: [
        {
          id: createId('aud'),
          companyId: state.activeCompanyId,
          userName: actor,
          action,
          entity,
          reference,
          detail,
          createdAt: new Date().toISOString(),
        },
        ...state.auditLogs,
      ].slice(0, 300),
    };
  };

  // Multi-company & context switchers
  const setActiveCompany = useCallback((companyId: string) => {
    setDb((prev) => {
      const targetUser = prev.users.find((u) => u.companyId === companyId) || prev.users[0];
      return {
        ...prev,
        activeCompanyId: companyId,
        activeUserId: targetUser.id,
        activeBranchId: 'all',
      };
    });
  }, []);

  const setActiveBranch = useCallback((branchId: string | 'all') => {
    setDb((prev) => ({ ...prev, activeBranchId: branchId }));
  }, []);

  const setActiveUser = useCallback((userId: string) => {
    setDb((prev) => ({ ...prev, activeUserId: userId }));
  }, []);

  const createCompany = useCallback(
    (payload: {
      name: string;
      tradeId?: string;
      currency?: string;
      country?: string;
      ownerName: string;
      ownerEmail: string;
      phone?: string;
      email?: string;
      address?: string;
      logoUrl?: string;
      branchName?: string;
      initialCashBalance?: number;
    }) => {
      const companyId = createId('cmp');
      const bundle = createEmptyCompanyBundle({
        companyId,
        name: payload.name.trim(),
        tradeId: payload.tradeId?.trim(),
        currency: payload.currency || 'COP',
        country: payload.country || 'Colombia',
        ownerName: payload.ownerName.trim() || 'Propietario',
        ownerEmail: payload.ownerEmail.trim() || 'admin@empresa.co',
      });
      const company = {
        ...bundle.company,
        phone: payload.phone?.trim() ?? bundle.company.phone,
        email: payload.email?.trim() || bundle.company.email,
        address: payload.address?.trim() ?? bundle.company.address,
        ...(payload.logoUrl ? { logoUrl: payload.logoUrl } : {}),
      };
      const branch = {
        ...bundle.branch,
        name: payload.branchName?.trim() || bundle.branch.name,
        address: payload.address?.trim() ?? bundle.branch.address,
        phone: payload.phone?.trim() ?? bundle.branch.phone,
      };
      const cashAccount = {
        ...bundle.cashAccount,
        balance: Math.max(0, Number(payload.initialCashBalance) || 0),
      };
      setDb((prev) => {
        const onlyEmptyPlaceholder =
          prev.companies.length === 1 && prev.companies[0].id === EMPTY_COMPANY_ID;
        const baseCompanies = onlyEmptyPlaceholder ? [] : prev.companies;
        const baseBranches = onlyEmptyPlaceholder
          ? prev.branches.filter((b) => b.companyId !== EMPTY_COMPANY_ID)
          : prev.branches;
        const baseUsers = onlyEmptyPlaceholder
          ? prev.users.filter((u) => u.companyId !== EMPTY_COMPANY_ID)
          : prev.users;
        const baseAccounts = onlyEmptyPlaceholder
          ? prev.accounts.filter((a) => a.companyId !== EMPTY_COMPANY_ID)
          : prev.accounts;
        return appendAudit(
          {
            ...prev,
            activeCompanyId: companyId,
            activeUserId: bundle.owner.id,
            activeBranchId: 'all',
            companies: [...baseCompanies, company],
            branches: [...baseBranches, branch],
            users: [...baseUsers, bundle.owner],
            accounts: [...baseAccounts, cashAccount],
          },
          'CREAR',
          'Empresa',
          company.name,
          'Nueva empresa creada en espacio aislado.'
        );
      });
      notify(`Empresa "${company.name}" creada con éxito.`);
    },
    [notify, isOnline]
  );

  const updateCompanySettings = useCallback(
    (patch: Partial<Company>) => {
      setDb((prev) =>
        appendAudit(
          {
            ...prev,
            companies: prev.companies.map((c) => (c.id === prev.activeCompanyId ? { ...c, ...patch } : c)),
          },
          'ACTUALIZAR',
          'Configuración',
          activeCompany.name,
          'Se actualizaron las preferencias generales del negocio.'
        )
      );
      notify('Configuración guardada.');
    },
    [activeCompany.name, notify, isOnline]
  );

  // Catalog CRUD
  const saveProduct = useCallback(
    (payload: Omit<Product, 'id' | 'companyId' | 'createdAt'> & { id?: string }) => {
      setDb((prev) => {
        if (payload.id) {
          const products = prev.products.map((p) =>
            p.id === payload.id ? { ...p, ...payload, id: p.id, companyId: p.companyId, createdAt: p.createdAt } : p
          );
          return appendAudit(
            { ...prev, products },
            'ACTUALIZAR',
            'Producto',
            payload.name,
            `Precio venta: ${payload.salePrice}, SKU: ${payload.sku}`
          );
        }
        const product: Product = {
          ...payload,
          id: createId('prod'),
          companyId: prev.activeCompanyId,
          createdAt: new Date().toISOString(),
        };
        return appendAudit(
          { ...prev, products: [product, ...prev.products] },
          'CREAR',
          'Producto',
          product.name,
          `SKU ${product.sku} agregado al catálogo.`
        );
      });
      notify(payload.id ? 'Producto actualizado.' : 'Producto creado.');
    },
    [notify, isOnline]
  );

  const deleteProduct = useCallback(
    (productId: string) => {
      setDb((prev) => {
        const target = prev.products.find((p) => p.id === productId);
        return appendAudit(
          { ...prev, products: prev.products.filter((p) => p.id !== productId) },
          'ELIMINAR',
          'Producto',
          target?.name || productId,
          'Producto removido del catálogo.'
        );
      });
      notify('Producto eliminado.');
    },
    [notify, isOnline]
  );

  const saveCategory = useCallback(
    (payload: Omit<Category, 'id' | 'companyId'> & { id?: string }) => {
      setDb((prev) => {
        const categories = payload.id
          ? prev.categories.map((c) => (c.id === payload.id ? { ...c, ...payload } : c))
          : [{ ...payload, id: createId('cat'), companyId: prev.activeCompanyId }, ...prev.categories];
        return appendAudit({ ...prev, categories }, payload.id ? 'ACTUALIZAR' : 'CREAR', 'Categoría', payload.name, '');
      });
      notify('Categoría guardada.');
    },
    [notify, isOnline]
  );

  const deleteCategory = useCallback(
    (id: string) => {
      if (scoped.products.some((p) => p.categoryId === id)) {
        notify('No se puede eliminar: existen productos asociados a esta categoría.', 'error');
        return;
      }
      setDb((prev) => ({ ...prev, categories: prev.categories.filter((c) => c.id !== id) }));
      notify('Categoría eliminada.');
    },
    [scoped.products, notify]
  );

  const saveDepartment = useCallback(
    (payload: Omit<Department, 'id' | 'companyId'> & { id?: string }) => {
      setDb((prev) => {
        const departments = payload.id
          ? prev.departments.map((d) => (d.id === payload.id ? { ...d, ...payload } : d))
          : [{ ...payload, id: createId('dep'), companyId: prev.activeCompanyId }, ...prev.departments];
        return appendAudit({ ...prev, departments }, payload.id ? 'ACTUALIZAR' : 'CREAR', 'Departamento', payload.name, '');
      });
      notify('Departamento guardado.');
    },
    [notify, isOnline]
  );

  const deleteDepartment = useCallback(
    (id: string) => {
      if (scoped.products.some((p) => p.departmentId === id)) {
        notify('No se puede eliminar: existen productos asociados a este departamento.', 'error');
        return;
      }
      setDb((prev) => ({ ...prev, departments: prev.departments.filter((d) => d.id !== id) }));
      notify('Departamento eliminado.');
    },
    [scoped.products, notify]
  );

  const registerInventoryMovement = useCallback(
    (payload: {
      productId: string;
      branchId: string;
      type: InventoryMovementType;
      quantity: number;
      reason: string;
      targetBranchId?: string;
    }): boolean => {
      const qty = Math.max(0, Number(payload.quantity) || 0);
      if (qty <= 0) {
        notify('La cantidad debe ser mayor a cero.', 'error');
        return false;
      }

      let success = true;
      let errMsg = '';

      setDb((prev) => {
        const company = prev.companies.find((c) => c.id === prev.activeCompanyId);
        const actor = prev.users.find((u) => u.id === prev.activeUserId);
        const product = prev.products.find((p) => p.id === payload.productId);
        if (!product || !company) {
          success = false;
          errMsg = 'Producto no encontrado.';
          return prev;
        }

        const current = Number(product.stockByBranch[payload.branchId] ?? 0);
        let nextStock = current;
        const newMovements: InventoryMovement[] = [];
        const updatedStockMap = { ...product.stockByBranch };

        if (payload.type === 'ENTRADA' || payload.type === 'DEVOLUCION') {
          nextStock = current + qty;
        } else if (payload.type === 'SALIDA' || payload.type === 'TRASLADO_SALIDA') {
          nextStock = current - qty;
          if (nextStock < 0 && !company.allowNegativeStock) {
            success = false;
            errMsg = `Existencias insuficientes (${current} disponibles).`;
            return prev;
          }
        } else if (payload.type === 'AJUSTE') {
          nextStock = qty;
        }

        updatedStockMap[payload.branchId] = nextStock;
        newMovements.push({
          id: createId('mov'),
          companyId: prev.activeCompanyId,
          productId: product.id,
          productName: product.name,
          branchId: payload.branchId,
          type: payload.type,
          quantity: qty,
          previousStock: current,
          newStock: nextStock,
          reason: payload.reason || payload.type,
          userId: actor?.id || 'system',
          userName: actor?.name || 'Usuario',
          createdAt: new Date().toISOString(),
        });

        if (payload.type === 'TRASLADO_SALIDA' && payload.targetBranchId && payload.targetBranchId !== payload.branchId) {
          const destPrev = Number(product.stockByBranch[payload.targetBranchId] ?? 0);
          updatedStockMap[payload.targetBranchId] = destPrev + qty;
          newMovements.push({
            id: createId('mov'),
            companyId: prev.activeCompanyId,
            productId: product.id,
            productName: product.name,
            branchId: payload.targetBranchId,
            type: 'TRASLADO_ENTRADA',
            quantity: qty,
            previousStock: destPrev,
            newStock: destPrev + qty,
            reason: `Traslado recibido: ${payload.reason || 'Transferencia interna'}`,
            userId: actor?.id || 'system',
            userName: actor?.name || 'Usuario',
            createdAt: new Date().toISOString(),
          });
        }

        return appendAudit(
          {
            ...prev,
            products: prev.products.map((p) => (p.id === product.id ? { ...p, stockByBranch: updatedStockMap } : p)),
            inventoryMovements: [...newMovements, ...prev.inventoryMovements],
          },
          'INVENTARIO',
          product.name,
          payload.type,
          `${current} → ${nextStock} (${payload.reason})`
        );
      });

      if (!success) {
        notify(errMsg, 'error');
        return false;
      }
      notify('Movimiento de inventario registrado.');
      return true;
    },
    [notify, isOnline]
  );

  // Customers, Suppliers, Branches, Employees, Users
  const saveCustomer = useCallback(
    (payload: Omit<Customer, 'id' | 'companyId' | 'createdAt'> & { id?: string }) => {
      setDb((prev) => {
        const customers = payload.id
          ? prev.customers.map((c) => (c.id === payload.id ? { ...c, ...payload } : c))
          : [
              { ...payload, id: createId('cus'), companyId: prev.activeCompanyId, createdAt: new Date().toISOString() },
              ...prev.customers,
            ];
        return appendAudit({ ...prev, customers }, payload.id ? 'ACTUALIZAR' : 'CREAR', 'Cliente', payload.name, '');
      });
      notify('Cliente guardado.');
    },
    [notify, isOnline]
  );

  const saveSupplier = useCallback(
    (payload: Omit<Supplier, 'id' | 'companyId' | 'createdAt'> & { id?: string }) => {
      setDb((prev) => {
        const suppliers = payload.id
          ? prev.suppliers.map((s) => (s.id === payload.id ? { ...s, ...payload } : s))
          : [
              { ...payload, id: createId('sup'), companyId: prev.activeCompanyId, createdAt: new Date().toISOString() },
              ...prev.suppliers,
            ];
        return appendAudit({ ...prev, suppliers }, payload.id ? 'ACTUALIZAR' : 'CREAR', 'Proveedor', payload.name, '');
      });
      notify('Proveedor guardado.');
    },
    [notify, isOnline]
  );

  const saveBranch = useCallback(
    (payload: Omit<Branch, 'id' | 'companyId' | 'createdAt'> & { id?: string }) => {
      setDb((prev) => {
        const branches = payload.id
          ? prev.branches.map((b) => (b.id === payload.id ? { ...b, ...payload } : b))
          : [
              ...prev.branches,
              { ...payload, id: createId('br'), companyId: prev.activeCompanyId, createdAt: new Date().toISOString() },
            ];
        return appendAudit({ ...prev, branches }, payload.id ? 'ACTUALIZAR' : 'CREAR', 'Sucursal', payload.name, '');
      });
      notify('Sucursal guardada.');
    },
    [notify, isOnline]
  );

  const saveEmployee = useCallback(
    (payload: Omit<Employee, 'id' | 'companyId' | 'createdAt'> & { id?: string }) => {
      setDb((prev) => {
        const employees = payload.id
          ? prev.employees.map((e) => (e.id === payload.id ? { ...e, ...payload } : e))
          : [
              { ...payload, id: createId('emp'), companyId: prev.activeCompanyId, createdAt: new Date().toISOString() },
              ...prev.employees,
            ];
        return appendAudit({ ...prev, employees }, payload.id ? 'ACTUALIZAR' : 'CREAR', 'Empleado', payload.name, payload.roleTitle);
      });
      notify('Empleado guardado.');
    },
    [notify, isOnline]
  );

  const saveUserMember = useCallback(
    (payload: {
      id?: string;
      name: string;
      email: string;
      role: RoleKey;
      branchId: string | 'all';
      active: boolean;
      permissions?: PermissionSet;
    }) => {
      setDb((prev) => {
        const perms = payload.permissions || getDefaultPermissionsForRole(payload.role);
        const users = payload.id
          ? prev.users.map((u) => (u.id === payload.id ? { ...u, ...payload, permissions: perms } : u))
          : [
              ...prev.users,
              {
                id: createId('usr'),
                companyId: prev.activeCompanyId,
                name: payload.name,
                email: payload.email,
                role: payload.role,
                branchId: payload.branchId,
                active: payload.active,
                permissions: perms,
                createdAt: new Date().toISOString(),
              },
            ];
        return appendAudit({ ...prev, users }, payload.id ? 'ACTUALIZAR' : 'CREAR', 'Usuario', payload.name, `Rol: ${payload.role}`);
      });
      notify('Usuario actualizado.');
    },
    [notify, isOnline]
  );

  const saveAccount = useCallback(
    (payload: Omit<Account, 'id' | 'companyId' | 'createdAt'> & { id?: string }) => {
      setDb((prev) => {
        const previous = payload.id ? prev.accounts.find((a) => a.id === payload.id) : undefined;
        const accounts = payload.id
          ? prev.accounts.map((a) => (a.id === payload.id ? { ...a, ...payload } : a))
          : [
              ...prev.accounts,
              { ...payload, id: createId('acc'), companyId: prev.activeCompanyId, createdAt: new Date().toISOString() },
            ];
        const detail = previous
          ? `${payload.type} · Saldo: ${previous.balance} → ${payload.balance}`
          : `${payload.type} · Saldo inicial: ${payload.balance}`;
        return appendAudit({ ...prev, accounts }, payload.id ? 'ACTUALIZAR' : 'CREAR', 'Cuenta', payload.name, detail);
      });
      notify(payload.id ? 'Saldo y cuenta actualizados.' : 'Cuenta financiera guardada.');
    },
    [notify, isOnline]
  );

  // Atomic POS sale registration (idempotent, split payments, inventory + cash + accounts)
  const registerSale = useCallback(
    (payload: {
      idempotencyKey?: string;
      branchId: string;
      customerId: string | null;
      customerName: string;
      sellerId: string;
      sellerName: string;
      items: SaleItem[];
      discount: number;
      payments: Array<{ method: PaymentMethodType; bankName?: string; accountId: string; amount: number }>;
      channel?: 'POS' | 'Web' | 'Manual';
      notes?: string;
    }): Sale | null => {
      if (payload.items.length === 0) {
        notify('Agrega al menos un producto para registrar la venta.', 'error');
        return null;
      }

      const key = payload.idempotencyKey || createId('idem');
      let createdSale: Sale | null = null;
      let errMsg = '';

      setDb((prev) => {
        if (prev.sales.some((s) => s.idempotencyKey === key)) {
          errMsg = 'Esta venta ya fue registrada previamente (duplicación evitada).';
          return prev;
        }
        const company = prev.companies.find((c) => c.id === prev.activeCompanyId);
        if (!company) return prev;

        // Verify inventory
        for (const item of payload.items) {
          const prod = prev.products.find((p) => p.id === item.productId);
          if (prod && !company.allowNegativeStock) {
            const avail = Number(prod.stockByBranch[payload.branchId] ?? 0);
            if (avail < item.quantity) {
              errMsg = `Existencias insuficientes para "${prod.name}" (disponible: ${avail}).`;
              return prev;
            }
          }
        }

        const subtotal = payload.items.reduce((acc, it) => acc + it.total, 0);
        const total = Math.max(0, subtotal - (payload.discount || 0));
        const totalCost = payload.items.reduce((acc, it) => acc + it.unitCost * it.quantity, 0);
        const now = new Date().toISOString();
        const nextNum = 1001 + prev.sales.filter((s) => s.companyId === prev.activeCompanyId).length;
        const saleId = createId('sal');

        const payments: SalePayment[] = payload.payments
          .filter((p) => p.amount > 0)
          .map((p) => ({
            id: createId('pay'),
            method: p.method,
            bankName: p.bankName,
            accountId: p.accountId,
            amount: Number(p.amount),
            confirmed: true,
            paidAt: now,
          }));

        const amountPaid = payments.reduce((acc, p) => acc + p.amount, 0);
        const status = amountPaid >= total ? 'Pagada' : amountPaid > 0 ? 'Parcial' : 'Pendiente';

        const sale: Sale = {
          id: saleId,
          number: `V-${nextNum}`,
          idempotencyKey: key,
          companyId: prev.activeCompanyId,
          branchId: payload.branchId,
          customerId: payload.customerId,
          customerName: payload.customerName || 'Cliente Mostrador',
          sellerId: payload.sellerId,
          sellerName: payload.sellerName,
          items: payload.items,
          subtotal,
          discount: payload.discount || 0,
          total,
          totalCost,
          payments,
          amountPaid,
          status,
          channel: payload.channel || 'POS',
          notes: payload.notes || '',
          createdAt: now,
        };

        createdSale = sale;

        // Deduct inventory and record movements
        const nextProducts = prev.products.map((prod) => {
          const line = payload.items.find((it) => it.productId === prod.id);
          if (!line) return prod;
          const prevQty = Number(prod.stockByBranch[payload.branchId] ?? 0);
          return {
            ...prod,
            stockByBranch: {
              ...prod.stockByBranch,
              [payload.branchId]: prevQty - line.quantity,
            },
          };
        });

        const newMovs: InventoryMovement[] = payload.items.map((line) => {
          const prod = prev.products.find((p) => p.id === line.productId);
          const prevQty = prod ? Number(prod.stockByBranch[payload.branchId] ?? 0) : 0;
          return {
            id: createId('mov'),
            companyId: prev.activeCompanyId,
            productId: line.productId,
            productName: line.productName,
            branchId: payload.branchId,
            type: 'SALIDA',
            quantity: line.quantity,
            previousStock: prevQty,
            newStock: prevQty - line.quantity,
            reason: `Venta ${sale.number}`,
            referenceId: sale.id,
            userId: sale.sellerId,
            userName: sale.sellerName,
            createdAt: now,
          };
        });

        // Update accounts + financial transactions per payment leg (no duplication)
        const nextAccounts = [...prev.accounts];
        const newTxs: FinancialTransaction[] = [];

        payments.forEach((p) => {
          const idx = nextAccounts.findIndex((a) => a.id === p.accountId);
          const accName = idx >= 0 ? nextAccounts[idx].name : 'Cuenta';
          if (idx >= 0) {
            nextAccounts[idx] = { ...nextAccounts[idx], balance: nextAccounts[idx].balance + p.amount };
          }
          newTxs.push({
            id: `tx_${p.id}`,
            companyId: prev.activeCompanyId,
            branchId: payload.branchId,
            accountId: p.accountId,
            accountName: accName,
            kind: 'INGRESO',
            category: 'Ventas',
            concept: `Cobro venta ${sale.number} — ${sale.customerName}`,
            amount: p.amount,
            paymentMethod: p.method,
            bankName: p.bankName,
            referenceType: 'sale',
            referenceId: sale.id,
            responsibleName: sale.sellerName,
            description: sale.notes || `Canal ${sale.channel}`,
            date: toIsoDateInput(new Date(now)),
            createdAt: now,
          });
        });

        // If partial or unpaid, create Account Receivable automatically
        const nextRp = [...prev.receivablesPayables];
        if (amountPaid < total) {
          const due = new Date();
          due.setDate(due.getDate() + 15);
          nextRp.unshift({
            id: createId('rp'),
            companyId: prev.activeCompanyId,
            branchId: payload.branchId,
            kind: 'CXC',
            thirdPartyName: sale.customerName,
            thirdPartyId: sale.customerId || undefined,
            concept: `Saldo pendiente venta ${sale.number}`,
            totalAmount: total,
            paidAmount: amountPaid,
            dueDate: toIsoDateInput(due),
            status: amountPaid > 0 ? 'Parcial' : 'Pendiente',
            payments: payments.map((p) => ({
              id: p.id,
              amount: p.amount,
              accountId: p.accountId,
              paymentMethod: p.method,
              date: toIsoDateInput(new Date(now)),
              notes: 'Pago inicial en venta',
            })),
            referenceId: sale.id,
            createdAt: now,
          });
        }

        // Update active cash register expected balance for cash payments
        const cashTotal = payments.filter((p) => p.method === 'Efectivo').reduce((s, p) => s + p.amount, 0);
        const nextRegisters = prev.cashRegisters.map((reg) => {
          if (reg.companyId === prev.activeCompanyId && reg.branchId === payload.branchId && reg.status === 'Abierta' && cashTotal > 0) {
            return {
              ...reg,
              expectedBalance: reg.expectedBalance + cashTotal,
              movements: [
                ...reg.movements,
                {
                  id: createId('cm'),
                  type: 'VENTA' as const,
                  amount: cashTotal,
                  description: `Venta efectivo ${sale.number}`,
                  userName: sale.sellerName,
                  createdAt: now,
                },
              ],
            };
          }
          return reg;
        });

        // Loyalty points accumulation on registered customer sale
        let nextCustomers = prev.customers;
        let nextLoyalty = prev.loyaltyTransactions || [];
        const cmp = prev.companies.find((c) => c.id === prev.activeCompanyId);
        const unit = cmp?.loyaltyCurrencyUnit ?? 10000;
        const ptsPerUnit = cmp?.loyaltyPointsPerAmount ?? 1;
        if (sale.customerId && unit > 0 && ptsPerUnit > 0 && sale.amountPaid > 0) {
          const earned = Math.floor(sale.amountPaid / unit) * ptsPerUnit;
          if (earned > 0) {
            nextCustomers = prev.customers.map((c) =>
              c.id === sale.customerId
                ? { ...c, pointsBalance: (c.pointsBalance || 0) + earned }
                : c
            );
            nextLoyalty = [
              {
                id: createId('loy'),
                companyId: prev.activeCompanyId,
                customerId: sale.customerId,
                customerName: sale.customerName,
                type: 'ACUMULACION',
                points: earned,
                reason: `Compra ${sale.number}`,
                referenceId: sale.id,
                userName: sale.sellerName,
                createdAt: sale.createdAt,
              },
              ...nextLoyalty,
            ];
          }
        }

        return appendAudit(
          {
            ...prev,
            sales: [sale, ...prev.sales],
            products: nextProducts,
            customers: nextCustomers,
            loyaltyTransactions: nextLoyalty,
            inventoryMovements: [...newMovs, ...prev.inventoryMovements],
            accounts: nextAccounts,
            transactions: [...newTxs, ...prev.transactions],
            receivablesPayables: nextRp,
            cashRegisters: nextRegisters,
          },
          'VENTA',
          'Venta',
          sale.number,
          `Total ${sale.total}, pagado ${sale.amountPaid}, cliente ${sale.customerName}`
        );
      });

      if (errMsg) {
        notify(errMsg, 'error');
        return null;
      }
      if (createdSale) {
        notify(`Venta ${(createdSale as Sale).number} registrada correctamente.`);
      }
      return createdSale;
    },
    [notify, isOnline]
  );

  const cancelSale = useCallback(
    (saleId: string, reason: string) => {
      setDb((prev) => {
        const sale = prev.sales.find((s) => s.id === saleId);
        if (!sale || sale.status === 'Cancelada') return prev;
        const actor = prev.users.find((u) => u.id === prev.activeUserId)?.name || 'Usuario';
        const now = new Date().toISOString();

        // Rollback inventory
        const nextProducts = prev.products.map((prod) => {
          const line = sale.items.find((it) => it.productId === prod.id);
          if (!line) return prod;
          const cur = Number(prod.stockByBranch[sale.branchId] ?? 0);
          return {
            ...prod,
            stockByBranch: { ...prod.stockByBranch, [sale.branchId]: cur + line.quantity },
          };
        });

        const returnMovs: InventoryMovement[] = sale.items.map((line) => {
          const prod = prev.products.find((p) => p.id === line.productId);
          const cur = prod ? Number(prod.stockByBranch[sale.branchId] ?? 0) : 0;
          return {
            id: createId('mov'),
            companyId: prev.activeCompanyId,
            productId: line.productId,
            productName: line.productName,
            branchId: sale.branchId,
            type: 'DEVOLUCION',
            quantity: line.quantity,
            previousStock: cur,
            newStock: cur + line.quantity,
            reason: `Cancelación ${sale.number}: ${reason || 'Sin motivo'}`,
            referenceId: sale.id,
            userId: prev.activeUserId,
            userName: actor,
            createdAt: now,
          };
        });

        // Reverse account balances
        const nextAccounts = prev.accounts.map((acc) => {
          const sumForAcc = sale.payments
            .filter((p) => p.accountId === acc.id && p.confirmed)
            .reduce((s, p) => s + p.amount, 0);
          return sumForAcc > 0 ? { ...acc, balance: acc.balance - sumForAcc } : acc;
        });

        return appendAudit(
          {
            ...prev,
            sales: prev.sales.map((s) => (s.id === saleId ? { ...s, status: 'Cancelada', notes: `${s.notes} [Cancelada: ${reason}]`.trim() } : s)),
            products: nextProducts,
            inventoryMovements: [...returnMovs, ...prev.inventoryMovements],
            accounts: nextAccounts,
            transactions: prev.transactions.filter((t) => !(t.referenceType === 'sale' && t.referenceId === saleId)),
            receivablesPayables: prev.receivablesPayables.map((rp) =>
              rp.referenceId === saleId ? { ...rp, status: 'Cancelada' } : rp
            ),
          },
          'CANCELAR',
          'Venta',
          sale.number,
          `Motivo: ${reason || 'Cancelación autorizada'}`
        );
      });
      notify('Venta cancelada e inventario revertido.');
    },
    [notify, isOnline]
  );

  // F3 — Pending Sales lifecycle
  const createPendingSale = useCallback(
    (payload: {
      branchId: string;
      customerId: string | null;
      customerName: string;
      sellerId: string;
      sellerName: string;
      items: SaleItem[];
      discount: number;
      expectedPaymentMethod: PaymentMethodType;
      notes: string;
    }) => {
      if (payload.items.length === 0) {
        notify('Agrega productos antes de guardar como venta pendiente.', 'error');
        return;
      }
      const subtotal = payload.items.reduce((acc, it) => acc + it.total, 0);
      const total = Math.max(0, subtotal - (payload.discount || 0));
      const now = new Date().toISOString();

      setDb((prev) => {
        const nextNum = 201 + prev.pendingSales.filter((p) => p.companyId === prev.activeCompanyId).length;
        const ps: PendingSale = {
          id: createId('pend'),
          number: `P-${nextNum}`,
          companyId: prev.activeCompanyId,
          branchId: payload.branchId,
          customerId: payload.customerId,
          customerName: payload.customerName || 'Cliente Mostrador',
          sellerId: payload.sellerId,
          sellerName: payload.sellerName,
          items: payload.items,
          subtotal,
          discount: payload.discount || 0,
          total,
          expectedPaymentMethod: payload.expectedPaymentMethod,
          status: 'Pendiente',
          notes: payload.notes,
          history: [
            {
              at: now,
              status: 'Pendiente',
              note: 'Guardada desde punto de venta (F3).',
              userName: payload.sellerName,
            },
          ],
          createdAt: now,
        };
        return appendAudit(
          { ...prev, pendingSales: [ps, ...prev.pendingSales] },
          'CREAR',
          'Venta pendiente',
          ps.number,
          `Total ${ps.total}`
        );
      });
      notify('Operación guardada en Ventas pendientes (F3).');
    },
    [notify, isOnline]
  );

  const updatePendingSaleStatus = useCallback(
    (pendingId: string, status: PendingSaleStatus, note: string) => {
      setDb((prev) => {
        const actor = prev.users.find((u) => u.id === prev.activeUserId)?.name || 'Usuario';
        const now = new Date().toISOString();
        return {
          ...prev,
          pendingSales: prev.pendingSales.map((p) =>
            p.id === pendingId
              ? {
                  ...p,
                  status,
                  history: [...p.history, { at: now, status, note, userName: actor }],
                }
              : p
          ),
        };
      });
      notify(`Estado actualizado a ${status}.`);
    },
    [notify]
  );

  const completePendingSale = useCallback(
    (pendingId: string, accountId: string, method: PaymentMethodType, bankName?: string) => {
      const target = db.pendingSales.find((p) => p.id === pendingId);
      if (!target) return;
      if (target.convertedSaleId || target.status === 'Pagada') {
        notify('Esta venta pendiente ya fue completada anteriormente (sin duplicar).', 'error');
        return;
      }

      const sale = registerSale({
        idempotencyKey: `pending_${pendingId}`,
        branchId: target.branchId,
        customerId: target.customerId,
        customerName: target.customerName,
        sellerId: target.sellerId,
        sellerName: target.sellerName,
        items: target.items,
        discount: target.discount,
        payments: [{ method, bankName, accountId, amount: target.total }],
        channel: 'POS',
        notes: `Completada desde venta pendiente ${target.number}. ${target.notes}`.trim(),
      });

      if (sale) {
        const now = new Date().toISOString();
        setDb((prev) => ({
          ...prev,
          pendingSales: prev.pendingSales.map((p) =>
            p.id === pendingId
              ? {
                  ...p,
                  status: 'Pagada',
                  convertedSaleId: sale.id,
                  history: [
                    ...p.history,
                    {
                      at: now,
                      status: 'Pagada',
                      note: `Pago confirmado y convertido en venta ${sale.number}.`,
                      userName: activeUser?.name || 'Usuario',
                    },
                  ],
                }
              : p
          ),
        }));
      }
    },
    [db.pendingSales, registerSale, notify, activeUser?.name]
  );

  // Cash Register
  const openCashRegister = useCallback(
    (branchId: string, openingBalance: number) => {
      const alreadyOpen = scoped.cashRegisters.some((r) => r.branchId === branchId && r.status === 'Abierta');
      if (alreadyOpen) {
        notify('Ya existe una caja abierta en esta sucursal.', 'error');
        return;
      }
      const now = new Date().toISOString();
      const actor = activeUser;
      setDb((prev) => {
        const reg = {
          id: createId('cash'),
          companyId: prev.activeCompanyId,
          branchId,
          responsibleId: actor?.id || 'usr',
          responsibleName: actor?.name || 'Usuario',
          openingBalance,
          expectedBalance: openingBalance,
          countedBalance: null,
          difference: null,
          status: 'Abierta' as const,
          openedAt: now,
          closedAt: null,
          movements: [
            {
              id: createId('cm'),
              type: 'APERTURA' as const,
              amount: openingBalance,
              description: 'Saldo inicial de apertura',
              userName: actor?.name || 'Usuario',
              createdAt: now,
            },
          ],
        };
        return appendAudit(
          { ...prev, cashRegisters: [reg, ...prev.cashRegisters] },
          'APERTURA',
          'Caja',
          reg.id,
          `Base inicial ${openingBalance}`
        );
      });
      notify('Caja abierta correctamente.');
    },
    [scoped.cashRegisters, activeUser, notify, isOnline]
  );

  const addCashMovement = useCallback(
    (registerId: string, type: 'ENTRADA' | 'SALIDA', amount: number, description: string) => {
      if (amount <= 0) {
        notify('El monto debe ser mayor a cero.', 'error');
        return;
      }
      const now = new Date().toISOString();
      setDb((prev) => ({
        ...prev,
        cashRegisters: prev.cashRegisters.map((r) => {
          if (r.id !== registerId || r.status !== 'Abierta') return r;
          const delta = type === 'ENTRADA' ? amount : -amount;
          return {
            ...r,
            expectedBalance: r.expectedBalance + delta,
            movements: [
              ...r.movements,
              {
                id: createId('cm'),
                type,
                amount,
                description: description || type,
                userName: activeUser?.name || 'Usuario',
                createdAt: now,
              },
            ],
          };
        }),
      }));
      notify(`${type === 'ENTRADA' ? 'Entrada' : 'Salida'} de caja registrada.`);
    },
    [activeUser?.name, notify]
  );

  const closeCashRegister = useCallback(
    (registerId: string, countedBalance: number, closingNotes = '') => {
      const now = new Date().toISOString();
      setDb((prev) => {
        const reg = prev.cashRegisters.find((r) => r.id === registerId);
        if (!reg) return prev;
        const diff = countedBalance - reg.expectedBalance;
        const openMs = new Date(reg.openedAt).getTime();
        const closeMs = new Date(now).getTime();
        const salesByMethod: Record<string, number> = {};
        prev.sales
          .filter(
            (s) =>
              s.companyId === reg.companyId &&
              s.branchId === reg.branchId &&
              s.status !== 'Cancelada' &&
              new Date(s.createdAt).getTime() >= openMs &&
              new Date(s.createdAt).getTime() <= closeMs
          )
          .forEach((s) => {
            s.payments.forEach((p) => {
              salesByMethod[p.method] = (salesByMethod[p.method] || 0) + p.amount;
            });
          });
        return appendAudit(
          {
            ...prev,
            cashRegisters: prev.cashRegisters.map((r) =>
              r.id === registerId
                ? {
                    ...r,
                    countedBalance,
                    difference: diff,
                    status: 'Cerrada',
                    closedAt: now,
                    closingNotes: closingNotes.trim(),
                    salesByMethod,
                    movements: [
                      ...r.movements,
                      {
                        id: createId('cm'),
                        type: 'CIERRE',
                        amount: countedBalance,
                        description: `Cierre de caja. Diferencia: ${diff}${closingNotes.trim() ? ` · ${closingNotes.trim()}` : ''}`,
                        userName: activeUser?.name || 'Usuario',
                        createdAt: now,
                      },
                    ],
                  }
                : r
            ),
          },
          'CIERRE',
          'Caja',
          reg.id,
          `Esperado ${reg.expectedBalance}, contado ${countedBalance}, diferencia ${diff}`
        );
      });
      notify('Cierre de caja registrado.');
    },
    [activeUser?.name, notify, isOnline]
  );

  // Purchases
  const createPurchase = useCallback(
    (payload: {
      branchId: string;
      supplierId: string;
      items: PurchaseItem[];
      discount: number;
      paymentMethod: PaymentMethodType;
      notes: string;
      receiveNow: boolean;
      payNow: boolean;
      accountId?: string;
    }) => {
      if (payload.items.length === 0) {
        notify('Agrega productos a la compra.', 'error');
        return;
      }
      setDb((prev) => {
        const supplier = prev.suppliers.find((s) => s.id === payload.supplierId);
        const actor = prev.users.find((u) => u.id === prev.activeUserId)?.name || 'Usuario';
        const subtotal = payload.items.reduce((acc, it) => acc + it.total, 0);
        const total = Math.max(0, subtotal - (payload.discount || 0));
        const now = new Date().toISOString();
        const nextNum = 301 + prev.purchases.filter((p) => p.companyId === prev.activeCompanyId).length;
        const purchaseId = createId('pur');
        const amountPaid = payload.payNow ? total : 0;

        const purchase: Purchase = {
          id: purchaseId,
          number: `C-${nextNum}`,
          companyId: prev.activeCompanyId,
          branchId: payload.branchId,
          supplierId: payload.supplierId,
          supplierName: supplier?.name || 'Proveedor',
          items: payload.items,
          subtotal,
          discount: payload.discount || 0,
          total,
          amountPaid,
          paymentMethod: payload.paymentMethod,
          status: payload.payNow ? 'Pagada' : payload.receiveNow ? 'Recibida' : 'Pendiente',
          inventoryReceived: payload.receiveNow,
          notes: payload.notes,
          createdAt: now,
        };

        let nextProducts = prev.products;
        const newMovs: InventoryMovement[] = [];
        if (payload.receiveNow) {
          nextProducts = prev.products.map((prod) => {
            const line = payload.items.find((it) => it.productId === prod.id);
            if (!line) return prod;
            const prevQty = Number(prod.stockByBranch[payload.branchId] ?? 0);
            newMovs.push({
              id: createId('mov'),
              companyId: prev.activeCompanyId,
              productId: prod.id,
              productName: prod.name,
              branchId: payload.branchId,
              type: 'ENTRADA',
              quantity: line.quantity,
              previousStock: prevQty,
              newStock: prevQty + line.quantity,
              reason: `Recepción compra ${purchase.number}`,
              referenceId: purchase.id,
              userId: prev.activeUserId,
              userName: actor,
              createdAt: now,
            });
            return {
              ...prod,
              purchasePrice: line.unitCost > 0 ? line.unitCost : prod.purchasePrice,
              stockByBranch: { ...prod.stockByBranch, [payload.branchId]: prevQty + line.quantity },
            };
          });
        }

        let nextAccounts = prev.accounts;
        const newTxs: FinancialTransaction[] = [];
        const nextRp = [...prev.receivablesPayables];

        if (payload.payNow && payload.accountId) {
          const acc = prev.accounts.find((a) => a.id === payload.accountId);
          nextAccounts = prev.accounts.map((a) => (a.id === payload.accountId ? { ...a, balance: a.balance - total } : a));
          newTxs.push({
            id: createId('tx'),
            companyId: prev.activeCompanyId,
            branchId: payload.branchId,
            accountId: payload.accountId,
            accountName: acc?.name || 'Cuenta',
            kind: 'COSTO',
            category: 'Costo de mercancía',
            concept: `Compra ${purchase.number} — ${purchase.supplierName}`,
            amount: total,
            paymentMethod: payload.paymentMethod,
            referenceType: 'purchase',
            referenceId: purchase.id,
            supplierId: purchase.supplierId,
            responsibleName: actor,
            description: payload.notes,
            date: toIsoDateInput(new Date(now)),
            createdAt: now,
          });
        } else {
          const due = new Date();
          due.setDate(due.getDate() + 30);
          nextRp.unshift({
            id: createId('rp'),
            companyId: prev.activeCompanyId,
            branchId: payload.branchId,
            kind: 'CXP',
            thirdPartyName: purchase.supplierName,
            thirdPartyId: purchase.supplierId,
            concept: `Saldo compra ${purchase.number}`,
            totalAmount: total,
            paidAmount: 0,
            dueDate: toIsoDateInput(due),
            status: 'Pendiente',
            payments: [],
            referenceId: purchase.id,
            createdAt: now,
          });
        }

        const newPriceRecords: SupplierPriceRecord[] = payload.items.map((it) => ({
          id: createId('spr'),
          companyId: prev.activeCompanyId,
          supplierId: payload.supplierId,
          productId: it.productId,
          productName: it.productName,
          unitCost: it.unitCost,
          recordedAt: now,
        }));

        return appendAudit(
          {
            ...prev,
            purchases: [purchase, ...prev.purchases],
            products: nextProducts,
            inventoryMovements: [...newMovs, ...prev.inventoryMovements],
            accounts: nextAccounts,
            transactions: [...newTxs, ...prev.transactions],
            receivablesPayables: nextRp,
            supplierPrices: [...newPriceRecords, ...(prev.supplierPrices || [])].slice(0, 500),
          },
          'COMPRA',
          'Compra',
          purchase.number,
          `${purchase.supplierName} — ${purchase.total}`
        );
      });
      notify('Compra registrada correctamente.');
    },
    [notify, isOnline]
  );

  const receivePurchase = useCallback(
    (purchaseId: string) => {
      setDb((prev) => {
        const purchase = prev.purchases.find((p) => p.id === purchaseId);
        if (!purchase || purchase.inventoryReceived) return prev;
        const actor = prev.users.find((u) => u.id === prev.activeUserId)?.name || 'Usuario';
        const now = new Date().toISOString();
        const newMovs: InventoryMovement[] = [];

        const nextProducts = prev.products.map((prod) => {
          const line = purchase.items.find((it) => it.productId === prod.id);
          if (!line) return prod;
          const prevQty = Number(prod.stockByBranch[purchase.branchId] ?? 0);
          newMovs.push({
            id: createId('mov'),
            companyId: prev.activeCompanyId,
            productId: prod.id,
            productName: prod.name,
            branchId: purchase.branchId,
            type: 'ENTRADA',
            quantity: line.quantity,
            previousStock: prevQty,
            newStock: prevQty + line.quantity,
            reason: `Recepción compra ${purchase.number}`,
            referenceId: purchase.id,
            userId: prev.activeUserId,
            userName: actor,
            createdAt: now,
          });
          return {
            ...prod,
            stockByBranch: { ...prod.stockByBranch, [purchase.branchId]: prevQty + line.quantity },
          };
        });

        return appendAudit(
          {
            ...prev,
            purchases: prev.purchases.map((p) =>
              p.id === purchaseId
                ? { ...p, inventoryReceived: true, status: p.status === 'Pendiente' ? 'Recibida' : p.status }
                : p
            ),
            products: nextProducts,
            inventoryMovements: [...newMovs, ...prev.inventoryMovements],
          },
          'RECEPCION',
          'Compra',
          purchase.number,
          'Inventario actualizado.'
        );
      });
      notify('Compra marcada como recibida e inventario actualizado.');
    },
    [notify, isOnline]
  );

  // Manual Financial Transactions (Income / Expense / Cost / Supplier Expense)
  const recordTransaction = useCallback(
    (payload: {
      branchId: string;
      accountId: string;
      kind: 'INGRESO' | 'GASTO' | 'COSTO';
      category: string;
      concept: string;
      amount: number;
      paymentMethod: PaymentMethodType;
      bankName?: string;
      supplierId?: string;
      referenceType?: FinancialTransaction['referenceType'];
      description: string;
      date: string;
    }) => {
      if (payload.amount <= 0) {
        notify('El valor debe ser mayor a cero.', 'error');
        return;
      }
      setDb((prev) => {
        const acc = prev.accounts.find((a) => a.id === payload.accountId);
        const actor = prev.users.find((u) => u.id === prev.activeUserId)?.name || 'Usuario';
        const delta = payload.kind === 'INGRESO' ? payload.amount : -payload.amount;
        const tx: FinancialTransaction = {
          id: createId('tx'),
          companyId: prev.activeCompanyId,
          branchId: payload.branchId,
          accountId: payload.accountId,
          accountName: acc?.name || 'Cuenta',
          kind: payload.kind,
          category: payload.category,
          concept: payload.concept,
          amount: payload.amount,
          paymentMethod: payload.paymentMethod,
          bankName: payload.bankName,
          supplierId: payload.supplierId,
          referenceType: payload.referenceType || 'manual',
          responsibleName: actor,
          description: payload.description,
          date: payload.date || toIsoDateInput(),
          createdAt: `${payload.date || toIsoDateInput()}T12:00:00.000Z`,
        };
        return appendAudit(
          {
            ...prev,
            transactions: [tx, ...prev.transactions],
            accounts: prev.accounts.map((a) => (a.id === payload.accountId ? { ...a, balance: a.balance + delta } : a)),
          },
          payload.kind,
          payload.category,
          payload.concept,
          `Monto ${payload.amount} en ${tx.accountName}`
        );
      });
      notify(`${payload.kind === 'INGRESO' ? 'Ingreso' : payload.kind === 'GASTO' ? 'Gasto' : 'Costo'} registrado.`);
    },
    [notify, isOnline]
  );

  // Employee Expenses
  const registerEmployeeExpense = useCallback(
    (payload: {
      employeeId: string;
      concept: EmployeeExpenseConcept;
      amount: number;
      payNow: boolean;
      period: string;
      date: string;
      paymentMethod: PaymentMethodType;
      accountId: string;
      notes: string;
    }) => {
      if (payload.amount <= 0) {
        notify('El monto debe ser mayor a cero.', 'error');
        return;
      }
      setDb((prev) => {
        const emp = prev.employees.find((e) => e.id === payload.employeeId);
        if (!emp) return prev;
        const actor = prev.users.find((u) => u.id === prev.activeUserId)?.name || 'Usuario';
        const acc = prev.accounts.find((a) => a.id === payload.accountId);
        const now = new Date().toISOString();
        const id = createId('eexp');

        const eexp: EmployeeExpense = {
          id,
          companyId: prev.activeCompanyId,
          employeeId: emp.id,
          employeeName: emp.name,
          branchId: emp.branchId,
          concept: payload.concept,
          amount: payload.amount,
          amountPaid: payload.payNow ? payload.amount : 0,
          period: payload.period,
          date: payload.date,
          paymentMethod: payload.paymentMethod,
          accountId: payload.accountId,
          status: payload.payNow ? 'Pagado' : 'Pendiente',
          responsibleName: actor,
          notes: payload.notes,
          createdAt: now,
        };

        let nextAccounts = prev.accounts;
        const newTxs: FinancialTransaction[] = [];
        if (payload.payNow) {
          nextAccounts = prev.accounts.map((a) =>
            a.id === payload.accountId ? { ...a, balance: a.balance - payload.amount } : a
          );
          newTxs.push({
            id: createId('tx'),
            companyId: prev.activeCompanyId,
            branchId: emp.branchId,
            accountId: payload.accountId,
            accountName: acc?.name || 'Cuenta',
            kind: 'GASTO',
            category: `Empleados — ${payload.concept}`,
            concept: `${payload.concept} — ${emp.name}`,
            amount: payload.amount,
            paymentMethod: payload.paymentMethod,
            referenceType: 'employee_expense',
            referenceId: id,
            responsibleName: actor,
            description: payload.notes,
            date: payload.date,
            createdAt: now,
          });
        }

        return appendAudit(
          {
            ...prev,
            employeeExpenses: [eexp, ...prev.employeeExpenses],
            accounts: nextAccounts,
            transactions: [...newTxs, ...prev.transactions],
          },
          'GASTO_EMPLEADO',
          emp.name,
          payload.concept,
          `${payload.amount} (${eexp.status})`
        );
      });
      notify('Gasto de empleado registrado.');
    },
    [notify, isOnline]
  );

  const payEmployeeExpense = useCallback(
    (expenseId: string, amount: number, accountId: string, method: PaymentMethodType) => {
      if (amount <= 0) return;
      setDb((prev) => {
        const exp = prev.employeeExpenses.find((e) => e.id === expenseId);
        if (!exp || exp.status === 'Pagado') return prev;
        const remaining = exp.amount - exp.amountPaid;
        const applied = Math.min(remaining, amount);
        const newPaid = exp.amountPaid + applied;
        const nextStatus = newPaid >= exp.amount ? 'Pagado' : 'Parcialmente pagado';
        const acc = prev.accounts.find((a) => a.id === accountId);
        const actor = prev.users.find((u) => u.id === prev.activeUserId)?.name || 'Usuario';
        const now = new Date().toISOString();

        return appendAudit(
          {
            ...prev,
            employeeExpenses: prev.employeeExpenses.map((e) =>
              e.id === expenseId ? { ...e, amountPaid: newPaid, status: nextStatus } : e
            ),
            accounts: prev.accounts.map((a) => (a.id === accountId ? { ...a, balance: a.balance - applied } : a)),
            transactions: [
              {
                id: createId('tx'),
                companyId: prev.activeCompanyId,
                branchId: exp.branchId,
                accountId,
                accountName: acc?.name || 'Cuenta',
                kind: 'GASTO',
                category: `Empleados — ${exp.concept}`,
                concept: `Pago ${exp.concept} — ${exp.employeeName}`,
                amount: applied,
                paymentMethod: method,
                referenceType: 'employee_expense',
                referenceId: exp.id,
                responsibleName: actor,
                description: `Abono (${nextStatus})`,
                date: toIsoDateInput(),
                createdAt: now,
              },
              ...prev.transactions,
            ],
          },
          'PAGO_EMPLEADO',
          exp.employeeName,
          exp.concept,
          `Abono ${applied}`
        );
      });
      notify('Pago registrado sin duplicar el gasto.');
    },
    [notify, isOnline]
  );

  // AR / AP
  const createArAp = useCallback(
    (payload: {
      branchId: string;
      kind: ArApKind;
      thirdPartyName: string;
      concept: string;
      totalAmount: number;
      dueDate: string;
    }) => {
      if (payload.totalAmount <= 0) return;
      setDb((prev) => {
        const entry: ReceivablePayable = {
          id: createId('rp'),
          companyId: prev.activeCompanyId,
          branchId: payload.branchId,
          kind: payload.kind,
          thirdPartyName: payload.thirdPartyName,
          concept: payload.concept,
          totalAmount: payload.totalAmount,
          paidAmount: 0,
          dueDate: payload.dueDate,
          status: 'Pendiente',
          payments: [],
          createdAt: new Date().toISOString(),
        };
        return appendAudit(
          { ...prev, receivablesPayables: [entry, ...prev.receivablesPayables] },
          'CREAR',
          payload.kind === 'CXC' ? 'Cuenta por cobrar' : 'Cuenta por pagar',
          payload.thirdPartyName,
          `${payload.concept} — ${payload.totalAmount}`
        );
      });
      notify('Registro creado.');
    },
    [notify, isOnline]
  );

  const registerArApPayment = useCallback(
    (id: string, amount: number, accountId: string, method: PaymentMethodType, notes: string) => {
      if (amount <= 0) return;
      setDb((prev) => {
        const rp = prev.receivablesPayables.find((r) => r.id === id);
        if (!rp || rp.status === 'Pagada' || rp.status === 'Cancelada') return prev;
        const remaining = rp.totalAmount - rp.paidAmount;
        const applied = Math.min(remaining, amount);
        const nextPaid = rp.paidAmount + applied;
        const nextStatus = nextPaid >= rp.totalAmount ? 'Pagada' : 'Parcial';
        const acc = prev.accounts.find((a) => a.id === accountId);
        const actor = prev.users.find((u) => u.id === prev.activeUserId)?.name || 'Usuario';
        const now = new Date().toISOString();

        // Update linked purchase if CXP
        const nextPurchases = rp.referenceId
          ? prev.purchases.map((p) =>
              p.id === rp.referenceId
                ? {
                    ...p,
                    amountPaid: p.amountPaid + applied,
                    status: p.amountPaid + applied >= p.total ? ('Pagada' as const) : ('Parcialmente pagada' as const),
                  }
                : p
            )
          : prev.purchases;

        // Update linked sale if CXC
        const nextSales = rp.referenceId
          ? prev.sales.map((s) =>
              s.id === rp.referenceId
                ? {
                    ...s,
                    amountPaid: s.amountPaid + applied,
                    status: s.amountPaid + applied >= s.total ? ('Pagada' as const) : ('Parcial' as const),
                    payments: [
                      ...s.payments,
                      {
                        id: createId('pay'),
                        method,
                        accountId,
                        amount: applied,
                        confirmed: true,
                        paidAt: now,
                      },
                    ],
                  }
                : s
            )
          : prev.sales;

        const delta = rp.kind === 'CXC' ? applied : -applied;

        return appendAudit(
          {
            ...prev,
            receivablesPayables: prev.receivablesPayables.map((r) =>
              r.id === id
                ? {
                    ...r,
                    paidAmount: nextPaid,
                    status: nextStatus,
                    payments: [
                      ...r.payments,
                      { id: createId('rpp'), amount: applied, accountId, paymentMethod: method, date: toIsoDateInput(), notes },
                    ],
                  }
                : r
            ),
            purchases: nextPurchases,
            sales: nextSales,
            accounts: prev.accounts.map((a) => (a.id === accountId ? { ...a, balance: a.balance + delta } : a)),
            transactions: [
              {
                id: createId('tx'),
                companyId: prev.activeCompanyId,
                branchId: rp.branchId,
                accountId,
                accountName: acc?.name || 'Cuenta',
                kind: rp.kind === 'CXC' ? 'INGRESO' : 'COSTO',
                category: rp.kind === 'CXC' ? 'Abono cartera' : 'Pago a proveedor',
                concept: `${rp.kind === 'CXC' ? 'Cobro' : 'Pago'} ${rp.thirdPartyName} — ${rp.concept}`,
                amount: applied,
                paymentMethod: method,
                referenceType: 'ar_ap',
                referenceId: rp.id,
                responsibleName: actor,
                description: notes || `Abono (${nextStatus})`,
                date: toIsoDateInput(),
                createdAt: now,
              },
              ...prev.transactions,
            ],
          },
          'ABONO',
          rp.kind,
          rp.thirdPartyName,
          `Abono ${applied}`
        );
      });
      notify('Abono aplicado correctamente.');
    },
    [notify, isOnline]
  );

  // F6 Integrations & Web Orders
  const addWebIntegration = useCallback(
    (payload: {
      name: string;
      siteUrl: string;
      syncProducts: boolean;
      syncOrders: boolean;
      syncCustomers: boolean;
      syncInventory: boolean;
      status: WebIntegration['status'];
      lastMessage: string;
    }): WebIntegration => {
      const created: WebIntegration = {
        id: createId('int'),
        companyId: activeCompany.id,
        name: payload.name,
        siteUrl: payload.siteUrl,
        webhookToken: generateToken(32),
        syncProducts: payload.syncProducts,
        syncOrders: payload.syncOrders,
        syncCustomers: payload.syncCustomers,
        syncInventory: payload.syncInventory,
        status: payload.status,
        lastCheckedAt: new Date().toISOString(),
        lastMessage: payload.lastMessage,
        createdAt: new Date().toISOString(),
      };
      setDb((prev) =>
        appendAudit(
          {
            ...prev,
            webIntegrations: [created, ...prev.webIntegrations],
            syncLogs: [
              {
                id: createId('sl'),
                companyId: prev.activeCompanyId,
                integrationId: created.id,
                direction: 'validacion',
                status: created.status === 'Webhook listo' ? 'ok' : 'warning',
                message: created.lastMessage,
                createdAt: new Date().toISOString(),
              },
              ...prev.syncLogs,
            ],
          },
          'INTEGRACION',
          'Web',
          created.siteUrl,
          created.status
        )
      );
      notify('Integración registrada.');
      return created;
    },
    [activeCompany.id, notify, isOnline]
  );

  const updateWebIntegration = useCallback((id: string, patch: Partial<WebIntegration>, logMsg?: string) => {
    setDb((prev) => ({
      ...prev,
      webIntegrations: prev.webIntegrations.map((w) => (w.id === id ? { ...w, ...patch } : w)),
      syncLogs: logMsg
        ? [
            {
              id: createId('sl'),
              companyId: prev.activeCompanyId,
              integrationId: id,
              direction: 'validacion',
              status: patch.status === 'Error' ? 'error' : patch.status === 'Webhook listo' ? 'ok' : 'warning',
              message: logMsg,
              createdAt: new Date().toISOString(),
            },
            ...prev.syncLogs,
          ]
        : prev.syncLogs,
    }));
  }, []);

  const ingestWebOrder = useCallback(
    (order: Omit<WebOrder, 'id' | 'companyId' | 'receivedAt'>): boolean => {
      let duplicate = false;
      setDb((prev) => {
        if (
          prev.webOrders.some(
            (w) =>
              w.companyId === prev.activeCompanyId &&
              w.integrationId === order.integrationId &&
              w.externalOrderId === order.externalOrderId
          )
        ) {
          duplicate = true;
          return prev;
        }
        const created: WebOrder = {
          ...order,
          id: createId('wo'),
          companyId: prev.activeCompanyId,
          receivedAt: new Date().toISOString(),
        };
        return {
          ...prev,
          webOrders: [created, ...prev.webOrders],
          syncLogs: [
            {
              id: createId('sl'),
              companyId: prev.activeCompanyId,
              integrationId: order.integrationId,
              direction: 'entrada',
              status: 'ok',
              message: `Pedido externo ${order.externalOrderId} recibido correctamente.`,
              createdAt: new Date().toISOString(),
            },
            ...prev.syncLogs,
          ],
        };
      });
      if (duplicate) {
        notify(`Pedido ${order.externalOrderId} omitido (ya existe).`, 'info');
        return false;
      }
      notify(`Pedido web ${order.externalOrderId} sincronizado.`);
      return true;
    },
    [notify]
  );

  const convertWebOrderToSale = useCallback(
    (orderId: string, accountId: string) => {
      const order = scoped.webOrders.find((o) => o.id === orderId);
      if (!order) return;
      if (order.linkedSaleId || order.status === 'Completado') {
        notify('Este pedido web ya fue convertido en venta.', 'error');
        return;
      }
      const mappedItems: SaleItem[] = order.items.map((it) => {
        const matched = scoped.products.find(
          (p) => (it.sku && p.sku.toLowerCase() === it.sku.toLowerCase()) || p.name.toLowerCase() === it.name.toLowerCase()
        );
        return {
          productId: matched?.id || `ext_${it.sku || it.name}`,
          productName: it.name,
          sku: it.sku || 'WEB',
          quantity: it.quantity,
          unitPrice: it.unitPrice,
          unitCost: matched?.purchasePrice || 0,
          discount: 0,
          total: it.quantity * it.unitPrice,
        };
      });

      const method: PaymentMethodType =
        order.paymentMethod === 'Nequi' ||
        order.paymentMethod === 'Tarjeta' ||
        order.paymentMethod === 'Transferencia' ||
        order.paymentMethod === 'Efectivo'
          ? order.paymentMethod
          : 'Transferencia';

      const sale = registerSale({
        idempotencyKey: `weborder_${order.id}`,
        branchId: order.branchId,
        customerId: null,
        customerName: order.customerName,
        sellerId: activeUser?.id || 'usr',
        sellerName: activeUser?.name || 'Canal Web',
        items: mappedItems,
        discount: 0,
        payments: [{ method, accountId, amount: order.total }],
        channel: 'Web',
        notes: `Pedido web ${order.externalOrderId} (${order.sourceName})`,
      });

      if (sale) {
        setDb((prev) => ({
          ...prev,
          webOrders: prev.webOrders.map((w) =>
            w.id === orderId ? { ...w, status: 'Completado', linkedSaleId: sale.id } : w
          ),
        }));
      }
    },
    [scoped.webOrders, scoped.products, registerSale, notify, activeUser]
  );

  const appendAiMessage = useCallback((msg: AiConversationMessage) => {
    setDb((prev) => {
      const cid = prev.activeCompanyId;
      const list = prev.aiMessagesByCompany[cid] || [];
      return {
        ...prev,
        aiMessagesByCompany: {
          ...prev.aiMessagesByCompany,
          [cid]: [...list, msg].slice(-60),
        },
      };
    });
  }, []);

  const clearAiMessages = useCallback(() => {
    setDb((prev) => ({
      ...prev,
      aiMessagesByCompany: {
        ...prev.aiMessagesByCompany,
        [prev.activeCompanyId]: [],
      },
    }));
  }, []);

  const saveSimulation = useCallback(
    (payload: Omit<SavedSimulation, 'id' | 'companyId' | 'createdAt' | 'createdBy'>) => {
      const actor = activeUser?.name || 'Usuario';
      const sim: SavedSimulation = {
        ...payload,
        id: createId('sim'),
        companyId: activeCompany.id,
        createdBy: actor,
        createdAt: new Date().toISOString(),
      };
      setDb((prev) => ({
        ...prev,
        savedSimulations: [sim, ...(prev.savedSimulations || [])].slice(0, 60),
      }));
      notify(`Simulación "${sim.name}" guardada sin alterar datos reales.`);
      return sim;
    },
    [activeCompany.id, activeUser?.name, notify]
  );

  const deleteSimulation = useCallback(
    (simulationId: string) => {
      setDb((prev) => ({
        ...prev,
        savedSimulations: (prev.savedSimulations || []).filter((s) => s.id !== simulationId),
      }));
      notify('Simulación eliminada.');
    },
    [notify]
  );

  const exportBackupJson = useCallback(() => {
    const blob = new Blob([JSON.stringify(db, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `financial-intelligence-respaldo-${toIsoDateInput()}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    notify('Respaldo JSON descargado.');
  }, [db, notify]);

  const importBackupJson = useCallback(
    (jsonText: string) => {
      try {
        const parsed = JSON.parse(jsonText) as ErpDatabaseState;
        if (!parsed.companies || !Array.isArray(parsed.companies) || parsed.companies.length === 0) {
          notify('El archivo no tiene un formato de respaldo válido.', 'error');
          return;
        }
        setDb(parsed);
        notify('Respaldo importado correctamente.');
      } catch {
        notify('No se pudo leer el archivo JSON.', 'error');
      }
    },
    [notify]
  );

  // Loyalty points adjustment & redemption
  const adjustCustomerPoints = useCallback(
    (payload: { customerId: string; type: 'ACUMULACION' | 'CANJE' | 'AJUSTE'; points: number; reason: string }) => {
      const pts = Math.round(Number(payload.points) || 0);
      if (pts <= 0) {
        notify('Ingresa una cantidad válida de puntos.', 'error');
        return;
      }
      setDb((prev) => {
        const customer = prev.customers.find((c) => c.id === payload.customerId);
        if (!customer) return prev;
        const delta = payload.type === 'CANJE' ? -pts : pts;
        const current = customer.pointsBalance || 0;
        if (current + delta < 0) {
          return prev;
        }
        const entry: LoyaltyPointTransaction = {
          id: createId('loy'),
          companyId: prev.activeCompanyId,
          customerId: customer.id,
          customerName: customer.name,
          type: payload.type,
          points: pts,
          reason: payload.reason.trim() || (payload.type === 'CANJE' ? 'Canje de recompensa' : 'Ajuste manual'),
          userName: prev.users.find((u) => u.id === prev.activeUserId)?.name || 'Usuario',
          createdAt: new Date().toISOString(),
        };
        return appendAudit(
          {
            ...prev,
            customers: prev.customers.map((c) => (c.id === customer.id ? { ...c, pointsBalance: current + delta } : c)),
            loyaltyTransactions: [entry, ...(prev.loyaltyTransactions || [])],
          },
          'PUNTOS',
          'Fidelización',
          customer.name,
          `${payload.type}: ${pts} pts · ${entry.reason}`
        );
      });
      notify('Puntos actualizados.');
    },
    [notify, isOnline]
  );

  // Verified local backup snapshots
  const createBackupSnapshot = useCallback(
    (kind: 'manual' | 'automatico' = 'manual', note = '') => {
      setDb((prev) => {
        const now = new Date().toISOString();
        const withoutPayloads = {
          ...prev,
          backupHistory: (prev.backupHistory || []).map((b) => ({ ...b, payloadJson: undefined })),
        };
        const json = JSON.stringify(withoutPayloads);
        const parsedCheck = JSON.parse(json) as ErpDatabaseState;
        const verified = Array.isArray(parsedCheck.companies) && parsedCheck.companies.length > 0;
        const recordCount =
          prev.products.length +
          prev.sales.length +
          prev.customers.length +
          prev.transactions.length +
          prev.purchases.length;
        const snap: BackupSnapshotRecord = {
          id: createId('bkp'),
          companyId: prev.activeCompanyId,
          kind,
          status: verified ? 'Verificado' : 'Error',
          sizeBytes: new Blob([json]).size,
          recordCount,
          note: note.trim() || (kind === 'automatico' ? 'Copia automática de sesión' : 'Respaldo manual verificado'),
          createdAt: now,
          payloadJson: verified ? json : undefined,
        };
        const nextHistory = [snap, ...(prev.backupHistory || [])].slice(0, 8);
        return appendAudit(
          { ...prev, backupHistory: nextHistory },
          'RESPALDO',
          'Seguridad',
          snap.id,
          `${snap.kind} · ${snap.status} (${recordCount} registros)`
        );
      });
      notify('Copia de seguridad verificada y guardada.');
    },
    [notify, isOnline]
  );

  const restoreBackupSnapshot = useCallback(
    (backupId: string) => {
      setDb((prev) => {
        const target = (prev.backupHistory || []).find((b) => b.id === backupId);
        if (!target?.payloadJson) return prev;
        try {
          const parsed = JSON.parse(target.payloadJson) as ErpDatabaseState;
          if (!Array.isArray(parsed.companies) || parsed.companies.length === 0) return prev;
          return appendAudit(
            { ...parsed, backupHistory: prev.backupHistory },
            'RESTAURAR',
            'Seguridad',
            backupId,
            `Restaurado respaldo del ${target.createdAt}`
          );
        } catch {
          return prev;
        }
      });
      notify('Respaldo restaurado correctamente.');
    },
    [notify, isOnline]
  );

  const deleteBackupSnapshot = useCallback(
    (backupId: string) => {
      setDb((prev) => ({
        ...prev,
        backupHistory: (prev.backupHistory || []).filter((b) => b.id !== backupId),
      }));
      notify('Registro de respaldo eliminado.');
    },
    [notify]
  );

  // Automations
  const saveAutomationRule = useCallback(
    (payload: Omit<AutomationRule, 'id' | 'companyId' | 'createdAt'> & { id?: string }) => {
      setDb((prev) => {
        const list = prev.automationRules || [];
        const next = payload.id
          ? list.map((r) => (r.id === payload.id ? { ...r, ...payload } : r))
          : [{ ...payload, id: createId('aut'), companyId: prev.activeCompanyId, createdAt: new Date().toISOString() }, ...list];
        return appendAudit({ ...prev, automationRules: next }, payload.id ? 'ACTUALIZAR' : 'CREAR', 'Automatización', payload.name, `Regla ${payload.type}`);
      });
      notify('Regla de automatización guardada.');
    },
    [notify, isOnline]
  );

  const toggleAutomationRule = useCallback((id: string) => {
    setDb((prev) => ({
      ...prev,
      automationRules: (prev.automationRules || []).map((r) => (r.id === id ? { ...r, active: !r.active } : r)),
    }));
  }, []);

  const deleteAutomationRule = useCallback(
    (id: string) => {
      setDb((prev) => ({
        ...prev,
        automationRules: (prev.automationRules || []).filter((r) => r.id !== id),
      }));
      notify('Regla eliminada.');
    },
    [notify]
  );

  const runAutomationChecks = useCallback(() => {
    const now = new Date().toISOString();
    let triggeredCount = 0;
    setDb((prev) => {
      const cid = prev.activeCompanyId;
      const rules = (prev.automationRules || []).filter((r) => r.companyId === cid && r.active);
      if (rules.length === 0) return prev;
      const branchId = prev.activeBranchId === 'all' ? prev.branches.find((b) => b.companyId === cid)?.id || '' : prev.activeBranchId;
      const newEvents: AutomationEvent[] = [];
      const newTasks: BusinessTask[] = [];
      const triggeredIds = new Set<string>();

      const products = prev.products.filter((p) => p.companyId === cid && p.active);
      const arAp = prev.receivablesPayables.filter((r) => r.companyId === cid && r.status !== 'Pagada' && r.status !== 'Cancelada');
      const expensesMonth = prev.transactions
        .filter((t) => t.companyId === cid && t.kind === 'GASTO' && t.date.startsWith(now.slice(0, 7)))
        .reduce((s, t) => s + t.amount, 0);
      const salesLast7 = prev.sales
        .filter((s) => s.companyId === cid && s.status !== 'Cancelada' && Date.now() - new Date(s.createdAt).getTime() <= 7 * 86400000)
        .reduce((s, r) => s + r.total, 0);
      const salesPrev7 = prev.sales
        .filter((s) => {
          const age = Date.now() - new Date(s.createdAt).getTime();
          return s.companyId === cid && s.status !== 'Cancelada' && age > 7 * 86400000 && age <= 14 * 86400000;
        })
        .reduce((s, r) => s + r.total, 0);
      const recentPurchases = prev.purchases.filter((p) => p.companyId === cid && Date.now() - new Date(p.createdAt).getTime() <= 7 * 86400000);

      for (const rule of rules) {
        let msg = '';
        let severity: 'info' | 'warning' | 'critical' = 'info';
        if (rule.type === 'low_stock') {
          const low = products.filter((p) => {
            const qty = Object.values(p.stockByBranch).reduce((a, b) => a + Number(b || 0), 0);
            return qty <= Math.max(rule.threshold, p.minStock);
          });
          if (low.length > 0) {
            msg = `${low.length} producto(s) con inventario bajo: ${low.slice(0, 3).map((p) => p.name).join(', ')}.`;
            severity = 'warning';
          }
        } else if (rule.type === 'due_soon_arap') {
          const dueSoon = arAp.filter((r) => {
            const days = (new Date(r.dueDate).getTime() - Date.now()) / 86400000;
            return days <= rule.threshold;
          });
          if (dueSoon.length > 0) {
            msg = `${dueSoon.length} cuenta(s) vencidas o próximas a vencer (≤ ${rule.threshold} días).`;
            severity = 'critical';
          }
        } else if (rule.type === 'expense_limit' && expensesMonth >= rule.threshold && rule.threshold > 0) {
          msg = `Los gastos del mes (${expensesMonth}) alcanzaron o superaron el límite (${rule.threshold}).`;
          severity = 'critical';
        } else if (rule.type === 'sales_drop' && salesPrev7 > 0) {
          const dropPct = ((salesPrev7 - salesLast7) / salesPrev7) * 100;
          if (dropPct >= rule.threshold) {
            msg = `Las ventas de los últimos 7 días bajaron ${dropPct.toFixed(1)}% frente a la semana anterior.`;
            severity = 'warning';
          }
        } else if (rule.type === 'purchase_registered' && recentPurchases.length > 0) {
          msg = `${recentPurchases.length} compra(s) registrada(s) en los últimos 7 días.`;
          severity = 'info';
        }

        if (msg) {
          triggeredCount += 1;
          triggeredIds.add(rule.id);
          newEvents.push({
            id: createId('aev'),
            companyId: cid,
            ruleId: rule.id,
            ruleName: rule.name,
            severity,
            message: msg,
            createdAt: now,
          });
          if (rule.createTask) {
            newTasks.push({
              id: createId('tsk'),
              companyId: cid,
              branchId,
              title: `[Auto] ${rule.name}`,
              description: msg,
              assigneeName: prev.users.find((u) => u.id === prev.activeUserId)?.name || 'Administrador',
              dueDate: toIsoDateInput(new Date(Date.now() + 2 * 86400000)),
              priority: severity === 'critical' ? 'Alta' : 'Media',
              status: 'Pendiente',
              source: 'automatizacion',
              createdBy: 'Automatización',
              createdAt: now,
            });
          }
        }
      }

      if (newEvents.length === 0) return prev;
      return appendAudit(
        {
          ...prev,
          automationRules: (prev.automationRules || []).map((r) => (triggeredIds.has(r.id) ? { ...r, lastTriggeredAt: now } : r)),
          automationEvents: [...newEvents, ...(prev.automationEvents || [])].slice(0, 200),
          tasks: [...newTasks, ...(prev.tasks || [])],
        },
        'AUTOMATIZACION',
        'Reglas',
        `${newEvents.length} alertas`,
        newEvents.map((e) => e.ruleName).join(', ')
      );
    });
    notify(triggeredCount > 0 ? `Verificación lista: ${triggeredCount} alerta(s) generada(s).` : 'Todo en orden: sin nuevas alertas.', triggeredCount > 0 ? 'info' : 'success');
  }, [notify, isOnline]);

  // Budgets
  const saveBudget = useCallback(
    (payload: Omit<BudgetPlan, 'id' | 'companyId' | 'createdAt'> & { id?: string }) => {
      setDb((prev) => {
        const list = prev.budgets || [];
        const next = payload.id
          ? list.map((b) => (b.id === payload.id ? { ...b, ...payload } : b))
          : [{ ...payload, id: createId('bdg'), companyId: prev.activeCompanyId, createdAt: new Date().toISOString() }, ...list];
        return appendAudit({ ...prev, budgets: next }, payload.id ? 'ACTUALIZAR' : 'CREAR', 'Presupuesto', `${payload.period} ${payload.category}`, `Monto: ${payload.limitAmount}`);
      });
      notify('Presupuesto guardado.');
    },
    [notify, isOnline]
  );

  const deleteBudget = useCallback(
    (id: string) => {
      setDb((prev) => ({ ...prev, budgets: (prev.budgets || []).filter((b) => b.id !== id) }));
      notify('Presupuesto eliminado.');
    },
    [notify]
  );

  // Supplier evaluations & PO approval
  const saveSupplierEvaluation = useCallback(
    (payload: Omit<SupplierEvaluation, 'id' | 'companyId' | 'updatedAt'>) => {
      const now = new Date().toISOString();
      setDb((prev) => {
        const list = prev.supplierEvaluations || [];
        const exists = list.find((e) => e.companyId === prev.activeCompanyId && e.supplierId === payload.supplierId);
        const next = exists
          ? list.map((e) => (e.id === exists.id ? { ...e, ...payload, updatedAt: now } : e))
          : [{ ...payload, id: createId('sev'), companyId: prev.activeCompanyId, updatedAt: now }, ...list];
        return appendAudit({ ...prev, supplierEvaluations: next }, 'EVALUAR', 'Proveedor', payload.supplierId, `Calidad ${payload.qualityScore}/5 · Entrega ${payload.deliveryScore}/5 · Precio ${payload.priceScore}/5`);
      });
      notify('Evaluación de proveedor guardada.');
    },
    [notify, isOnline]
  );

  const setPurchaseApproval = useCallback(
    (purchaseId: string, approvalStatus: 'Aprobada' | 'Rechazada') => {
      setDb((prev) => {
        const actor = prev.users.find((u) => u.id === prev.activeUserId)?.name || 'Usuario';
        return appendAudit(
          {
            ...prev,
            purchases: prev.purchases.map((p) =>
              p.id === purchaseId
                ? {
                    ...p,
                    approvalStatus,
                    approvedBy: actor,
                    status: approvalStatus === 'Rechazada' ? ('Cancelada' as PurchaseStatus) : p.status,
                  }
                : p
            ),
          },
          approvalStatus.toUpperCase(),
          'Orden de compra',
          purchaseId,
          `Por ${actor}`
        );
      });
      notify(`Orden ${approvalStatus.toLowerCase()}.`);
    },
    [notify, isOnline]
  );

  // Tasks
  const saveTask = useCallback(
    (payload: Omit<BusinessTask, 'id' | 'companyId' | 'createdAt' | 'createdBy'> & { id?: string }) => {
      setDb((prev) => {
        const actor = prev.users.find((u) => u.id === prev.activeUserId)?.name || 'Usuario';
        const list = prev.tasks || [];
        const next = payload.id
          ? list.map((t) => (t.id === payload.id ? { ...t, ...payload } : t))
          : [
              {
                ...payload,
                id: createId('tsk'),
                companyId: prev.activeCompanyId,
                createdBy: actor,
                source: 'manual' as const,
                createdAt: new Date().toISOString(),
              },
              ...list,
            ];
        return appendAudit({ ...prev, tasks: next }, payload.id ? 'ACTUALIZAR' : 'CREAR', 'Tarea', payload.title, `Asignada a ${payload.assigneeName}`);
      });
      notify('Tarea guardada.');
    },
    [notify, isOnline]
  );

  const updateTaskStatus = useCallback(
    (taskId: string, status: TaskStatus) => {
      setDb((prev) => ({
        ...prev,
        tasks: (prev.tasks || []).map((t) =>
          t.id === taskId ? { ...t, status, completedAt: status === 'Completada' ? new Date().toISOString() : undefined } : t
        ),
      }));
      notify(`Tarea marcada como ${status.toLowerCase()}.`);
    },
    [notify]
  );

  const deleteTask = useCallback(
    (taskId: string) => {
      setDb((prev) => ({ ...prev, tasks: (prev.tasks || []).filter((t) => t.id !== taskId) }));
      notify('Tarea eliminada.');
    },
    [notify]
  );

  // CRM
  const saveCrmLead = useCallback(
    (payload: Omit<CrmLead, 'id' | 'companyId' | 'createdAt' | 'activities'> & { id?: string }) => {
      setDb((prev) => {
        const list = prev.crmLeads || [];
        const next = payload.id
          ? list.map((l) => (l.id === payload.id ? { ...l, ...payload } : l))
          : [
              {
                ...payload,
                id: createId('crm'),
                companyId: prev.activeCompanyId,
                activities: [
                  {
                    id: createId('act'),
                    at: new Date().toISOString(),
                    note: 'Prospecto registrado en CRM.',
                    userName: prev.users.find((u) => u.id === prev.activeUserId)?.name || 'Usuario',
                  },
                ],
                createdAt: new Date().toISOString(),
              },
              ...list,
            ];
        return appendAudit({ ...prev, crmLeads: next }, payload.id ? 'ACTUALIZAR' : 'CREAR', 'CRM', payload.name, `Etapa: ${payload.stage}`);
      });
      notify('Prospecto guardado.');
    },
    [notify, isOnline]
  );

  const moveCrmStage = useCallback((leadId: string, stage: CrmStage) => {
    setDb((prev) => ({
      ...prev,
      crmLeads: (prev.crmLeads || []).map((l) => (l.id === leadId ? { ...l, stage } : l)),
    }));
  }, []);

  const addCrmActivity = useCallback(
    (leadId: string, note: string) => {
      if (!note.trim()) return;
      setDb((prev) => {
        const actor = prev.users.find((u) => u.id === prev.activeUserId)?.name || 'Usuario';
        return {
          ...prev,
          crmLeads: (prev.crmLeads || []).map((l) =>
            l.id === leadId
              ? {
                  ...l,
                  activities: [{ id: createId('act'), at: new Date().toISOString(), note: note.trim(), userName: actor }, ...l.activities],
                }
              : l
          ),
        };
      });
      notify('Seguimiento registrado.');
    },
    [notify]
  );

  const convertLeadToCustomer = useCallback(
    (leadId: string) => {
      setDb((prev) => {
        const lead = (prev.crmLeads || []).find((l) => l.id === leadId);
        if (!lead || lead.convertedCustomerId) return prev;
        const customerId = createId('cus');
        const customer: Customer = {
          id: customerId,
          companyId: prev.activeCompanyId,
          name: lead.companyName ? `${lead.name} (${lead.companyName})` : lead.name,
          identification: '',
          phone: lead.phone,
          email: lead.email,
          address: '',
          notes: `Convertido desde CRM · Interés: ${lead.interest}`,
          segment: 'Nuevo',
          pointsBalance: 0,
          active: true,
          createdAt: new Date().toISOString(),
        };
        return appendAudit(
          {
            ...prev,
            customers: [customer, ...prev.customers],
            crmLeads: (prev.crmLeads || []).map((l) =>
              l.id === leadId ? { ...l, stage: 'Ganado', convertedCustomerId: customerId } : l
            ),
          },
          'CONVERSION',
          'CRM',
          lead.name,
          'Convertido a cliente registrado.'
        );
      });
      notify('Prospecto convertido en cliente.');
    },
    [notify, isOnline]
  );

  const deleteCrmLead = useCallback(
    (leadId: string) => {
      setDb((prev) => ({ ...prev, crmLeads: (prev.crmLeads || []).filter((l) => l.id !== leadId) }));
      notify('Prospecto eliminado.');
    },
    [notify]
  );

  // Quotations
  const saveQuotation = useCallback(
    (payload: Omit<Quotation, 'id' | 'number' | 'companyId' | 'createdAt' | 'createdBy'>) => {
      setDb((prev) => {
        const list = prev.quotations || [];
        const nextNum = 101 + list.filter((q) => q.companyId === prev.activeCompanyId).length;
        const quotation: Quotation = {
          ...payload,
          id: createId('quo'),
          number: `COT-${nextNum}`,
          companyId: prev.activeCompanyId,
          createdBy: prev.users.find((u) => u.id === prev.activeUserId)?.name || 'Usuario',
          createdAt: new Date().toISOString(),
        };
        return appendAudit(
          { ...prev, quotations: [quotation, ...list] },
          'CREAR',
          'Cotización',
          quotation.number,
          `${quotation.customerName} — ${quotation.total}`
        );
      });
      notify('Cotización creada.');
    },
    [notify, isOnline]
  );

  const updateQuotationStatus = useCallback(
    (quotationId: string, status: QuotationStatus) => {
      setDb((prev) => ({
        ...prev,
        quotations: (prev.quotations || []).map((q) => (q.id === quotationId ? { ...q, status } : q)),
      }));
      notify(`Cotización marcada como ${status.toLowerCase()}.`);
    },
    [notify]
  );

  const convertQuotationToSale = useCallback(
    (quotationId: string, accountId: string, method: PaymentMethodType) => {
      const q = (db.quotations || []).find((x) => x.id === quotationId);
      if (!q || q.convertedSaleId) {
        notify('Esta cotización ya fue convertida o no existe.', 'error');
        return null;
      }
      const created = registerSale({
        idempotencyKey: `quo_${q.id}`,
        branchId: q.branchId,
        customerId: q.customerId,
        customerName: q.customerName,
        sellerId: activeUser?.id || 'usr',
        sellerName: activeUser?.name || q.createdBy,
        items: q.items.map((it) => ({
          productId: it.productId,
          productName: it.productName,
          sku: it.sku,
          quantity: it.quantity,
          unitPrice: it.unitPrice,
          unitCost: it.unitCost,
          discount: it.discount,
          total: it.total,
        })),
        discount: q.discount,
        payments: [{ method, accountId, amount: q.total }],
        notes: `Convertida desde ${q.number}`,
        channel: 'Manual',
      });
      if (created) {
        setDb((prev) => ({
          ...prev,
          quotations: (prev.quotations || []).map((x) =>
            x.id === quotationId ? { ...x, status: 'Aceptada', convertedSaleId: created.id } : x
          ),
        }));
      }
      return created;
    },
    [db.quotations, registerSale, notify, activeUser?.id, activeUser?.name]
  );

  const deleteQuotation = useCallback(
    (quotationId: string) => {
      setDb((prev) => ({ ...prev, quotations: (prev.quotations || []).filter((q) => q.id !== quotationId) }));
      notify('Cotización eliminada.');
    },
    [notify]
  );

  // Financial Calendar
  const saveCalendarEvent = useCallback(
    (payload: Omit<CalendarEvent, 'id' | 'companyId' | 'createdAt'> & { id?: string }) => {
      setDb((prev) => {
        const list = prev.calendarEvents || [];
        const next = payload.id
          ? list.map((e) => (e.id === payload.id ? { ...e, ...payload } : e))
          : [{ ...payload, id: createId('cal'), companyId: prev.activeCompanyId, createdAt: new Date().toISOString() }, ...list];
        return appendAudit({ ...prev, calendarEvents: next }, payload.id ? 'ACTUALIZAR' : 'CREAR', 'Calendario', payload.title, `${payload.kind} · ${payload.date}`);
      });
      notify('Evento financiero guardado.');
    },
    [notify, isOnline]
  );

  const toggleCalendarEvent = useCallback((id: string) => {
    setDb((prev) => ({
      ...prev,
      calendarEvents: (prev.calendarEvents || []).map((e) => (e.id === id ? { ...e, completed: !e.completed } : e)),
    }));
  }, []);

  const deleteCalendarEvent = useCallback(
    (id: string) => {
      setDb((prev) => ({ ...prev, calendarEvents: (prev.calendarEvents || []).filter((e) => e.id !== id) }));
      notify('Evento eliminado.');
    },
    [notify]
  );

  // Business Goals
  const saveBusinessGoal = useCallback(
    (payload: Omit<BusinessGoal, 'id' | 'companyId' | 'createdAt'> & { id?: string }) => {
      setDb((prev) => {
        const list = prev.businessGoals || [];
        const next = payload.id
          ? list.map((g) => (g.id === payload.id ? { ...g, ...payload } : g))
          : [{ ...payload, id: createId('gol'), companyId: prev.activeCompanyId, createdAt: new Date().toISOString() }, ...list];
        return appendAudit({ ...prev, businessGoals: next }, payload.id ? 'ACTUALIZAR' : 'CREAR', 'Meta', payload.name, `Objetivo: ${payload.targetAmount}`);
      });
      notify('Objetivo empresarial guardado.');
    },
    [notify, isOnline]
  );

  const deleteBusinessGoal = useCallback(
    (id: string) => {
      setDb((prev) => ({ ...prev, businessGoals: (prev.businessGoals || []).filter((g) => g.id !== id) }));
      notify('Objetivo eliminado.');
    },
    [notify]
  );

  return {
    db,
    activeCompany,
    activeUser,
    scoped,
    toast,
    dismissToast: () => setToast(null),
    notify,
    setActiveCompany,
    setActiveBranch,
    setActiveUser,
    createCompany,
    updateCompanySettings,
    saveProduct,
    deleteProduct,
    saveCategory,
    deleteCategory,
    saveDepartment,
    deleteDepartment,
    registerInventoryMovement,
    saveCustomer,
    adjustCustomerPoints,
    saveSupplier,
    saveSupplierEvaluation,
    saveBranch,
    saveEmployee,
    saveUserMember,
    saveAccount,
    registerSale,
    cancelSale,
    createPendingSale,
    updatePendingSaleStatus,
    completePendingSale,
    openCashRegister,
    addCashMovement,
    closeCashRegister,
    createPurchase,
    receivePurchase,
    setPurchaseApproval,
    recordTransaction,
    registerEmployeeExpense,
    payEmployeeExpense,
    createArAp,
    registerArApPayment,
    addWebIntegration,
    updateWebIntegration,
    ingestWebOrder,
    convertWebOrderToSale,
    appendAiMessage,
    clearAiMessages,
    saveSimulation,
    deleteSimulation,
    createBackupSnapshot,
    restoreBackupSnapshot,
    deleteBackupSnapshot,
    saveAutomationRule,
    toggleAutomationRule,
    deleteAutomationRule,
    runAutomationChecks,
    saveBudget,
    deleteBudget,
    saveTask,
    updateTaskStatus,
    deleteTask,
    saveCrmLead,
    moveCrmStage,
    addCrmActivity,
    convertLeadToCustomer,
    deleteCrmLead,
    saveQuotation,
    updateQuotationStatus,
    convertQuotationToSale,
    deleteQuotation,
    saveCalendarEvent,
    toggleCalendarEvent,
    deleteCalendarEvent,
    saveBusinessGoal,
    deleteBusinessGoal,
    exportBackupJson,
    importBackupJson,
    cloudStatus,
    cloudReady,
    hasCloudCompany,
  };
}
