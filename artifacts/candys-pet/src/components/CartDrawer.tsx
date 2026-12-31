import React, { useState, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { X, Minus, Plus, Trash2, ShoppingBag, CreditCard, Banknote, Users } from 'lucide-react';
import { toast } from 'sonner';
import { useCart } from '../context/CartContext';
import { WA_NUMBER } from '../lib/constants';
import {
  CHILE_REGIONS,
  FREE_SHIPPING_THRESHOLD,
  SHIPPING_PROVIDERS,
  SHIPPING_COVERAGE_LABELS,
  getEstimatedDeliveryBusinessDays,
  getShippingCoverage,
  getShippingCost,
  type DeliveryType,
  type ShippingProviderId,
} from '../lib/shipping';

const BASE = import.meta.env.BASE_URL.replace(/\/$/, '');

type PaymentMethod = 'mercadopago' | 'transfer' | 'presencial';

function getMercadoPagoCheckoutUrl(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  try {
    const url = new URL(value);
    const hostname = url.hostname.toLowerCase();
    const isMercadoPagoHost =
      hostname === 'mercadopago.cl' ||
      hostname.endsWith('.mercadopago.cl') ||
      hostname === 'mercadopago.com' ||
      hostname.endsWith('.mercadopago.com');
    return url.protocol === 'https:' && isMercadoPagoHost ? url.toString() : null;
  } catch {
    return null;
  }
}

function checkoutFieldLabel(path: string): string {
  const [section, index, field] = path.split('.');
  const labels: Record<string, string> = {
    name: 'nombre',
    email: 'correo',
    phone: 'teléfono',
    productId: 'producto',
    title: 'nombre del producto',
    quantity: 'cantidad',
    unit_price: 'precio',
    size: 'talla o formato',
    color: 'color',
    currency_id: 'moneda',
    method: 'tipo de entrega',
    provider: 'servicio de despacho',
    recipient: 'quién recibe',
    address: 'dirección',
    comuna: 'comuna',
    region: 'región',
    instructions: 'instrucciones',
  };
  const label = labels[field ?? section] ?? 'datos del pedido';
  return section === 'items' ? `producto ${Number(index) + 1} (${label})` : label;
}

const METHODS: { id: PaymentMethod; icon: React.ReactNode; label: string; sub: string }[] = [
  {
    id: 'mercadopago',
    icon: <CreditCard className="w-5 h-5" />,
    label: 'MercadoPago',
    sub: 'Tarjeta · Débito · Cuotas',
  },
  {
    id: 'transfer',
    icon: <Banknote className="w-5 h-5" />,
    label: 'Transferencia',
    sub: 'Reserva por WhatsApp',
  },
  {
    id: 'presencial',
    icon: <Users className="w-5 h-5" />,
    label: 'Presencial',
    sub: 'San Joaquín · Metro Pedrero L5',
  },
];

const METHOD_INFO: Record<PaymentMethod, string> = {
  mercadopago:
    'Serás redirigido a MercadoPago. Acepta tarjetas de crédito/débito, cuotas y billetera MP. 100% seguro.',
  transfer:
    'Irás a WhatsApp con el resumen del pedido. Te enviamos los datos bancarios para transferir y confirmamos tu reserva.',
  presencial:
    'Retiro en San Joaquín, a pasos del Metro Pedrero Línea 5. Pagas en efectivo o tarjeta al momento del retiro.',
};

export function CartDrawer() {
  const {
    items,
    removeFromCart,
    updateQuantity,
    updatePrices,
    totalPrice,
    isCartOpen,
    closeCart,
  } = useCart();

  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('mercadopago');
  const [loadingMp, setLoadingMp] = useState(false);
  const [checkoutError, setCheckoutError] = useState<string | null>(null);
  const [wantsShipping, setWantsShipping] = useState(false);
  const [shippingProvider, setShippingProvider] = useState<ShippingProviderId>('paket');
  const [customer, setCustomer] = useState({ name: '', email: '', phone: '' });
  const [delivery, setDelivery] = useState({
    recipient: '',
    address: '',
    comuna: '',
    region: '',
    deliveryType: '' as DeliveryType | '',
    instructions: '',
  });

  // Retiro presencial nunca paga despacho
  const shippingRequested = wantsShipping && paymentMethod !== 'presencial';
  const shippingCost = shippingRequested
    ? getShippingCost(delivery.region, delivery.deliveryType, totalPrice)
    : 0;
  const shippingCoverage = delivery.region ? getShippingCoverage(delivery.region) : null;
  const estimatedDeliveryDays = shippingRequested
    ? getEstimatedDeliveryBusinessDays(delivery.region)
    : null;
  const needsShippingSelection = shippingRequested && (!delivery.region || !delivery.deliveryType);
  const freeShipping = shippingRequested && shippingCost === 0;
  const grandTotal = totalPrice + (shippingCost ?? 0);

  const handleSetPaymentMethod = (m: PaymentMethod) => {
    setPaymentMethod(m);
    setCheckoutError(null);
    if (m === 'presencial') setWantsShipping(false);
  };

  const buildWaLink = useCallback(
    (method: PaymentMethod) => {
      if (items.length === 0)
        return `https://wa.me/${WA_NUMBER}?text=${encodeURIComponent('Hola! Me gustaría hacer una consulta.')}`;

      let message = `Hola Candy's Pet! 🐾 Me gustaría reservar:\n\n`;
      for (const item of items) {
        message += `- ${item.quantity}x ${item.name}`;
        if (item.size) message += ` (Talla: ${item.size})`;
        if (item.color) message += ` (Color: ${item.color})`;
        message += ` — $${(item.price * item.quantity).toLocaleString('es-CL')}\n`;
      }
      if (shippingRequested) {
        const provider = SHIPPING_PROVIDERS.find((option) => option.id === shippingProvider);
        message += freeShipping
          ? `- Despacho con ${provider?.name ?? 'transportista seleccionado'} — GRATIS (compra sobre $49.900)\n`
          : `- Despacho ${delivery.deliveryType === 'branch' ? 'a sucursal' : 'a domicilio'} con ${provider?.name ?? 'transportista seleccionado'} — $${(shippingCost ?? 0).toLocaleString('es-CL')}\n`;
        if (delivery.address) message += `Sucursal/dirección: ${delivery.address}\n`;
        if (delivery.comuna) message += `Comuna: ${delivery.comuna}\n`;
        if (delivery.region) message += `Región: ${delivery.region}\n`;
        if (estimatedDeliveryDays !== null) {
          message += `Plazo estimado: hasta ${estimatedDeliveryDays} días hábiles desde la confirmación del pago.\n`;
        }
        if (shippingProvider === 'paket') {
          message += 'Paket realiza repartos de lunes a jueves.\n';
        }
      }
      message += `\nTotal: $${grandTotal.toLocaleString('es-CL')}\n`;

      if (method === 'transfer') {
        message += `\n💸 Método de pago: Transferencia bancaria\nQuedo atento/a para recibir los datos y coordinar. ✨`;
      } else if (method === 'presencial') {
        message += `\n🤝 Método de pago: Retiro presencial en San Joaquín (Metro Pedrero L5)\nQuedo atento/a para coordinar el retiro. ✨`;
      } else {
        message += `\n💳 Método de pago: MercadoPago\nQuedo atento/a para coordinar. ✨`;
      }

      return `https://wa.me/${WA_NUMBER}?text=${encodeURIComponent(message)}`;
    },
    [items, grandTotal, freeShipping, shippingRequested, shippingProvider, shippingCost, delivery, estimatedDeliveryDays],
  );

  const handleMpCheckout = useCallback(async () => {
    setCheckoutError(null);
    if (customer.name.trim().length < 2 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(customer.email.trim()) || customer.phone.replace(/\D/g, '').length < 8) {
      toast.error('Completa nombre, correo y teléfono antes de pagar.');
      return;
    }
    if (shippingRequested && (!delivery.address.trim() || !delivery.comuna.trim() || !delivery.region.trim())) {
      toast.error('Completa dirección, comuna y región para el despacho.');
      return;
    }
    if (shippingRequested && !delivery.deliveryType) {
      toast.error('Selecciona despacho a domicilio o sucursal.');
      return;
    }
    setLoadingMp(true);
    try {
      const res = await fetch(`${BASE}/api/payment/preference`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          items: [
            ...items.map((item) => ({
              productId: String(item.productId ?? '').trim(),
              title: [item.name, item.size && `Talla ${item.size.trim()}`, item.color?.trim()].filter(Boolean).join(' · ').trim(),
              quantity: Number(item.quantity),
              unit_price: Number(item.price),
              currency_id: 'CLP',
              size: item.size?.trim().toUpperCase() ?? 'M',
              color: item.color?.trim() || undefined,
            })),
            ...(shippingRequested ? [{
              productId: 'shipping',
              title: `Despacho ${delivery.deliveryType === 'branch' ? 'a sucursal' : 'a domicilio'}`,
              quantity: 1,
              unit_price: shippingCost ?? 0,
              currency_id: 'CLP',
            }] : []),
          ],
          customer: {
            name: customer.name.trim(),
            email: customer.email.trim().toLowerCase(),
            phone: customer.phone.trim(),
          },
          fulfillment: {
            method: shippingRequested ? 'shipping' : 'pickup',
            provider: shippingRequested ? SHIPPING_PROVIDERS.find((option) => option.id === shippingProvider)?.name : undefined,
            deliveryType: shippingRequested ? delivery.deliveryType : undefined,
            recipient: shippingRequested ? delivery.recipient.trim() || customer.name.trim() : undefined,
            address: shippingRequested ? delivery.address.trim() : undefined,
            comuna: shippingRequested ? delivery.comuna.trim() : undefined,
            region: shippingRequested ? delivery.region.trim() : undefined,
            instructions: shippingRequested ? delivery.instructions.trim() : undefined,
          },
        }),
      });

      const data = await res.json().catch(() => ({})) as {
        error?: string;
        message?: string;
        init_point?: unknown;
        items?: { productId: string; size?: string; unit_price: number }[];
        invalidFields?: string[];
      };

      if (!res.ok) {
        if (data.error === 'MP_NOT_CONFIGURED') {
          const message = 'Mercado Pago no está activado. Tu carrito sigue guardado; intenta más tarde o coordina por WhatsApp.';
          setCheckoutError(message);
          toast.error(message);
          return;
        }
        if (data.error === 'OUT_OF_STOCK') {
          toast.error(`Sin stock: ${data.message}`, { duration: 6000 });
          return;
        }
        if (data.error === 'PRICE_CHANGED') {
          if (Array.isArray(data.items)) updatePrices(data.items);
          toast.info(data.message, { duration: 6000 });
          return;
        }
        if (res.status === 400) {
          const invalidFields = Array.isArray(data.invalidFields)
            ? data.invalidFields.filter((field): field is string => typeof field === 'string').map(checkoutFieldLabel)
            : [];
          const fieldHint = invalidFields.length
            ? ` Revisa: ${[...new Set(invalidFields)].join(', ')}.`
            : '';
          const message = `${data.message ?? 'Revisa los datos del pedido antes de pagar.'}${fieldHint}`;
          setCheckoutError(message);
          toast.error(message);
          return;
        }
        throw new Error(data.message ?? `No se pudo crear el enlace de pago (HTTP ${res.status}). Tu carrito sigue guardado.`);
      }

      const checkoutUrl = getMercadoPagoCheckoutUrl(data.init_point);
      if (!checkoutUrl) {
        throw new Error('Mercado Pago no devolvió un enlace de pago válido. No se inició el pago.');
      }
      window.location.assign(checkoutUrl);
    } catch (err) {
      console.error('MP checkout error:', err);
      const message = err instanceof Error
        ? err.message
        : 'No se pudo iniciar el pago. Tu carrito sigue guardado; vuelve a intentarlo.';
      setCheckoutError(message);
      toast.error(message);
    } finally {
      setLoadingMp(false);
    }
  }, [items, updatePrices, shippingRequested, shippingCost, shippingProvider, customer, delivery]);

  return (
    <>
      <AnimatePresence>
        {isCartOpen && (
          <>
            {/* Backdrop */}
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={closeCart}
              className="fixed inset-0 bg-black/40 backdrop-blur-sm z-[100]"
            />

            {/* Drawer */}
            <motion.div
              initial={{ x: '100%' }}
              animate={{ x: 0 }}
              exit={{ x: '100%' }}
              transition={{ type: 'spring', damping: 25, stiffness: 200 }}
              className="fixed top-0 right-0 h-[100dvh] w-full sm:w-[420px] bg-background z-[101] shadow-2xl flex flex-col border-l border-border"
            >
              {/* Header */}
              <div className="shrink-0 p-6 flex items-center justify-between border-b border-border bg-white">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-full bg-primary/10 text-primary flex items-center justify-center">
                    <ShoppingBag className="w-5 h-5" />
                  </div>
                  <h2 className="text-xl font-heading font-bold">Tu Carrito</h2>
                </div>
                <button
                  onClick={closeCart}
                  className="p-2 rounded-full hover:bg-muted text-muted-foreground transition-colors"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {/* Scroll the cart and all checkout controls together on short mobile screens. */}
              <div
                className="flex-1 min-h-0 overflow-y-auto overscroll-contain"
                style={{ WebkitOverflowScrolling: 'touch', paddingBottom: 'calc(env(safe-area-inset-bottom) + 1rem)' }}
              >
                <div className="p-5 bg-muted/30 space-y-3">
                {items.length === 0 ? (
                  <div className="h-full flex flex-col items-center justify-center text-center opacity-70">
                    <ShoppingBag className="w-16 h-16 text-muted-foreground mb-4 opacity-50" />
                    <p className="text-lg font-medium text-foreground mb-2">Tu carrito está vacío</p>
                    <p className="text-sm text-muted-foreground">
                      ¡Agrega algunos slings increíbles para tu mascota!
                    </p>
                    <button
                      onClick={() => {
                        closeCart();
                        document.querySelector('#products')?.scrollIntoView({ behavior: 'smooth' });
                      }}
                      className="mt-6 px-6 py-2 bg-primary/10 text-primary rounded-full font-medium hover:bg-primary/20 transition-colors"
                    >
                      Ir al catálogo
                    </button>
                  </div>
                ) : (
                  items.map((item) => (
                    <div
                      key={item.id}
                      className="bg-white p-4 rounded-2xl flex gap-4 border border-border/50 shadow-sm"
                    >
                      {item.image && (
                        <div className="w-20 h-20 rounded-xl overflow-hidden bg-muted shrink-0">
                          <img
                            src={item.image}
                            alt={item.name}
                            className="w-full h-full object-cover"
                            loading="lazy"
                          />
                        </div>
                      )}
                      <div className="flex-1 flex flex-col justify-center">
                        <div className="flex justify-between items-start gap-2 mb-1">
                          <h4 className="font-bold text-sm leading-tight text-foreground">{item.name}</h4>
                          <button
                            onClick={() => removeFromCart(item.id)}
                            className="text-muted-foreground hover:text-destructive transition-colors p-1"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>

                        <div className="text-xs text-muted-foreground mb-2 flex gap-2">
                          {item.size && <span>Talla: {item.size}</span>}
                          {item.size && item.color && <span>·</span>}
                          {item.color && <span>{item.color}</span>}
                        </div>

                        <div className="flex items-center justify-between mt-auto">
                          <div className="flex items-center gap-3 bg-muted/50 rounded-full px-2 py-1 border border-border/50">
                            <button
                              onClick={() => updateQuantity(item.id, item.quantity - 1)}
                              className="w-6 h-6 rounded-full bg-white flex items-center justify-center hover:text-primary shadow-sm"
                            >
                              <Minus className="w-3 h-3" />
                            </button>
                            <span className="text-sm font-medium w-4 text-center">{item.quantity}</span>
                            <button
                              onClick={() => updateQuantity(item.id, item.quantity + 1)}
                              className="w-6 h-6 rounded-full bg-white flex items-center justify-center hover:text-primary shadow-sm"
                            >
                              <Plus className="w-3 h-3" />
                            </button>
                          </div>
                          <span className="font-bold text-primary text-sm">
                            ${(item.price * item.quantity).toLocaleString('es-CL')}
                          </span>
                        </div>
                      </div>
                    </div>
                  ))
                )}
                </div>

                {/* Checkout panel */}
                {items.length > 0 && (
                  <div className="p-5 bg-white border-t border-border shadow-[0_-10px_20px_rgba(0,0,0,0.03)] space-y-4">
                  {(paymentMethod === 'mercadopago' || wantsShipping) && (
                    <div className="rounded-xl border border-border/60 bg-muted/20 p-3">
                      {paymentMethod === 'mercadopago' && (
                        <>
                          <p className="mb-2 text-xs font-bold uppercase tracking-wider text-muted-foreground">Datos del comprador</p>
                          <div className="grid gap-2">
                            <input aria-label="Nombre completo" autoComplete="name" maxLength={120} value={customer.name} onChange={e => setCustomer(v => ({ ...v, name: e.target.value }))} placeholder="Nombre completo" className="rounded-lg border border-border bg-white px-3 py-2 text-sm" />
                            <input aria-label="Correo electrónico" type="email" autoComplete="email" maxLength={254} value={customer.email} onChange={e => setCustomer(v => ({ ...v, email: e.target.value }))} placeholder="Correo electrónico" className="rounded-lg border border-border bg-white px-3 py-2 text-sm" />
                            <input aria-label="Teléfono" type="tel" autoComplete="tel" maxLength={30} value={customer.phone} onChange={e => setCustomer(v => ({ ...v, phone: e.target.value }))} placeholder="Teléfono" className="rounded-lg border border-border bg-white px-3 py-2 text-sm" />
                          </div>
                        </>
                      )}
                      {wantsShipping && (
                        <>
                          <p className="mb-2 mt-3 text-xs font-bold uppercase tracking-wider text-muted-foreground">Datos de despacho</p>
                          <div className="grid gap-2">
                            <input aria-label="Nombre de quien recibe" autoComplete="shipping name" maxLength={120} value={delivery.recipient} onChange={e => setDelivery(v => ({ ...v, recipient: e.target.value }))} placeholder="Quién recibe (si es otra persona)" className="rounded-lg border border-border bg-white px-3 py-2 text-sm" />
                            <div className="grid grid-cols-2 gap-2">
                              <input aria-label="Comuna" autoComplete="shipping address-level2" maxLength={120} value={delivery.comuna} onChange={e => setDelivery(v => ({ ...v, comuna: e.target.value }))} placeholder="Comuna" className="min-w-0 rounded-lg border border-border bg-white px-3 py-2 text-sm" />
                              <select
                                aria-label="Región"
                                autoComplete="shipping address-level1"
                                value={delivery.region}
                                onChange={e => {
                                  setDelivery(v => ({ ...v, region: e.target.value }));
                                  setCheckoutError(null);
                                }}
                                className="min-w-0 rounded-lg border border-border bg-white px-3 py-2 text-sm"
                              >
                                <option value="">Selecciona región</option>
                                {CHILE_REGIONS.map(region => <option key={region} value={region}>{region}</option>)}
                              </select>
                            </div>
                            <div className="grid grid-cols-2 gap-2">
                              {([
                                { value: 'home', label: 'A domicilio' },
                                { value: 'branch', label: 'A sucursal' },
                              ] as const).map(option => (
                                <button
                                  key={option.value}
                                  type="button"
                                  onClick={() => setDelivery(v => ({ ...v, deliveryType: option.value }))}
                                  aria-pressed={delivery.deliveryType === option.value}
                                  className={`rounded-lg border px-3 py-2 text-sm font-semibold transition ${
                                    delivery.deliveryType === option.value
                                      ? 'border-primary bg-primary/5 text-primary'
                                      : 'border-border bg-white hover:border-primary/40'
                                  }`}
                                >
                                  {option.label}
                                </button>
                              ))}
                            </div>
                            {shippingCoverage && (
                              <p className="text-[11px] text-muted-foreground">
                                Cobertura: {SHIPPING_COVERAGE_LABELS[shippingCoverage]}
                              </p>
                            )}
                            {estimatedDeliveryDays !== null && (
                              <p className="text-[11px] text-muted-foreground">
                                Entrega estimada: hasta {estimatedDeliveryDays} días hábiles desde la confirmación del pago.
                              </p>
                            )}
                            {delivery.deliveryType && (
                              <input
                                aria-label={delivery.deliveryType === 'branch' ? 'Sucursal de despacho' : 'Dirección de despacho'}
                                autoComplete={delivery.deliveryType === 'home' ? 'shipping street-address' : 'off'}
                                maxLength={240}
                                value={delivery.address}
                                onChange={e => setDelivery(v => ({ ...v, address: e.target.value }))}
                                placeholder={delivery.deliveryType === 'branch' ? 'Nombre o dirección de la sucursal' : 'Calle y número'}
                                className="rounded-lg border border-border bg-white px-3 py-2 text-sm"
                              />
                            )}
                            <input aria-label="Instrucciones de despacho" maxLength={500} value={delivery.instructions} onChange={e => setDelivery(v => ({ ...v, instructions: e.target.value }))} placeholder="Referencia o instrucciones (opcional)" className="rounded-lg border border-border bg-white px-3 py-2 text-sm" />
                          </div>
                        </>
                      )}
                      {paymentMethod === 'mercadopago' && (
                        <p className="mt-2 text-[10px] leading-relaxed text-muted-foreground">La información se usará para gestionar tu compra y entrega. Los datos de tarjeta se ingresan directamente en Mercado Pago.</p>
                      )}
                    </div>
                  )}
                  {/* Shipping toggle */}
                  {paymentMethod !== 'presencial' ? (
                    <button
                      onClick={() => setWantsShipping(v => !v)}
                      className={`w-full flex items-center justify-between px-4 py-3 rounded-xl border-2 transition-all text-sm ${
                        wantsShipping
                          ? 'border-primary bg-primary/5 text-primary'
                          : 'border-border bg-muted/30 text-foreground'
                      }`}
                    >
                      <span className="flex items-center gap-2 font-semibold">
                        🚚 Agregar despacho
                        <span className="text-xs font-normal text-muted-foreground">Tarifa según región y tipo de entrega</span>
                      </span>
                      <span className="flex items-center gap-2">
                        <span className="font-bold">
                          {!delivery.region || !delivery.deliveryType
                            ? delivery.region ? 'Elige domicilio o sucursal' : 'Según región'
                            : freeShipping
                              ? 'Gratis'
                              : `+$${shippingCost?.toLocaleString('es-CL')}`}
                        </span>
                        <span
                          className={`w-5 h-5 rounded-full border-2 flex items-center justify-center transition-colors ${
                            wantsShipping ? 'bg-primary border-primary' : 'border-border'
                          }`}
                        >
                          {wantsShipping && (
                            <svg className="w-3 h-3 text-white" viewBox="0 0 12 12" fill="none">
                              <path d="M2 6l3 3 5-5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"/>
                            </svg>
                          )}
                        </span>
                      </span>
                    </button>
                  ) : (
                    <div className="rounded-xl border border-border/60 bg-muted/30 px-4 py-3 text-xs text-muted-foreground">
                      📍 <span className="font-semibold text-foreground">Retiro</span> San Joaquín · a pasos Metro Pedrero Línea 5
                    </div>
                  )}

                  {needsShippingSelection && (
                    <p className="rounded-xl border border-border/60 bg-muted/30 p-3 text-xs text-muted-foreground">
                      Selecciona tu región y si prefieres domicilio o sucursal para ver la tarifa.
                    </p>
                  )}

                  {wantsShipping && (
                    <div className="rounded-xl border border-border/60 bg-muted/20 p-3">
                      <p className="mb-2 text-xs font-bold uppercase tracking-wider text-muted-foreground">
                        Elige tu servicio de despacho
                      </p>
                      <div className="grid grid-cols-2 gap-2">
                        {SHIPPING_PROVIDERS.map((provider) => (
                          <button
                            key={provider.id}
                            type="button"
                            onClick={() => setShippingProvider(provider.id)}
                            className={`flex min-h-[76px] flex-col items-center justify-center gap-1 rounded-lg border bg-white px-1.5 py-2 transition ${
                              shippingProvider === provider.id
                                ? 'border-primary ring-2 ring-primary/15'
                                : 'border-border hover:border-primary/40'
                            }`}
                            aria-label={`Elegir ${provider.name}`}
                          >
                            <img
                              src={provider.logo}
                              alt={provider.name}
                              className={`${provider.logoClassName} ${provider.id === 'paket' ? '' : 'w-auto object-contain'}`}
                            />
                            <span className="text-[9px] font-semibold text-foreground">{provider.name}</span>
                            <span className="text-center text-[8px] leading-tight text-muted-foreground">
                              Tarifa según región y entrega
                            </span>
                          </button>
                        ))}
                      </div>
                      <p className="mt-2 text-[11px] leading-relaxed text-muted-foreground">
                        El despacho gratis sobre $49.900 aplica en las regiones habilitadas, excepto Metropolitana y VI.
                      </p>
                      {shippingProvider === 'paket' && (
                        <p className="mt-2 rounded-lg bg-primary/5 px-3 py-2 text-[11px] leading-relaxed text-foreground/75">
                          Paket realiza repartos de lunes a jueves.
                        </p>
                      )}
                    </div>
                  )}

                  {/* Total */}
                  <div className="space-y-1">
                    <div className="flex items-center justify-between text-xs text-muted-foreground">
                      <span>Productos</span>
                      <span>${totalPrice.toLocaleString('es-CL')}</span>
                    </div>
                    {shippingRequested && (
                      <div className="flex items-center justify-between text-xs text-muted-foreground">
                        <span>Despacho</span>
                        <span>
                           {!delivery.region || !delivery.deliveryType
                             ? 'Selecciona región y entrega'
                             : freeShipping
                               ? 'Gratis'
                               : `+$${shippingCost?.toLocaleString('es-CL')}`}
                        </span>
                      </div>
                    )}
                    <div className="flex items-center justify-between pt-1 border-t border-border/50">
                       <span className="text-muted-foreground text-sm">{needsShippingSelection ? 'Subtotal' : 'Total'}</span>
                      <span className="text-2xl font-bold font-heading">
                        ${grandTotal.toLocaleString('es-CL')}
                      </span>
                    </div>
                  </div>

                  {/* Payment selector */}
                   {!needsShippingSelection && <div>
                    <p className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground mb-2">
                      Método de pago
                    </p>
                    <div className="grid grid-cols-3 gap-2">
                      {METHODS.map((m) => (
                        <button
                          key={m.id}
                          type="button"
                          onClick={() => handleSetPaymentMethod(m.id)}
                          aria-pressed={paymentMethod === m.id}
                          className={`flex flex-col items-center gap-1.5 p-3 rounded-2xl border-2 transition-all text-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary ${
                            paymentMethod === m.id
                              ? 'border-primary bg-primary/5 text-primary'
                              : 'border-border hover:border-primary/40 text-muted-foreground'
                          }`}
                        >
                          {m.icon}
                          <span className="text-[11px] font-bold leading-tight">{m.label}</span>
                          <span className="text-[9px] leading-tight opacity-70 hidden sm:block">{m.sub}</span>
                        </button>
                      ))}
                    </div>
                  </div>}

                  {/* Method description */}
                   {!needsShippingSelection && <div className="text-xs text-muted-foreground bg-muted/40 rounded-xl px-4 py-3 leading-relaxed">
                    {METHOD_INFO[paymentMethod]}
                  </div>}

                  {/* CTA */}
                   {checkoutError && !needsShippingSelection && (
                    <div role="alert" className="rounded-lg bg-destructive/10 px-3 py-2 text-sm text-destructive">
                      <p>{checkoutError}</p>
                      <a
                        href={buildWaLink('mercadopago')}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="mt-2 inline-flex min-h-10 items-center font-semibold underline underline-offset-2"
                      >
                        Coordinar por WhatsApp
                      </a>
                    </div>
                  )}
                   {needsShippingSelection ? (
                    <button
                      type="button"
                      disabled
                      className="w-full rounded-full bg-muted px-4 py-4 text-sm font-semibold text-muted-foreground"
                    >
                       Selecciona región y tipo de entrega
                     </button>
                  ) : paymentMethod === 'mercadopago' ? (
                    <button
                      onClick={handleMpCheckout}
                      disabled={loadingMp}
                      className="w-full py-4 rounded-full font-bold text-base text-white transition-all flex items-center justify-center gap-2 active:scale-[0.98] disabled:opacity-60 disabled:cursor-not-allowed"
                      style={{
                        background: loadingMp ? '#aaa' : '#009ee3',
                        boxShadow: loadingMp ? 'none' : '0 8px 24px #009ee340',
                      }}
                    >
                      {loadingMp ? (
                        <span className="flex items-center gap-2">
                          <svg className="animate-spin w-4 h-4" viewBox="0 0 24 24" fill="none">
                            <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                            <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v4a4 4 0 00-4 4H4z" />
                          </svg>
                          Procesando…
                        </span>
                      ) : (
                        <>
                          <CreditCard className="w-5 h-5" />
                          Pagar con MercadoPago
                        </>
                      )}
                    </button>
                  ) : (
                    <a
                      href={buildWaLink(paymentMethod)}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={closeCart}
                      className="w-full py-4 bg-primary text-primary-foreground rounded-full font-bold text-base transition-all flex items-center justify-center gap-2 shadow-lg shadow-primary/20 active:scale-[0.98]"
                    >
                      {paymentMethod === 'transfer' ? (
                        <><Banknote className="w-5 h-5" /> Reservar · Coordinar transferencia</>
                      ) : (
                        <><Users className="w-5 h-5" /> Reservar · Coordinar retiro</>
                      )}
                    </a>
                  )}
                  </div>
                )}
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>
    </>
  );
}
