export const PRODUCT_NAME = 'Chord';

// Upgrade the old default without clearing local threads, images, or custom names.
export function normalizeWorkspaceBrand(data) {
  if (data.brandingVersion === 1) return data;
  return {...data, name: data.name === 'Dotcord' ? PRODUCT_NAME : data.name, brandingVersion: 1};
}
