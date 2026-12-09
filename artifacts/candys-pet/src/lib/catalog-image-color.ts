const COLOR_BY_IMAGE_ID: Record<string, string> = {
  'a660bdfd-98f1-4cbd-91f0-bb21e3aa6ff7': 'Mostaza',
  '98dd8218-1235-4264-9641-91eebe5ea7c8': 'Verde botella',
  '6d172d61-1b22-4eea-8c24-47a8f90cd307': 'Celeste cielo',
  'cf028d01-96da-4056-85ad-e5e404f6e5a5': 'Turquesa',
  'f4ab1178-3b2b-471d-b273-8387bd1d69e6': 'Ocre',
  '6added2d-f00a-48fd-81e2-9f77f3447954': 'Beige',
  'd232b4ea-717f-4319-9212-903c5f7d038a': 'Lila',
  '2eb8cc85-119f-497e-808a-d78a57ac80b8': 'Fucsia',
};

export function inferCatalogImageColor(url: string): string | null {
  const assetId = url.split('?')[0]?.split('/').pop()?.replace(/\.[^.]+$/, '') ?? '';
  return COLOR_BY_IMAGE_ID[assetId] ?? null;
}
