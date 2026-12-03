import blueExpressLogo from '@assets/blue-express-logo.svg';
import starkenLogo from '@assets/starken-logo.png';
import chilexpressLogo from '@assets/chilexpress-logo.svg';
import paketLogo from '@assets/logo_1791147632345.png';

export const SHIPPING_COST = 3500;
export const FREE_SHIPPING_THRESHOLD = 49900;
export const SHIPPING_RATE_COPY =
  'Despacho $3.500 en la Región Metropolitana y hasta la XI Región (Aysén). Para otras regiones, escríbenos por WhatsApp para coordinar el envío y confirmar la tarifa antes de pagar.';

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

const FIXED_RATE_REGIONS = new Set<string>([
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

export function isFixedRateShippingRegion(region: string): boolean {
  return FIXED_RATE_REGIONS.has(region);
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
    coverage: 'RM a XI Región · $3.500',
  },
  {
    id: 'starken',
    name: 'Starken',
    logo: starkenLogo,
    logoClassName: 'h-8 w-8',
    coverage: 'RM a XI Región · $3.500',
  },
  {
    id: 'chilexpress',
    name: 'Chilexpress',
    logo: chilexpressLogo,
    logoClassName: 'h-7 max-w-[120px]',
    coverage: 'RM a XI Región · $3.500',
  },
  {
    id: 'paket',
    name: 'Paket',
    logo: paketLogo,
    logoClassName: 'h-8 w-[92px] object-cover object-center',
    coverage: 'RM a XI Región · $3.500',
  },
];