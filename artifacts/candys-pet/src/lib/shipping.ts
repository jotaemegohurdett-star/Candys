import starkenLogo from '@assets/starken-logo.png';
import paketLogo from '@assets/logo_1791147632345.png';

export const SHIPPING_RATE_COPY =
  'Para paquete XS (hasta 850 g y aprox. 20 × 10 × 10 cm): $3.500 a domicilio o sucursal desde Arica hasta Aysén (XI), con Paket o Starken. Magallanes (XII): $5.050 a sucursal y $5.300 a domicilio.';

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

export type DeliveryType = 'home' | 'branch';

export type ShippingCoverage = 'north' | 'center-south' | 'austral';
export const SHIPPING_COVERAGE_LABELS: Record<ShippingCoverage, string> = {
  north: 'Extremo Norte',
  'center-south': 'Centro / Sur (Copiapó a Puerto Montt)',
  austral: 'Extremo Austral',
};

const NORTH_REGIONS = new Set<string>(CHILE_REGIONS.slice(0, 3));
const AUSTRAL_REGIONS = new Set<string>(CHILE_REGIONS.slice(-2));
const FIXED_3500_REGIONS = new Set<string>(CHILE_REGIONS.slice(0, -1));

export function getShippingCoverage(region: string): ShippingCoverage | null {
  if (!CHILE_REGIONS.includes(region as (typeof CHILE_REGIONS)[number])) return null;
  if (NORTH_REGIONS.has(region)) return 'north';
  if (AUSTRAL_REGIONS.has(region)) return 'austral';
  return 'center-south';
}

export function getEstimatedDeliveryBusinessDays(region: string): number | null {
  if (!CHILE_REGIONS.includes(region as (typeof CHILE_REGIONS)[number])) return null;
  if (region === 'Región Metropolitana') return 2;
  if (
    region === 'Región de Los Lagos' ||
    region === 'Región de Aysén del General Carlos Ibáñez del Campo'
  ) {
    return 3;
  }
  return 4;
}

const MONTAÑA_SHIPPING_RATES: Record<ShippingCoverage, Record<DeliveryType, number>> = {
  'center-south': { branch: 3960, home: 4150 },
  north: { branch: 4770, home: 5030 },
  austral: { branch: 5050, home: 5300 },
};

export function getShippingCost(
  region: string,
  deliveryType: DeliveryType | '',
): number | null {
  const coverage = getShippingCoverage(region);
  if (!coverage || !deliveryType) return null;
  if (FIXED_3500_REGIONS.has(region)) return 3500;
  return MONTAÑA_SHIPPING_RATES[coverage][deliveryType];
}

export type ShippingProviderId = 'paket' | 'starken';

export const SHIPPING_PROVIDERS: {
  id: ShippingProviderId;
  name: string;
  logo: string;
  logoClassName: string;
  coverage: string;
}[] = [
  {
    id: 'paket',
    name: 'Paket',
    logo: paketLogo,
    logoClassName: 'h-8 w-[92px] object-cover object-center',
    coverage: 'Tarifa según región y entrega',
  },
  {
    id: 'starken',
    name: 'Starken',
    logo: starkenLogo,
    logoClassName: 'h-8 w-8',
    coverage: 'Tarifa según región y entrega',
  },
];