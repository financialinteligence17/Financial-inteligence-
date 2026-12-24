import { useMemo, useState } from 'react';
import {
  Camera,
  Clock,
  Minus,
  Package,
  Plus,
  Printer,
  Search,
  ShoppingCart,
  Trash2,
  Wallet,
} from 'lucide-react';
import {
  Account,
  Branch,
  CashRegister,
  Company,
  Customer,
  PaymentMethodType,
  Product,
  Sale,
  SaleItem,
  UserMember,
} from '../types/erp';
import { formatCurrency, formatDateTime, getProductStock } from '../utils/format';
import { Modal } from './Modal';
import { BarcodeScannerModal } from './BarcodeScannerModal';

interface PosViewProps {
  company: Company;
  branches: Branch[];
  activeBranchId: string | 'all';
  users: UserMember[];
  activeUser: UserMember;
  products: Product[];
  customers: Customer[];
  accounts: Account[];
  cashRegisters: CashRegister[];
  sales?: Sale[];
  onRegisterSale: (payload: {
    branchId: string;
    customerId: string | null;
    customerName: string;
    sellerId: string;
    sellerName: string;
    items: SaleItem[];
    discount: number;
    payments: Array<{ method: PaymentMethodType; bankName?: string; accountId: string; amount: number }>;
    notes?: string;
  }) => Sale | null;
  onSavePending: (payload: {
    branchId: string;
    customerId: string | null;
    customerName: string;
    sellerId: string;
    sellerName: string;
    items: SaleItem[];
    discount: number;
    expectedPaymentMethod: PaymentMethodType;
    notes: string;
  }) => void;
  onOpenCash: (branchId: string, amount: number) => void;
  onCashMove: (registerId: string, type: 'ENTRADA' | 'SALIDA', amount: number, desc: string) => void;
  onCloseCash: (registerId: string, counted: number, notes?: string) => void;
  onShowReceipt: (sale: Sale) => void;
  onSaleCompleted?: (sale: Sale) => void;
}

interface CartRow {
  product: Product;
  quantity: number;
  discount: number;
}

interface SplitPaymentRow {
  id: string;
  method: PaymentMethodType;
  bankName: string;
  accountId: string;
  amount: number;
}

export function PosView({
  company,
  branches,
  activeBranchId,
  users,
  activeUser,
  products,
  customers,
  accounts,
  cashRegisters,
  sales = [],
  onRegisterSale,
  onSavePending,
  onOpenCash,
  onCashMove,
  onCloseCash,
  onShowReceipt,
  onSaleCompleted,
}: PosViewProps) {
  const defaultBranchId = activeBranchId === 'all' ? branches[0]?.id || '' : activeBranchId;
  const [branchId, setBranchId] = useState(defaultBranchId);
  const [sellerId, setSellerId] = useState(activeUser.id);
  const [customerId, setCustomerId] = useState(customers[0]?.id || '');
  const [search, setSearch] = useState('');
  const [cart, setCart] = useState<CartRow[]>([]);
  const [globalDiscount, setGlobalDiscount] = useState(0);
  const [notes, setNotes] = useState('');
  const [checkoutOpen, setCheckoutOpen] = useState(false);
  const [cartDrawerOpen, setCartDrawerOpen] = useState(false);
  const [cashModalOpen, setCashModalOpen] = useState(false);
  const [scannerOpen, setScannerOpen] = useState(false);
  const [voucherRegister, setVoucherRegister] = useState<CashRegister | null>(null);
  const [closingSummaryPeriod, setClosingSummaryPeriod] = useState<'daily' | 'weekly' | 'monthly'>('daily');

  const [openingInput, setOpeningInput] = useState('300000');
  const [cashMoveType, setCashMoveType] = useState<'ENTRADA' | 'SALIDA'>('ENTRADA');
  const [cashMoveAmount, setCashMoveAmount] = useState('');
  const [cashMoveDesc, setCashMoveDesc] = useState('');
  const [countedBalance, setCountedBalance] = useState('');
  const [closingNotes, setClosingNotes] = useState('');

  const [splitPayments, setSplitPayments] = useState<SplitPaymentRow[]>([]);

  const effectiveBranchId = branches.some((b) => b.id === branchId) ? branchId : branches[0]?.id || '';
  const openRegister = cashRegisters.find((r) => r.branchId === effectiveBranchId && r.status === 'Abierta');

  const liveMethodBreakdown = useMemo(() => {
    if (!openRegister) return {} as Record<string, number>;
    const openMs = new Date(openRegister.openedAt).getTime();
    const map: Record<string, number> = {};
    sales
      .filter(
        (s) =>
          s.branchId === openRegister.branchId &&
          s.status !== 'Cancelada' &&
          new Date(s.createdAt).getTime() >= openMs
      )
      .forEach((s) => {
        s.payments.forEach((p) => {
          map[p.method] = (map[p.method] || 0) + p.amount;
        });
      });
    return map;
  }, [openRegister, sales]);

  const closingPeriodSummary = useMemo(() => {
    const days = closingSummaryPeriod === 'daily' ? 1 : closingSummaryPeriod === 'weekly' ? 7 : 30;
    const cutoff = Date.now() - days * 86400000;
    const closed = cashRegisters.filter(
      (r) => r.status === 'Cerrada' && new Date(r.closedAt || r.openedAt).getTime() >= cutoff
    );
    return {
      count: closed.length,
      expected: closed.reduce((s, r) => s + r.expectedBalance, 0),
      counted: closed.reduce((s, r) => s + (r.countedBalance ?? 0), 0),
      difference: closed.reduce((s, r) => s + (r.difference ?? 0), 0),
    };
  }, [cashRegisters, closingSummaryPeriod]);

  const liveDiff = openRegister && countedBalance !== '' ? (Number(countedBalance) || 0) - openRegister.expectedBalance : null;

  const filteredProducts = useMemo(() => {
    const q = search.trim().toLowerCase();
    return products
      .filter((p) => p.active)
      .filter((p) => {
        if (!q) return true;
        return (
          p.name.toLowerCase().includes(q) ||
          p.sku.toLowerCase().includes(q) ||
          p.barcode.toLowerCase().includes(q)
        );
      });
  }, [products, search]);

  const addToCart = (product: Product) => {
    setCart((prev) => {
      const idx = prev.findIndex((r) => r.product.id === product.id);
      if (idx >= 0) {
        return prev.map((r, i) => (i === idx ? { ...r, quantity: r.quantity + 1 } : r));
      }
      return [...prev, { product, quantity: 1, discount: 0 }];
    });
  };

  const decrementCartItem = (productId: string) => {
    setCart((prev) =>
      prev
        .map((r) => (r.product.id === productId ? { ...r, quantity: r.quantity - 1 } : r))
        .filter((r) => r.quantity > 0)
    );
  };

  const totalUnits = cart.reduce((s, r) => s + r.quantity, 0);

  const handleBarcodeDetected = (rawCode: string) => {
    const q = rawCode.trim().toLowerCase();
    if (!q) return;
    const exact = products.find(
      (p) => p.active && (p.barcode.toLowerCase() === q || p.sku.toLowerCase() === q)
    );
    if (exact) {
      addToCart(exact);
      setSearch('');
    } else {
      setSearch(rawCode.trim());
    }
  };

  const handleBarcodeEnter = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key !== 'Enter') return;
    const q = search.trim().toLowerCase();
    if (!q) return;
    const exact = products.find(
      (p) => p.active && (p.barcode.toLowerCase() === q || p.sku.toLowerCase() === q)
    );
    if (exact) {
      e.preventDefault();
      addToCart(exact);
      setSearch('');
    }
  };

  const subtotal = cart.reduce((sum, r) => sum + r.product.salePrice * r.quantity - r.discount, 0);
  const total = Math.max(0, subtotal - globalDiscount);
  const totalPayments = splitPayments.reduce((s, p) => s + (Number(p.amount) || 0), 0);
  const remaining = total - totalPayments;

  const openCheckout = () => {
    if (cart.length === 0) return;
    const defaultAcc = accounts.find((a) => a.type === 'Caja') || accounts[0];
    setSplitPayments([
      {
        id: 'sp_1',
        method: 'Efectivo',
        bankName: company.banks[0] || '',
        accountId: defaultAcc?.id || '',
        amount: total,
      },
    ]);
    setCheckoutOpen(true);
  };

  const addSplitRow = () => {
    const bankAcc = accounts.find((a) => a.type === 'Banco') || accounts[0];
    setSplitPayments((prev) => [
      ...prev,
      {
        id: `sp_${Date.now()}`,
        method: 'Transferencia',
        bankName: company.banks[0] || 'Bancolombia',
        accountId: bankAcc?.id || '',
        amount: Math.max(0, remaining),
      },
    ]);
  };

  const handleConfirmSale = () => {
    const customer = customers.find((c) => c.id === customerId);
    const seller = users.find((u) => u.id === sellerId) || activeUser;
    const items: SaleItem[] = cart.map((r) => ({
      productId: r.product.id,
      productName: r.product.name,
      sku: r.product.sku,
      quantity: r.quantity,
      unitPrice: r.product.salePrice,
      unitCost: r.product.purchasePrice,
      discount: r.discount,
      total: Math.max(0, r.product.salePrice * r.quantity - r.discount),
    }));

    const sale = onRegisterSale({
      branchId: effectiveBranchId,
      customerId: customer?.id || null,
      customerName: customer?.name || 'Cliente Mostrador',
      sellerId: seller.id,
      sellerName: seller.name,
      items,
      discount: globalDiscount,
      payments: splitPayments.map((p) => ({
        method: p.method,
        bankName: p.method === 'Transferencia' ? p.bankName : undefined,
        accountId: p.accountId,
        amount: Number(p.amount) || 0,
      })),
      notes,
    });

    if (sale) {
      setCart([]);
      setGlobalDiscount(0);
      setNotes('');
      setCheckoutOpen(false);
      setCartDrawerOpen(false);
      if (onSaleCompleted) {
        onSaleCompleted(sale);
      } else {
        onShowReceipt(sale);
      }
    }
  };

  const handleSaveAsPending = () => {
    if (cart.length === 0) return;
    const customer = customers.find((c) => c.id === customerId);
    const seller = users.find((u) => u.id === sellerId) || activeUser;
    const items: SaleItem[] = cart.map((r) => ({
      productId: r.product.id,
      productName: r.product.name,
      sku: r.product.sku,
      quantity: r.quantity,
      unitPrice: r.product.salePrice,
      unitCost: r.product.purchasePrice,
      discount: r.discount,
      total: Math.max(0, r.product.salePrice * r.quantity - r.discount),
    }));
    onSavePending({
      branchId: effectiveBranchId,
      customerId: customer?.id || null,
      customerName: customer?.name || 'Cliente Mostrador',
      sellerId: seller.id,
      sellerName: seller.name,
      items,
      discount: globalDiscount,
      expectedPaymentMethod: 'Efectivo',
      notes,
    });
    setCart([]);
    setGlobalDiscount(0);
    setNotes('');
  };

  return (
    <div className="space-y-4">
      {/* POS Control Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white px-4 py-2.5">
        <div className="flex flex-wrap items-center gap-2.5 text-xs">
          <select
            aria-label="Sucursal POS"
            value={effectiveBranchId}
            onChange={(e) => setBranchId(e.target.value)}
            className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 font-medium text-slate-700 focus:border-[#1D4ED8] focus:outline-none"
          >
            {branches.map((b) => (
              <option key={b.id} value={b.id}>
                {b.name}
              </option>
            ))}
          </select>

          <select
            aria-label="Vendedor"
            value={sellerId}
            onChange={(e) => setSellerId(e.target.value)}
            className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 font-medium text-slate-700 focus:border-[#1D4ED8] focus:outline-none"
          >
            {users.map((u) => (
              <option key={u.id} value={u.id}>
                Vendedor: {u.name}
              </option>
            ))}
          </select>

          <span className="text-slate-500">
            Caja:{' '}
            <strong className={openRegister ? 'text-emerald-700' : 'text-amber-700'}>
              {openRegister
                ? `Abierta · ${formatCurrency(openRegister.expectedBalance, company.currency)}`
                : 'Cerrada'}
            </strong>
          </span>
        </div>

        <button
          type="button"
          onClick={() => {
            setCountedBalance(openRegister ? String(openRegister.expectedBalance) : '');
            setCashModalOpen(true);
          }}
          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0"
        >
          <Wallet className="h-3.5 w-3.5 text-slate-500" />
          Gestionar caja
        </button>
      </div>

      {/* Main Split Workspace: cart sits immediately on top on mobile/tablet and sticky right on desktop */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        {/* Product Catalog Grid */}
        <div className="order-2 space-y-4 lg:order-1 lg:col-span-7">
          <div className="flex gap-2">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                onKeyDown={handleBarcodeEnter}
                placeholder="Buscar producto o escanear código de barras..."
                className="w-full rounded-xl border border-slate-200 bg-white py-2.5 pl-10 pr-4 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#1D4ED8] focus:outline-none"
              />
            </div>
            <button
              type="button"
              onClick={() => setScannerOpen(true)}
              className="inline-flex shrink-0 items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
              title="Escanear código de barras con cámara o lector"
            >
              <Camera className="h-4 w-4 text-slate-600" />
              <span className="hidden sm:inline">Escanear</span>
            </button>
          </div>

          <div className="grid grid-cols-2 gap-3 xl:grid-cols-3">
            {filteredProducts.map((product) => {
              const stock = getProductStock(product, effectiveBranchId);
              const outOfStock = stock <= 0 && !company.allowNegativeStock;
              const cartRow = cart.find((r) => r.product.id === product.id);
              const qtyInCart = cartRow?.quantity || 0;
              return (
                <div
                  key={product.id}
                  onClick={() => {
                    if (!outOfStock) addToCart(product);
                  }}
                  role="button"
                  tabIndex={outOfStock ? -1 : 0}
                  onKeyDown={(e) => {
                    if (!outOfStock && (e.key === 'Enter' || e.key === ' ')) {
                      e.preventDefault();
                      addToCart(product);
                    }
                  }}
                  className={`relative flex flex-col justify-between rounded-xl border bg-white p-3 text-left transition-colors ${
                    outOfStock
                      ? 'cursor-not-allowed border-slate-200 opacity-55'
                      : qtyInCart > 0
                      ? 'cursor-pointer border-[#1D4ED8] bg-blue-50/20'
                      : 'cursor-pointer border-slate-200 hover:border-slate-300 hover:bg-slate-50/60'
                  }`}
                >
                  {qtyInCart > 0 && (
                    <span className="absolute right-2 top-2 inline-flex h-6 min-w-6 items-center justify-center rounded-md bg-[#1D4ED8] px-1.5 font-mono text-[11px] font-bold text-white tabular-nums">
                      {qtyInCart}
                    </span>
                  )}

                  <div>
                    {product.imageUrl ? (
                      <img
                        src={product.imageUrl}
                        alt={product.name}
                        className="mb-2 h-24 w-full rounded-lg border border-slate-100 object-cover"
                      />
                    ) : (
                      <div className="mb-2 flex h-12 w-full items-center justify-center rounded-lg bg-slate-50 text-slate-300">
                        <Package className="h-5 w-5" />
                      </div>
                    )}
                    <p className="line-clamp-2 text-sm font-semibold leading-snug text-slate-900">
                      {product.name}
                    </p>
                    {product.barcode && (
                      <p className="mt-0.5 font-mono text-[11px] text-slate-400">{product.barcode}</p>
                    )}
                  </div>

                  <div className="mt-3 border-t border-slate-100 pt-2">
                    <div className="flex items-baseline justify-between gap-1">
                      <span className="font-mono text-sm font-semibold tabular-nums text-slate-900">
                        {formatCurrency(product.salePrice, company.currency)}
                      </span>
                      <span
                        className={`font-mono text-[11px] tabular-nums ${
                          stock <= product.minStock ? 'text-amber-700' : 'text-slate-500'
                        }`}
                      >
                        Disp: {stock}
                      </span>
                    </div>

                    {qtyInCart > 0 && (
                      <div
                        className="mt-2 flex items-center justify-between gap-1"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <button
                          type="button"
                          onClick={() => decrementCartItem(product.id)}
                          aria-label={`Quitar uno de ${product.name}`}
                          className="inline-flex h-7 flex-1 items-center justify-center rounded-md border border-slate-200 bg-white text-slate-700 hover:bg-slate-100"
                        >
                          <Minus className="h-3.5 w-3.5" />
                        </button>
                        <span className="w-8 text-center font-mono text-xs font-bold text-[#1D4ED8] tabular-nums">
                          {qtyInCart}
                        </span>
                        <button
                          type="button"
                          onClick={() => addToCart(product)}
                          aria-label={`Agregar uno más de ${product.name}`}
                          className="inline-flex h-7 flex-1 items-center justify-center rounded-md bg-[#1D4ED8] text-white hover:bg-[#1E40AF]"
                        >
                          <Plus className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
            {filteredProducts.length === 0 && (
              <div className="col-span-full rounded-xl border border-dashed border-slate-300 bg-white p-10 text-center text-sm text-slate-500">
                No se encontraron productos para esta búsqueda.
              </div>
            )}
          </div>
        </div>

        {/* Cart Panel — right at the top on mobile/tablet, sticky beside products on desktop */}
        <div className="order-1 flex flex-col rounded-xl border border-slate-200 bg-white lg:order-2 lg:sticky lg:top-20 lg:col-span-5 lg:self-start">
          {/* Compact top summary always visible above products on mobile */}
          <div className="flex items-center justify-between gap-3 border-b border-slate-100 px-4 py-3">
            <div className="flex min-w-0 items-center gap-2.5">
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-slate-700">
                <ShoppingCart className="h-4 w-4" />
              </div>
              <div className="min-w-0">
                <h2 className="font-display text-sm font-semibold text-slate-900">
                  Pedido actual ({totalUnits})
                </h2>
                <p className="font-mono text-xs font-semibold tabular-nums text-[#1D4ED8] lg:hidden">
                  {formatCurrency(total, company.currency)}
                </p>
              </div>
            </div>

            <div className="flex shrink-0 items-center gap-2">
              {cart.length > 0 && (
                <>
                  <button
                    type="button"
                    onClick={openCheckout}
                    className="rounded-lg bg-[#1D4ED8] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#1E40AF] lg:hidden"
                  >
                    Cobrar
                  </button>
                  <button
                    type="button"
                    onClick={() => setCartDrawerOpen(true)}
                    className="rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 lg:hidden"
                  >
                    Ver
                  </button>
                  <button
                    type="button"
                    onClick={() => setCart([])}
                    className="hidden text-xs font-medium text-red-600 hover:underline lg:inline"
                  >
                    Vaciar
                  </button>
                </>
              )}
            </div>
          </div>

          {/* Mobile quick item strip right at the top when items are added */}
          {cart.length > 0 && (
            <div className="flex gap-2 overflow-x-auto px-4 py-2.5 lg:hidden">
              {cart.map((row) => (
                <div
                  key={row.product.id}
                  className="flex shrink-0 items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs"
                >
                  <span className="max-w-[120px] truncate font-medium text-slate-800">
                    {row.product.name}
                  </span>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => decrementCartItem(row.product.id)}
                      className="inline-flex h-5 w-5 items-center justify-center rounded border border-slate-200 bg-white text-slate-600"
                    >
                      <Minus className="h-3 w-3" />
                    </button>
                    <span className="w-4 text-center font-mono font-bold tabular-nums">{row.quantity}</span>
                    <button
                      type="button"
                      onClick={() => addToCart(row.product)}
                      className="inline-flex h-5 w-5 items-center justify-center rounded border border-slate-200 bg-white text-slate-600"
                    >
                      <Plus className="h-3 w-3" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}

          {cart.length === 0 && (
            <p className="px-4 py-2.5 text-xs text-slate-500 lg:hidden">
              Toca un producto abajo y aparecerá aquí al instante.
            </p>
          )}

          {/* Full side cart on desktop */}
          <div className="hidden flex-col p-4 lg:flex">
            <div>
              <label className="text-[11px] font-medium text-slate-500">Cliente</label>
              <select
                value={customerId}
                onChange={(e) => setCustomerId(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-800 focus:border-[#1D4ED8] focus:outline-none"
              >
                {customers.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="mt-3 max-h-[320px] flex-1 space-y-2 overflow-y-auto pr-1">
              {cart.length === 0 ? (
                <div className="rounded-lg border border-dashed border-slate-200 py-10 text-center text-xs text-slate-400">
                  Toca cualquier producto a la izquierda para agregarlo al pedido.
                </div>
              ) : (
                cart.map((row) => (
                  <div
                    key={row.product.id}
                    className="flex items-center justify-between gap-2.5 border-b border-slate-100 pb-2 last:border-b-0"
                  >
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-xs font-semibold text-slate-900">{row.product.name}</p>
                      <p className="font-mono text-[11px] text-slate-500 tabular-nums">
                        {formatCurrency(row.product.salePrice, company.currency)} c/u
                      </p>
                    </div>

                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => decrementCartItem(row.product.id)}
                        className="inline-flex h-7 w-7 items-center justify-center rounded-md border border-slate-200 bg-white text-slate-600 hover:bg-slate-100"
                      >
                        <Minus className="h-3 w-3" />
                      </button>
                      <span className="w-6 text-center font-mono text-xs font-semibold tabular-nums">
                        {row.quantity}
                      </span>
                      <button
                        type="button"
                        onClick={() => addToCart(row.product)}
                        className="inline-flex h-7 w-7 items-center justify-center rounded-md border border-slate-200 bg-white text-slate-600 hover:bg-slate-100"
                      >
                        <Plus className="h-3 w-3" />
                      </button>
                    </div>

                    <div className="flex items-center gap-1.5">
                      <span className="w-20 text-right font-mono text-xs font-semibold tabular-nums text-slate-900">
                        {formatCurrency(row.product.salePrice * row.quantity - row.discount, company.currency)}
                      </span>
                      <button
                        type="button"
                        onClick={() => setCart((prev) => prev.filter((r) => r.product.id !== row.product.id))}
                        aria-label="Quitar"
                        className="text-slate-400 hover:text-red-600"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>

            <div className="mt-3 space-y-2.5 border-t border-slate-200 pt-3.5 text-xs">
              <div className="flex items-center justify-between gap-2">
                <span className="text-slate-500">Descuento ({company.currency})</span>
                <input
                  type="number"
                  min={0}
                  value={globalDiscount || ''}
                  onChange={(e) => setGlobalDiscount(Math.max(0, Number(e.target.value) || 0))}
                  placeholder="0"
                  className="w-28 rounded-lg border border-slate-200 px-2.5 py-1 text-right font-mono tabular-nums focus:border-[#1D4ED8] focus:outline-none"
                />
              </div>

              <input
                type="text"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Nota opcional de la venta..."
                className="w-full rounded-lg border border-slate-200 px-3 py-1.5 text-xs placeholder:text-slate-400 focus:border-[#1D4ED8] focus:outline-none"
              />

              <div className="flex justify-between text-slate-600">
                <span>Subtotal</span>
                <span className="font-mono tabular-nums">{formatCurrency(subtotal, company.currency)}</span>
              </div>
              <div className="flex justify-between text-base font-bold text-slate-900">
                <span>Total a cobrar</span>
                <span className="font-mono tabular-nums text-[#1D4ED8]">
                  {formatCurrency(total, company.currency)}
                </span>
              </div>

              <div className="grid grid-cols-2 gap-2 pt-1.5">
                <button
                  type="button"
                  disabled={cart.length === 0}
                  onClick={handleSaveAsPending}
                  className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-45"
                >
                  <Clock className="h-3.5 w-3.5" />
                  Guardar pendiente
                </button>
                <button
                  type="button"
                  disabled={cart.length === 0}
                  onClick={openCheckout}
                  className="rounded-lg bg-[#1D4ED8] px-3 py-2.5 text-xs font-semibold text-white hover:bg-[#1E40AF] disabled:opacity-45"
                >
                  Cobrar venta
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Checkout / Split Payments Modal */}
      <Modal
        open={checkoutOpen}
        title="Registrar pago de la venta"
        subtitle={`Total a cobrar: ${formatCurrency(total, company.currency)}. Puedes dividir el pago entre varios métodos.`}
        onClose={() => setCheckoutOpen(false)}
        size="lg"
      >
        <div className="space-y-4">
          {splitPayments.map((row) => (
            <div key={row.id} className="grid grid-cols-1 gap-3 rounded-lg border border-slate-200 bg-slate-50/70 p-3 sm:grid-cols-12">
              <div className="sm:col-span-3">
                <label className="text-[11px] font-medium text-slate-500">Método</label>
                <select
                  value={row.method}
                  onChange={(e) =>
                    setSplitPayments((prev) =>
                      prev.map((p) => (p.id === row.id ? { ...p, method: e.target.value as PaymentMethodType } : p))
                    )
                  }
                  className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-xs"
                >
                  <option value="Efectivo">Efectivo</option>
                  <option value="Tarjeta">Tarjeta</option>
                  <option value="Transferencia">Transferencia</option>
                  <option value="Nequi">Nequi</option>
                  <option value="Otro">Otro</option>
                </select>
              </div>

              <div className="sm:col-span-4">
                <label className="text-[11px] font-medium text-slate-500">Cuenta destino</label>
                <select
                  value={row.accountId}
                  onChange={(e) =>
                    setSplitPayments((prev) =>
                      prev.map((p) => (p.id === row.id ? { ...p, accountId: e.target.value } : p))
                    )
                  }
                  className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-xs"
                >
                  {accounts.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.name} ({a.type})
                    </option>
                  ))}
                </select>
              </div>

              {row.method === 'Transferencia' && (
                <div className="sm:col-span-2">
                  <label className="text-[11px] font-medium text-slate-500">Banco</label>
                  <select
                    value={row.bankName}
                    onChange={(e) =>
                      setSplitPayments((prev) =>
                        prev.map((p) => (p.id === row.id ? { ...p, bankName: e.target.value } : p))
                      )
                    }
                    className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-2 py-2 text-xs"
                  >
                    {company.banks.map((b) => (
                      <option key={b} value={b}>
                        {b}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div className={row.method === 'Transferencia' ? 'sm:col-span-3' : 'sm:col-span-5'}>
                <label className="text-[11px] font-medium text-slate-500">Valor ({company.currency})</label>
                <div className="mt-1 flex items-center gap-2">
                  <input
                    type="number"
                    min={0}
                    value={row.amount}
                    onChange={(e) =>
                      setSplitPayments((prev) =>
                        prev.map((p) => (p.id === row.id ? { ...p, amount: Math.max(0, Number(e.target.value) || 0) } : p))
                      )
                    }
                    className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-2 font-mono text-xs tabular-nums"
                  />
                  {splitPayments.length > 1 && (
                    <button
                      type="button"
                      onClick={() => setSplitPayments((prev) => prev.filter((p) => p.id !== row.id))}
                      className="text-slate-400 hover:text-red-600"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  )}
                </div>
              </div>
            </div>
          ))}

          <button
            type="button"
            onClick={addSplitRow}
            className="text-xs font-semibold text-blue-700 hover:underline"
          >
            + Agregar otro método de pago (pago dividido)
          </button>

          <div className="space-y-1.5 rounded-lg border border-slate-200 bg-slate-50 p-4 text-xs">
            <div className="flex justify-between">
              <span className="text-slate-600">Total venta</span>
              <span className="font-mono font-semibold tabular-nums">{formatCurrency(total, company.currency)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-600">Total pagado ahora</span>
              <span className="font-mono font-semibold tabular-nums text-emerald-700">
                {formatCurrency(totalPayments, company.currency)}
              </span>
            </div>
            <div className="flex justify-between border-t border-slate-200 pt-1.5">
              <span className="font-medium text-slate-700">
                {remaining > 0 ? 'Saldo pendiente (creará CxC)' : 'Cambio / devuelta'}
              </span>
              <span className="font-mono font-bold tabular-nums text-slate-900">
                {formatCurrency(Math.abs(remaining), company.currency)}
              </span>
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setCheckoutOpen(false)}
              className="rounded-lg px-4 py-2 text-xs font-medium text-slate-600 hover:bg-slate-100"
            >
              Cancelar
            </button>
            <button
              type="button"
              onClick={handleConfirmSale}
              className="rounded-lg bg-[#1D4ED8] px-5 py-2 text-xs font-semibold text-white hover:bg-[#1E40AF]"
            >
              Confirmar y generar recibo
            </button>
          </div>
        </div>
      </Modal>

      {/* Cash Register Modal */}
      <Modal
        open={cashModalOpen}
        title="Control de caja"
        subtitle="Apertura, entradas, salidas, cierre e historial de arqueos."
        onClose={() => setCashModalOpen(false)}
        size="lg"
      >
        <div className="space-y-5">
          {!openRegister ? (
            <div className="rounded-lg border border-slate-200 bg-slate-50 p-4">
              <p className="text-sm font-semibold text-slate-900">Abrir caja en esta sucursal</p>
              <div className="mt-3 flex flex-col gap-2 sm:flex-row">
                <input
                  type="number"
                  min={0}
                  value={openingInput}
                  onChange={(e) => setOpeningInput(e.target.value)}
                  placeholder="Saldo inicial"
                  className="flex-1 rounded-lg border border-slate-200 bg-white px-3 py-2 font-mono text-sm tabular-nums"
                />
                <button
                  type="button"
                  onClick={() => onOpenCash(effectiveBranchId, Math.max(0, Number(openingInput) || 0))}
                  className="rounded-lg bg-[#1D4ED8] px-4 py-2 text-xs font-semibold text-white hover:bg-[#1E40AF]"
                >
                  Abrir caja
                </button>
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div className="rounded-lg border border-slate-200 p-3">
                  <p className="text-[11px] text-slate-500">Saldo inicial</p>
                  <p className="mt-1 font-mono text-base font-semibold tabular-nums">
                    {formatCurrency(openRegister.openingBalance, company.currency)}
                  </p>
                </div>
                <div className="rounded-lg border border-slate-200 p-3">
                  <p className="text-[11px] text-slate-500">Total esperado</p>
                  <p className="mt-1 font-mono text-base font-semibold tabular-nums text-emerald-700">
                    {formatCurrency(openRegister.expectedBalance, company.currency)}
                  </p>
                </div>
                <div className="rounded-lg border border-slate-200 p-3">
                  <p className="text-[11px] text-slate-500">Responsable</p>
                  <p className="mt-1 text-sm font-medium text-slate-900">{openRegister.responsibleName}</p>
                </div>
              </div>

              <div className="rounded-lg border border-slate-200 bg-slate-50 p-4">
                <p className="text-xs font-semibold text-slate-800">Registrar movimiento manual de efectivo</p>
                <div className="mt-2.5 grid grid-cols-1 gap-2 sm:grid-cols-4">
                  <select
                    value={cashMoveType}
                    onChange={(e) => setCashMoveType(e.target.value as 'ENTRADA' | 'SALIDA')}
                    className="rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-xs"
                  >
                    <option value="ENTRADA">Entrada</option>
                    <option value="SALIDA">Salida</option>
                  </select>
                  <input
                    type="number"
                    min={0}
                    value={cashMoveAmount}
                    onChange={(e) => setCashMoveAmount(e.target.value)}
                    placeholder="Valor"
                    className="rounded-lg border border-slate-200 bg-white px-2.5 py-2 font-mono text-xs tabular-nums"
                  />
                  <input
                    type="text"
                    value={cashMoveDesc}
                    onChange={(e) => setCashMoveDesc(e.target.value)}
                    placeholder="Concepto"
                    className="rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-xs"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      onCashMove(openRegister.id, cashMoveType, Number(cashMoveAmount) || 0, cashMoveDesc);
                      setCashMoveAmount('');
                      setCashMoveDesc('');
                    }}
                    className="rounded-lg bg-slate-900 px-3 py-2 text-xs font-medium text-white hover:bg-slate-800"
                  >
                    Registrar
                  </button>
                </div>
              </div>

              {Object.keys(liveMethodBreakdown).length > 0 && (
                <div className="rounded-lg border border-blue-100 bg-blue-50/50 p-3">
                  <p className="text-[11px] font-semibold text-slate-700">Ventas del turno por método de pago</p>
                  <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-4">
                    {Object.entries(liveMethodBreakdown).map(([method, amt]) => (
                      <div key={method} className="rounded-md border border-blue-100 bg-white px-2.5 py-1.5">
                        <p className="text-[10px] text-slate-500">{method}</p>
                        <p className="font-mono text-xs font-semibold tabular-nums text-slate-900">
                          {formatCurrency(amt, company.currency)}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <div className="rounded-lg border border-slate-200 p-4 space-y-3">
                <p className="text-xs font-semibold text-slate-800">Cerrar caja y calcular diferencia</p>
                <div className="flex flex-col gap-2 sm:flex-row">
                  <input
                    type="number"
                    min={0}
                    value={countedBalance}
                    onChange={(e) => setCountedBalance(e.target.value)}
                    placeholder="Total contado físicamente"
                    className="flex-1 rounded-lg border border-slate-200 px-3 py-2 font-mono text-sm tabular-nums"
                  />
                  {liveDiff !== null && (
                    <div
                      className={`inline-flex items-center justify-center rounded-lg px-3 py-2 text-xs font-semibold ${
                        liveDiff === 0
                          ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                          : liveDiff > 0
                          ? 'bg-blue-50 text-blue-700 border border-blue-200'
                          : 'bg-red-50 text-red-700 border border-red-200'
                      }`}
                    >
                      {liveDiff === 0
                        ? 'Cuadrada ($0)'
                        : `${liveDiff > 0 ? 'Sobrante' : 'Faltante'}: ${formatCurrency(Math.abs(liveDiff), company.currency)}`}
                    </div>
                  )}
                </div>
                <textarea
                  rows={2}
                  value={closingNotes}
                  onChange={(e) => setClosingNotes(e.target.value)}
                  placeholder="Observaciones del cierre (novedades, entregas de efectivo, comprobantes...)"
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs"
                />
                <div className="flex justify-end">
                  <button
                    type="button"
                    onClick={() => {
                      const counted = Number(countedBalance) || 0;
                      const snapshot: CashRegister = {
                        ...openRegister,
                        countedBalance: counted,
                        difference: counted - openRegister.expectedBalance,
                        status: 'Cerrada',
                        closedAt: new Date().toISOString(),
                        closingNotes: closingNotes.trim(),
                        salesByMethod: liveMethodBreakdown,
                      };
                      onCloseCash(openRegister.id, counted, closingNotes);
                      setClosingNotes('');
                      setCashModalOpen(false);
                      setVoucherRegister(snapshot);
                    }}
                    className="rounded-lg bg-[#1D4ED8] px-4 py-2 text-xs font-semibold text-white hover:bg-[#1E40AF]"
                  >
                    Cerrar caja y ver comprobante
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* Resumen diario / semanal / mensual de cierres */}
          <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs font-semibold text-slate-700">Resumen de cierres</p>
              <div className="flex gap-1">
                {(['daily', 'weekly', 'monthly'] as const).map((p) => (
                  <button
                    key={p}
                    type="button"
                    onClick={() => setClosingSummaryPeriod(p)}
                    className={`rounded-md px-2.5 py-1 text-[11px] font-medium ${
                      closingSummaryPeriod === p
                        ? 'bg-[#0F1D32] text-white'
                        : 'border border-slate-200 bg-white text-slate-600'
                    }`}
                  >
                    {p === 'daily' ? 'Diario' : p === 'weekly' ? 'Semanal' : 'Mensual'}
                  </button>
                ))}
              </div>
            </div>
            <div className="mt-2.5 grid grid-cols-2 gap-2 text-xs sm:grid-cols-4">
              <div>
                <p className="text-[10px] text-slate-500">Cierres</p>
                <p className="font-mono font-semibold text-slate-900">{closingPeriodSummary.count}</p>
              </div>
              <div>
                <p className="text-[10px] text-slate-500">Esperado</p>
                <p className="font-mono font-semibold text-slate-900">
                  {formatCurrency(closingPeriodSummary.expected, company.currency)}
                </p>
              </div>
              <div>
                <p className="text-[10px] text-slate-500">Contado</p>
                <p className="font-mono font-semibold text-slate-900">
                  {formatCurrency(closingPeriodSummary.counted, company.currency)}
                </p>
              </div>
              <div>
                <p className="text-[10px] text-slate-500">Dif. neta</p>
                <p
                  className={`font-mono font-semibold ${
                    closingPeriodSummary.difference === 0
                      ? 'text-emerald-700'
                      : closingPeriodSummary.difference > 0
                      ? 'text-blue-700'
                      : 'text-red-700'
                  }`}
                >
                  {formatCurrency(closingPeriodSummary.difference, company.currency)}
                </p>
              </div>
            </div>
          </div>

          <div>
            <p className="mb-2 text-xs font-semibold text-slate-700">Historial de cierres y aperturas</p>
            <div className="divide-y divide-slate-100 rounded-lg border border-slate-200">
              {cashRegisters.length === 0 ? (
                <p className="p-4 text-center text-xs text-slate-500">Sin historial de caja todavía.</p>
              ) : (
                cashRegisters.slice(0, 12).map((r) => (
                  <div key={r.id} className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5 text-xs">
                    <div>
                      <p className="font-medium text-slate-800">
                        {r.responsibleName} · {r.status}
                      </p>
                      <p className="font-mono text-[11px] text-slate-500">{formatDateTime(r.openedAt)}</p>
                      {r.closingNotes && <p className="mt-0.5 text-[11px] text-slate-500">Obs: {r.closingNotes}</p>}
                    </div>
                    <div className="flex items-center gap-3">
                      <div className="text-right font-mono tabular-nums">
                        <p className="text-slate-900">
                          Esp: {formatCurrency(r.expectedBalance, company.currency)}
                          {r.countedBalance !== null ? ` · Cont: ${formatCurrency(r.countedBalance, company.currency)}` : ''}
                        </p>
                        {r.difference !== null && (
                          <p className={r.difference === 0 ? 'text-emerald-700' : r.difference > 0 ? 'text-blue-700' : 'text-red-700'}>
                            {r.difference === 0 ? 'Cuadrada' : r.difference > 0 ? 'Sobrante' : 'Faltante'}:{' '}
                            {formatCurrency(Math.abs(r.difference), company.currency)}
                          </p>
                        )}
                      </div>
                      {r.status === 'Cerrada' && (
                        <button
                          type="button"
                          onClick={() => setVoucherRegister(r)}
                          className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-[11px] font-medium text-slate-700 hover:bg-slate-50"
                        >
                          <Printer className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      </Modal>

      {/* Quick Cart Drawer Modal (mobile details without scrolling down) */}
      <Modal
        open={cartDrawerOpen}
        title={`Pedido actual (${totalUnits} uds.)`}
        subtitle="Ajusta cantidades, elige cliente o cobra desde aquí."
        onClose={() => setCartDrawerOpen(false)}
      >
        <div className="space-y-3">
          {cart.length === 0 ? (
            <p className="py-8 text-center text-xs text-slate-500">El carrito está vacío.</p>
          ) : (
            <>
              <div className="max-h-64 space-y-2 overflow-y-auto pr-1">
                {cart.map((row) => (
                  <div
                    key={row.product.id}
                    className="flex items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50 p-2.5 text-xs"
                  >
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-semibold text-slate-900">{row.product.name}</p>
                      <p className="font-mono text-[11px] text-slate-500">
                        {formatCurrency(row.product.salePrice, company.currency)} c/u
                      </p>
                    </div>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() =>
                          setCart((prev) =>
                            prev
                              .map((r) =>
                                r.product.id === row.product.id ? { ...r, quantity: r.quantity - 1 } : r
                              )
                              .filter((r) => r.quantity > 0)
                          )
                        }
                        className="inline-flex h-7 w-7 items-center justify-center rounded-md border border-slate-200 bg-white"
                      >
                        <Minus className="h-3 w-3" />
                      </button>
                      <span className="w-6 text-center font-mono font-semibold">{row.quantity}</span>
                      <button
                        type="button"
                        onClick={() =>
                          setCart((prev) =>
                            prev.map((r) =>
                              r.product.id === row.product.id ? { ...r, quantity: r.quantity + 1 } : r
                            )
                          )
                        }
                        className="inline-flex h-7 w-7 items-center justify-center rounded-md border border-slate-200 bg-white"
                      >
                        <Plus className="h-3 w-3" />
                      </button>
                    </div>
                    <span className="w-20 text-right font-mono font-semibold text-slate-900">
                      {formatCurrency(row.product.salePrice * row.quantity - row.discount, company.currency)}
                    </span>
                  </div>
                ))}
              </div>
              <div className="flex items-center justify-between border-t border-slate-200 pt-3 text-sm font-bold text-slate-900">
                <span>Total a cobrar</span>
                <span className="font-mono text-[#1D4ED8]">{formatCurrency(total, company.currency)}</span>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setCartDrawerOpen(false);
                    handleSaveAsPending();
                  }}
                  className="rounded-lg border border-slate-300 py-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  Guardar pendiente
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setCartDrawerOpen(false);
                    openCheckout();
                  }}
                  className="rounded-lg bg-[#1D4ED8] py-2.5 text-xs font-semibold text-white hover:bg-[#1E40AF]"
                >
                  Cobrar venta
                </button>
              </div>
              <div className="flex justify-center pt-1">
                <button
                  type="button"
                  onClick={() => {
                    setCart([]);
                    setCartDrawerOpen(false);
                  }}
                  className="text-xs font-medium text-red-600 hover:underline"
                >
                  Vaciar pedido
                </button>
              </div>
            </>
          )}
        </div>
      </Modal>

      <BarcodeScannerModal
        open={scannerOpen}
        onClose={() => setScannerOpen(false)}
        onDetected={handleBarcodeDetected}
      />

      <Modal
        open={Boolean(voucherRegister)}
        title="Comprobante de cierre de caja"
        subtitle={voucherRegister ? `Cerrada: ${formatDateTime(voucherRegister.closedAt || voucherRegister.openedAt)}` : undefined}
        onClose={() => setVoucherRegister(null)}
      >
        {voucherRegister && (
          <div className="space-y-4 text-xs">
            <div className="print-area space-y-3 rounded-xl border border-slate-200 bg-white p-4">
              <div className="border-b border-slate-200 pb-2 text-center">
                <p className="font-display text-sm font-bold text-slate-900">{company.name}</p>
                <p className="text-[11px] text-slate-500">
                  {branches.find((b) => b.id === voucherRegister.branchId)?.name || 'Sucursal'} · Arqueo de Caja
                </p>
              </div>
              <div className="grid grid-cols-2 gap-2 text-[11px]">
                <p><strong>Responsable:</strong> {voucherRegister.responsibleName}</p>
                <p className="text-right"><strong>Apertura:</strong> {formatDateTime(voucherRegister.openedAt)}</p>
                <p><strong>Saldo inicial:</strong> {formatCurrency(voucherRegister.openingBalance, company.currency)}</p>
                <p className="text-right"><strong>Cierre:</strong> {formatDateTime(voucherRegister.closedAt || voucherRegister.openedAt)}</p>
              </div>
              {voucherRegister.salesByMethod && Object.keys(voucherRegister.salesByMethod).length > 0 && (
                <div className="border-t border-slate-100 pt-2">
                  <p className="mb-1 font-semibold text-slate-700">Ventas por método</p>
                  {Object.entries(voucherRegister.salesByMethod).map(([m, amt]) => (
                    <div key={m} className="flex justify-between">
                      <span>{m}</span>
                      <span className="font-mono">{formatCurrency(amt, company.currency)}</span>
                    </div>
                  ))}
                </div>
              )}
              <div className="space-y-1 border-t border-slate-200 pt-2 font-mono">
                <div className="flex justify-between">
                  <span>Esperado:</span>
                  <span>{formatCurrency(voucherRegister.expectedBalance, company.currency)}</span>
                </div>
                <div className="flex justify-between">
                  <span>Contado físico:</span>
                  <span>{formatCurrency(voucherRegister.countedBalance ?? 0, company.currency)}</span>
                </div>
                <div className="flex justify-between font-bold">
                  <span>
                    {(voucherRegister.difference ?? 0) === 0
                      ? 'Cuadrada:'
                      : (voucherRegister.difference ?? 0) > 0
                      ? 'Sobrante:'
                      : 'Faltante:'}
                  </span>
                  <span>{formatCurrency(Math.abs(voucherRegister.difference ?? 0), company.currency)}</span>
                </div>
              </div>
              {voucherRegister.closingNotes && (
                <div className="border-t border-slate-100 pt-2 text-[11px] text-slate-600">
                  <strong>Observaciones:</strong> {voucherRegister.closingNotes}
                </div>
              )}
            </div>
            <div className="no-print flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setVoucherRegister(null)}
                className="rounded-lg border border-slate-200 px-3 py-2 text-slate-600 hover:bg-slate-50"
              >
                Cerrar
              </button>
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#1D4ED8] px-4 py-2 font-semibold text-white hover:bg-[#1E40AF]"
              >
                <Printer className="h-3.5 w-3.5" />
                Imprimir comprobante
              </button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
