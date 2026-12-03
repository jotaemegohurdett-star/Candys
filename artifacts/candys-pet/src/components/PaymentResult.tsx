import React, { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { CheckCircle, XCircle, Clock, X } from 'lucide-react';
import { useCart } from '../context/CartContext';

type ResultType = 'success' | 'failure' | 'pending' | null;
const API_BASE = import.meta.env.BASE_URL.replace(/\/$/, '');

export function PaymentResult() {
  const [result, setResult] = useState<ResultType>(null);
  const [orderId, setOrderId] = useState<string | null>(null);
  const { clearCart } = useCart();

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const payment = params.get('payment');
    const order = params.get('order');
    if (!['success', 'failure', 'pending'].includes(payment ?? '') || !order) return;

    let active = true;
    setResult('pending');
    setOrderId(order);
    window.history.replaceState({}, '', window.location.pathname);

    const checkOrder = async (attempt = 0): Promise<void> => {
      try {
        const response = await fetch(`${API_BASE}/api/payment/order/${encodeURIComponent(order)}`);
        if (!response.ok) throw new Error(`Order status request failed: ${response.status}`);
        const data = (await response.json()) as { status?: string };
        if (!active) return;
        if (data.status === 'approved') {
          setResult('success');
          clearCart();
          return;
        }
        if (['rejected', 'cancelled', 'refunded', 'expired', 'preference_failed'].includes(data.status ?? '')) {
          setResult('failure');
          return;
        }
        setResult('pending');
      } catch {
        if (active) setResult('pending');
      }
      if (active && attempt < 20) window.setTimeout(() => void checkOrder(attempt + 1), 3000);
    };
    void checkOrder();
    return () => { active = false; };
  }, [clearCart]);

  const dismiss = () => setResult(null);

  const config = {
    success: {
      icon: <CheckCircle className="w-7 h-7" />,
      title: '¡Pago recibido! 🎉',
      message: 'Tu pedido está confirmado. Recibirás el detalle en tu correo y la dueña también recibirá el aviso.',
      bg: 'linear-gradient(135deg, hsl(142 72% 29%), hsl(142 72% 22%))',
      border: 'hsl(142 72% 40% / 0.4)',
      glow: 'hsl(142 72% 40% / 0.25)',
    },
    failure: {
      icon: <XCircle className="w-7 h-7" />,
      title: 'El pago no se completó',
      message: 'El pago no se completó o venció. Tu carrito sigue guardado; puedes revisar el stock e intentarlo otra vez.',
      bg: 'linear-gradient(135deg, hsl(0 72% 35%), hsl(0 72% 28%))',
      border: 'hsl(0 72% 50% / 0.4)',
      glow: 'hsl(0 72% 50% / 0.2)',
    },
    pending: {
      icon: <Clock className="w-7 h-7" />,
      title: 'Pago en proceso',
      message: 'Mercado Pago está procesando el pago. El pedido y su detalle llegarán por correo cuando se confirme.',
      bg: 'linear-gradient(135deg, hsl(38 92% 35%), hsl(38 92% 28%))',
      border: 'hsl(38 92% 55% / 0.4)',
      glow: 'hsl(38 92% 55% / 0.2)',
    },
  };

  return (
    <AnimatePresence>
      {result && (
        <motion.div
          initial={{ opacity: 0, y: -80, scale: 0.95 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: -60, scale: 0.95 }}
          transition={{ type: 'spring', stiffness: 300, damping: 28 }}
          className="fixed top-5 left-1/2 z-[200] w-[calc(100%-2rem)] max-w-lg"
          style={{ transform: 'translateX(-50%)' }}
        >
          <div
            className="relative flex items-start gap-4 px-5 py-4 rounded-2xl shadow-2xl text-white border"
            style={{
              background: config[result].bg,
              borderColor: config[result].border,
              boxShadow: `0 20px 60px ${config[result].glow}`,
            }}
          >
            {/* Icon */}
            <div className="shrink-0 mt-0.5">{config[result].icon}</div>

            {/* Text */}
            <div className="flex-1 min-w-0">
              <p className="font-bold text-base leading-snug">{config[result].title}</p>
              <p className="text-sm mt-1 opacity-85 leading-relaxed">{config[result].message}</p>
              {orderId && (
                <p className="text-[10px] mt-2 opacity-50 font-mono">
                  Orden: {orderId.slice(0, 8).toUpperCase()}
                </p>
              )}
            </div>

            {/* Dismiss */}
            <button
              onClick={dismiss}
              className="shrink-0 p-1 rounded-full hover:bg-white/15 transition-colors"
              aria-label="Cerrar"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
