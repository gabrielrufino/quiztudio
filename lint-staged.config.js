export default {
  '{apps,packages}/**/*.{ts,tsx,js,jsx,mjs,cts,mts}': ['prettier --write'],
  '{apps,packages}/**/*.{json,md,mdx}': ['prettier --write'],
}
