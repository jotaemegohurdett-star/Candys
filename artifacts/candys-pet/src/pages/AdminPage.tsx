import React, { useState, useEffect, useCallback, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Lock, LogOut, Package, DollarSign, ImageIcon, LayoutGrid,
  Save, Trash2, Eye, EyeOff, Plus, Pencil, X, Check,
  AlertTriangle, RefreshCw, ShieldCheck, Upload, ChevronLeft,
  ChevronRight, ImagePlus, Palette
} from 'lucide-react';
import { toast } from 'sonner';
import { PREMIUM_GALLERY } from '../lib/premium-gallery';
import { inferCatalogImageColor } from '../lib/catalog-image-color';

const BASE = import.meta.env.BASE_URL.replace(/\/$/, '');
const CATALOG_UPDATED_KEY = 'candys-pet-catalog-updated';

function notifyCatalogUpdated() {
  try { localStorage.setItem(CATALOG_UPDATED_KEY, String(Date.now())); } catch { /* catalog polling remains available */ }
}

/* ─────────────── helpers ─────────────── */
async function api(method: string, path: string, body?: unknown) {
  const res = await fetch(`${BASE}/api/admin${path}`, {
    method,
    credentials: 'include',
    headers: body ? { 'Content-Type': 'application/json' } : {},
    body: body ? JSON.stringify(body) : undefined,
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error((err as { error?: string }).error ?? res.statusText);
  }
  return res.json();
}

/* ─────────────── types ─────────────── */
type Product = { id: string; name: string; description: string };
type ImageRow = { id: string; productId: string; url: string; color: string | null; position: number };

/* ─────────────── LOGIN ─────────────── */
function LoginScreen({ onSuccess }: { onSuccess: () => void }) {
  const [pw, setPw] = useState('');
  const [show, setShow] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    try {
      await api('POST', '/login', { password: pw });
      onSuccess();
    } catch {
      setError('Contraseña incorrecta. Intentá de nuevo.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center"
      style={{ background: 'hsl(220 25% 7%)' }}>
      <motion.div
        initial={{ opacity: 0, y: 32, scale: 0.96 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ type: 'spring', stiffness: 260, damping: 22 }}
        className="w-full max-w-sm mx-4"
      >
        <div className="text-center mb-8">
          <div className="inline-flex items-center justify-center w-16 h-16 rounded-2xl mb-4"
            style={{ background: 'linear-gradient(135deg, hsl(340 84% 50%), hsl(280 75% 55%))' }}>
            <ShieldCheck className="w-8 h-8 text-white" />
          </div>
          <h1 className="text-2xl font-bold text-white">Panel de Administración</h1>
          <p className="text-sm mt-1" style={{ color: 'rgba(255,255,255,0.45)' }}>
            Candy's Pet 🐾
          </p>
        </div>

        <form onSubmit={submit} className="rounded-2xl p-6 space-y-4"
          style={{ background: 'hsl(220 25% 12%)', border: '1px solid hsl(220 25% 20%)' }}>
          <div>
            <label className="block text-sm font-medium mb-2" style={{ color: 'rgba(255,255,255,0.7)' }}>
              Contraseña
            </label>
            <div className="relative">
              <input
                type={show ? 'text' : 'password'}
                value={pw}
                onChange={e => setPw(e.target.value)}
                placeholder="••••••••"
                autoFocus
                className="w-full px-4 py-3 rounded-xl text-white placeholder-white/30 pr-12 focus:outline-none focus:ring-2"
                style={{ background: 'hsl(220 25% 8%)', border: '1px solid hsl(220 25% 25%)' }}
              />
              <button type="button" onClick={() => setShow(s => !s)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-white/40 hover:text-white/70 transition-colors">
                {show ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>

          <AnimatePresence>
            {error && (
              <motion.p initial={{ opacity: 0, y: -6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}
                className="text-sm flex items-center gap-2 text-red-400">
                <AlertTriangle className="w-4 h-4 shrink-0" /> {error}
              </motion.p>
            )}
          </AnimatePresence>

          <button type="submit" disabled={loading || !pw}
            className="w-full py-3 rounded-xl font-bold text-white transition-all flex items-center justify-center gap-2 disabled:opacity-50"
            style={{ background: 'linear-gradient(135deg, hsl(340 84% 52%), hsl(280 75% 55%))' }}>
            {loading ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Lock className="w-4 h-4" />}
            {loading ? 'Verificando…' : 'Ingresar'}
          </button>
        </form>
      </motion.div>
    </div>
  );
}

/* ─────────────── PRODUCTOS TAB ─────────────── */
const EMPTY_FORM = { name: '', priceM: '', priceL: '', qtyM: '', qtyL: '' };

function ProductsTab({ products, onRefresh }: { products: Product[]; onRefresh: () => void }) {
  const [form, setForm] = useState(EMPTY_FORM);
  const [creating, setCreating] = useState(false);
  const [showForm, setShowForm] = useState(false);
  const [deleting, setDeleting] = useState<Record<string, boolean>>({});
  const [renaming, setRenaming] = useState<Record<string, string>>({});
  const [savingName, setSavingName] = useState<Record<string, boolean>>({});
  const [priceSettings, setPriceSettings] = useState<Record<string, string>>({});
  const [pricesLoaded, setPricesLoaded] = useState(false);
  const [editingPrices, setEditingPrices] = useState<Record<string, { M: string; L: string }>>({});
  const [savingPrices, setSavingPrices] = useState<Record<string, boolean>>({});
  const [editingPriceProduct, setEditingPriceProduct] = useState<string | null>(null);
  const [editingDescriptions, setEditingDescriptions] = useState<Record<string, string>>({});
  const [savingDescriptions, setSavingDescriptions] = useState<Record<string, boolean>>({});
  const [editingDescriptionProduct, setEditingDescriptionProduct] = useState<string | null>(null);
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);

  const refreshPriceSettings = useCallback(async () => {
    try {
      setPriceSettings(await api('GET', '/settings') as Record<string, string>);
      setPricesLoaded(true);
    } catch {
      toast.error('No se pudieron cargar los precios actuales');
    }
  }, []);

  useEffect(() => { void refreshPriceSettings(); }, [refreshPriceSettings]);

  const currentPrice = (productId: string, size: 'M' | 'L') =>
    priceSettings[`price_${productId}_${size.toLowerCase()}`]
      ?? priceSettings[`price_${size.toLowerCase()}`]
      ?? (size === 'M' ? '15990' : '17990');

  const beginPriceEdit = (product: Product) => {
    if (editingPriceProduct === product.id) {
      setEditingPriceProduct(null);
      return;
    }
    setEditingPrices(prices => ({
      ...prices,
      [product.id]: {
        M: currentPrice(product.id, 'M'),
        L: currentPrice(product.id, 'L'),
      },
    }));
    setEditingPriceProduct(product.id);
  };

  const saveProductPrices = async (product: Product) => {
    const prices = editingPrices[product.id];
    if (!prices) return;
    if ((['M', 'L'] as const).some(size =>
      !/^[1-9]\d*$/.test(prices[size]) || !Number.isSafeInteger(Number(prices[size]))
    )) {
      toast.error('Ingresa un precio entero mayor que cero para ambas tallas');
      return;
    }

    setSavingPrices(current => ({ ...current, [product.id]: true }));
    try {
      const saved = await api('PUT', `/products/${product.id}/prices`, {
        priceM: prices.M,
        priceL: prices.L,
      }) as { priceM: string; priceL: string };
      setPriceSettings(current => ({
        ...current,
        [`price_${product.id}_m`]: saved.priceM,
        [`price_${product.id}_l`]: saved.priceL,
      }));
      setEditingPriceProduct(null);
      setEditingPrices(current => {
        const next = { ...current };
        delete next[product.id];
        return next;
      });
      notifyCatalogUpdated();
      toast.success('Precio guardado. Catálogo y checkout actualizados ✓');
    } catch (error) {
      toast.error(error instanceof Error && error.message === 'PRODUCT_NOT_FOUND'
        ? 'El producto ya no existe. Actualiza la lista e intenta de nuevo.'
        : 'No se pudieron guardar los precios');
    } finally {
      setSavingPrices(current => ({ ...current, [product.id]: false }));
    }
  };

  // Pre-fill current prices when opening the form
  const openForm = async () => {
    setShowForm(true);
    try {
      const settings = await api('GET', '/settings');
      setForm(f => ({
        ...f,
        priceM: settings.price_m ?? '',
        priceL: settings.price_l ?? '',
      }));
    } catch { /* leave blank */ }
  };

  const field = (key: keyof typeof EMPTY_FORM) => ({
    value: form[key],
    onChange: (e: React.ChangeEvent<HTMLInputElement>) =>
      setForm(f => ({ ...f, [key]: e.target.value })),
  });

  const create = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.name.trim()) return;
    if ([form.priceM, form.priceL].some(value => value !== '' && (!/^\d+$/.test(value) || !Number.isSafeInteger(Number(value)) || Number(value) <= 0))) {
      toast.error('Los precios deben ser enteros mayores que cero'); return;
    }
    if ([form.qtyM, form.qtyL].some(value => value !== '' && (!/^\d+$/.test(value) || !Number.isSafeInteger(Number(value))))) {
      toast.error('El stock debe ser un entero igual o mayor que cero'); return;
    }
    setCreating(true);
    try {
      await api('POST', '/products', {
        name: form.name.trim(),
        qtyM: form.qtyM !== '' ? Number(form.qtyM) : 0,
        qtyL: form.qtyL !== '' ? Number(form.qtyL) : 0,
        priceM: form.priceM.trim() || undefined,
        priceL: form.priceL.trim() || undefined,
      });
      await refreshPriceSettings();
      notifyCatalogUpdated();
      toast.success(`Producto "${form.name.trim()}" creado ✓`);
      setForm(EMPTY_FORM);
      setShowForm(false);
      onRefresh();
    } catch { toast.error('Error al crear el producto'); }
    finally { setCreating(false); }
  };

  const del = async (p: Product) => {
    if (!confirm(`¿Eliminar "${p.name}" y todo su stock e imágenes?`)) return;
    setDeleting(d => ({ ...d, [p.id]: true }));
    try {
      await api('DELETE', `/products/${p.id}`);
      toast.success(`"${p.name}" eliminado`);
      notifyCatalogUpdated();
      void refreshPriceSettings();
      onRefresh();
    } catch { toast.error('Error al eliminar'); }
    finally { setDeleting(d => ({ ...d, [p.id]: false })); }
  };

  const saveName = async (p: Product) => {
    const newN = renaming[p.id]?.trim();
    if (!newN || newN === p.name) { setRenaming(r => { const n = { ...r }; delete n[p.id]; return n; }); return; }
    setSavingName(s => ({ ...s, [p.id]: true }));
    try {
      await api('PUT', `/products/${p.id}/name`, { name: newN });
      toast.success('Nombre actualizado ✓');
      notifyCatalogUpdated();
      setRenaming(r => { const n = { ...r }; delete n[p.id]; return n; });
      onRefresh();
    } catch { toast.error('Error al renombrar'); }
    finally { setSavingName(s => ({ ...s, [p.id]: false })); }
  };

  const toggleDescriptionEditor = (product: Product) => {
    if (editingDescriptionProduct === product.id) {
      setEditingDescriptionProduct(null);
      setEditingDescriptions(current => {
        const next = { ...current };
        delete next[product.id];
        return next;
      });
      return;
    }
    setEditingDescriptions(current => ({ ...current, [product.id]: product.description }));
    setEditingDescriptionProduct(product.id);
  };

  const saveProductDescription = async (product: Product) => {
    const draft = editingDescriptions[product.id];
    if (draft === undefined) return;
    const description = draft.trim();
    if (description.length > 2000) {
      toast.error('La descripción no puede superar los 2.000 caracteres');
      return;
    }

    setSavingDescriptions(current => ({ ...current, [product.id]: true }));
    try {
      const saved = await api('PUT', `/products/${product.id}/description`, { description }) as {
        productId: string;
        description: string;
      };
      notifyCatalogUpdated();
      toast.success(saved.description
        ? 'Descripción guardada y publicada en el catálogo ✓'
        : 'Descripción personalizada quitada; se usará el texto predeterminado');
      setEditingDescriptionProduct(null);
      setEditingDescriptions(current => {
        const next = { ...current };
        delete next[product.id];
        return next;
      });
      onRefresh();
    } catch (error) {
      toast.error(error instanceof Error && error.message === 'PRODUCT_NOT_FOUND'
        ? 'El producto ya no existe. Actualiza la lista e intenta de nuevo.'
        : 'No se pudo guardar la descripción');
    } finally {
      setSavingDescriptions(current => ({ ...current, [product.id]: false }));
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <p className="text-sm" style={{ color: 'rgba(255,255,255,0.5)' }}>
          Edita el precio M/L en cada producto. Stock e imágenes se gestionan en las otras pestañas.
        </p>
        <button
          onClick={() => { if (showForm) { setShowForm(false); setForm(EMPTY_FORM); } else openForm(); }}
          className="flex items-center gap-1.5 px-4 py-2 rounded-xl font-semibold text-sm text-white transition-all"
          style={{ background: showForm ? 'hsl(220 25% 20%)' : 'hsl(340 84% 50%)', boxShadow: showForm ? 'none' : '0 4px 16px hsl(340 84% 50%/0.3)' }}
        >
          {showForm ? <X className="w-4 h-4" /> : <Plus className="w-4 h-4" />}
          {showForm ? 'Cancelar' : 'Nuevo producto'}
        </button>
      </div>

      {/* Create form */}
      <AnimatePresence>
        {showForm && (
          <motion.form
            initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }}
            onSubmit={create}
            className="space-y-3 p-5 rounded-2xl"
            style={{ background: 'hsl(220 25% 12%)', border: '1px solid hsl(340 84% 50%/0.4)' }}
          >
            {/* Nombre */}
            <div>
              <label className="block text-xs font-semibold mb-1.5" style={{ color: 'rgba(255,255,255,0.55)' }}>
                Nombre del producto
              </label>
              <input
                autoFocus
                {...field('name')}
                placeholder="Ej: Porta Mascota Tejido Premium"
                maxLength={80}
                required
                className="w-full px-4 py-2.5 rounded-xl text-white text-sm focus:outline-none"
                style={{ background: 'hsl(220 25% 8%)', border: '1px solid hsl(220 25% 25%)' }}
              />
            </div>

            {/* Precios */}
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold mb-1.5" style={{ color: 'rgba(255,255,255,0.55)' }}>
                  Precio Talla M (CLP)
                </label>
                <input
                  {...field('priceM')}
                  placeholder="15990"
                  inputMode="numeric"
                  className="w-full px-4 py-2.5 rounded-xl text-white text-sm focus:outline-none"
                  style={{ background: 'hsl(220 25% 8%)', border: '1px solid hsl(220 25% 25%)' }}
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1.5" style={{ color: 'rgba(255,255,255,0.55)' }}>
                  Precio Talla L (CLP)
                </label>
                <input
                  {...field('priceL')}
                  placeholder="17990"
                  inputMode="numeric"
                  className="w-full px-4 py-2.5 rounded-xl text-white text-sm focus:outline-none"
                  style={{ background: 'hsl(220 25% 8%)', border: '1px solid hsl(220 25% 25%)' }}
                />
              </div>
            </div>

            {/* Stock inicial */}
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold mb-1.5" style={{ color: 'rgba(255,255,255,0.55)' }}>
                  Stock inicial M
                </label>
                <input
                  {...field('qtyM')}
                  placeholder="0"
                  inputMode="numeric"
                  min={0}
                  className="w-full px-4 py-2.5 rounded-xl text-white text-sm focus:outline-none"
                  style={{ background: 'hsl(220 25% 8%)', border: '1px solid hsl(220 25% 25%)' }}
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1.5" style={{ color: 'rgba(255,255,255,0.55)' }}>
                  Stock inicial L
                </label>
                <input
                  {...field('qtyL')}
                  placeholder="0"
                  inputMode="numeric"
                  min={0}
                  className="w-full px-4 py-2.5 rounded-xl text-white text-sm focus:outline-none"
                  style={{ background: 'hsl(220 25% 8%)', border: '1px solid hsl(220 25% 25%)' }}
                />
              </div>
            </div>

            <p className="text-xs" style={{ color: 'rgba(255,255,255,0.3)' }}>
              * Estos precios son exclusivos de este producto. Los generales solo se usan como respaldo para productos antiguos.
            </p>

            <button
              type="submit"
              disabled={creating || !form.name.trim()}
              className="w-full flex items-center justify-center gap-2 py-3 rounded-xl font-semibold text-sm text-white transition-all disabled:opacity-50"
              style={{ background: 'hsl(340 84% 50%)', boxShadow: '0 4px 16px hsl(340 84% 50%/0.3)' }}
            >
              {creating ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Plus className="w-4 h-4" />}
              Crear producto
            </button>
          </motion.form>
        )}
      </AnimatePresence>

      {/* Product list */}
      <div className="grid gap-2">
        {products.map(p => {
          const isRenaming = renaming[p.id] !== undefined;
          const isEditingDescription = editingDescriptionProduct === p.id;
          return (
            <div
              key={p.id}
              role="button"
              tabIndex={0}
              onClick={() => setSelectedProduct(p)}
              onKeyDown={e => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  setSelectedProduct(p);
                }
              }}
              className="flex flex-col items-stretch gap-3 px-4 py-3 rounded-2xl cursor-pointer transition-colors hover:border-pink-500/50 focus:outline-none focus:ring-2 focus:ring-pink-500/60"
              style={{ background: 'hsl(220 25% 12%)', border: '1px solid hsl(220 25% 20%)' }}
            >
              <div className="flex w-full min-w-0 items-center gap-3">
              <div className="w-8 h-8 rounded-lg flex items-center justify-center shrink-0 text-xs font-black text-white"
                style={{ background: 'linear-gradient(135deg, hsl(340 84% 45%), hsl(280 70% 50%))' }}>
                {p.id.replace('p', '')}
              </div>

              {isRenaming ? (
                <input
                  autoFocus
                  value={renaming[p.id]}
                  onClick={e => e.stopPropagation()}
                  onChange={e => setRenaming(r => ({ ...r, [p.id]: e.target.value }))}
                  onKeyDown={e => {
                    if (e.key === 'Enter') saveName(p);
                    if (e.key === 'Escape') setRenaming(r => { const n = { ...r }; delete n[p.id]; return n; });
                  }}
                  maxLength={80}
                  className="flex-1 px-3 py-1.5 rounded-lg text-white text-sm focus:outline-none"
                  style={{ background: 'hsl(220 25% 8%)', border: '1px solid hsl(340 84% 50%)' }}
                />
              ) : (
                <span className="flex-1 text-white text-sm font-medium">{p.name}</span>
              )}

              <div className="flex items-center gap-1 shrink-0">
                {isRenaming ? (
                  <>
                    <button onClick={e => { e.stopPropagation(); void saveName(p); }} disabled={savingName[p.id]}
                      className="w-8 h-8 rounded-lg flex items-center justify-center text-green-400 hover:bg-white/10 transition-colors"
                      title="Guardar nombre">
                      {savingName[p.id] ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <Check className="w-3.5 h-3.5" />}
                    </button>
                    <button onClick={e => { e.stopPropagation(); setRenaming(r => { const n = { ...r }; delete n[p.id]; return n; }); }}
                      className="w-8 h-8 rounded-lg flex items-center justify-center text-white/40 hover:bg-white/10 transition-colors"
                      title="Cancelar">
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </>
                ) : (
                  <button
                    type="button"
                    onClick={e => { e.stopPropagation(); beginPriceEdit(p); }}
                    disabled={!pricesLoaded || savingPrices[p.id]}
                    aria-expanded={editingPriceProduct === p.id}
                    aria-label={`Editar precios M y L de ${p.name}`}
                    title="Editar precios M y L"
                    className="flex h-8 items-center gap-1 rounded-lg px-2 text-xs font-semibold text-pink-300 transition-colors hover:bg-pink-400/10 disabled:opacity-50"
                  >
                    <DollarSign className="h-3.5 w-3.5" />
                    Precios
                  </button>
                )}
                {isRenaming ? (
                  null
                ) : (
                   <button onClick={e => { e.stopPropagation(); setRenaming(r => ({ ...r, [p.id]: p.name })); }}
                    className="w-8 h-8 rounded-lg flex items-center justify-center text-white/40 hover:text-white hover:bg-white/10 transition-colors"
                    title="Renombrar">
                    <Pencil className="w-3.5 h-3.5" />
                  </button>
                )}
                <button onClick={e => { e.stopPropagation(); void del(p); }} disabled={deleting[p.id]}
                  className="w-8 h-8 rounded-lg flex items-center justify-center text-white/30 hover:text-red-400 hover:bg-red-400/10 transition-colors"
                  title="Eliminar producto">
                  {deleting[p.id] ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <Trash2 className="w-3.5 h-3.5" />}
                </button>
              </div>
              </div>

              <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
                <div className="min-w-0">
                  <p className="text-[11px] font-semibold uppercase tracking-wide text-white/45">Descripción del catálogo</p>
                  <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-white/65">
                    {p.description.trim() || 'Sin descripción personalizada; la tienda mostrará su texto predeterminado.'}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={event => { event.stopPropagation(); toggleDescriptionEditor(p); }}
                  onKeyDown={event => event.stopPropagation()}
                  aria-expanded={isEditingDescription}
                  aria-controls={`product-description-${p.id}`}
                  className="flex h-8 shrink-0 items-center justify-center gap-1.5 self-start rounded-lg px-2.5 text-xs font-semibold text-purple-200 transition-colors hover:bg-purple-400/10"
                >
                  <Pencil className="h-3.5 w-3.5" />
                  {isEditingDescription ? 'Cancelar edición' : p.description.trim() ? 'Editar descripción' : 'Agregar descripción'}
                </button>
              </div>

              {isEditingDescription && (
                <div
                  id={`product-description-${p.id}`}
                  className="grid w-full gap-3 rounded-xl border border-white/10 p-3"
                  style={{ background: 'hsl(220 25% 8%)' }}
                  onClick={event => event.stopPropagation()}
                  onKeyDown={event => event.stopPropagation()}
                >
                  <label className="block text-xs font-semibold text-white/65">
                    Descripción visible para tus clientes
                    <textarea
                      autoFocus
                      rows={4}
                      maxLength={2000}
                      value={editingDescriptions[p.id] ?? ''}
                      onChange={event => setEditingDescriptions(current => ({
                        ...current,
                        [p.id]: event.target.value,
                      }))}
                      placeholder="Cuenta qué hace especial este producto, sus materiales y beneficios."
                      className="mt-1.5 w-full resize-y rounded-lg px-3 py-2 text-sm font-normal leading-relaxed text-white placeholder:text-white/30 focus:outline-none focus:ring-1 focus:ring-purple-400"
                      style={{ background: 'hsl(220 25% 12%)', border: '1px solid hsl(220 25% 24%)' }}
                      aria-label={`Descripción del producto ${p.name}`}
                    />
                    <span className="mt-1 block text-right font-normal text-white/40">
                      {(editingDescriptions[p.id] ?? '').length}/2.000
                    </span>
                  </label>
                  <div className="flex justify-end gap-2">
                    <button
                      type="button"
                      onClick={event => { event.stopPropagation(); toggleDescriptionEditor(p); }}
                      disabled={savingDescriptions[p.id]}
                      className="rounded-lg px-3 py-2 text-xs font-semibold text-white/60 hover:bg-white/10 disabled:opacity-50"
                    >
                      Cancelar
                    </button>
                    <button
                      type="button"
                      onClick={event => { event.stopPropagation(); void saveProductDescription(p); }}
                      disabled={savingDescriptions[p.id]}
                      className="flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-bold text-white disabled:opacity-50"
                      style={{ background: 'hsl(280 75% 50%)' }}
                    >
                      {savingDescriptions[p.id]
                        ? <RefreshCw className="h-3.5 w-3.5 animate-spin" />
                        : <Save className="h-3.5 w-3.5" />}
                      Guardar descripción
                    </button>
                  </div>
                </div>
              )}

              {editingPriceProduct === p.id && editingPrices[p.id] && (
                <div
                  id={`product-prices-${p.id}`}
                  className="grid w-full gap-3 rounded-xl border border-white/10 p-3 sm:grid-cols-[1fr_1fr_auto]"
                  style={{ background: 'hsl(220 25% 8%)' }}
                  onClick={event => event.stopPropagation()}
                  onKeyDown={event => event.stopPropagation()}
                >
                  {(['M', 'L'] as const).map(size => (
                    <label key={size} className="block text-xs font-semibold text-white/65">
                      Talla {size} · CLP
                      <input
                        type="number"
                        min={1}
                        step={1}
                        inputMode="numeric"
                        value={editingPrices[p.id]![size]}
                        onChange={event => setEditingPrices(current => ({
                          ...current,
                          [p.id]: { ...current[p.id]!, [size]: event.target.value },
                        }))}
                        className="mt-1.5 w-full rounded-lg px-3 py-2 text-sm font-mono text-white focus:outline-none focus:ring-1 focus:ring-pink-400"
                        style={{ background: 'hsl(220 25% 12%)', border: '1px solid hsl(220 25% 24%)' }}
                        aria-label={`Precio actual y nuevo precio de ${p.name}, talla ${size}`}
                      />
                      <span className="mt-1 block font-normal text-white/40">
                        Actual: ${Number(currentPrice(p.id, size)).toLocaleString('es-CL')}
                      </span>
                    </label>
                  ))}
                  <div className="flex items-end gap-2 sm:justify-end">
                    <button
                      type="button"
                      onClick={() => setEditingPriceProduct(null)}
                      disabled={savingPrices[p.id]}
                      className="rounded-lg px-3 py-2 text-xs font-semibold text-white/60 hover:bg-white/10 disabled:opacity-50"
                    >
                      Cancelar
                    </button>
                    <button
                      type="button"
                      onClick={() => void saveProductPrices(p)}
                      disabled={savingPrices[p.id] || !pricesLoaded}
                      className="flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-bold text-white disabled:opacity-50"
                      style={{ background: 'hsl(340 84% 50%)' }}
                    >
                      {savingPrices[p.id] ? <RefreshCw className="h-3.5 w-3.5 animate-spin" /> : <Save className="h-3.5 w-3.5" />}
                      Guardar M y L
                    </button>
                  </div>
                </div>
              )}
            </div>
          );
        })}
        {products.length === 0 && (
          <p className="text-center py-8 text-sm" style={{ color: 'rgba(255,255,255,0.3)' }}>
            No hay productos aún. Creá el primero.
          </p>
        )}
      </div>
      <ProductPreviewDialog
        product={selectedProduct}
        onClose={() => setSelectedProduct(null)}
        onRefresh={onRefresh}
      />
    </div>
  );
}

function ProductPreviewDialog({
  product,
  onClose,
  onRefresh,
}: {
  product: Product | null;
  onClose: () => void;
  onRefresh: () => void;
}) {
  const [images, setImages] = useState<ImageRow[]>([]);
  const [loading, setLoading] = useState(false);
  const [selectedIndex, setSelectedIndex] = useState(0);
  const [name, setName] = useState('');
  const [savingName, setSavingName] = useState(false);
  const [removing, setRemoving] = useState<Record<string, boolean>>({});
  const [customColors, setCustomColors] = useState<string[]>([]);
  const [newColor, setNewColor] = useState('');

  const loadImages = useCallback(async () => {
    if (!product) return;
    setLoading(true);
    try {
      const rows = await api('GET', '/images') as ImageRow[];
      setImages(rows.filter(image => image.productId === product.id));
      setSelectedIndex(0);
    } catch {
      toast.error('No se pudieron cargar las imágenes');
    } finally {
      setLoading(false);
    }
  }, [product]);

  useEffect(() => {
    if (!product) return;
    setName(product.name);
    setCustomColors([]);
    setNewColor('');
    void loadImages();
  }, [product, loadImages]);

  const baseColors = product ? (PRODUCT_IMAGE_COLORS[product.id] ?? DEFAULT_IMAGE_COLORS) : DEFAULT_IMAGE_COLORS;
  const colorOptions = Array.from(new Set([...baseColors, ...customColors]));
  const currentImage = images[selectedIndex];

  const saveProductName = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!product || !name.trim() || name.trim() === product.name) return;
    setSavingName(true);
    try {
      await api('PUT', `/products/${product.id}/name`, { name: name.trim() });
      toast.success('Información del producto actualizada ✓');
      onRefresh();
    } catch {
      toast.error('No se pudo actualizar el producto');
    } finally {
      setSavingName(false);
    }
  };

  const updateImageColor = async (image: ImageRow, color: string) => {
    const nextColor = color || null;
    try {
      await api('PUT', `/images/${image.id}`, { color: nextColor });
      setImages(current => current.map(item => item.id === image.id ? { ...item, color: nextColor } : item));
      toast.success('Color actualizado');
    } catch {
      toast.error('No se pudo actualizar el color');
    }
  };

  const removeImage = async (image: ImageRow) => {
    if (!confirm('¿Eliminar esta imagen del producto?')) return;
    setRemoving(current => ({ ...current, [image.id]: true }));
    try {
      await api('DELETE', `/images/${image.id}`);
      setImages(current => current.filter(item => item.id !== image.id));
      setSelectedIndex(index => Math.max(0, Math.min(index, images.length - 2)));
      toast.success('Imagen eliminada');
    } catch {
      toast.error('No se pudo eliminar la imagen');
    } finally {
      setRemoving(current => ({ ...current, [image.id]: false }));
    }
  };

  if (!product) return null;

  return (
    <AnimatePresence>
      <motion.div
        key={product.id}
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        className="fixed inset-0 z-50 flex items-center justify-center p-4"
        style={{ background: 'rgba(0,0,0,0.76)', backdropFilter: 'blur(8px)' }}
        onMouseDown={event => { if (event.target === event.currentTarget) onClose(); }}
      >
        <motion.div
          initial={{ opacity: 0, y: 20, scale: 0.98 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          className="w-full max-w-5xl max-h-[92vh] overflow-y-auto rounded-3xl"
          style={{ background: 'hsl(220 25% 11%)', border: '1px solid hsl(220 25% 24%)' }}
        >
          <div className="sticky top-0 z-10 flex items-center justify-between gap-4 px-5 py-4"
            style={{ background: 'hsl(220 25% 11% / 0.96)', borderBottom: '1px solid hsl(220 25% 20%)', backdropFilter: 'blur(12px)' }}>
            <div className="min-w-0">
              <p className="text-xs uppercase tracking-widest font-semibold" style={{ color: 'hsl(340 84% 68%)' }}>
                Visualización del producto
              </p>
              <h2 className="text-lg sm:text-xl font-bold text-white truncate">{product.name}</h2>
            </div>
            <button type="button" onClick={onClose}
              className="w-10 h-10 rounded-xl flex items-center justify-center text-white/60 hover:text-white hover:bg-white/10 shrink-0"
              aria-label="Cerrar visualización">
              <X className="w-5 h-5" />
            </button>
          </div>

          <div className="grid lg:grid-cols-[minmax(0,1fr)_minmax(320px,0.9fr)] gap-5 p-5">
            <div className="space-y-4">
              <div className="relative aspect-[4/3] rounded-2xl overflow-hidden flex items-center justify-center"
                style={{ background: 'hsl(220 25% 7%)', border: '1px solid hsl(220 25% 20%)' }}>
                {currentImage ? (
                  <img src={currentImage.url} alt={`${product.name} imagen ${selectedIndex + 1}`}
                    className="w-full h-full object-contain" />
                ) : (
                  <div className="text-center px-8" style={{ color: 'rgba(255,255,255,0.35)' }}>
                    <ImageIcon className="w-12 h-12 mx-auto mb-3 opacity-50" />
                    <p>{loading ? 'Cargando imágenes…' : 'Este producto aún no tiene imágenes'}</p>
                  </div>
                )}
                {images.length > 1 && (
                  <>
                    <button type="button" onClick={() => setSelectedIndex(index => (index - 1 + images.length) % images.length)}
                      className="absolute left-3 top-1/2 -translate-y-1/2 w-10 h-10 rounded-full flex items-center justify-center text-white"
                      style={{ background: 'rgba(0,0,0,0.62)' }} aria-label="Imagen anterior">
                      <ChevronLeft className="w-5 h-5" />
                    </button>
                    <button type="button" onClick={() => setSelectedIndex(index => (index + 1) % images.length)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 w-10 h-10 rounded-full flex items-center justify-center text-white"
                      style={{ background: 'rgba(0,0,0,0.62)' }} aria-label="Imagen siguiente">
                      <ChevronRight className="w-5 h-5" />
                    </button>
                    <span className="absolute bottom-3 left-1/2 -translate-x-1/2 rounded-full px-3 py-1 text-xs text-white"
                      style={{ background: 'rgba(0,0,0,0.62)' }}>
                      {selectedIndex + 1} / {images.length}
                    </span>
                  </>
                )}
              </div>

              {images.length > 0 && (
                <div className="grid grid-cols-4 sm:grid-cols-6 gap-2">
                  {images.map((image, index) => (
                    <button key={image.id} type="button" onClick={() => setSelectedIndex(index)}
                      className={`relative aspect-square overflow-hidden rounded-xl border-2 ${index === selectedIndex ? 'border-pink-400' : 'border-transparent'}`}
                      aria-label={`Ver imagen ${index + 1}`}>
                      <img src={image.url} alt="" className="w-full h-full object-cover" />
                      {image.color && (
                        <span className="absolute bottom-0 left-0 right-0 truncate px-1 py-1 text-[9px] text-white"
                          style={{ background: 'rgba(0,0,0,0.68)' }}>{image.color}</span>
                      )}
                    </button>
                  ))}
                </div>
              )}
            </div>

            <div className="space-y-4">
              <form onSubmit={saveProductName} className="rounded-2xl p-4 space-y-3"
                style={{ background: 'hsl(220 25% 14%)', border: '1px solid hsl(220 25% 22%)' }}>
                <div className="flex items-center gap-2 text-white font-semibold">
                  <Pencil className="w-4 h-4" style={{ color: 'hsl(340 84% 65%)' }} />
                  Información
                </div>
                <label className="block text-xs font-semibold" style={{ color: 'rgba(255,255,255,0.55)' }}>
                  Nombre del producto
                </label>
                <input value={name} onChange={event => setName(event.target.value)} maxLength={100}
                  className="w-full px-3 py-2.5 rounded-xl text-white text-sm focus:outline-none"
                  style={{ background: 'hsl(220 25% 8%)', border: '1px solid hsl(220 25% 25%)' }} />
                <button type="submit" disabled={savingName || !name.trim() || name.trim() === product.name}
                  className="w-full flex items-center justify-center gap-2 py-2.5 rounded-xl text-sm font-semibold text-white disabled:opacity-40"
                  style={{ background: 'hsl(340 84% 50%)' }}>
                  {savingName ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
                  Guardar información
                </button>
                <p className="text-[11px]" style={{ color: 'rgba(255,255,255,0.35)' }}>
                  El stock, precios y pagos siguen administrándose en sus pestañas actuales.
                </p>
              </form>

              <div className="rounded-2xl p-4 space-y-3"
                style={{ background: 'hsl(220 25% 14%)', border: '1px solid hsl(220 25% 22%)' }}>
                <div className="flex items-center gap-2 text-white font-semibold">
                  <Palette className="w-4 h-4" style={{ color: 'hsl(340 84% 65%)' }} />
                  Colores e imágenes
                </div>
                <div className="flex gap-2">
                  <input value={newColor} onChange={event => setNewColor(event.target.value)}
                    onKeyDown={event => { if (event.key === 'Enter') { event.preventDefault(); const color = newColor.trim(); if (color && !colorOptions.includes(color)) setCustomColors(current => [...current, color]); setNewColor(''); } }}
                    placeholder="Agregar color, ej. Verde oliva"
                    className="min-w-0 flex-1 px-3 py-2.5 rounded-xl text-white text-sm focus:outline-none"
                    style={{ background: 'hsl(220 25% 8%)', border: '1px solid hsl(220 25% 25%)' }} />
                  <button type="button" onClick={() => { const color = newColor.trim(); if (color && !colorOptions.includes(color)) setCustomColors(current => [...current, color]); setNewColor(''); }}
                    className="px-3 rounded-xl text-white text-sm font-semibold"
                    style={{ background: 'hsl(280 70% 50%)' }}>
                    Agregar
                  </button>
                </div>
                {images.length > 0 && (
                  <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
                    {images.map((image, index) => (
                      <div key={image.id} className="flex items-center gap-2 rounded-xl p-2"
                        style={{ background: 'hsl(220 25% 9%)' }}>
                        <img src={image.url} alt="" className="w-10 h-10 rounded-lg object-cover shrink-0" />
                        <span className="text-xs text-white/45 w-8 shrink-0">#{index + 1}</span>
                        <select value={image.color ?? ''} onChange={event => void updateImageColor(image, event.target.value)}
                          className="min-w-0 flex-1 px-2 py-2 rounded-lg text-white text-xs focus:outline-none"
                          style={{ background: 'hsl(220 25% 16%)' }} aria-label={`Color de imagen ${index + 1}`}>
                          <option value="">General</option>
                          {colorOptions.map(color => <option key={color} value={color}>{color}</option>)}
                        </select>
                        <button type="button" onClick={() => void removeImage(image)} disabled={removing[image.id]}
                          className="w-8 h-8 rounded-lg flex items-center justify-center text-red-400 hover:bg-red-400/10 shrink-0"
                          aria-label={`Eliminar imagen ${index + 1}`}>
                          {removing[image.id] ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Trash2 className="w-4 h-4" />}
                        </button>
                      </div>
                    ))}
                  </div>
                )}
                <ImageUploadButton
                  productId={product.id}
                  colors={colorOptions}
                  buttonLabel="Agregar imágenes"
                  onUploaded={() => { void loadImages(); }}
                />
              </div>
            </div>
          </div>
        </motion.div>
      </motion.div>
    </AnimatePresence>
  );
}

/* ─────────────── STOCK TAB ─────────────── */
type StockRow = { id: string; productId: string; productName: string; size: string; color: string | null; qty: number };

function StockTab({ products }: { products: Product[] }) {
  const [rows, setRows] = useState<StockRow[]>([]);
  const [editing, setEditing] = useState<Record<string, number>>({});
  const [saving, setSaving] = useState<Record<string, boolean>>({});
  const [loading, setLoading] = useState(true);
  const [initializing, setInitializing] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try { setRows(await api('GET', '/stock')); }
    catch { toast.error('No se pudo cargar el stock'); }
    finally { setLoading(false); }
  }, []);

  useEffect(() => { load(); }, [load]);

  const save = async (id: string) => {
    const qty = editing[id];
    if (qty === undefined) return;
    setSaving(s => ({ ...s, [id]: true }));
    try {
      await api('PUT', `/stock/${id}`, { qty });
      setRows(rs => rs.map(r => r.id === id ? { ...r, qty } : r));
      setEditing(e => { const n = { ...e }; delete n[id]; return n; });
      toast.success('Stock actualizado ✓');
    } catch { toast.error('Error al guardar'); }
    finally { setSaving(s => ({ ...s, [id]: false })); }
  };

  const initializeVariants = async () => {
    if (!confirm('Se completarán las combinaciones de color y talla que falten con 5 unidades. El stock que ya existe no se reemplazará. ¿Continuar?')) return;
    setInitializing(true);
    try {
      const result = await api('POST', '/catalog/variants/initialize') as { inserted?: number };
      toast.success(`Variantes preparadas. Nuevas combinaciones: ${result.inserted ?? 0}.`);
      await load();
    } catch {
      toast.error('No se pudieron preparar las variantes');
    } finally {
      setInitializing(false);
    }
  };

  if (loading) return <Spinner />;

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <p className="text-sm" style={{ color: 'rgba(255,255,255,0.5)' }}>
          Editá las unidades disponibles por color y talla. Los cambios se reflejan inmediatamente en la tienda.
        </p>
        <div className="flex items-center gap-2">
          <button onClick={() => void initializeVariants()} disabled={initializing}
            className="flex items-center gap-1.5 text-sm px-3 py-1.5 rounded-lg transition-colors hover:bg-pink-500/20 disabled:opacity-50"
            style={{ color: 'hsl(340 84% 70%)' }}>
            <Plus className="w-3.5 h-3.5" /> {initializing ? 'Preparando…' : 'Preparar variantes'}
          </button>
          <button onClick={load} className="flex items-center gap-1.5 text-sm px-3 py-1.5 rounded-lg transition-colors hover:bg-white/10"
            style={{ color: 'rgba(255,255,255,0.6)' }}>
            <RefreshCw className="w-3.5 h-3.5" /> Actualizar
          </button>
        </div>
      </div>

      {products.length === 0 && (
        <p className="text-center py-8 text-sm" style={{ color: 'rgba(255,255,255,0.3)' }}>
          No hay productos aún. Creá uno en la pestaña Productos.
        </p>
      )}

      <div className="grid gap-3">
        {products.map(({ id: pid, name }) => {
          const pRows = rows.filter(r => r.productId === pid);
          return (
            <div key={pid} className="rounded-2xl overflow-hidden"
              style={{ background: 'hsl(220 25% 12%)', border: '1px solid hsl(220 25% 20%)' }}>
              <div className="px-5 py-3 border-b flex items-center gap-2"
                style={{ borderColor: 'hsl(220 25% 20%)' }}>
                <Package className="w-4 h-4" style={{ color: 'hsl(340 84% 60%)' }} />
                <span className="font-semibold text-white text-sm">{name}</span>
                <span className="text-xs ml-1" style={{ color: 'rgba(255,255,255,0.3)' }}>{pid}</span>
              </div>
              <div className="divide-y" style={{ borderColor: 'hsl(220 25% 18%)' }}>
                {pRows.length === 0 && (
                  <p className="px-5 py-4 text-sm" style={{ color: 'rgba(255,255,255,0.3)' }}>
                    Sin filas de stock — eliminá y volvé a crear el producto.
                  </p>
                )}
                {pRows.map(row => {
                  const val = editing[row.id] ?? row.qty;
                  const changed = editing[row.id] !== undefined && editing[row.id] !== row.qty;
                  const low = val <= 3 && val > 0;
                  const oos = val === 0;
                  return (
                    <div key={row.id} className="flex items-center gap-4 px-5 py-4">
                      <div className="flex items-center gap-3 flex-1">
                        <span className="w-8 h-8 rounded-lg flex items-center justify-center text-xs font-black text-white"
                          style={{ background: row.size === 'M' ? 'hsl(340 84% 45%)' : 'hsl(270 70% 50%)' }}>
                          {row.size}
                        </span>
                        <div>
                          <p className="text-white text-sm font-medium">
                            {row.color ? `${row.color} · ` : ''}Talla {row.size}
                          </p>
                          <p className="text-xs" style={{ color: oos ? '#f87171' : low ? '#fb923c' : '#4ade80' }}>
                            {oos ? '⛔ Agotado' : low ? `⚠️ Últimas ${val} unidades` : `✓ ${val} disponibles`}
                          </p>
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        <input
                          type="number" min={0} max={9999}
                          value={val}
                          onChange={e => setEditing(ed => ({ ...ed, [row.id]: parseInt(e.target.value) || 0 }))}
                          className="w-20 text-center py-2 px-3 rounded-lg text-white font-mono text-sm focus:outline-none focus:ring-2"
                          style={{
                            background: 'hsl(220 25% 8%)',
                            border: `1px solid ${changed ? 'hsl(340 84% 50%)' : 'hsl(220 25% 25%)'}`,
                          }}
                        />
                        <AnimatePresence>
                          {changed && (
                            <motion.button
                              initial={{ opacity: 0, scale: 0.8 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.8 }}
                              onClick={() => save(row.id)}
                              disabled={saving[row.id]}
                              className="flex items-center gap-1.5 px-3 py-2 rounded-lg text-white text-sm font-medium transition-all"
                              style={{ background: 'hsl(340 84% 50%)' }}>
                              {saving[row.id] ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
                              Guardar
                            </motion.button>
                          )}
                        </AnimatePresence>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

/* ─────────────── PRECIOS TAB ─────────────── */
function PricesTab({ products }: { products: Product[] }) {
  const [settings, setSettings] = useState<Record<string, string>>({});
  const [editing, setEditing] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState<Record<string, boolean>>({});
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try { setSettings(await api('GET', '/settings')); }
    catch { toast.error('No se pudo cargar la configuración'); }
    finally { setLoading(false); }
  }, []);

  useEffect(() => { load(); }, [load]);

  const save = async (key: string) => {
    const value = editing[key];
    if (!value || !/^\d+$/.test(value) || !Number.isSafeInteger(Number(value)) || Number(value) <= 0) {
      toast.error('Ingresa un precio entero mayor que cero'); return;
    }
    setSaving(s => ({ ...s, [key]: true }));
    try {
      await api('PUT', `/settings/${key}`, { value });
      setSettings(s => ({ ...s, [key]: value }));
      notifyCatalogUpdated();
      setEditing(e => { const n = { ...e }; delete n[key]; return n; });
      toast.success('Precio actualizado ✓');
    } catch { toast.error('Error al guardar'); }
    finally { setSaving(s => ({ ...s, [key]: false })); }
  };

  if (loading) return <Spinner />;

  const fields = [
    { key: 'price_m', label: 'Precio general M', sub: 'Respaldo para productos sin precio propio', color: 'hsl(340 84% 50%)', fallback: '15990' },
    { key: 'price_l', label: 'Precio general L', sub: 'Respaldo para productos sin precio propio', color: 'hsl(270 70% 55%)', fallback: '17990' },
    ...products.flatMap(product => (['M', 'L'] as const).map(size => ({
      key: `price_${product.id}_${size.toLowerCase()}`,
      label: `${product.name} · Talla ${size}`,
      sub: 'Precio exclusivo de este producto y talla',
      color: size === 'M' ? 'hsl(340 84% 50%)' : 'hsl(270 70% 55%)',
      fallback: settings[`price_${size.toLowerCase()}`] ?? (size === 'M' ? '15990' : '17990'),
    }))),
  ];

  return (
    <div className="space-y-4">
      <p className="text-sm" style={{ color: 'rgba(255,255,255,0.5)' }}>
        Precios en pesos chilenos (CLP). La tienda se actualiza al recargar o en un máximo de 30 segundos. Los precios propios no cambian al editar los generales.
      </p>
      <div className="grid sm:grid-cols-2 gap-4">
        {fields.map(f => {
           const current = settings[f.key] ?? f.fallback;
          const val = editing[f.key] ?? current;
          const changed = editing[f.key] !== undefined && editing[f.key] !== current;
          return (
            <div key={f.key} className="rounded-2xl p-5"
              style={{ background: 'hsl(220 25% 12%)', border: '1px solid hsl(220 25% 20%)' }}>
              <div className="flex items-center gap-2 mb-4">
                <div className="w-3 h-3 rounded-full" style={{ background: f.color }} />
                <div>
                  <p className="font-semibold text-white text-sm">{f.label}</p>
                  <p className="text-xs" style={{ color: 'rgba(255,255,255,0.4)' }}>{f.sub}</p>
                </div>
              </div>
              <div className="space-y-3">
                <div className="relative">
                  <span className="absolute left-3 top-1/2 -translate-y-1/2 font-bold text-sm"
                    style={{ color: 'rgba(255,255,255,0.4)' }}>$</span>
                  <input
                    type="number" min={1} step={1}
                    value={val}
                    onChange={e => setEditing(ed => ({ ...ed, [f.key]: e.target.value }))}
                    className="w-full pl-7 pr-4 py-3 rounded-xl text-white font-mono text-lg font-bold focus:outline-none"
                    style={{
                      background: 'hsl(220 25% 8%)',
                      border: `1px solid ${changed ? f.color : 'hsl(220 25% 25%)'}`,
                    }}
                  />
                </div>
                <p className="text-xs" style={{ color: 'rgba(255,255,255,0.35)' }}>
                  Actual: ${parseInt(current || '0').toLocaleString('es-CL')}
                </p>
                <AnimatePresence>
                  {changed && (
                    <motion.button
                      initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 6 }}
                      onClick={() => save(f.key)}
                      disabled={saving[f.key]}
                      className="w-full py-2.5 rounded-xl font-bold text-white text-sm flex items-center justify-center gap-2"
                      style={{ background: f.color }}>
                      {saving[f.key] ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
                      Guardar ${parseInt(val || '0').toLocaleString('es-CL')}
                    </motion.button>
                  )}
                </AnimatePresence>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

/* ─────────────── IMÁGENES TAB ─────────────── */

const DEFAULT_IMAGE_COLORS = ['Rosa', 'Rosa Chicle', 'Lila', 'Azul Cielo', 'Azul Rey', 'Azul Marino', 'Azul Celeste', 'Negro', 'Gris', 'Gris Marengo', 'Marino', 'Café'];
const PRODUCT_IMAGE_COLORS: Record<string, string[]> = {
  p12: ['Granitos', 'Rosado', 'Negro', 'Chocolate', 'Crudo'],
  p25: ['Mostaza', 'Ocre', 'Celeste cielo', 'Verde botella', 'Lila', 'Fucsia', 'Beige', 'Turquesa'],
  p26: ['Celeste cielo', 'Lila', 'Mostaza', 'Fucsia', 'Verde botella', 'Beige', 'Negro', 'Chocolate', 'Crudo', 'Gris', 'Turquesa'],
  p7: ['Celeste cielo'],
  p17: ['Fucsia'],
  p6: ['Azul Marino', 'Gris Marengo', 'Negro', 'Azul Celeste', 'Café'],
  p2: ['Azul Marino', 'Gris Marengo', 'Negro', 'Azul Celeste', 'Café'],
  p4: ['Negro', 'Gris', 'Marino', 'Café'],
};

async function uploadImageFile(file: File, productId: string, color: string): Promise<void> {
  const metaRes = await fetch(`${BASE}/api/storage/uploads/request-url`, {
    method: 'POST',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name: file.name, size: file.size, contentType: file.type || 'image/jpeg' }),
  });
  if (!metaRes.ok) throw new Error('No se pudo obtener la URL de subida');
  const { uploadURL, objectPath } = await metaRes.json() as { uploadURL: string; objectPath: string };

  const uploadRes = await fetch(uploadURL, {
    method: 'PUT',
    body: file,
    headers: { 'Content-Type': file.type || 'image/jpeg' },
  });
  if (!uploadRes.ok) throw new Error('Error al subir la imagen a storage');

  const servingUrl = `${BASE}/api/storage${objectPath}`;
  await fetch(`${BASE}/api/admin/images`, {
    method: 'POST',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ productId, url: servingUrl, color: color || null }),
  }).then(r => { if (!r.ok) throw new Error('Error al guardar imagen'); });
}

function ImageUploadButton({
  productId,
  colors,
  buttonLabel = 'Subir foto',
  onUploaded,
}: {
  productId: string;
  colors: string[];
  buttonLabel?: string;
  onUploaded: () => void;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  const [progress, setProgress] = useState(0);
  const [color, setColor] = useState('');

  const handleFiles = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    setUploading(true);
    setProgress(10);
    let ok = 0;
    for (const file of Array.from(files)) {
      try {
         await uploadImageFile(file, productId, color);
        ok++;
        setProgress(p => Math.min(p + Math.round(80 / files.length), 95));
      } catch {
        toast.error(`Error con "${file.name}"`);
      }
    }
    setProgress(100);
    if (ok > 0) {
      toast.success(`${ok} foto${ok > 1 ? 's' : ''} subida${ok > 1 ? 's' : ''} ✓`);
      onUploaded();
    }
    setTimeout(() => { setUploading(false); setProgress(0); }, 600);
  };

  return (
    <div className="space-y-2">
      <label className="block text-xs font-medium" style={{ color: 'rgba(255,255,255,0.5)' }}>
        Color de las fotos seleccionadas
      </label>
      <select
        value={color}
        onChange={e => setColor(e.target.value)}
        disabled={uploading}
        className="w-full px-3 py-2.5 rounded-xl text-white text-sm focus:outline-none"
        style={{ background: 'hsl(220 25% 8%)', border: '1px solid hsl(220 25% 25%)' }}
      >
        <option value="">Sin color específico</option>
        {colors.map(option => <option key={option} value={option}>{option}</option>)}
      </select>
      <input
        ref={inputRef}
        type="file"
        accept="image/*"
        multiple
        className="hidden"
        onChange={e => handleFiles(e.target.files)}
      />
      <button
        onClick={() => inputRef.current?.click()}
        disabled={uploading}
        className="flex items-center gap-2 px-4 py-2.5 rounded-xl font-semibold text-sm text-white transition-all disabled:opacity-60 w-full justify-center"
        style={{
          background: uploading ? 'hsl(220 25% 20%)' : 'hsl(340 84% 50%)',
          boxShadow: uploading ? 'none' : '0 4px 16px hsl(340 84% 50%/0.35)'
        }}
      >
        {uploading
          ? <><RefreshCw className="w-4 h-4 animate-spin" /> Subiendo… {progress}%</>
          : <><ImagePlus className="w-4 h-4" /> {buttonLabel}</>}
      </button>
      {uploading && (
        <div className="mt-2 h-1.5 rounded-full overflow-hidden" style={{ background: 'hsl(220 25% 20%)' }}>
          <div className="h-full rounded-full transition-all duration-300" style={{ width: `${progress}%`, background: 'hsl(340 84% 50%)' }} />
        </div>
      )}
    </div>
  );
}

function ImagesTab({ products }: { products: Product[] }) {
  const [images, setImages] = useState<ImageRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [removing, setRemoving] = useState<Record<string, boolean>>({});

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const rows = await api('GET', '/images') as ImageRow[];
      setImages(rows.map(image => ({
        ...image,
        color: image.color ?? inferCatalogImageColor(image.url),
      })));
    }
    catch { toast.error('No se pudo cargar las imágenes'); }
    finally { setLoading(false); }
  }, []);

  useEffect(() => { load(); }, [load]);

  const remove = async (id: string) => {
    if (!confirm('¿Eliminar esta imagen?')) return;
    setRemoving(r => ({ ...r, [id]: true }));
    try {
      await api('DELETE', `/images/${id}`);
      setImages(imgs => imgs.filter(i => i.id !== id));
      toast.success('Imagen eliminada');
    } catch { toast.error('Error al eliminar'); }
    finally { setRemoving(r => ({ ...r, [id]: false })); }
  };

  if (loading) return <Spinner />;

  return (
    <div className="space-y-4">
      <p className="text-sm" style={{ color: 'rgba(255,255,255,0.5)' }}>
        Sube fotos desde tu celular o computador y asígnales un color. La primera foto de cada producto es la principal.
      </p>

      {products.length === 0 && (
        <p className="text-center py-8 text-sm" style={{ color: 'rgba(255,255,255,0.3)' }}>
          No hay productos aún. Creá uno en la pestaña Productos.
        </p>
      )}

      <div className="grid gap-4">
        {products.map(({ id: pid, name }) => {
          const isCuratedPremium = pid === 'p26';
          const imgs = images.filter(i => i.productId === pid);
          const imageCount = isCuratedPremium
            ? `${PREMIUM_GALLERY.length} activas · ${imgs.length} guardadas`
            : `${imgs.length} foto${imgs.length !== 1 ? 's' : ''}`;
          return (
            <div key={pid} className="rounded-2xl overflow-hidden"
              style={{ background: 'hsl(220 25% 12%)', border: '1px solid hsl(220 25% 20%)' }}>
              <div className="px-5 py-3 border-b flex items-center gap-2"
                style={{ borderColor: 'hsl(220 25% 20%)' }}>
                <ImageIcon className="w-4 h-4" style={{ color: 'hsl(340 84% 60%)' }} />
                <span className="font-semibold text-white text-sm">{name}</span>
                <span className="ml-auto text-xs px-2 py-0.5 rounded-full"
                  style={{ background: 'hsl(220 25% 20%)', color: 'rgba(255,255,255,0.5)' }}>
                  {imageCount}
                </span>
              </div>
              <div className="p-4 space-y-4">
                {isCuratedPremium ? (
                  <div>
                    <p className="mb-3 text-xs" style={{ color: 'rgba(255,255,255,0.5)' }}>
                      Galería activa: una imagen por color. Las imágenes antiguas guardadas quedan fuera de la tienda y no se eliminan.
                    </p>
                    <div className="grid grid-cols-3 sm:grid-cols-4 gap-2">
                      {PREMIUM_GALLERY.map((image, index) => (
                        <figure key={`${image.color}-${index}`} className="overflow-hidden rounded-xl"
                          style={{ background: 'hsl(220 25% 8%)', border: '1px solid hsl(220 25% 22%)' }}>
                          <img src={image.url} alt={`Porta mascota Premium color ${image.color}`}
                            className="aspect-square w-full object-cover" />
                          <figcaption className="px-2 py-1.5 text-center text-xs text-white/75">
                            {image.color}
                          </figcaption>
                        </figure>
                      ))}
                    </div>
                    {imgs.length > 0 && (
                      <details className="mt-4 rounded-xl px-3 py-2"
                        style={{ background: 'hsl(220 25% 8%)', border: '1px solid hsl(220 25% 22%)' }}>
                        <summary className="cursor-pointer text-xs text-white/70">
                          Ver {imgs.length} fotos guardadas anteriormente; no se usan en la tienda
                        </summary>
                        <div className="mt-3 grid grid-cols-3 sm:grid-cols-4 gap-2">
                          {imgs.map(image => (
                            <figure key={image.id} className="overflow-hidden rounded-lg"
                              style={{ background: 'hsl(220 25% 12%)' }}>
                              <img src={image.url} alt="Foto Premium guardada anteriormente"
                                className="aspect-square w-full object-cover"
                                onError={event => { (event.target as HTMLImageElement).style.opacity = '0.2'; }} />
                              <figcaption className="px-2 py-1.5 text-center text-[10px] text-white/55">
                                {image.color || 'Sin color asignado'}
                              </figcaption>
                            </figure>
                          ))}
                        </div>
                      </details>
                    )}
                  </div>
                ) : imgs.length > 0 && (
                  <div className="grid grid-cols-3 sm:grid-cols-4 gap-2">
                    {imgs.map((img, idx) => (
                      <div key={img.id} className="relative group aspect-square rounded-xl overflow-hidden"
                        style={{ background: 'hsl(220 25% 8%)', border: '1px solid hsl(220 25% 22%)' }}>
                        <img src={img.url} alt="" className="w-full h-full object-cover"
                          onError={e => { (e.target as HTMLImageElement).style.opacity = '0.2'; }} />
                        {idx === 0 && (
                          <div className="absolute top-1.5 left-1.5 px-1.5 py-0.5 rounded text-[9px] font-bold text-white"
                            style={{ background: 'hsl(340 84% 50%)' }}>
                            Principal
                          </div>
                        )}
                        <select
                          value={img.color ?? ''}
                          onChange={async e => {
                            const nextColor = e.target.value || null;
                            try {
                              await api('PUT', `/images/${img.id}`, { color: nextColor });
                              setImages(current => current.map(item =>
                                item.id === img.id ? { ...item, color: nextColor } : item,
                              ));
                              toast.success('Color actualizado');
                            } catch {
                              toast.error('No se pudo actualizar el color');
                            }
                          }}
                          aria-label={`Color de la foto ${idx + 1}`}
                          className="absolute bottom-1 left-1 right-1 text-[9px] rounded px-1 py-1 text-white focus:outline-none"
                          style={{ background: 'rgba(0,0,0,0.72)' }}
                        >
                          <option value="">General</option>
                          {(PRODUCT_IMAGE_COLORS[pid] ?? DEFAULT_IMAGE_COLORS).map(option => (
                            <option key={option} value={option}>{option}</option>
                          ))}
                        </select>
                        <button
                          onClick={() => remove(img.id)}
                          disabled={removing[img.id]}
                          className="absolute top-1 right-1 z-10 w-7 h-7 rounded-full flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity"
                          style={{ background: 'rgba(0,0,0,0.6)' }}
                          aria-label={`Eliminar foto ${idx + 1}`}
                        >
                          {removing[img.id]
                            ? <RefreshCw className="w-5 h-5 text-white animate-spin" />
                            : <Trash2 className="w-5 h-5 text-red-400" />}
                        </button>
                      </div>
                    ))}
                  </div>
                )}
                {isCuratedPremium ? (
                  <p className="text-xs" style={{ color: 'rgba(255,255,255,0.42)' }}>
                    Estas once fotos y colores son la galería activa de Premium.
                  </p>
                ) : (
                  <ImageUploadButton
                    productId={pid}
                    colors={PRODUCT_IMAGE_COLORS[pid] ?? DEFAULT_IMAGE_COLORS}
                    onUploaded={load}
                  />
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

/* ─────────────── SPINNER ─────────────── */
function Spinner() {
  return (
    <div className="flex items-center justify-center py-12">
      <RefreshCw className="w-6 h-6 animate-spin" style={{ color: 'hsl(340 84% 60%)' }} />
    </div>
  );
}

/* ─────────────── TABS ─────────────── */
const TABS = [
  { id: 'products', label: 'Productos', icon: LayoutGrid },
  { id: 'stock',    label: 'Stock',     icon: Package },
  { id: 'prices',   label: 'Precios',   icon: DollarSign },
  { id: 'images',   label: 'Imágenes',  icon: ImageIcon },
] as const;
type TabId = typeof TABS[number]['id'];

/* ─────────────── DASHBOARD ─────────────── */
function Dashboard({ onLogout }: { onLogout: () => void }) {
  const [tab, setTab] = useState<TabId>('products');
  const [products, setProducts] = useState<Product[]>([]);
  const [loadingProducts, setLoadingProducts] = useState(true);

  const loadProducts = useCallback(async () => {
    setLoadingProducts(true);
    try { setProducts(await api('GET', '/products')); }
    catch { toast.error('No se pudo cargar los productos'); }
    finally { setLoadingProducts(false); }
  }, []);

  useEffect(() => { loadProducts(); }, [loadProducts]);

  const logout = async () => {
    await api('POST', '/logout').catch(() => {});
    onLogout();
  };

  return (
    <div className="min-h-screen" style={{ background: 'hsl(220 25% 7%)' }}>
      {/* Header */}
      <div className="sticky top-0 z-10 border-b"
        style={{ background: 'hsl(220 25% 10%)', borderColor: 'hsl(220 25% 16%)' }}>
        <div className="max-w-3xl mx-auto px-4 py-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl flex items-center justify-center"
              style={{ background: 'linear-gradient(135deg, hsl(340 84% 50%), hsl(280 75% 55%))' }}>
              <ShieldCheck className="w-5 h-5 text-white" />
            </div>
            <div>
              <h1 className="font-bold text-white text-sm leading-none">Panel Admin</h1>
              <p className="text-xs mt-0.5" style={{ color: 'rgba(255,255,255,0.4)' }}>Candy's Pet 🐾</p>
            </div>
          </div>
          <button onClick={logout}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-sm transition-colors hover:bg-white/10"
            style={{ color: 'rgba(255,255,255,0.5)' }}>
            <LogOut className="w-4 h-4" /> Salir
          </button>
        </div>

        {/* Tab bar — scrollable on mobile */}
        <div className="max-w-3xl mx-auto px-4 flex gap-1 pb-0 overflow-x-auto">
          {TABS.map(t => {
            const Icon = t.icon;
            const active = tab === t.id;
            return (
              <button key={t.id} onClick={() => setTab(t.id)}
                className="flex items-center gap-2 px-4 py-2.5 text-sm font-medium rounded-t-xl transition-all relative shrink-0"
                style={{
                  color: active ? 'white' : 'rgba(255,255,255,0.45)',
                  background: active ? 'hsl(220 25% 7%)' : 'transparent',
                }}>
                <Icon className="w-4 h-4" />
                {t.label}
                {active && (
                  <motion.div layoutId="tab-indicator"
                    className="absolute bottom-0 left-0 right-0 h-0.5 rounded-full"
                    style={{ background: 'hsl(340 84% 50%)' }} />
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* Content */}
      <div className="max-w-3xl mx-auto px-4 py-6">
        {loadingProducts && tab !== 'prices' ? (
          <Spinner />
        ) : (
          <AnimatePresence mode="wait">
            <motion.div key={tab}
              initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.18 }}>
              {tab === 'products' && <ProductsTab products={products} onRefresh={loadProducts} />}
              {tab === 'stock'    && <StockTab products={products} />}
              {tab === 'prices'   && <PricesTab products={products} />}
              {tab === 'images'   && <ImagesTab products={products} />}
            </motion.div>
          </AnimatePresence>
        )}
      </div>
    </div>
  );
}

/* ─────────────── PAGE ROOT ─────────────── */
export function AdminPage() {
  const [auth, setAuth] = useState<'loading' | 'yes' | 'no'>('loading');

  useEffect(() => {
    api('GET', '/me')
      .then(() => setAuth('yes'))
      .catch(() => setAuth('no'));
  }, []);

  if (auth === 'loading') {
    return (
      <div className="min-h-screen flex items-center justify-center" style={{ background: 'hsl(220 25% 7%)' }}>
        <RefreshCw className="w-8 h-8 animate-spin" style={{ color: 'hsl(340 84% 60%)' }} />
      </div>
    );
  }

  if (auth === 'no') return <LoginScreen onSuccess={() => setAuth('yes')} />;
  return <Dashboard onLogout={() => setAuth('no')} />;
}
