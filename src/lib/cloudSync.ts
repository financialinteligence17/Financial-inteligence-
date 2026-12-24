import {
  collection,
  doc,
  getDoc,
  getDocs,
  query,
  serverTimestamp,
  setDoc,
  where,
  writeBatch,
  limit,
} from 'firebase/firestore';
import type { User } from 'firebase/auth';
import { AiConversationMessage, ErpDatabaseState } from '../types/erp';
import { createEmptyDatabase } from '../data/seed';
import { db, handleFirestoreError, OperationType } from './firebase';

const MAX_RECORDS_PER_QUERY = 2500;
const BATCH_CHUNK_SIZE = 320;
const MAX_AI_MESSAGES = 100;
const MAX_DOC_BYTES = 750_000;

export const ERP_ENTITY_TYPES = [
  'companies',
  'branches',
  'users',
  'categories',
  'departments',
  'products',
  'inventoryMovements',
  'suppliers',
  'purchases',
  'customers',
  'employees',
  'employeeExpenses',
  'accounts',
  'transactions',
  'receivablesPayables',
  'sales',
  'pendingSales',
  'cashRegisters',
  'webIntegrations',
  'webOrders',
  'syncLogs',
  'auditLogs',
  'savedSimulations',
  'loyaltyTransactions',
  'backupHistory',
  'automationRules',
  'automationEvents',
  'budgets',
  'supplierEvaluations',
  'supplierPrices',
  'tasks',
  'crmLeads',
  'quotations',
  'calendarEvents',
  'businessGoals',
] as const;

export type ErpEntityType = (typeof ERP_ENTITY_TYPES)[number];

interface SyncSnapshot {
  metaHash: string;
  records: Map<string, string>; // recordKey -> serialized data hash
  aiThreads: Map<string, string>; // companyId -> serialized messages hash
}

const VALID_ID_RE = /^[a-zA-Z0-9_-]+$/;
const VALID_POINTER_RE = /^[a-zA-Z0-9_-]*$/;

function sanitizeId(raw: string, fallbackPrefix: string): string {
  const cleaned = String(raw || '').replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 90);
  if (cleaned && VALID_ID_RE.test(cleaned)) return cleaned;
  return `${fallbackPrefix}_${Date.now()}`;
}

function sanitizePointer(raw: string): string {
  const cleaned = String(raw || '').replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 128);
  return VALID_POINTER_RE.test(cleaned) ? cleaned : '';
}

function stripUndefined(value: unknown): unknown {
  if (value === undefined) return null;
  if (value === null || typeof value === 'boolean' || typeof value === 'number' || typeof value === 'string') {
    return value;
  }
  if (Array.isArray(value)) {
    return value.map((item) => stripUndefined(item));
  }
  if (typeof value === 'object') {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      if (v === undefined) continue;
      out[k] = stripUndefined(v);
    }
    return out;
  }
  return null;
}

function sanitizeRecordData(entityType: ErpEntityType, raw: Record<string, unknown>): Record<string, unknown> {
  const cleaned = stripUndefined(raw) as Record<string, unknown>;
  // Never blow Firestore's 1 MB document limit with raw snapshot JSON strings inside backupHistory
  if (entityType === 'backupHistory') {
    for (const key of ['snapshotJson', 'dataJson', 'payload']) {
      if (typeof cleaned[key] === 'string' && (cleaned[key] as string).length > 50_000) {
        cleaned[key] = '';
      }
    }
  }
  // Cap number of top-level keys to satisfy security rule data.size() <= 80
  const keys = Object.keys(cleaned);
  if (keys.length > 80) {
    const trimmed: Record<string, unknown> = {};
    for (const k of keys.slice(0, 80)) trimmed[k] = cleaned[k];
    return trimmed;
  }
  return cleaned;
}

function makeRecordKey(entityType: ErpEntityType, recordId: string): string {
  const safeEntity = entityType.slice(0, 40);
  const safeRecord = sanitizeId(recordId, 'rec').slice(0, 86);
  return `${safeEntity}__${safeRecord}`;
}

export function createEmptySnapshot(): SyncSnapshot {
  return {
    metaHash: '',
    records: new Map(),
    aiThreads: new Map(),
  };
}

function extractMeta(state: ErpDatabaseState, user: User) {
  return {
    ownerId: user.uid,
    email: (user.email || '').slice(0, 254),
    displayName: (user.displayName || user.email || 'Usuario').slice(0, 120),
    activeCompanyId: sanitizePointer(state.activeCompanyId),
    activeBranchId: sanitizePointer(state.activeBranchId),
    activeUserId: sanitizePointer(state.activeUserId),
    schemaVersion: 1,
  };
}

function buildStateFromCloud(
  meta: Record<string, unknown>,
  docs: Array<{ entityType: string; data: Record<string, unknown> }>,
  aiThreads: Array<{ companyId: string; messages: AiConversationMessage[] }>
): ErpDatabaseState {
  const base = createEmptyDatabase();
  const buckets = new Map<string, Record<string, unknown>[]>();
  for (const t of ERP_ENTITY_TYPES) {
    buckets.set(t, []);
  }
  for (const entry of docs) {
    const list = buckets.get(entry.entityType);
    if (list && entry.data && typeof entry.data === 'object') {
      list.push(entry.data);
    }
  }

  const companies = (buckets.get('companies') || []) as unknown as ErpDatabaseState['companies'];
  if (companies.length === 0) {
    return base;
  }

  const aiMessagesByCompany: Record<string, AiConversationMessage[]> = {};
  for (const thread of aiThreads) {
    if (thread.companyId && Array.isArray(thread.messages)) {
      aiMessagesByCompany[thread.companyId] = thread.messages;
    }
  }

  const users = (buckets.get('users') || []) as unknown as ErpDatabaseState['users'];
  const activeCompanyId =
    typeof meta.activeCompanyId === 'string' && companies.some((c) => c.id === meta.activeCompanyId)
      ? meta.activeCompanyId
      : companies[0].id;
  const activeUserId =
    typeof meta.activeUserId === 'string' && users.some((u) => u.id === meta.activeUserId)
      ? meta.activeUserId
      : users.find((u) => u.companyId === activeCompanyId)?.id || users[0]?.id || '';
  const activeBranchId =
    typeof meta.activeBranchId === 'string' && meta.activeBranchId
      ? meta.activeBranchId
      : 'all';

  return {
    activeCompanyId,
    activeUserId,
    activeBranchId,
    companies,
    branches: (buckets.get('branches') || []) as unknown as ErpDatabaseState['branches'],
    users,
    categories: (buckets.get('categories') || []) as unknown as ErpDatabaseState['categories'],
    departments: (buckets.get('departments') || []) as unknown as ErpDatabaseState['departments'],
    products: (buckets.get('products') || []) as unknown as ErpDatabaseState['products'],
    inventoryMovements: (buckets.get('inventoryMovements') || []) as unknown as ErpDatabaseState['inventoryMovements'],
    suppliers: (buckets.get('suppliers') || []) as unknown as ErpDatabaseState['suppliers'],
    purchases: (buckets.get('purchases') || []) as unknown as ErpDatabaseState['purchases'],
    customers: (buckets.get('customers') || []) as unknown as ErpDatabaseState['customers'],
    employees: (buckets.get('employees') || []) as unknown as ErpDatabaseState['employees'],
    employeeExpenses: (buckets.get('employeeExpenses') || []) as unknown as ErpDatabaseState['employeeExpenses'],
    accounts: (buckets.get('accounts') || []) as unknown as ErpDatabaseState['accounts'],
    transactions: (buckets.get('transactions') || []) as unknown as ErpDatabaseState['transactions'],
    receivablesPayables: (buckets.get('receivablesPayables') || []) as unknown as ErpDatabaseState['receivablesPayables'],
    sales: (buckets.get('sales') || []) as unknown as ErpDatabaseState['sales'],
    pendingSales: (buckets.get('pendingSales') || []) as unknown as ErpDatabaseState['pendingSales'],
    cashRegisters: (buckets.get('cashRegisters') || []) as unknown as ErpDatabaseState['cashRegisters'],
    webIntegrations: (buckets.get('webIntegrations') || []) as unknown as ErpDatabaseState['webIntegrations'],
    webOrders: (buckets.get('webOrders') || []) as unknown as ErpDatabaseState['webOrders'],
    syncLogs: (buckets.get('syncLogs') || []) as unknown as ErpDatabaseState['syncLogs'],
    auditLogs: (buckets.get('auditLogs') || []) as unknown as ErpDatabaseState['auditLogs'],
    aiMessagesByCompany,
    savedSimulations: (buckets.get('savedSimulations') || []) as unknown as ErpDatabaseState['savedSimulations'],
    loyaltyTransactions: (buckets.get('loyaltyTransactions') || []) as unknown as ErpDatabaseState['loyaltyTransactions'],
    backupHistory: (buckets.get('backupHistory') || []) as unknown as ErpDatabaseState['backupHistory'],
    automationRules: (buckets.get('automationRules') || []) as unknown as ErpDatabaseState['automationRules'],
    automationEvents: (buckets.get('automationEvents') || []) as unknown as ErpDatabaseState['automationEvents'],
    budgets: (buckets.get('budgets') || []) as unknown as ErpDatabaseState['budgets'],
    supplierEvaluations: (buckets.get('supplierEvaluations') || []) as unknown as ErpDatabaseState['supplierEvaluations'],
    supplierPrices: (buckets.get('supplierPrices') || []) as unknown as ErpDatabaseState['supplierPrices'],
    tasks: (buckets.get('tasks') || []) as unknown as ErpDatabaseState['tasks'],
    crmLeads: (buckets.get('crmLeads') || []) as unknown as ErpDatabaseState['crmLeads'],
    quotations: (buckets.get('quotations') || []) as unknown as ErpDatabaseState['quotations'],
    calendarEvents: (buckets.get('calendarEvents') || []) as unknown as ErpDatabaseState['calendarEvents'],
    businessGoals: (buckets.get('businessGoals') || []) as unknown as ErpDatabaseState['businessGoals'],
    offlineQueue: [],
  };
}

export async function loadWorkspaceFromCloud(user: User): Promise<{
  state: ErpDatabaseState | null;
  snapshot: SyncSnapshot;
  workspaceExists: boolean;
}> {
  const userPath = `users/${user.uid}`;
  const wsRef = doc(db, 'users', user.uid);
  const snapshot = createEmptySnapshot();

  let wsSnap;
  try {
    wsSnap = await getDoc(wsRef);
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, userPath);
  }

  if (!wsSnap.exists()) {
    return { state: null, snapshot, workspaceExists: false };
  }

  const meta = wsSnap.data() as Record<string, unknown>;
  snapshot.metaHash = JSON.stringify({
    activeCompanyId: meta.activeCompanyId || '',
    activeBranchId: meta.activeBranchId || '',
    activeUserId: meta.activeUserId || '',
    displayName: meta.displayName || '',
    email: meta.email || '',
    schemaVersion: meta.schemaVersion || 1,
  });

  const recordsPath = `users/${user.uid}/records`;
  let recordsSnap;
  try {
    const rq = query(
      collection(db, recordsPath),
      where('ownerId', '==', user.uid),
      limit(MAX_RECORDS_PER_QUERY)
    );
    recordsSnap = await getDocs(rq);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, recordsPath);
  }

  const loadedDocs: Array<{ entityType: string; data: Record<string, unknown> }> = [];
  recordsSnap.forEach((docSnap) => {
    const raw = docSnap.data() as {
      entityType?: string;
      data?: Record<string, unknown>;
    };
    if (!raw.entityType || !raw.data) return;
    loadedDocs.push({ entityType: raw.entityType, data: raw.data });
    snapshot.records.set(docSnap.id, JSON.stringify(raw.data));
  });

  const aiPath = `users/${user.uid}/aiThreads`;
  let aiSnap;
  try {
    const aq = query(collection(db, aiPath), where('ownerId', '==', user.uid), limit(50));
    aiSnap = await getDocs(aq);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, aiPath);
  }

  const loadedThreads: Array<{ companyId: string; messages: AiConversationMessage[] }> = [];
  aiSnap.forEach((docSnap) => {
    const raw = docSnap.data() as { companyId?: string; messages?: AiConversationMessage[] };
    if (!raw.companyId || !Array.isArray(raw.messages)) return;
    loadedThreads.push({ companyId: raw.companyId, messages: raw.messages });
    snapshot.aiThreads.set(docSnap.id, JSON.stringify(raw.messages));
  });

  if (!loadedDocs.some((d) => d.entityType === 'companies')) {
    return { state: null, snapshot, workspaceExists: true };
  }

  const state = buildStateFromCloud(meta, loadedDocs, loadedThreads);
  return { state, snapshot, workspaceExists: true };
}

export async function saveWorkspaceDiffToCloud(
  user: User,
  state: ErpDatabaseState,
  prevSnapshot: SyncSnapshot,
  workspaceExists: boolean
): Promise<{ nextSnapshot: SyncSnapshot; workspaceExists: boolean; wroteCount: number }> {
  const wsRef = doc(db, 'users', user.uid);
  const meta = extractMeta(state, user);
  const metaHash = JSON.stringify({
    activeCompanyId: meta.activeCompanyId,
    activeBranchId: meta.activeBranchId,
    activeUserId: meta.activeUserId,
    displayName: meta.displayName,
    email: meta.email,
    schemaVersion: meta.schemaVersion,
  });

  let wroteCount = 0;
  let nowWorkspaceExists = workspaceExists;

  // 1. Always ensure root workspace doc exists BEFORE subcollection writes (Master Gate!)
  if (!nowWorkspaceExists) {
    try {
      await setDoc(wsRef, {
        ...meta,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      nowWorkspaceExists = true;
      wroteCount += 1;
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, `users/${user.uid}`);
    }
  } else if (metaHash !== prevSnapshot.metaHash) {
    try {
      await setDoc(
        wsRef,
        {
          activeCompanyId: meta.activeCompanyId,
          activeBranchId: meta.activeBranchId,
          activeUserId: meta.activeUserId,
          displayName: meta.displayName,
          email: meta.email,
          schemaVersion: meta.schemaVersion,
          updatedAt: serverTimestamp(),
        },
        { merge: true }
      );
      wroteCount += 1;
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `users/${user.uid}`);
    }
  }

  const nextRecords = new Map<string, string>();
  const ops: Array<
    | { kind: 'create'; path: string; entityType: ErpEntityType; recordId: string; data: Record<string, unknown> }
    | { kind: 'update'; path: string; data: Record<string, unknown> }
    | { kind: 'delete'; path: string }
    | { kind: 'ai_create'; path: string; companyId: string; messages: AiConversationMessage[] }
    | { kind: 'ai_update'; path: string; messages: AiConversationMessage[] }
    | { kind: 'ai_delete'; path: string }
  > = [];

  // 2. Diff every ERP entity collection
  for (const entityType of ERP_ENTITY_TYPES) {
    const items = (state[entityType] as unknown as Array<Record<string, unknown>> | undefined) || [];
    for (const item of items) {
      if (!item || typeof item !== 'object') continue;
      const rawId = typeof item.id === 'string' ? item.id : '';
      if (!rawId) continue;
      const recordId = sanitizeId(rawId, entityType.slice(0, 4));
      const recordKey = makeRecordKey(entityType, recordId);
      const data = sanitizeRecordData(entityType, item);
      const hash = JSON.stringify(data);
      if (hash.length > MAX_DOC_BYTES) {
        continue;
      }
      nextRecords.set(recordKey, hash);
      const prevHash = prevSnapshot.records.get(recordKey);
      const path = `users/${user.uid}/records/${recordKey}`;
      if (prevHash === undefined) {
        ops.push({ kind: 'create', path, entityType, recordId, data });
      } else if (prevHash !== hash) {
        ops.push({ kind: 'update', path, data });
      }
    }
  }

  for (const oldKey of prevSnapshot.records.keys()) {
    if (!nextRecords.has(oldKey)) {
      ops.push({ kind: 'delete', path: `users/${user.uid}/records/${oldKey}` });
    }
  }

  // 3. Diff bounded AI threads
  const nextAiThreads = new Map<string, string>();
  for (const [rawCompanyId, msgs] of Object.entries(state.aiMessagesByCompany || {})) {
    const companyId = sanitizeId(rawCompanyId, 'cmp');
    const bounded = (Array.isArray(msgs) ? msgs : []).slice(-MAX_AI_MESSAGES).map((m) => stripUndefined(m) as AiConversationMessage);
    const hash = JSON.stringify(bounded);
    if (hash.length > MAX_DOC_BYTES) continue;
    nextAiThreads.set(companyId, hash);
    const prevHash = prevSnapshot.aiThreads.get(companyId);
    const path = `users/${user.uid}/aiThreads/${companyId}`;
    if (prevHash === undefined) {
      ops.push({ kind: 'ai_create', path, companyId, messages: bounded });
    } else if (prevHash !== hash) {
      ops.push({ kind: 'ai_update', path, messages: bounded });
    }
  }
  for (const oldCid of prevSnapshot.aiThreads.keys()) {
    if (!nextAiThreads.has(oldCid)) {
      ops.push({ kind: 'ai_delete', path: `users/${user.uid}/aiThreads/${oldCid}` });
    }
  }

  // 4. Commit in safe chunks of BATCH_CHUNK_SIZE
  for (let i = 0; i < ops.length; i += BATCH_CHUNK_SIZE) {
    const chunk = ops.slice(i, i + BATCH_CHUNK_SIZE);
    const batch = writeBatch(db);
    for (const op of chunk) {
      const ref = doc(db, op.path);
      if (op.kind === 'create') {
        batch.set(ref, {
          ownerId: user.uid,
          entityType: op.entityType,
          recordId: op.recordId,
          data: op.data,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } else if (op.kind === 'update') {
        batch.update(ref, {
          data: op.data,
          updatedAt: serverTimestamp(),
        });
      } else if (op.kind === 'delete' || op.kind === 'ai_delete') {
        batch.delete(ref);
      } else if (op.kind === 'ai_create') {
        batch.set(ref, {
          ownerId: user.uid,
          companyId: op.companyId,
          messages: op.messages,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } else if (op.kind === 'ai_update') {
        batch.update(ref, {
          messages: op.messages,
          updatedAt: serverTimestamp(),
        });
      }
    }
    try {
      await batch.commit();
      wroteCount += chunk.length;
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `users/${user.uid}/records`);
    }
  }

  return {
    nextSnapshot: {
      metaHash,
      records: nextRecords,
      aiThreads: nextAiThreads,
    },
    workspaceExists: nowWorkspaceExists,
    wroteCount,
  };
}
