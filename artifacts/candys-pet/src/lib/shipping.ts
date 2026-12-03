import blueExpressLogo from '@assets/blue-express-logo.svg';
import starkenLogo from '@assets/starken-logo.png';
import chilexpressLogo from '@assets/chilexpress-logo.svg';
import paketLogo from '@assets/logo_1791147632345.png';

export const FREE_SHIPPING_THRESHOLD = 49900;
export const SHIPPING_RATE_COPY =
  'Tarifas fijas para paquete XS (hasta 850 g y aprox. 20 × 10 × 10 cm). Elige tu región y despacho a domicilio o sucursal para ver el valor. El despacho gratis sobre $49.900 sigue vigente solo en las regiones que ya lo tenían.';

export const CHILE_REGIONS = [
  'Región de Arica y Parinacota',
  'Región de Tarapacá',
  'Región de Antofagasta',
  'Región de Atacama',
  'Región de Coquimbo',
  'Región de Valparaíso',
  'Región Metropolitana',
  "Región del Libertador General Bernardo O'Higgins",
  'Región del Maule',
  'Región de Ñuble',
  'Región del Biobío',
  'Región de La Araucanía',
  'Región de Los Ríos',
  'Región de Los Lagos',
  'Región de Aysén del General Carlos Ibáñez del Campo',
  'Región de Magallanes y de la Antártica Chilena',
] as const;

const FREE_SHIPPING_REGIONS = new Set<string>([
  'Región Metropolitana',
  "Región del Libertador General Bernardo O'Higgins",
  'Región del Maule',
  'Región de Ñuble',
  'Región del Biobío',
  'Región de La Araucanía',
  'Región de Los Ríos',
  'Región de Los Lagos',
  'Región de Aysén del General Carlos Ibáñez del Campo',
]);

export type DeliveryType = 'home' | 'branch';

export type ShippingCoverage = 'north' | 'center-south' | 'austral';
export const SHIPPING_COVERAGE_LABELS: Record<ShippingCoverage, string> = {
  north: 'Extremo Norte',
  'center-south': 'Centro / Sur (Copiapó a Puerto Montt)',
  austral: 'Extremo Austral',
};

const NORTH_REGIONS = new Set<string>(CHILE_REGIONS.slice(0, 3));
const AUSTRAL_REGIONS = new Set<string>(CHILE_REGIONS.slice(-2));

export function getShippingCoverage(region: string): ShippingCoverage | null {
  if (!CHILE_REGIONS.includes(region as (typeof CHILE_REGIONS)[number])) return null;
  if (NORTH_REGIONS.has(region)) return 'north';
  if (AUSTRAL_REGIONS.has(region)) return 'austral';
  return 'center-south';
}

export function isFreeShippingRegion(region: string): boolean {
  return FREE_SHIPPING_REGIONS.has(region);
}

const MONTAÑA_SHIPPING_RATES: Record<ShippingCoverage, Record<DeliveryType, number>> = {
  'center-south': { branch: 3960, home: 4150 },
  north: { branch: 4770, home: 5030 },
  austral: { branch: 5050, home: 5300 },
};

export function getShippingCost(
  region: string,
  deliveryType: DeliveryType | '',
  productSubtotal: number,
): number | null {
  const coverage = getShippingCoverage(region);
  if (!coverage || !deliveryType) return null;
  if (productSubtotal > FREE_SHIPPING_THRESHOLD && isFreeShippingRegion(region)) return 0;
  return MONTAÑA_SHIPPING_RATES[coverage][deliveryType];
}

export type ShippingProviderId = 'blue-express' | 'starken' | 'chilexpress' | 'paket';

export const SHIPPING_PROVIDERS: {
  id: ShippingProviderId;
  name: string;
  logo: string;
  logoClassName: string;
  coverage: string;
}[] = [
  {
    id: 'blue-express',
    name: 'Blue Express',
    logo: blueExpressLogo,
    logoClassName: 'h-7 max-w-[112px]',
    coverage: 'Tarifa según región y entrega',
  },
  {
    id: 'starken',
    name: 'Starken',
    logo: starkenLogo,
    logoClassName: 'h-8 w-8',
    coverage: 'Tarifa según región y entrega',
  },
  {
    id: 'chilexpress',
    name: 'Chilexpress',
    logo: chilexpressLogo,
    logoClassName: 'h-7 max-w-[120px]',
    coverage: 'Tarifa según región y entrega',
  },
  {
    id: 'paket',
    name: 'Paket',
    logo: paketLogo,
    logoClassName: 'h-8 w-[92px] object-cover object-center',
    coverage: 'Tarifa según región y entrega',
  },
];