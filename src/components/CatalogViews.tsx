import { useMemo, useRef, useState } from 'react';
import { ArrowLeftRight, Camera, ImagePlus, Minus, Package, Plus, Receipt, Search, Trash2, Upload } from 'lucide-react';
import {
  Account,
  Branch,
  Category,
  Company,
  Customer,
  Department,
  InventoryMovement,
  InventoryMovementType,
  PaymentMethodType,
  PermissionSet,
  Product,
  Sale,
  Supplier,
} from '../types/erp';
import { formatCurrency, formatDateTime, getProductStock } from '../utils/format';
import { compressImageFile } from '../utils/image';
import { Modal } from './Modal';
import { BarcodeScannerModal } from './BarcodeScannerModal';

/* ===================== PRODUCTOS ===================== */
interface ProductsViewProps {
  company: Company;
  branches: Branch[];
  activeBranchId: string | 'all';
  categories: Category[];
  departments: Department[];
  suppliers: Supplier[];
  products: Product[];
  permissions: PermissionSet;
  onSaveProduct: (payload: Omit<Product, 'id' | 'companyId' | 'createdAt'> & { id?: string }) => void;
  onDeleteProduct: (id: string) => void;
}

export function ProductsView({
  company,
  branches,
  activeBranchId,
  categories,
  departments,
  suppliers,
  products,
  permissions,
  onSaveProduct,
  onDeleteProduct,
}: ProductsViewProps) {
  const [search, setSearch] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [scannerOpen, setScannerOpen] = useState(false);
  const [editing, setEditing] = useState<Product | null>(null);

  const imageInputRef = useRef<HTMLInputElement>(null);
  const [imageError, setImageError] = useState('');

  const [form, setForm] = useState({
    name: '',
    sku: '',
    barcode: '',
    description: '',
    imageUrl: '' as string,
    categoryId: categories[0]?.id || '',
    departmentId: departments[0]?.id || '',
    supplierId: suppliers[0]?.id || '',
    purchasePrice: 0,
    extraUnitCost: 0,
    salePrice: 0,
    minStock: 5,
    unit: 'Unidad',
    initialStock: 0,
  });

  const openCreate = () => {
    setEditing(null);
    setImageError('');
    setForm({
      name: '',
      sku: '',
      barcode: '',
      description: '',
      imageUrl: '',
      categoryId: categories[0]?.id || '',
      departmentId: departments[0]?.id || '',
      supplierId: suppliers[0]?.id || '',
      purchasePrice: 0,
      extraUnitCost: 0,
      salePrice: 0,
      minStock: 5,
      unit: 'Unidad',
      initialStock: 0,
    });
    setModalOpen(true);
  };

  const openEdit = (p: Product) => {
    setEditing(p);
    setImageError('');
    setForm({
      name: p.name,
      sku: p.sku,
      barcode: p.barcode,
      description: p.description,
      imageUrl: p.imageUrl || '',
      categoryId: p.categoryId,
      departmentId: p.departmentId,
      supplierId: p.supplierId,
      purchasePrice: p.purchasePrice,
      extraUnitCost: p.extraUnitCost || 0,
      salePrice: p.salePrice,
      minStock: p.minStock,
      unit: p.unit,
      initialStock: getProductStock(p, branches[0]?.id || 'all'),
    });
    setModalOpen(true);
  };

  const handleImagePick = async (file?: File) => {
    if (!file) return;
    setImageError('');
    try {
      const compressed = await compressImageFile(file, 420, 0.82);
      setForm((prev) => ({ ...prev, imageUrl: compressed }));
    } catch (err) {
      setImageError(err instanceof Error ? err.message : 'No se pudo cargar la imagen.');
    }
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.name.trim()) return;
    const stockMap: Record<string, number> = editing
      ? { ...editing.stockByBranch }
      : branches.reduce<Record<string, number>>((acc, b, idx) => {
          acc[b.id] = idx === 0 ? Number(form.initialStock) || 0 : 0;
          return acc;
        }, {});

    onSaveProduct({
      id: editing?.id,
      name: form.name.trim(),
      sku: form.sku.trim() || `SKU-${Date.now().toString().slice(-4)}`,
      barcode: form.barcode.trim(),
      description: form.description.trim(),
      imageUrl: form.imageUrl || undefined,
      categoryId: form.categoryId,
      departmentId: form.departmentId,
      supplierId: form.supplierId,
      purchasePrice: Number(form.purchasePrice) || 0,
      extraUnitCost: Number(form.extraUnitCost) || 0,
      salePrice: Number(form.salePrice) || 0,
      stockByBranch: stockMap,
      minStock: Number(form.minStock) || 0,
      unit: form.unit || 'Unidad',
      active: editing ? editing.active : true,
    });
    setModalOpen(false);
  };

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return products.filter(
      (p) =>
        !q ||
        p.name.toLowerCase().includes(q) ||
        p.sku.toLowerCase().includes(q) ||
        p.barcode.toLowerCase().includes(q)
    );
  }, [products, search]);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4">
        <div className="flex items-center gap-2">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar producto, SKU o código..."
              className="w-60 sm:w-64 rounded-lg border border-slate-200 bg-slate-50 py-1.5 pl-8 pr-3 text-xs focus:border-blue-600 focus:outline-none"
            />
          </div>
          <button
            type="button"
            onClick={() => setScannerOpen(true)}
            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
            title="Escanear código de barras"
          >
            <Camera className="h-3.5 w-3.5 text-[#1D4ED8]" />
            <span className="hidden sm:inline">Escanear</span>
          </button>
        </div>

        {permissions.manageProducts && (
          <button
            type="button"
            onClick={openCreate}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#1D4ED8] px-3.5 py-2 text-xs font-medium text-white hover:bg-[#1E40AF] whitespace-nowrap shrink-0"
          >
            <Plus className="h-3.5 w-3.5" />
            Nuevo producto
          </button>
        )}
      </div>

      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-slate-200 bg-slate-50 text-slate-500">
              <tr>
                <th className="px-4 py-3 font-medium">Producto</th>
                <th className="px-4 py-3 font-medium">SKU / Barras</th>
                <th className="px-4 py-3 font-medium">Categoría</th>
                {permissions.viewCosts && <th className="px-4 py-3 text-right font-medium">Costo compra</th>}
                <th className="px-4 py-3 text-right font-medium">Precio venta</th>
                <th className="px-4 py-3 text-right font-medium">Existencias</th>
                <th className="px-4 py-3 text-right font-medium">Acciones</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-10 text-center text-slate-500">
                    No hay productos registrados todavía.
                  </td>
                </tr>
              ) : (
                filtered.map((p) => {
                  const stock = getProductStock(p, activeBranchId);
                  return (
                    <tr key={p.id} className="hover:bg-slate-50/70">
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-3">
                          {p.imageUrl ? (
                            <img
                              src={p.imageUrl}
                              alt={p.name}
                              className="h-10 w-10 shrink-0 rounded-lg border border-slate-200 object-cover"
                            />
                          ) : (
                            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-slate-200 bg-slate-50 text-slate-400">
                              <Package className="h-4 w-4" />
                            </div>
                          )}
                          <div className="min-w-0">
                            <p className="font-medium text-slate-900">{p.name}</p>
                            <p className="text-[11px] text-slate-500">{p.unit}</p>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3 font-mono text-slate-600">
                        {p.sku}
                        {p.barcode ? ` · ${p.barcode}` : ''}
                      </td>
                      <td className="px-4 py-3 text-slate-600">
                        {categories.find((c) => c.id === p.categoryId)?.name || 'Sin categoría'}
                      </td>
                      {permissions.viewCosts && (
                        <td className="px-4 py-3 text-right font-mono tabular-nums text-slate-600">
                          {formatCurrency(p.purchasePrice, company.currency)}
                        </td>
                      )}
                      <td className="px-4 py-3 text-right font-mono font-semibold tabular-nums text-slate-900">
                        {formatCurrency(p.salePrice, company.currency)}
                      </td>
                      <td
                        className={`px-4 py-3 text-right font-mono font-medium tabular-nums ${
                          stock <= p.minStock ? 'text-amber-700' : 'text-slate-800'
                        }`}
                      >
                        {stock}
                        {stock <= p.minStock ? ' (bajo)' : ''}
                      </td>
                      <td className="px-4 py-3 text-right whitespace-nowrap">
                        {permissions.manageProducts ? (
                          <>
                            <button
                              type="button"
                              onClick={() => openEdit(p)}
                              className="mr-3 font-medium text-blue-700 hover:underline"
                            >
                              Editar
                            </button>
                            <button
                              type="button"
                              onClick={() => onDeleteProduct(p.id)}
                              className="text-red-600 hover:underline"
                            >
                              Eliminar
                            </button>
                          </>
                        ) : (
                          <span className="text-slate-400">Solo lectura</span>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      <Modal
        open={modalOpen}
        title={editing ? 'Editar producto' : 'Nuevo producto'}
        onClose={() => setModalOpen(false)}
        size="lg"
      >
        <form onSubmit={handleSave} className="space-y-4 text-xs">
          {/* Product image upload */}
          <div className="flex flex-wrap items-center gap-4 rounded-xl border border-dashed border-slate-300 bg-slate-50/70 p-3.5">
            {form.imageUrl ? (
              <img
                src={form.imageUrl}
                alt="Vista previa"
                className="h-16 w-16 shrink-0 rounded-xl border border-slate-200 bg-white object-cover"
              />
            ) : (
              <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-400">
                <ImagePlus className="h-6 w-6" />
              </div>
            )}
            <div className="min-w-0 flex-1">
              <p className="font-semibold text-slate-800">Imagen del producto</p>
              <p className="text-[11px] text-slate-500">Se optimiza automáticamente para cargar rápido en Catálogo y POS.</p>
              {imageError && <p className="mt-1 text-[11px] font-medium text-red-600">{imageError}</p>}
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => imageInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 font-medium text-slate-700 hover:bg-slate-100"
              >
                <Upload className="h-3.5 w-3.5" />
                {form.imageUrl ? 'Cambiar' : 'Subir foto'}
              </button>
              {form.imageUrl && (
                <button
                  type="button"
                  onClick={() => setForm((prev) => ({ ...prev, imageUrl: '' }))}
                  className="inline-flex items-center gap-1 rounded-lg border border-red-200 bg-red-50 px-2.5 py-1.5 font-medium text-red-700 hover:bg-red-100"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              )}
              <input
                ref={imageInputRef}
                type="file"
                accept="image/png,image/jpeg,image/webp"
                className="hidden"
                onChange={(e) => {
                  handleImagePick(e.target.files?.[0]);
                  e.target.value = '';
                }}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <label className="font-medium text-slate-700">Nombre del producto</label>
              <input
                type="text"
                required
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="font-medium text-slate-700">Código interno (SKU)</label>
              <input
                type="text"
                value={form.sku}
                onChange={(e) => setForm({ ...form, sku: e.target.value })}
                className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 font-mono"
              />
            </div>
            <div>
              <label className="font-medium text-slate-700">Código de barras</label>
              <input
                type="text"
                value={form.barcode}
                onChange={(e) => setForm({ ...form, barcode: e.target.value })}
                className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 font-mono"
              />
              {form.barcode.trim() &&
                products.some(
                  (p) => p.id !== editing?.id && p.barcode.trim().toLowerCase() === form.barcode.trim().toLowerCase()
                ) && (
                  <p className="mt-1 text-[11px] font-medium text-amber-700">
                    Aviso: otro producto ya tiene este código de barras registrado.
                  </p>
                )}
            </div>
            <div>
              <label className="font-medium text-slate-700">Categoría</label>
              <select
                value={form.categoryId}
                onChange={(e) => setForm({ ...form, categoryId: e.target.value })}
                className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2"
              >
                <option value="">Sin categoría</option>
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="font-medium text-slate-700">Departamento</label>
              <select
                value={form.departmentId}
                onChange={(e) => setForm({ ...form, departmentId: e.target.value })}
                className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2"
              >
                <option value="">Sin departamento</option>
                {departments.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="font-medium text-slate-700">Precio de compra ({company.currency})</label>
              <input
                type="number"
                min={0}
                value={form.purchasePrice}
                onChange={(e) => setForm({ ...form, purchasePrice: Number(e.target.value) })}
                className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 font-mono tabular-nums"
              />
            </div>
            <div>
              <label className="font-medium text-slate-700">Costo adicional unit. ({company.currency})</label>
              <input
                type="number"
                min={0}
                value={form.extraUnitCost}
                onChange={(e) => setForm({ ...form, extraUnitCost: Number(e.target.value) })}
                placeholder="Empaque, flete, comisión..."
                className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 font-mono tabular-nums"
              />
            </div>
            <div>
              <label className="font-medium text-slate-700">Precio de venta ({company.currency})</label>
              <input
                type="number"
                min={0}
                value={form.salePrice}
                onChange={(e) => setForm({ ...form, salePrice: Number(e.target.value) })}
                className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 font-mono tabular-nums"
              />
            </div>
            <div>
              <label className="font-medium text-slate-700">Stock mínimo</label>
              <input
                type="number"
                min={0}
                value={form.minStock}
                onChange={(e) => setForm({ ...form, minStock: Number(e.target.value) })}
                className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 font-mono tabular-nums"
              />
            </div>
            {!editing && (
              <div>
                <label className="font-medium text-slate-700">Existencias iniciales ({branches[0]?.name})</label>
                <input
                  type="number"
                  min={0}
                  value={form.initialStock}
                  onChange={(e) => setForm({ ...form, initialStock: Number(e.target.value) })}
                  className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 font-mono tabular-nums"
                />
              </div>
            )}
            <div>
              <label className="font-medium text-slate-700">Proveedor</label>
              <select
                value={form.supplierId}
                onChange={(e) => setForm({ ...form, supplierId: e.target.value })}
                className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2"
              >
                <option value="">Sin proveedor</option>
                {suppliers.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="font-medium text-slate-700">Unidad de medida</label>
              <input
                type="text"
                value={form.unit}
                onChange={(e) => setForm({ ...form, unit: e.target.value })}
                className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2"
              />
            </div>
          </div>

          <div className="flex justify-end gap-2 border-t border-slate-100 pt-4">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="rounded-lg px-4 py-2 text-slate-600 hover:bg-slate-100"
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="rounded-lg bg-[#1D4ED8] px-5 py-2 font-semibold text-white hover:bg-[#1E40AF]"
            >
              Guardar producto
            </button>
          </div>
        </form>
      </Modal>

      <BarcodeScannerModal
        open={scannerOpen}
        onClose={() => setScannerOpen(false)}
        onDetected={(code) => {
          const match = products.find(
            (p) => p.barcode.toLowerCase() === code.toLowerCase() || p.sku.toLowerCase() === code.toLowerCase()
          );
          if (match) {
            setSearch(code);
          } else if (permissions.manageProducts) {
            openCreate();
            setForm((prev) => ({ ...prev, barcode: code }));
          } else {
            setSearch(code);
          }
        }}
      />
    </div>
  );
}

/* ===================== INVENTARIO ===================== */
interface InventoryViewProps {
  company: Company;
  branches: Branch[];
  activeBranchId: string | 'all';
  products: Product[];
  movements: InventoryMovement[];
  accounts?: Account[];
  customers?: Customer[];
  permissions: PermissionSet;
  onRegisterMovement: (payload: {
    productId: string;
    branchId: string;
    type: InventoryMovementType;
    quantity: number;
    reason: string;
    targetBranchId?: string;
  }) => boolean;
  onQuickSellFromInventory?: (payload: {
    product: Product;
    branchId: string;
    quantity: number;
    customerId: string | null;
    customerName: string;
    accountId: string;
    method: PaymentMethodType;
    notes?: string;
  }) => Sale | null;
  onShowReceipt?: (sale: Sale) => void;
}

const QUICK_METHODS: PaymentMethodType[] = ['Efectivo', 'Transferencia', 'Nequi', 'Tarjeta', 'Otro'];

export function InventoryView({
  company,
  branches,
  activeBranchId,
  products,
  movements,
  accounts = [],
  customers = [],
  permissions,
  onRegisterMovement,
  onQuickSellFromInventory,
  onShowReceipt,
}: InventoryViewProps) {
  const [modalOpen, setModalOpen] = useState(false);
  const [scannerOpen, setScannerOpen] = useState(false);
  const [search, setSearch] = useState('');
  const [stockFilter, setStockFilter] = useState<'all' | 'low' | 'out'>('all');

  const [productId, setProductId] = useState(products[0]?.id || '');
  const [branchId, setBranchId] = useState(branches[0]?.id || '');
  const [targetBranchId, setTargetBranchId] = useState(branches[1]?.id || branches[0]?.id || '');
  const [type, setType] = useState<InventoryMovementType>('ENTRADA');
  const [quantity, setQuantity] = useState('1');
  const [reason, setReason] = useState('');

  // Quick Add / Remove (Auto-Sale) state
  const [quickMode, setQuickMode] = useState<'add' | 'remove' | null>(null);
  const [quickProduct, setQuickProduct] = useState<Product | null>(null);
  const [quickBranchId, setQuickBranchId] = useState(activeBranchId === 'all' ? branches[0]?.id || '' : activeBranchId);
  const [quickQty, setQuickQty] = useState('1');
  const [quickReason, setQuickReason] = useState('');
  const [registerAsSale, setRegisterAsSale] = useState(true);
  const [quickMethod, setQuickMethod] = useState<PaymentMethodType>('Efectivo');
  const [quickCustomerId, setQuickCustomerId] = useState<string>('');
  const [quickAccountId, setQuickAccountId] = useState<string>(accounts[0]?.id || '');

  const lowCount = products.filter((p) => {
    const st = getProductStock(p, activeBranchId);
    return st > 0 && st <= p.minStock;
  }).length;
  const outCount = products.filter((p) => getProductStock(p, activeBranchId) <= 0).length;
  const totalUnits = products.reduce((s, p) => s + getProductStock(p, activeBranchId), 0);
  const totalValue = products.reduce(
    (s, p) => s + getProductStock(p, activeBranchId) * p.purchasePrice,
    0
  );

  const filteredProducts = useMemo(() => {
    const q = search.trim().toLowerCase();
    return products.filter((p) => {
      const st = getProductStock(p, activeBranchId);
      if (stockFilter === 'low' && !(st > 0 && st <= p.minStock)) return false;
      if (stockFilter === 'out' && st > 0) return false;
      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) ||
        p.sku.toLowerCase().includes(q) ||
        p.barcode.toLowerCase().includes(q)
      );
    });
  }, [products, activeBranchId, search, stockFilter]);

  const activeAccounts = useMemo(() => accounts.filter((a) => a.active), [accounts]);

  const pickDefaultAccountForMethod = (method: PaymentMethodType) => {
    if (activeAccounts.length === 0) return '';
    if (method === 'Efectivo') {
      return activeAccounts.find((a) => a.type === 'Caja')?.id || activeAccounts[0].id;
    }
    if (method === 'Nequi') {
      return activeAccounts.find((a) => a.type === 'Nequi')?.id || activeAccounts[0].id;
    }
    return activeAccounts.find((a) => a.type === 'Banco')?.id || activeAccounts[0].id;
  };

  const openQuickModal = (prod: Product, mode: 'add' | 'remove') => {
    const defaultBranch = activeBranchId === 'all' ? branches[0]?.id || '' : activeBranchId;
    setQuickProduct(prod);
    setQuickMode(mode);
    setQuickBranchId(defaultBranch);
    setQuickQty('1');
    setQuickReason('');
    const canSell = Boolean(onQuickSellFromInventory && permissions.createSales);
    setRegisterAsSale(mode === 'remove' && canSell);
    setQuickMethod('Efectivo');
    setQuickCustomerId('');
    setQuickAccountId(pickDefaultAccountForMethod('Efectivo'));
  };

  const closeQuickModal = () => {
    setQuickMode(null);
    setQuickProduct(null);
  };

  const handleQuickSubmit = (e: React.FormEvent, openReceiptAfter = false) => {
    e.preventDefault();
    if (!quickProduct || !quickMode) return;
    const qty = Math.max(1, Math.floor(Number(quickQty) || 0));
    if (!quickBranchId) return;

    if (quickMode === 'add') {
      const ok = onRegisterMovement({
        productId: quickProduct.id,
        branchId: quickBranchId,
        type: 'ENTRADA',
        quantity: qty,
        reason: quickReason.trim() || 'Entrada rápida desde Inventario',
      });
      if (ok) closeQuickModal();
      return;
    }

    if (registerAsSale && onQuickSellFromInventory && permissions.createSales) {
      const selectedCustomer = customers.find((c) => c.id === quickCustomerId);
      const accId = quickAccountId || pickDefaultAccountForMethod(quickMethod);
      const sale = onQuickSellFromInventory({
        product: quickProduct,
        branchId: quickBranchId,
        quantity: qty,
        customerId: selectedCustomer ? selectedCustomer.id : null,
        customerName: selectedCustomer ? selectedCustomer.name : 'Cliente Mostrador',
        accountId: accId,
        method: quickMethod,
        notes: quickReason.trim() || 'Venta rápida desde Inventario',
      });
      if (sale) {
        closeQuickModal();
        if (openReceiptAfter && onShowReceipt) {
          onShowReceipt(sale);
        }
      }
      return;
    }

    const ok = onRegisterMovement({
      productId: quickProduct.id,
      branchId: quickBranchId,
      type: 'SALIDA',
      quantity: qty,
      reason: quickReason.trim() || 'Salida rápida desde Inventario',
    });
    if (ok) closeQuickModal();
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const ok = onRegisterMovement({
      productId,
      branchId,
      type,
      quantity: Number(quantity) || 0,
      reason: reason.trim() || type,
      targetBranchId: type === 'TRASLADO_SALIDA' ? targetBranchId : undefined,
    });
    if (ok) {
      setModalOpen(false);
      setReason('');
      setQuantity('1');
    }
  };

  const quickCurrentStock = quickProduct
    ? Number(quickProduct.stockByBranch[quickBranchId] ?? 0)
    : 0;
  const quickParsedQty = Math.max(1, Math.floor(Number(quickQty) || 0));
  const quickProjectedStock =
    quickMode === 'add' ? quickCurrentStock + quickParsedQty : quickCurrentStock - quickParsedQty;
  const quickSaleTotal = quickProduct ? quickProduct.salePrice * quickParsedQty : 0;

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <p className="text-xs text-slate-500">Valor del inventario (costo)</p>
          <p className="mt-1 font-mono text-xl font-semibold tabular-nums text-slate-900">
            {permissions.viewCosts ? formatCurrency(totalValue, company.currency) : 'Restringido'}
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <p className="text-xs text-slate-500">Productos / Unidades</p>
          <p className="mt-1 font-mono text-xl font-semibold tabular-nums text-slate-900">
            {products.length} <span className="text-xs font-normal text-slate-500">({totalUnits} u.)</span>
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <p className="text-xs text-slate-500">Stock bajo</p>
          <p className="mt-1 font-mono text-xl font-semibold tabular-nums text-amber-700">{lowCount}</p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <p className="text-xs text-slate-500">Productos agotados</p>
          <p className="mt-1 font-mono text-xl font-semibold tabular-nums text-red-700">{outCount}</p>
        </div>
      </div>

      {/* Tabla principal de productos y existencias */}
      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
        <div className="flex flex-col gap-3 border-b border-slate-200 p-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-sm font-semibold text-slate-900">Productos y existencias</p>
            <p className="text-xs text-slate-500">
              Usa <span className="font-medium text-emerald-700">+ Añadir</span> para sumar stock o{' '}
              <span className="font-medium text-amber-700">− Quitar</span> para descontar y registrar la venta automáticamente.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setScannerOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              <Camera className="h-3.5 w-3.5 text-[#1D4ED8]" />
              Escanear
            </button>
            {permissions.adjustInventory && (
              <button
                type="button"
                onClick={() => {
                  setProductId(products[0]?.id || '');
                  setBranchId(activeBranchId === 'all' ? branches[0]?.id || '' : activeBranchId);
                  setModalOpen(true);
                }}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#1D4ED8] px-3.5 py-2 text-xs font-medium text-white hover:bg-[#1E40AF]"
              >
                <ArrowLeftRight className="h-3.5 w-3.5" />
                Movimiento avanzado
              </button>
            )}
          </div>
        </div>

        <div className="flex flex-col gap-3 border-b border-slate-100 bg-slate-50/50 px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="relative w-full sm:max-w-xs">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar producto, SKU o código..."
              className="w-full rounded-lg border border-slate-200 bg-white py-1.5 pl-9 pr-3 text-xs text-slate-800 focus:border-[#1D4ED8] focus:outline-none"
            />
          </div>
          <div className="flex flex-wrap gap-1.5">
            {(
              [
                { id: 'all', label: `Todos (${products.length})` },
                { id: 'low', label: `Stock bajo (${lowCount})` },
                { id: 'out', label: `Agotados (${outCount})` },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setStockFilter(tab.id)}
                className={`rounded-lg px-2.5 py-1 text-xs font-medium transition-colors ${
                  stockFilter === tab.id
                    ? 'bg-slate-900 text-white'
                    : 'border border-slate-200 bg-white text-slate-600 hover:bg-slate-100'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-slate-200 bg-slate-50 text-slate-500">
              <tr>
                <th className="px-4 py-3 font-medium">Producto</th>
                <th className="px-4 py-3 font-medium">SKU / Código</th>
                <th className="px-4 py-3 text-right font-medium">Existencia</th>
                {permissions.viewCosts && (
                  <th className="px-4 py-3 text-right font-medium">Costo unit.</th>
                )}
                <th className="px-4 py-3 text-right font-medium">Precio venta</th>
                <th className="px-4 py-3 text-right font-medium">Valor inventario</th>
                <th className="px-4 py-3 text-right font-medium">Acciones</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredProducts.length === 0 ? (
                <tr>
                  <td colSpan={permissions.viewCosts ? 7 : 6} className="px-4 py-10 text-center text-slate-500">
                    No hay productos que coincidan con el filtro actual.
                  </td>
                </tr>
              ) : (
                filteredProducts.map((p) => {
                  const stock = getProductStock(p, activeBranchId);
                  const invValue = stock * p.purchasePrice;
                  const isOut = stock <= 0;
                  const isLow = !isOut && stock <= p.minStock;
                  return (
                    <tr key={p.id} className="hover:bg-slate-50/70">
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2.5">
                          {p.imageUrl ? (
                            <img
                              src={p.imageUrl}
                              alt={p.name}
                              className="h-8 w-8 shrink-0 rounded-md border border-slate-200 object-cover"
                            />
                          ) : (
                            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md border border-slate-200 bg-slate-50 text-slate-400">
                              <Package className="h-4 w-4" />
                            </div>
                          )}
                          <div className="min-w-0">
                            <p className="truncate font-semibold text-slate-900">{p.name}</p>
                            <p className="text-[11px] text-slate-500">
                              Mínimo: {p.minStock} {p.unit}
                            </p>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3 font-mono text-[11px] text-slate-500">
                        <div>{p.sku || '—'}</div>
                        {p.barcode && <div className="text-slate-400">{p.barcode}</div>}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <span
                          className={`inline-flex items-center rounded-md px-2 py-0.5 font-mono text-xs font-semibold tabular-nums ${
                            isOut
                              ? 'bg-red-50 text-red-700'
                              : isLow
                              ? 'bg-amber-50 text-amber-700'
                              : 'bg-emerald-50 text-emerald-700'
                          }`}
                        >
                          {stock} {p.unit}
                        </span>
                      </td>
                      {permissions.viewCosts && (
                        <td className="px-4 py-3 text-right font-mono tabular-nums text-slate-600">
                          {formatCurrency(p.purchasePrice, company.currency)}
                        </td>
                      )}
                      <td className="px-4 py-3 text-right font-mono tabular-nums text-slate-800">
                        {formatCurrency(p.salePrice, company.currency)}
                      </td>
                      <td className="px-4 py-3 text-right font-mono font-semibold tabular-nums text-slate-900">
                        {permissions.viewCosts ? formatCurrency(invValue, company.currency) : 'Restringido'}
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center justify-end gap-1.5">
                          {permissions.adjustInventory && (
                            <button
                              type="button"
                              onClick={() => openQuickModal(p, 'add')}
                              className="inline-flex items-center gap-1 rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-1.5 text-[11px] font-semibold text-emerald-700 hover:bg-emerald-100"
                              title="Añadir existencia"
                            >
                              <Plus className="h-3.5 w-3.5" />
                              Añadir
                            </button>
                          )}
                          {(permissions.adjustInventory || permissions.createSales) && (
                            <button
                              type="button"
                              onClick={() => openQuickModal(p, 'remove')}
                              className="inline-flex items-center gap-1 rounded-lg border border-amber-200 bg-amber-50 px-2.5 py-1.5 text-[11px] font-semibold text-amber-800 hover:bg-amber-100"
                              title="Quitar existencia y registrar venta"
                            >
                              <Minus className="h-3.5 w-3.5" />
                              Quitar
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Historial de movimientos */}
      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
        <div className="border-b border-slate-200 px-4 py-3">
          <p className="text-sm font-semibold text-slate-900">Historial de movimientos</p>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-slate-200 bg-slate-50 text-slate-500">
              <tr>
                <th className="px-4 py-3 font-medium">Fecha</th>
                <th className="px-4 py-3 font-medium">Producto</th>
                <th className="px-4 py-3 font-medium">Sucursal</th>
                <th className="px-4 py-3 font-medium">Tipo</th>
                <th className="px-4 py-3 text-right font-medium">Cantidad</th>
                <th className="px-4 py-3 text-right font-medium">Anterior → Nuevo</th>
                <th className="px-4 py-3 font-medium">Motivo / Responsable</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {movements.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-10 text-center text-slate-500">
                    Sin movimientos de inventario registrados.
                  </td>
                </tr>
              ) : (
                movements.slice(0, 40).map((m) => (
                  <tr key={m.id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3 font-mono text-slate-500 tabular-nums">{formatDateTime(m.createdAt)}</td>
                    <td className="px-4 py-3 font-medium text-slate-900">{m.productName}</td>
                    <td className="px-4 py-3 text-slate-600">
                      {branches.find((b) => b.id === m.branchId)?.name || m.branchId}
                    </td>
                    <td className="px-4 py-3 font-medium text-slate-700">{m.type}</td>
                    <td className="px-4 py-3 text-right font-mono tabular-nums">{m.quantity}</td>
                    <td className="px-4 py-3 text-right font-mono tabular-nums text-slate-700">
                      {m.previousStock} → {m.newStock}
                    </td>
                    <td className="px-4 py-3 text-slate-600">
                      {m.reason} · {m.userName}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Modal rápido: Añadir o Quitar (con venta automática) */}
      <Modal
        open={Boolean(quickMode && quickProduct)}
        title={
          quickMode === 'add'
            ? `Añadir existencia — ${quickProduct?.name || ''}`
            : `Quitar / Vender — ${quickProduct?.name || ''}`
        }
        onClose={closeQuickModal}
      >
        {quickProduct && quickMode && (
          <form onSubmit={(e) => handleQuickSubmit(e, false)} className="space-y-4 text-xs">
            <div className="flex items-center justify-between rounded-lg border border-slate-200 bg-slate-50 px-3 py-2.5">
              <div>
                <p className="font-semibold text-slate-900">{quickProduct.name}</p>
                <p className="text-[11px] text-slate-500">
                  Precio venta: {formatCurrency(quickProduct.salePrice, company.currency)}
                  {permissions.viewCosts && ` · Costo: ${formatCurrency(quickProduct.purchasePrice, company.currency)}`}
                </p>
              </div>
              <div className="text-right">
                <p className="text-[11px] text-slate-500">Existencia → Nueva</p>
                <p className="font-mono text-sm font-semibold tabular-nums text-slate-900">
                  {quickCurrentStock} →{' '}
                  <span className={quickProjectedStock < 0 ? 'text-red-700' : quickMode === 'add' ? 'text-emerald-700' : 'text-amber-700'}>
                    {quickProjectedStock}
                  </span>
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="font-medium text-slate-700">Sucursal</label>
                <select
                  value={quickBranchId}
                  onChange={(e) => setQuickBranchId(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2"
                >
                  {branches.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.name} (Stock: {Number(quickProduct.stockByBranch[b.id] ?? 0)})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="font-medium text-slate-700">Cantidad ({quickProduct.unit})</label>
                <input
                  type="number"
                  min={1}
                  required
                  value={quickQty}
                  onChange={(e) => setQuickQty(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 font-mono tabular-nums"
                />
              </div>
            </div>

            {quickMode === 'remove' && onQuickSellFromInventory && permissions.createSales && (
              <label className="flex cursor-pointer items-start gap-2.5 rounded-lg border border-blue-200 bg-blue-50/70 p-3">
                <input
                  type="checkbox"
                  checked={registerAsSale}
                  onChange={(e) => setRegisterAsSale(e.target.checked)}
                  className="mt-0.5 h-4 w-4 rounded border-slate-300 text-[#1D4ED8]"
                />
                <span>
                  <span className="block font-semibold text-slate-900">
                    Registrar automáticamente como venta
                  </span>
                  <span className="block text-[11px] text-slate-600">
                    Descuenta del inventario y suma {formatCurrency(quickSaleTotal, company.currency)} en ventas, caja y cuenta seleccionada sin duplicar movimientos.
                  </span>
                </span>
              </label>
            )}

            {quickMode === 'remove' && registerAsSale && onQuickSellFromInventory && permissions.createSales && (
              <div className="space-y-3 rounded-lg border border-slate-200 bg-slate-50/60 p-3">
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label className="font-medium text-slate-700">Método de pago</label>
                    <select
                      value={quickMethod}
                      onChange={(e) => {
                        const next = e.target.value as PaymentMethodType;
                        setQuickMethod(next);
                        setQuickAccountId(pickDefaultAccountForMethod(next));
                      }}
                      className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2"
                    >
                      {QUICK_METHODS.map((m) => (
                        <option key={m} value={m}>
                          {m}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="font-medium text-slate-700">Cuenta que recibe el pago</label>
                    <select
                      value={quickAccountId}
                      onChange={(e) => setQuickAccountId(e.target.value)}
                      className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2"
                    >
                      {activeAccounts.map((a) => (
                        <option key={a.id} value={a.id}>
                          {a.name} ({a.type})
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
                <div>
                  <label className="font-medium text-slate-700">Cliente (opcional)</label>
                  <select
                    value={quickCustomerId}
                    onChange={(e) => setQuickCustomerId(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2"
                  >
                    <option value="">Cliente Mostrador</option>
                    {customers.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="flex items-center justify-between border-t border-slate-200 pt-2">
                  <span className="font-medium text-slate-600">Total de la venta</span>
                  <span className="font-mono text-base font-bold tabular-nums text-emerald-700">
                    {formatCurrency(quickSaleTotal, company.currency)}
                  </span>
                </div>
              </div>
            )}

            <div>
              <label className="font-medium text-slate-700">
                {quickMode === 'remove' && registerAsSale ? 'Nota de venta (opcional)' : 'Motivo / observación'}
              </label>
              <input
                type="text"
                value={quickReason}
                onChange={(e) => setQuickReason(e.target.value)}
                placeholder={
                  quickMode === 'add'
                    ? 'Ej. Reposición de mercancía'
                    : registerAsSale
                    ? 'Ej. Venta directa mostrador'
                    : 'Ej. Merma, daño o uso interno'
                }
                className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2"
              />
            </div>

            <div className="flex flex-wrap justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={closeQuickModal}
                className="rounded-lg px-4 py-2 text-slate-600 hover:bg-slate-100"
              >
                Cancelar
              </button>
              {quickMode === 'remove' && registerAsSale && onQuickSellFromInventory && permissions.createSales && onShowReceipt && (
                <button
                  type="button"
                  onClick={(e) => handleQuickSubmit(e, true)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 font-semibold text-slate-800 hover:bg-slate-50"
                >
                  <Receipt className="h-3.5 w-3.5" />
                  Vender e imprimir POS 58
                </button>
              )}
              <button
                type="submit"
                className={`rounded-lg px-4 py-2 font-semibold text-white ${
                  quickMode === 'add'
                    ? 'bg-emerald-600 hover:bg-emerald-700'
                    : registerAsSale
                    ? 'bg-[#1D4ED8] hover:bg-[#1E40AF]'
                    : 'bg-amber-600 hover:bg-amber-700'
                }`}
              >
                {quickMode === 'add'
                  ? 'Confirmar entrada'
                  : registerAsSale
                  ? 'Descontar y registrar venta'
                  : 'Confirmar salida'}
              </button>
            </div>
          </form>
        )}
      </Modal>

      <Modal open={modalOpen} title="Registrar movimiento de inventario" onClose={() => setModalOpen(false)}>
        <form onSubmit={handleSubmit} className="space-y-4 text-xs">
          <div>
            <label className="font-medium text-slate-700">Producto</label>
            <select
              value={productId}
              onChange={(e) => setProductId(e.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2"
            >
              {products.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="font-medium text-slate-700">Tipo de movimiento</label>
              <select
                value={type}
                onChange={(e) => setType(e.target.value as InventoryMovementType)}
                className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2"
              >
                <option value="ENTRADA">Entrada</option>
                <option value="SALIDA">Salida</option>
                <option value="AJUSTE">Ajuste (fijar stock exacto)</option>
                <option value="DEVOLUCION">Devolución</option>
                <option value="TRASLADO_SALIDA">Traslado entre sucursales</option>
              </select>
            </div>
            <div>
              <label className="font-medium text-slate-700">Sucursal origen</label>
              <select
                value={branchId}
                onChange={(e) => setBranchId(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2"
              >
                {branches.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {type === 'TRASLADO_SALIDA' && (
            <div>
              <label className="font-medium text-slate-700">Sucursal destino</label>
              <select
                value={targetBranchId}
                onChange={(e) => setTargetBranchId(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2"
              >
                {branches
                  .filter((b) => b.id !== branchId)
                  .map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.name}
                    </option>
                  ))}
              </select>
            </div>
          )}

          <div>
            <label className="font-medium text-slate-700">Cantidad</label>
            <input
              type="number"
              min={1}
              value={quantity}
              onChange={(e) => setQuantity(e.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 font-mono tabular-nums"
            />
          </div>

          <div>
            <label className="font-medium text-slate-700">Motivo / observación</label>
            <input
              type="text"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="Ej. Conteo físico mensual"
              className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setModalOpen(false)} className="rounded-lg px-4 py-2 text-slate-600 hover:bg-slate-100">
              Cancelar
            </button>
            <button type="submit" className="rounded-lg bg-[#1D4ED8] px-4 py-2 font-semibold text-white hover:bg-[#1E40AF]">
              Guardar movimiento
            </button>
          </div>
        </form>
      </Modal>

      <BarcodeScannerModal
        open={scannerOpen}
        onClose={() => setScannerOpen(false)}
        onDetected={(code) => {
          const match = products.find(
            (p) => p.barcode.toLowerCase() === code.toLowerCase() || p.sku.toLowerCase() === code.toLowerCase()
          );
          if (match) {
            setSearch(match.name);
            openQuickModal(match, 'remove');
          } else {
            setSearch(code);
          }
        }}
      />
    </div>
  );
}

/* ===================== CATEGORÍAS Y DEPARTAMENTOS ===================== */
interface TaxonomyViewProps {
  title: string;
  items: Array<{ id: string; name: string; description: string; active: boolean }>;
  onSave: (payload: { id?: string; name: string; description: string; active: boolean }) => void;
  onDelete: (id: string) => void;
}

export function TaxonomyView({ title, items, onSave, onDelete }: TaxonomyViewProps) {
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    onSave({ name: name.trim(), description: description.trim(), active: true });
    setName('');
    setDescription('');
  };

  return (
    <div className="space-y-4">
      <form onSubmit={handleAdd} className="grid grid-cols-1 gap-3 rounded-xl border border-slate-200 bg-white p-4 sm:grid-cols-12">
        <input
          type="text"
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder={`Nueva ${title.toLowerCase().slice(0, -1)}...`}
          className="rounded-lg border border-slate-200 px-3 py-2 text-xs sm:col-span-4"
        />
        <input
          type="text"
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          placeholder="Descripción corta"
          className="rounded-lg border border-slate-200 px-3 py-2 text-xs sm:col-span-6"
        />
        <button
          type="submit"
          className="rounded-lg bg-[#1D4ED8] px-4 py-2 text-xs font-semibold text-white hover:bg-[#1E40AF] sm:col-span-2"
        >
          Agregar
        </button>
      </form>

      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
        <table className="w-full text-left text-xs">
          <thead className="border-b border-slate-200 bg-slate-50 text-slate-500">
            <tr>
              <th className="px-4 py-3 font-medium">Nombre</th>
              <th className="px-4 py-3 font-medium">Descripción</th>
              <th className="px-4 py-3 font-medium">Estado</th>
              <th className="px-4 py-3 text-right font-medium">Acciones</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {items.map((item) => (
              <tr key={item.id} className="hover:bg-slate-50/70">
                <td className="px-4 py-3 font-medium text-slate-900">{item.name}</td>
                <td className="px-4 py-3 text-slate-600">{item.description || '—'}</td>
                <td className="px-4 py-3">
                  <button
                    type="button"
                    onClick={() => onSave({ ...item, active: !item.active })}
                    className={`font-medium ${item.active ? 'text-emerald-700' : 'text-slate-400'}`}
                  >
                    {item.active ? 'Activa' : 'Inactiva'}
                  </button>
                </td>
                <td className="px-4 py-3 text-right">
                  <button
                    type="button"
                    onClick={() => onDelete(item.id)}
                    aria-label="Eliminar"
                    className="inline-flex items-center gap-1 text-red-600 hover:underline"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    Eliminar
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
