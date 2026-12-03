const DELIVERY_DAYS_BY_REGION = new Map<string, number>([
  ["Región Metropolitana", 2],
  ["Región de Los Lagos", 3],
  ["Región de Aysén del General Carlos Ibáñez del Campo", 3],
  ["Región de Arica y Parinacota", 4],
  ["Región de Tarapacá", 4],
  ["Región de Antofagasta", 4],
  ["Región de Atacama", 4],
  ["Región de Coquimbo", 4],
  ["Región de Valparaíso", 4],
  ["Región del Libertador General Bernardo O'Higgins", 4],
  ["Región del Maule", 4],
  ["Región de Ñuble", 4],
  ["Región del Biobío", 4],
  ["Región de La Araucanía", 4],
  ["Región de Los Ríos", 4],
  ["Región de Magallanes y de la Antártica Chilena", 4],
]);

export function getEstimatedDeliveryBusinessDays(region: string | null): number | null {
  return region ? DELIVERY_DAYS_BY_REGION.get(region) ?? null : null;
}
