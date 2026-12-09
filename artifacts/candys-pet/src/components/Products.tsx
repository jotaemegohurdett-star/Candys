import React, { useState, useRef, useEffect, useMemo } from 'react';
import { motion } from 'framer-motion';
import { ShoppingBag, Check, Star, AlertTriangle, ChevronLeft, ChevronRight } from 'lucide-react';
import { toast } from 'sonner';
import { useCart } from '../context/CartContext';
import { useStock } from '../hooks/useStock';
import { useCatalog } from '../hooks/useCatalog';
import { waLink, scrollToId } from '../lib/constants';
import { WhatsAppIcon } from './WhatsAppIcon';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
  DialogDescription,
} from './ui/dialog';
import bestSellerImg from '@assets/porta-mascota-bomber-mas-vendido.jpg';
import p2Img from '@assets/Screenshot_20260722-005735_Instagram~2_1784698640108.jpg';
import p4Img from '@assets/Screenshot_20260722-051201_WhatsApp~2_1784713749256.jpg';
import simpleCrudoImg from '../assets/porta-mascota-simple-crudo.jpg';
import { PREMIUM_GALLERY } from '../lib/premium-gallery';
import { inferCatalogImageColor } from '../lib/catalog-image-color';

/** Fallback local images used when no image is uploaded via admin panel */
const LOCAL_IMAGES: Record<string, string> = {
  p12: bestSellerImg,
  p2: p2Img,
  p4: p4Img,
};

// Keep the chocolate lifestyle photo out of the simple Bomber gallery.
// The black lifestyle photo is the preferred real product photo and stays visible.
const HIDDEN_BOMBER_SIMPLE_IMAGE_IDS = [
  '6e44b15a-76f7-4b37-af31-ac8ca8906901', // Chocolate carrier
];

const BOMBER_SIMPLE_PHOTOS: Array<{ color: string; imageId: string | null; fallbackFilename?: string }> = [
  {
    color: 'Rosado',
    imageId: 'fd171ece-681c-4f8c-abe2-7419fdca48a6',
    fallbackFilename: 'bomber-simple-rosado.jpg',
  },
  {
    color: 'Negro',
    imageId: 'f7557374-94ea-4a45-b3e2-9cd00b446e66',
  },
  {
    color: 'Crudo',
    imageId: null,
  },
  {
    color: 'Chocolate',
    imageId: '22ca97d1-2dba-4ff3-8f7b-2c6de0df0c7e',
  },
];

const BOMBER_SIMPLE_FOCUS: Record<string, string> = {
  Rosado: 'center 58%',
  Negro: 'center 58%',
  Crudo: 'center 56%',
  Chocolate: 'center 58%',
};

const BOMBER_SIMPLE_STAGE: Record<string, string> = {
  Rosado: 'radial-gradient(ellipse at 50% 45%, #fff8fa 0%, #f4e7eb 70%, #e7d8dd 100%)',
  Negro: 'radial-gradient(ellipse at 50% 45%, #ffffff 0%, #f1f2f4 70%, #e0e3e8 100%)',
  Crudo: 'radial-gradient(ellipse at 50% 45%, #fffefa 0%, #f4f0e6 70%, #e7dfd0 100%)',
  Chocolate: 'radial-gradient(ellipse at 50% 45%, #fffaf4 0%, #f1e5d8 70%, #ded0c1 100%)',
};

const SOFIA_SIMPLE_PHOTOS = [
  { color: 'Mostaza', filename: 'sofia-simple-mostaza-01.jpg' },
  { color: 'Verde botella', filename: 'sofia-simple-verde-01.jpg' },
  { color: 'Celeste cielo', filename: 'sofia-simple-celeste-01.jpg' },
  { color: 'Beige', filename: 'sofia-simple-beige-01.jpg' },
  { color: 'Turquesa', filename: 'sofia-simple-turquesa-01.jpg' },
  { color: 'Lila', filename: 'sofia-simple-lila-01.jpg' },
  { color: 'Fucsia', filename: 'sofia-simple-fucsia-01.jpg' },
] as const;

const normalizeGalleryColor = (color: string | null | undefined) =>
  (color ?? '')
    .trim()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLocaleLowerCase('es-CL');

// p6 is the old duplicate of the current all-season Bomber product (p12).
// p1 was the removed classic model and remains blocked defensively in case an
// older API response or cached database row is ever returned.
const HIDDEN_PRODUCT_IDS = new Set([
  'p1', 'p2', 'p6', 'p9', 'p21', 'p22', 'p23', 'p24', 'p35',
  'p7', 'p17', 'p27', 'p29', 'p30', 'p31', 'p32', 'p33', 'p34',
]);

const SIZE_INFO: Record<string, string> = {
  M: 'Desde 2 meses · hasta 4 kg',
  L: 'Hasta 10 kg · caben 2 perritos 🐾🐾',
};

const SIZE_TUBULAR: Record<string, string> = {
  M: 'Tubular de 1,10 m',
  L: 'Tubular de 1,25 m',
};

/** Rich presentation data for the original products. Dynamic products get generic defaults. */
const KNOWN_PRODUCTS = [
  {
    id: 'p12',
    name: 'Porta mascota Bomber simple',
    badge: 'Más vendido',
    badgeStyle: { background: 'linear-gradient(135deg, hsl(340 84% 50%), hsl(340 84% 40%))' },
    description:
      'Tela Bomber semi elasticada, liviana y suave para todas las temporadas. Incluye cinta interior de seguridad y mosquetón para anclar al arnés.',
    image: bestSellerImg,
    imgPosition: 'center 20%',
    colors: ['Rosado', 'Negro', 'Crudo', 'Chocolate'],
    colorSwatches: ['#D84B86', '#111111', '#E5D4B4', '#5D3828'],
    features: [
      'Tela liviana semi elastizada y suave',
      'Para todas las temporadas',
      'Cinta de seguridad interior',
      'Mosquetón para anclar al arnés',
      'Paseos cotidianos: útil en lugares con mucha gente, transporte público o cuando tu mascota se cansa de caminar',
      'Talla M: desde 2 meses hasta 4 kg',
      'Talla L: hasta 10 kg — caben 2 perritos',
    ],
  },
  {
    id: 'p25',
    name: 'Porta mascota Sofía simple',
    badge: 'Doble cara',
    badgeStyle: { background: 'linear-gradient(135deg, hsl(186 82% 42%), hsl(186 82% 32%))' },
    description: 'Tela Sofía liviana y semi elasticada, con cinta interior de seguridad y mosquetón para anclar al arnés.',
    image: '',
    imgPosition: 'center',
    colors: ['Mostaza', 'Verde botella', 'Celeste cielo', 'Beige', 'Turquesa', 'Lila', 'Fucsia'],
    colorSwatches: ['#C99A24', '#204D3A', '#8ECBE5', '#DCCBB0', '#2DB6B0', '#B9A0D6', '#D72B88'],
    features: [
      'Tela Sofía liviana y semi elasticada',
      'Cinta de seguridad interior y mosquetón',
      'Talla M: hasta 4 kg',
      'Talla L: hasta 10 kg',
    ],
  },
  {
    id: 'p26',
    name: 'Porta mascota Premium — 3 medidas de seguridad',
    badge: 'Máxima seguridad',
    badgeStyle: { background: 'linear-gradient(135deg, hsl(38 92% 48%), hsl(25 76% 38%))' },
    description: 'Incluye cinta de seguridad interior con mosquetón, broches laterales y cinta inferior tipo banano.',
    image: '',
    imgPosition: 'center 35%',
    colors: ['Celeste cielo', 'Lila', 'Mostaza', 'Fucsia', 'Verde botella', 'Beige', 'Negro', 'Chocolate', 'Crudo', 'Gris', 'Turquesa'],
    colorSwatches: ['#8ECBE5', '#B9A0D6', '#C99A24', '#D72B88', '#204D3A', '#DCCBB0', '#111111', '#5D3828', '#E5D4B4', '#85898F', '#2DB6B0'],
    features: [
      'Cinta interior con mosquetón',
      'Broches laterales en el cuello',
      'Cinta inferior tipo banano',
      'Tres medidas de seguridad',
    ],
  },
  {
    id: 'p2',
    name: 'Porta Mascota Tela Bomber Color Café',
    badge: 'Todas las temporadas',
    badgeStyle: { background: 'linear-gradient(135deg, hsl(25 60% 38%), hsl(25 60% 28%))' },
    description:
      'Tela liviana semi elastizada, suave, repelente a lloviznas, para todas las temporadas. Forrada por dentro en algodón transpirable.',
    image: p2Img,
    imgPosition: 'center 20%',
    colors: ['Azul Marino', 'Gris Marengo', 'Negro', 'Azul Celeste', 'Café'],
    colorSwatches: ['#1B2A4A', '#4A4A4A', '#111111', '#6BBFDF', '#7B5C3E'],
    features: [
      'Tela liviana semi elastizada y suave',
      'Repelente a lloviznas',
      'Para todas las temporadas',
      'Forro interior algodón transpirable',
      'Correa ajustable acolchada',
      'Paseos cotidianos: útil en lugares con mucha gente, transporte público o cuando tu mascota se cansa de caminar',
      'Talla M: desde 2 meses hasta 4 kg',
      'Talla L: hasta 10 kg — caben 2 perritos',
    ],
  },
  {
    id: 'p4',
    name: 'Porta Mascota Unisex',
    badge: 'Para todos',
    badgeStyle: { background: 'linear-gradient(135deg, hsl(186 96% 38%), hsl(186 96% 30%))' },
    description:
      'Diseño unisex, ideal para hombres y mujeres. Cómodo, transpirable y resistente. ¡En talla L transportas dos perritos pequeños al mismo tiempo! Muy usado con perritos senior.',
    image: p4Img,
    imgPosition: 'center 25%',
    colors: ['Negro', 'Gris', 'Marino', 'Café'],
    colorSwatches: ['#111111', '#9E9E9E', '#1B2A4A', '#7B5C3E'],
    features: [
      'Diseño unisex versátil',
      'Capacidad talla L: 2 mascotas pequeñas 🐾🐾',
      'Correa reforzada extra larga',
      'Tela algodón transpirable zona mascota',
      'Paseos cotidianos: útil en lugares con mucha gente, transporte público o cuando tu mascota se cansa de caminar',
      'Talla M: desde 2 meses hasta 4 kg',
      'Talla L: hasta 10 kg — caben 2 perritos',
    ],
  },
];

type ProductData = (typeof KNOWN_PRODUCTS)[0];

const DEFAULT_COLORS = ['Rosa', 'Lila', 'Azul Cielo', 'Negro', 'Gris'];
const DEFAULT_SWATCHES = ['#F9A8C9', '#C3A6E8', '#87CEEB', '#222222', '#9E9E9E'];
const DEFAULT_FEATURES = [
  'Tela algodón 100% transpirable',
  'Hecho a mano en Chile 🇨🇱',
  'Gancho de seguridad interior',
  'Ideal para perritos senior o con discapacidad',
  'Talla M: desde 2 meses hasta 4 kg',
  'Talla L: hasta 10 kg — caben 2 perritos',
];

/** Builds a generic card for admin-created products without hardcoded data */
function makeGenericProduct(id: string, name: string): ProductData {
  return {
    id,
    name,
    badge: 'Nuevo',
    badgeStyle: { background: 'linear-gradient(135deg, hsl(150 65% 40%), hsl(150 65% 30%))' },
    description:
      'Porta mascota tipo sling hecho a mano en Chile. Tela suave, segura y transpirable con gancho de seguridad interior. Consulta colores disponibles por WhatsApp 🐾',
    image: '',
    imgPosition: 'center',
    colors: DEFAULT_COLORS,
    colorSwatches: DEFAULT_SWATCHES,
    features: DEFAULT_FEATURES,
  };
}

const AUTO_ADVANCE_MS = 4000;
type FeaturedModelId = 'p12' | 'p25' | 'p26';
const FEATURED_MODEL_ORDER: FeaturedModelId[] = ['p12', 'p25', 'p26'];
const FEATURED_MODEL_PRESENTATION: Record<FeaturedModelId, {
  kicker: string;
  summary: string;
  accent: string;
}> = {
  p12: {
    kicker: 'Simple · Bomber',
    summary: 'Diseño liviano para el día a día, con cinta de seguridad y mosquetón.',
    accent: '#E84A89',
  },
  p25: {
    kicker: 'Simple · Sofía',
    summary: 'Tela Sofía suave y elasticada, con cinta de seguridad y mosquetón.',
    accent: '#32B8B0',
  },
  p26: {
    kicker: 'Premium · triple seguridad',
    summary: 'Suma broches laterales y cinta inferior tipo banano a la sujeción interior.',
    accent: '#D9A83F',
  },
};

export function Products() {
  const stock = useStock();
  const catalog = useCatalog();

  // The database is the source of truth when it responds. This keeps production
  // products in sync with the admin panel instead of adding stale local models.
  // The bundled products are only a fallback while the API is unavailable.
  const products = useMemo<ProductData[]>(() => {
    const apiProducts = catalog.catalog.products.filter(product => !HIDDEN_PRODUCT_IDS.has(product.id));
    if (!catalog.ready) return KNOWN_PRODUCTS.filter(product => !HIDDEN_PRODUCT_IDS.has(product.id));

    const fromApi = apiProducts.map(p => {
      const known = KNOWN_PRODUCTS.find(k => k.id === p.id);
      const description = p.description?.trim();
      if (known) return { ...known, name: p.name, description: description || known.description };
      const generic = makeGenericProduct(p.id, p.name);
      return description ? { ...generic, description } : generic;
    });
    const presentIds = new Set(fromApi.map(product => product.id));
    const missingFeaturedModels = KNOWN_PRODUCTS.filter(product =>
      FEATURED_MODEL_ORDER.includes(product.id as FeaturedModelId) && !presentIds.has(product.id),
    );
    return [...fromApi, ...missingFeaturedModels];
  }, [catalog.catalog.products, catalog.ready]);
  const featuredProducts = FEATURED_MODEL_ORDER
    .map(id => products.find(product => product.id === id))
    .filter((product): product is ProductData => Boolean(product));
  const otherProducts = products.filter(product => !FEATURED_MODEL_ORDER.includes(product.id as FeaturedModelId));
  const priceM = products.length ? Math.min(...products.map(product => catalog.getPrice('M', product.id))) : catalog.getPrice('M');
  const priceL = products.length ? Math.min(...products.map(product => catalog.getPrice('L', product.id))) : catalog.getPrice('L');

  // ── Infinite Carousel ──
  // We render [original + clone] side by side.
  // When scroll reaches the clone half, we silently jump back to the same position in the original half.
  const trackRef = useRef<HTMLDivElement>(null);
  const pausedRef = useRef(false);
  const [paused, setPaused] = useState(false);

  // Keep ref in sync so the interval can read it without a stale closure
  useEffect(() => { pausedRef.current = paused; }, [paused]);

  // After render, jump to the start of the "real" half so we have room to scroll backwards
  useEffect(() => {
    const track = trackRef.current;
    if (!track) return;
    // Start at position 0 of the original half (no jump needed)
  }, [otherProducts.length]);

  // Silent scroll-position reset: when we enter the clone half, jump to original
  useEffect(() => {
    const track = trackRef.current;
    if (!track) return;
    const onScroll = () => {
      const half = track.scrollWidth / 2;
      if (track.scrollLeft >= half) {
        // Jump back by exactly one half, keeping relative position
        track.scrollLeft -= half;
      }
    };
    track.addEventListener('scroll', onScroll, { passive: true });
    return () => track.removeEventListener('scroll', onScroll);
  }, [otherProducts.length]);

  // Auto-advance: move by one card width every AUTO_ADVANCE_MS ms
  useEffect(() => {
    const id = setInterval(() => {
      if (pausedRef.current) return;
      const track = trackRef.current;
      if (!track) return;
      const card = track.querySelector<HTMLElement>('[data-card]');
      const step = card ? card.offsetWidth + 24 : 320;
      track.scrollBy({ left: step, behavior: 'smooth' });
    }, AUTO_ADVANCE_MS);
    return () => clearInterval(id);
  }, [otherProducts.length]);

  const scrollByCard = (dir: 1 | -1) => {
    const track = trackRef.current;
    if (!track) return;
    const card = track.querySelector<HTMLElement>('[data-card]');
    const step = card ? card.offsetWidth + 24 : 320;
    track.scrollBy({ left: step * dir, behavior: 'smooth' });
  };

  return (
    <section id="products" className="py-24" style={{ background: 'hsl(220 25% 9%)' }}>
      <div className="container mx-auto px-6 sm:px-10">

        {/* Heading */}
        <div className="flex flex-col md:flex-row md:items-end justify-between mb-14 gap-6">
          <div className="max-w-2xl">
            <motion.span
              initial={{ opacity: 0, y: 12 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              className="inline-block px-4 py-1.5 rounded-full text-xs font-semibold tracking-widest uppercase mb-5"
              style={{ background: 'hsl(340 84% 50% / 0.15)', color: 'hsl(340 84% 65%)' }}
            >
              Catálogo
            </motion.span>
            <motion.h2
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ delay: 0.1 }}
              className="font-heading text-4xl md:text-5xl font-bold text-white leading-tight"
            >
              Porta mascotas tipo banano en Chile y{' '}
              <span className="italic" style={{ color: 'hsl(340 84% 65%)' }}>
                Bolsos manos libres para perros y gatos
              </span>
            </motion.h2>
            <p className="mt-4 max-w-2xl text-sm leading-relaxed" style={{ color: 'rgba(255,255,255,0.55)' }}>
              Si buscas una bandolera para perros, un bolso porta mascotas, una cangurera para perros,
              un fular para perros, un porta perros bolso o un banano para mascotas, aquí encuentras
              alternativas artesanales, cómodas y seguras para llevar a tu compañero cerca de ti.
            </p>
          </div>
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ delay: 0.15 }}
            className="flex flex-col sm:items-end gap-1"
          >
            <div className="flex gap-3">
              <span
                className="px-3 py-1.5 rounded-full text-xs font-bold text-white"
                style={{ background: 'hsl(340 84% 50%)' }}
              >
                Talla M desde · ${priceM.toLocaleString('es-CL')}
              </span>
              <span
                className="px-3 py-1.5 rounded-full text-xs font-bold text-white"
                style={{ background: 'hsl(270 70% 55%)' }}
              >
                Talla L desde · ${priceL.toLocaleString('es-CL')}
              </span>
            </div>
            <p className="text-xs mt-1" style={{ color: 'rgba(255,255,255,0.4)' }}>
              Cada porta mascota elaborado a mano con amor 💕
            </p>
          </motion.div>
        </div>

        {/* The three carrier models each have a dedicated, labeled block. */}
        <div className="mb-6">
          <p className="text-xs font-bold uppercase tracking-[0.22em]" style={{ color: 'hsl(340 84% 65%)' }}>
            Elige por modelo
          </p>
          <h3 className="mt-2 font-heading text-2xl md:text-3xl font-bold text-white">
            Tres opciones, diferencias claras
          </h3>
          <p className="mt-2 text-sm" style={{ color: 'rgba(255,255,255,0.56)' }}>
            Revisa qué incluye cada diseño, sus colores y precios por talla antes de elegir.
          </p>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6 mb-16">
          {featuredProducts.map((product, index) => {
            const presentation = FEATURED_MODEL_PRESENTATION[product.id as FeaturedModelId];
            return (
              <motion.article
                key={product.id}
                initial={{ opacity: 0, y: 18 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.12 }}
                transition={{ delay: index * 0.08 }}
                className="overflow-hidden rounded-3xl"
                style={{
                  background: 'hsl(220 25% 11%)',
                  border: `1px solid ${presentation.accent}55`,
                  boxShadow: `0 12px 36px ${presentation.accent}12`,
                }}
              >
                <header className="px-5 py-5 sm:px-6" style={{ background: `${presentation.accent}12` }}>
                  <div className="flex items-center justify-between gap-3">
                    <span
                      className="rounded-full px-3 py-1 text-[10px] font-bold uppercase tracking-[0.16em]"
                      style={{ background: `${presentation.accent}22`, color: presentation.accent }}
                    >
                      {presentation.kicker}
                    </span>
                    <span className="text-xs font-semibold" style={{ color: 'rgba(255,255,255,0.54)' }}>
                      Modelo {String(index + 1).padStart(2, '0')}
                    </span>
                  </div>
                  <h4 className="mt-3 font-heading text-xl font-bold text-white">{product.name}</h4>
                  <p className="mt-1 min-h-10 text-sm leading-relaxed" style={{ color: 'rgba(255,255,255,0.62)' }}>
                    {presentation.summary}
                  </p>
                  <div className="mt-4 flex flex-wrap gap-2" aria-label={`Colores disponibles para ${product.name}`}>
                    {product.colors.map((color, colorIndex) => (
                      <span
                        key={color}
                        title={color}
                        className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px]"
                        style={{
                          background: 'rgba(255,255,255,0.07)',
                          color: 'rgba(255,255,255,0.82)',
                        }}
                      >
                        <span
                          aria-hidden="true"
                          className="h-2.5 w-2.5 rounded-full border border-white/30"
                          style={{ backgroundColor: product.colorSwatches[colorIndex] ?? '#aaa' }}
                        />
                        {color}
                      </span>
                    ))}
                  </div>
                  <div className="mt-4 flex flex-wrap gap-2 text-xs font-semibold">
                    <span className="rounded-lg px-3 py-2 text-white" style={{ background: `${presentation.accent}24` }}>
                      M · ${catalog.getPrice('M', product.id).toLocaleString('es-CL')}
                    </span>
                    <span className="rounded-lg px-3 py-2 text-white" style={{ background: `${presentation.accent}24` }}>
                      L · ${catalog.getPrice('L', product.id).toLocaleString('es-CL')}
                    </span>
                  </div>
                </header>
                <div className="p-3 sm:p-4">
                  <ProductCard product={product} index={index} stock={stock} catalog={catalog} />
                </div>
              </motion.article>
            );
          })}
        </div>

        {otherProducts.length > 0 && (
          <>
            <div className="mb-6">
              <p className="text-xs font-bold uppercase tracking-[0.22em]" style={{ color: 'rgba(255,255,255,0.46)' }}>
                También disponibles
              </p>
              <h3 className="mt-2 font-heading text-2xl md:text-3xl font-bold text-white">Otros diseños</h3>
            </div>

        {/* Carousel for the rest of the catalog */}
        <div
          className="relative"
          onMouseEnter={() => setPaused(true)}
          onMouseLeave={() => setPaused(false)}
          onTouchStart={() => setPaused(true)}
          onTouchEnd={() => setTimeout(() => setPaused(false), 6000)}
        >
          {/* Arrows */}
          <button
            onClick={() => scrollByCard(-1)}
            aria-label="Anterior"
            className="hidden md:flex absolute -left-5 top-1/2 -translate-y-1/2 z-10 w-11 h-11 rounded-full items-center justify-center text-white transition-all hover:scale-110"
            style={{ background: 'hsl(340 84% 50%)', boxShadow: '0 6px 20px hsl(340 84% 50%/0.4)' }}
          >
            <ChevronLeft className="w-5 h-5" />
          </button>
          <button
            onClick={() => scrollByCard(1)}
            aria-label="Siguiente"
            className="hidden md:flex absolute -right-5 top-1/2 -translate-y-1/2 z-10 w-11 h-11 rounded-full items-center justify-center text-white transition-all hover:scale-110"
            style={{ background: 'hsl(340 84% 50%)', boxShadow: '0 6px 20px hsl(340 84% 50%/0.4)' }}
          >
            <ChevronRight className="w-5 h-5" />
          </button>

          {/* Track — original + clone for seamless infinite loop */}
          <div
            ref={trackRef}
            className="flex gap-6 overflow-x-auto pb-4 scrollbar-hide"
            style={{ scrollbarWidth: 'none', msOverflowStyle: 'none', scrollSnapType: 'none' }}
          >
            {/* Original set */}
            {otherProducts.map((product, index) => (
              <div
                key={product.id}
                data-card
                className="shrink-0 w-[78vw] sm:w-[320px] lg:w-[300px]"
              >
                <ProductCard product={product} index={index} stock={stock} catalog={catalog} />
              </div>
            ))}
            {/* Clone set — aria-hidden so screen readers ignore duplicates */}
            {otherProducts.map((product, index) => (
              <div
                key={`clone-${product.id}`}
                aria-hidden="true"
                className="shrink-0 w-[78vw] sm:w-[320px] lg:w-[300px]"
              >
                <ProductCard product={product} index={index} stock={stock} catalog={catalog} />
              </div>
            ))}
          </div>
        </div>
          </>
        )}

        {/* CTA strip */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ delay: 0.3 }}
          className="mt-12 flex flex-col sm:flex-row items-center justify-between gap-4 p-6 rounded-2xl"
          style={{ background: 'hsl(220 25% 12%)', border: '1px solid hsl(220 25% 18%)' }}
        >
          <div className="flex items-center gap-3">
            <span className="text-2xl">✨</span>
            <p className="text-sm" style={{ color: 'rgba(255,255,255,0.65)' }}>
              ¿No encuentras tu color favorito? ¡Lo hacemos a pedido para ti!
            </p>
          </div>
          <a
            href="https://wa.me/56936693300?text=Hola!%20Quisiera%20consultar%20sobre%20un%20porta%20mascota%20personalizado%20%F0%9F%90%BE"
            target="_blank"
            rel="noopener noreferrer"
            className="btn-shimmer shrink-0 px-6 py-2.5 rounded-full text-sm font-semibold text-white transition-all hover:opacity-90 active:scale-95"
            style={{ background: 'hsl(340 84% 50%)', boxShadow: '0 4px 20px hsl(340 84% 50% / 0.35)' }}
          >
             <WhatsAppIcon className="h-4 w-4" />
             Consultar por WhatsApp
          </a>
        </motion.div>
      </div>
    </section>
  );
}

function ProductCard({
  product,
  index,
  stock,
  catalog,
}: {
  product: ProductData;
  index: number;
  stock: ReturnType<typeof useStock>;
  catalog: ReturnType<typeof useCatalog>;
}) {
  const { addToCart, openCart } = useCart();
  const [dialogOpen, setDialogOpen] = useState(false);
  const [selectedSize, setSelectedSize] = useState<'M' | 'L'>('M');
  const [selectedColor, setSelectedColor] = useState(product.colors[0]);
  const [galleryIndex, setGalleryIndex] = useState(0);
  const [tilt, setTilt] = useState({ x: 0, y: 0 });
  const cardRef = useRef<HTMLDivElement>(null);
  const galleryTouchStartRef = useRef<{ x: number; y: number } | null>(null);

  // Dynamic price from DB, fallback to local constant
  const currentPrice = catalog.getPrice(selectedSize, product.id);
  // Dynamic image gallery from admin panel, fallback to the bundled asset.
  const uploadedImages = (catalog.catalog.images[product.id] ?? [])
    .filter(image => !(
      product.id === 'p12'
      && HIDDEN_BOMBER_SIMPLE_IMAGE_IDS.some(id => image.url.includes(id))
    ))
    .map(image => ({
      ...image,
      color: image.color ?? inferCatalogImageColor(image.url),
    }));
  const localImage = LOCAL_IMAGES[product.id] ?? product.image;
  const bomerSimpleGallery = product.id === 'p12'
    ? BOMBER_SIMPLE_PHOTOS.map(({ color, imageId, fallbackFilename }) => {
        const preferredImage = imageId
          ? uploadedImages.find(image => image.url.includes(imageId) && normalizeGalleryColor(image.color) === normalizeGalleryColor(color))
          : undefined;
        const matchingImage = fallbackFilename
          ? undefined
          : preferredImage
            ?? (imageId
              ? undefined
              : uploadedImages.find(image => normalizeGalleryColor(image.color) === normalizeGalleryColor(color)));
        const fallbackUrl = imageId
          ? `${import.meta.env.BASE_URL}catalog-recovered/${fallbackFilename ?? `${imageId}.jpg`}`
          : simpleCrudoImg;
        return { url: matchingImage?.url ?? fallbackUrl, color };
      })
    : [];
  const sofiaSimpleGallery = product.id === 'p25'
    ? SOFIA_SIMPLE_PHOTOS.map(({ color, filename }) => ({
        url: `${import.meta.env.BASE_URL}catalog-recovered/${filename}`,
        color,
      }))
    : [];
  const galleryImages = product.id === 'p26'
    ? PREMIUM_GALLERY
    : product.id === 'p12'
      ? bomerSimpleGallery
      : product.id === 'p25'
        ? sofiaSimpleGallery
        : [
          ...(localImage ? [{ url: localImage, color: null }] : []),
          ...uploadedImages,
        ].filter((image, index, allImages) =>
          allImages.findIndex(candidate => candidate.url === image.url) === index,
        );
  const safeGalleryIndex = galleryImages.length ? Math.min(galleryIndex, galleryImages.length - 1) : 0;
  const currentGalleryImage = galleryImages[safeGalleryIndex] ?? { url: '', color: null };
  const displayImage = currentGalleryImage.url;
  const currentImageColor = currentGalleryImage.color;
  const productImageClass = product.id === 'p12'
    ? 'object-contain'
    : product.id === 'p26'
      ? 'object-contain scale-[1.18] transition-transform duration-500'
      : 'object-contain';
  const productImageStageStyle = product.id === 'p12'
    ? { background: BOMBER_SIMPLE_STAGE[currentImageColor ?? 'Rosado'] ?? BOMBER_SIMPLE_STAGE.Rosado }
    : product.id === 'p26'
    ? {
        background: 'radial-gradient(ellipse at 50% 42%, #fff 0%, #f6f2ea 68%, #e8e1d5 100%)',
      }
    : undefined;
  const selectedColorHasPhoto = Boolean(
    selectedColor && galleryImages.some(image =>
      normalizeGalleryColor(image.color) === normalizeGalleryColor(selectedColor),
    ),
  );

  useEffect(() => {
    if (galleryIndex >= galleryImages.length) setGalleryIndex(0);
  }, [galleryIndex, galleryImages.length]);

  useEffect(() => {
    if (currentImageColor) setSelectedColor(currentImageColor);
  }, [currentImageColor]);

    const outOfStock = stock.isOutOfStock(product.id, selectedSize, selectedColor);
    const lowStock = stock.isLowStock(product.id, selectedSize, selectedColor);
    const qtyLeft = stock.getQty(product.id, selectedSize, selectedColor);

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!cardRef.current) return;
    const rect = cardRef.current.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width - 0.5) * 14;
    const y = ((e.clientY - rect.top) / rect.height - 0.5) * -14;
    setTilt({ x: y, y: x });
  };

  const handleGalleryTouchStart = (event: React.TouchEvent<HTMLDivElement>) => {
    if (event.touches.length !== 1 || (event.target as HTMLElement).closest('button')) {
      galleryTouchStartRef.current = null;
      return;
    }
    const touch = event.touches[0];
    galleryTouchStartRef.current = { x: touch.clientX, y: touch.clientY };
  };

  const handleGalleryTouchEnd = (event: React.TouchEvent<HTMLDivElement>) => {
    const start = galleryTouchStartRef.current;
    galleryTouchStartRef.current = null;
    if (!start || galleryImages.length < 2) return;

    const touch = event.changedTouches[0];
    const deltaX = touch.clientX - start.x;
    const deltaY = touch.clientY - start.y;
    if (Math.abs(deltaX) < 40 || Math.abs(deltaX) < Math.abs(deltaY) * 1.3) return;

    setGalleryIndex(index =>
      (index + (deltaX < 0 ? 1 : -1) + galleryImages.length) % galleryImages.length,
    );
  };

  const handleAddToCart = () => {
    if (outOfStock) {
      toast.error(`Sin stock en ${selectedColor} · Talla ${selectedSize}`, { duration: 4000 });
      return;
    }
    addToCart({
      productId: product.id,
      name: product.name,
      price: currentPrice,
      image: displayImage,
      size: selectedSize,
      color: selectedColor,
    });
    // Cerrar el modal primero para que el overlay no bloquee el toast
    setDialogOpen(false);
    // Pequeño delay para que el dialog se desmonte antes de mostrar el toast
    setTimeout(() => {
      toast.success('¡Agregado al carrito! 🐾', {
        description: `${product.name} · Talla ${selectedSize} · ${selectedColor}`,
        action: { label: 'Ver carrito', onClick: openCart },
        duration: 5000,
      });
    }, 150);
  };

  return (
    <Dialog
      open={dialogOpen}
      onOpenChange={(open) => {
        setDialogOpen(open);
        if (open) {
          setGalleryIndex(0);
          setSelectedColor(product.colors[0]);
        }
      }}
    >
      <DialogTrigger asChild>
        {/* Scroll-in wrapper */}
        <motion.div
          initial={{ opacity: 0, y: 24 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ delay: index * 0.08 }}
        >
          {/* Tilt wrapper */}
          <motion.div
            ref={cardRef}
            onMouseMove={handleMouseMove}
            onMouseLeave={() => setTilt({ x: 0, y: 0 })}
            animate={{ rotateX: tilt.x, rotateY: tilt.y }}
            transition={{ type: 'spring', stiffness: 350, damping: 35 }}
            style={{ transformPerspective: 900, background: 'hsl(220 25% 12%)', borderColor: 'hsl(220 25% 18%)' }}
            className="group cursor-pointer flex flex-col rounded-3xl overflow-hidden border transition-all duration-300 hover:shadow-[0_24px_64px_rgba(0,0,0,0.5)]"
          >
            <div className="flex flex-col h-full">
              {/* Image */}
              <div
                className={`relative overflow-hidden ${
                  product.id === 'p25'
                    ? 'aspect-square sm:aspect-[3/4] bg-white'
                    : 'aspect-[2/3] sm:aspect-[3/4] bg-gray-100'
                }`}
                style={productImageStageStyle}
              >
                {displayImage ? (
                  <img
                    src={displayImage}
                    alt={`${product.name}${currentImageColor ? ` color ${currentImageColor}` : ''} — portamascotas tipo banano para perros y gatos`}
                    className={`w-full h-full ${productImageClass}`}
                    loading="lazy"
                    decoding="async"
                    style={product.id === 'p12' ? { objectPosition: BOMBER_SIMPLE_FOCUS[currentImageColor ?? ''] ?? 'center 58%' } : undefined}
                  />
                ) : (
                  <div className="w-full h-full flex items-center justify-center bg-gradient-to-br from-pink-50 via-white to-amber-50">
                    <div className="mx-8 max-w-xs rounded-3xl border border-amber-200/80 bg-white/75 px-6 py-8 text-center shadow-xl backdrop-blur-sm">
                      <span className="text-[10px] font-bold uppercase tracking-[0.22em] text-amber-700">
                        Imagen del producto
                      </span>
                      <p className="mt-3 font-heading text-2xl font-bold text-slate-800">{product.name}</p>
                      <p className="mt-2 text-sm leading-relaxed text-slate-600">
                        {product.id === 'p26'
                          ? 'Cinta interior con mosquetón, broches laterales y cinta inferior.'
                          : 'Consulta la galería de colores disponible en la ficha.'}
                      </p>
                    </div>
                  </div>
                )}
                <div className="absolute inset-0 bg-gradient-to-t from-black/25 via-transparent to-transparent" />

                {/* Badge */}
                <div
                  className="absolute top-4 left-4 px-3 py-1 rounded-full text-xs font-bold text-white shadow-lg"
                  style={product.badgeStyle}
                >
                  {product.badge}
                </div>

                {/* Quick-add hover button */}
                <div className="absolute bottom-4 right-4 w-11 h-11 rounded-full bg-white flex items-center justify-center opacity-0 group-hover:opacity-100 translate-y-2 group-hover:translate-y-0 transition-all duration-300 shadow-lg">
                  <ShoppingBag className="w-5 h-5 text-gray-900" />
                </div>

                {/* Stars bottom-left of image */}
                <div className="absolute bottom-4 left-4 flex gap-0.5 opacity-0 group-hover:opacity-100 transition-opacity duration-300">
                  {[...Array(5)].map((_, i) => (
                    <Star key={i} className="w-3 h-3 fill-amber-400 text-amber-400" />
                  ))}
                </div>

                {/* Stock overlay / badge */}
                {stock.isOutOfStock(product.id, 'M') && stock.isOutOfStock(product.id, 'L') ? (
                  <>
                    <div className="absolute inset-0 bg-black/55" />
                    <div className="absolute inset-0 flex items-center justify-center">
                      <span className="px-5 py-2 rounded-full text-sm font-black tracking-widest uppercase text-white border-2 border-white/80"
                        style={{ background: 'hsl(0 72% 42%)', letterSpacing: '0.2em', boxShadow: '0 4px 24px rgba(0,0,0,0.5)' }}>
                        AGOTADO
                      </span>
                    </div>
                  </>
                ) : (stock.isLowStock(product.id, 'M') || stock.isLowStock(product.id, 'L')) ? (
                  <div className="absolute top-4 right-4 px-2.5 py-1 rounded-full text-[10px] font-bold text-white flex items-center gap-1"
                    style={{ background: 'hsl(38 92% 40%)' }}>
                    <AlertTriangle className="w-2.5 h-2.5" /> Últimas unidades
                  </div>
                ) : null}

              </div>

              {/* Info */}
              <div className="p-5 flex flex-col flex-1">
                <h3 className="font-heading text-white text-lg font-bold mb-1">{product.name}</h3>

                {/* Price range — dynamic from DB */}
                <p className="text-sm font-bold mb-3" style={{ color: 'hsl(340 84% 62%)' }}>
                  Desde ${Math.min(catalog.getPrice('M', product.id), catalog.getPrice('L', product.id)).toLocaleString('es-CL')}
                </p>

                <p className="text-xs mt-auto" style={{ color: 'rgba(255,255,255,0.45)' }}>
                  {FEATURED_MODEL_ORDER.includes(product.id as FeaturedModelId)
                    ? 'Abre la ficha para elegir color y talla'
                    : 'Consulta colores disponibles por WhatsApp'}
                </p>
              </div>
            </div>
          </motion.div>
        </motion.div>
      </DialogTrigger>

      {/* Detail modal */}
      <DialogContent className="max-w-4xl p-0 overflow-hidden bg-white border-none rounded-3xl shadow-2xl">
        <div className="flex flex-col md:flex-row max-h-[92vh] md:max-h-[640px]">

          {/* Image panel */}
          <div
            className="w-full h-[44vh] min-h-[300px] max-h-[420px] md:h-auto md:min-h-[440px] md:w-1/2 relative bg-gray-100"
            onTouchStart={handleGalleryTouchStart}
            onTouchEnd={handleGalleryTouchEnd}
            onTouchCancel={() => { galleryTouchStartRef.current = null; }}
            style={{ touchAction: 'pan-y', ...productImageStageStyle }}
          >
            {displayImage ? (
              <img
                src={displayImage}
                alt={`${product.name}${currentImageColor ? ` — color ${currentImageColor}` : ''} — porta mascota tipo banano y bolso manos libres para perros y gatos, hecho a mano en Chile`}
                className={`w-full h-full absolute inset-0 ${productImageClass}`}
                style={{ objectPosition: product.id === 'p12' ? BOMBER_SIMPLE_FOCUS[currentImageColor ?? ''] ?? 'center 58%' : 'center' }}
              />
            ) : (
              <div className="absolute inset-0 flex items-center justify-center bg-gradient-to-br from-pink-100 to-purple-100">
                <span className="px-8 text-center font-heading text-2xl font-bold text-gray-600">{product.name}</span>
              </div>
            )}
            <div className="absolute inset-0 bg-gradient-to-t from-black/15 to-transparent" />
            <div
              className="absolute top-5 left-5 px-3 py-1 rounded-full text-xs font-bold text-white shadow-md"
              style={product.badgeStyle}
            >
              {product.badge}
            </div>
            {currentImageColor && (
              <div
                className="absolute top-5 right-5 px-3 py-1 rounded-full text-xs font-bold text-white shadow-md"
                style={{ background: 'rgba(0,0,0,0.62)' }}
              >
                Color: {currentImageColor}
              </div>
            )}
            {galleryImages.length > 1 && (
              <>
                <button
                  type="button"
                  aria-label="Imagen anterior"
                  onClick={(event) => {
                    event.stopPropagation();
                    setGalleryIndex((safeGalleryIndex - 1 + galleryImages.length) % galleryImages.length);
                  }}
                  className="absolute left-3 top-1/2 -translate-y-1/2 w-10 h-10 rounded-full flex items-center justify-center text-white transition-all hover:scale-105"
                  style={{ background: 'rgba(0,0,0,0.55)' }}
                >
                  <ChevronLeft className="w-5 h-5" />
                </button>
                <button
                  type="button"
                  aria-label="Imagen siguiente"
                  onClick={(event) => {
                    event.stopPropagation();
                    setGalleryIndex((safeGalleryIndex + 1) % galleryImages.length);
                  }}
                  className="absolute right-3 top-1/2 -translate-y-1/2 w-10 h-10 rounded-full flex items-center justify-center text-white transition-all hover:scale-105"
                  style={{ background: 'rgba(0,0,0,0.55)' }}
                >
                  <ChevronRight className="w-5 h-5" />
                </button>
                <div className="absolute bottom-4 left-1/2 -translate-x-1/2 flex items-center gap-1.5 px-2.5 py-1.5 rounded-full"
                  style={{ background: 'rgba(0,0,0,0.5)' }}>
                  {galleryImages.map((image, index) => (
                    <button
                      key={`${image.url}-${index}`}
                      type="button"
                      aria-label={`Ver imagen ${index + 1}`}
                      onClick={(event) => {
                        event.stopPropagation();
                        setGalleryIndex(index);
                      }}
                      className={`w-2 h-2 rounded-full transition-all ${index === safeGalleryIndex ? 'bg-white scale-125' : 'bg-white/50'}`}
                    />
                  ))}
                </div>
              </>
            )}
            {/* AGOTADO en modal — talla seleccionada sin stock */}
            {outOfStock && (
              <div
                className="absolute inset-0 flex items-center justify-center bg-black/50"
                style={{ pointerEvents: 'none' }}
              >
                <span className="px-6 py-2.5 rounded-full font-black tracking-widest uppercase text-white border-2 border-white/80 text-sm"
                  style={{ background: 'hsl(0 72% 42%)', letterSpacing: '0.2em', boxShadow: '0 4px 24px rgba(0,0,0,0.5)' }}>
                  AGOTADO
                </span>
              </div>
            )}
          </div>

          {/* Info panel */}
          <div className="w-full md:w-1/2 p-8 md:p-10 flex flex-col overflow-y-auto">
            <DialogHeader className="mb-6 text-left">
              <DialogTitle className="font-heading text-3xl md:text-4xl mb-2 text-gray-900">
                {product.name}
              </DialogTitle>

              {/* Dynamic price */}
              <div className="text-2xl font-bold mb-1" style={{ color: 'hsl(340 84% 50%)' }}>
                ${currentPrice.toLocaleString('es-CL')}
              </div>

              {/* Stars */}
              <div className="flex gap-0.5 mb-3">
                {[...Array(5)].map((_, i) => (
                  <Star key={i} className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />
                ))}
                <span className="text-xs text-gray-400 ml-1.5 self-center">5.0 · Clientes felices</span>
              </div>
              <DialogDescription className="text-base text-gray-600 leading-relaxed">
                {product.description}
              </DialogDescription>
              {product.id === 'p2' || product.id === 'p4' ? (
                <a
                  href={{
                    p2: '/productos/porta-mascota-bomber-cafe',
                    p4: '/productos/porta-mascota-unisex',
                  }[product.id]}
                  className="mt-3 inline-block text-sm font-semibold text-pink-600 underline-offset-4 hover:underline"
                >
                  Ver información completa del producto
                </a>
              ) : null}
            </DialogHeader>

            <div className="space-y-6 mb-8">
              {/* Color selector + current gallery color */}
              <div className="flex items-center gap-3 px-4 py-3 rounded-2xl bg-pink-50 border border-pink-100">
                <span className="text-xl">🎨</span>
                <div className="min-w-0">
                  <p className="text-sm text-gray-600">
                    <span className="font-semibold text-gray-800">Colores disponibles</span>
                    {selectedColorHasPhoto
                      ? ` · Foto de ${selectedColor}`
                      : currentImageColor
                        ? ` · Mostrando ${currentImageColor}`
                        : ''}
                  </p>
                  <div className="flex flex-wrap gap-1.5 mt-2">
                    {product.colors.map((color, index) => {
                      const imageIndex = galleryImages.findIndex(image =>
                        normalizeGalleryColor(image.color) === normalizeGalleryColor(color),
                      );
                      return (
                        <button
                          key={color}
                          type="button"
                          onClick={() => {
                            setSelectedColor(color);
                            if (imageIndex >= 0) setGalleryIndex(imageIndex);
                          }}
                          className="px-2.5 py-1 rounded-full text-[11px] font-semibold border transition-colors"
                          style={{
                            background: selectedColor === color ? product.colorSwatches[index] ?? '#333' : 'white',
                            borderColor: selectedColor === color ? 'transparent' : '#e5e7eb',
                            color: selectedColor === color ? '#fff' : '#4b5563',
                          }}
                        >
                          {color}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>

              {/* Size picker */}
              <div>
                <div className="flex items-center justify-between mb-3">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-gray-400">Talla</h4>
                  <button
                    onClick={() => scrollToId('size-guide')}
                    className="text-xs font-medium hover:underline"
                    style={{ color: 'hsl(340 84% 50%)' }}
                  >
                    Ver guía de tallas →
                  </button>
                </div>
                <div className="flex gap-3">
                  {(['M', 'L'] as const).map((size) => {
                    const oos = stock.isOutOfStock(product.id, size, selectedColor);
                    const low = stock.isLowStock(product.id, size, selectedColor);
                    const qty = stock.getQty(product.id, size, selectedColor);
                    return (
                      <button
                        key={size}
                        onClick={() => !oos && setSelectedSize(size)}
                        disabled={oos}
                        className="flex flex-col items-center px-5 py-3 rounded-2xl border-2 transition-all text-left relative"
                        style={
                          oos
                            ? { background: '#f5f5f5', borderColor: '#e5e7eb', color: '#aaa', cursor: 'not-allowed', opacity: 0.6 }
                            : selectedSize === size
                              ? { background: 'hsl(340 84% 50%)', borderColor: 'transparent', color: 'white', boxShadow: '0 4px 16px hsl(340 84% 50% / 0.4)' }
                              : { background: 'white', borderColor: '#e5e7eb', color: '#374151' }
                        }
                      >
                        <span className="text-lg font-black leading-none">{size}</span>
                        <span className="text-[10px] font-bold mt-1 opacity-80">
                          ${catalog.getPrice(size, product.id).toLocaleString('es-CL')}
                        </span>
                        <span className="text-[9px] mt-0.5 leading-tight max-w-[80px] text-center opacity-65">
                          {SIZE_INFO[size]}
                        </span>
                        <span className="text-[9px] mt-1 leading-tight text-center opacity-65">
                          {SIZE_TUBULAR[size]}
                        </span>
                        {oos ? (
                          <span className="text-[9px] mt-1 font-bold text-red-400">Sin stock</span>
                        ) : low ? (
                          <span className="text-[9px] mt-1 font-bold" style={{ color: 'hsl(38 92% 45%)' }}>
                            ¡Solo {qty}!
                          </span>
                        ) : null}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Features */}
              <div>
                <h4 className="text-xs font-bold uppercase tracking-wider mb-3 text-gray-400">
                  Características
                </h4>
                <ul className="space-y-2">
                  {product.features.map((f, i) => (
                    <li key={i} className="flex items-center gap-2 text-sm text-gray-600">
                      <div
                        className="w-5 h-5 rounded-full flex items-center justify-center shrink-0"
                        style={{ background: 'hsl(186 96% 43% / 0.12)' }}
                      >
                        <Check className="w-3 h-3" style={{ color: 'hsl(186 96% 38%)' }} />
                      </div>
                      {f}
                    </li>
                  ))}
                </ul>
              </div>
            </div>

            <div className="mt-auto pt-6 border-t border-gray-100 space-y-3">

              {/* Stock por talla — visible siempre que haya datos */}
              {!stock.loading && (
                <div className="flex gap-3">
                  {(['M', 'L'] as const).map(sz => {
                    const qty = stock.getQty(product.id, sz);
                    const oos = qty === 0;
                    const low = qty > 0 && qty <= 3;
                    return (
                      <div key={sz}
                        className="flex-1 flex flex-col items-center py-3 rounded-2xl border-2"
                        style={{
                          borderColor: oos ? '#fca5a5' : low ? '#fcd34d' : '#bbf7d0',
                          background: oos ? '#fef2f2' : low ? '#fffbeb' : '#f0fdf4',
                        }}>
                        <span className="text-xs font-bold uppercase tracking-wider mb-1"
                          style={{ color: oos ? '#dc2626' : low ? '#d97706' : '#16a34a' }}>
                          Talla {sz}
                        </span>
                        <span className="text-2xl font-black"
                          style={{ color: oos ? '#dc2626' : low ? '#d97706' : '#15803d' }}>
                          {oos ? '0' : qty}
                        </span>
                        <span className="text-xs font-semibold mt-0.5"
                          style={{ color: oos ? '#ef4444' : low ? '#f59e0b' : '#22c55e' }}>
                          {oos ? 'Agotado' : low ? 'últimas' : 'disponibles'}
                        </span>
                      </div>
                    );
                  })}
                </div>
              )}

              {/* Alerta talla seleccionada */}
              {outOfStock ? (
                <div className="flex items-center gap-2 text-sm font-medium text-red-500 bg-red-50 rounded-xl px-4 py-2.5">
                  <AlertTriangle className="w-4 h-4 shrink-0" />
                  Sin stock para talla {selectedSize}. Consúltanos por WhatsApp.
                </div>
              ) : lowStock ? (
                <div className="flex items-center gap-2 text-sm font-medium bg-amber-50 rounded-xl px-4 py-2.5"
                  style={{ color: 'hsl(38 92% 38%)' }}>
                  <AlertTriangle className="w-4 h-4 shrink-0" />
                  ¡Solo quedan {qtyLeft} unidades en talla {selectedSize}!
                </div>
              ) : null}

              <button
                onClick={handleAddToCart}
                disabled={outOfStock}
                className="btn-shimmer w-full py-4 rounded-full font-bold text-base text-white transition-all flex items-center justify-center gap-2 active:scale-[0.98] disabled:opacity-50 disabled:cursor-not-allowed"
                style={{
                  background: outOfStock ? '#aaa' : 'linear-gradient(135deg, hsl(340 84% 52%), hsl(340 84% 43%))',
                  boxShadow: outOfStock ? 'none' : '0 8px 28px hsl(340 84% 50% / 0.35)',
                }}
              >
                <ShoppingBag className="w-5 h-5" />
                {outOfStock ? 'Sin stock' : `Agregar al Carrito — $${currentPrice.toLocaleString('es-CL')}`}
              </button>
              <a
                href={waLink('Hola! Me interesa el porta mascota y quisiera más información 🐾')}
                target="_blank"
                rel="noopener noreferrer"
                className="w-full py-3.5 rounded-full font-semibold text-sm text-center border border-gray-200 text-gray-700 hover:border-gray-400 transition-all flex items-center justify-center gap-2"
              >
                 <WhatsAppIcon className="h-4 w-4" />
                 Consultar por WhatsApp
              </a>
            </div>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
