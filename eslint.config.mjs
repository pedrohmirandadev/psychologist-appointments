import nextVitals from 'eslint-config-next/core-web-vitals';

const config = [
  { ignores: ['coverage/**', '.vercel/**'] },
  ...nextVitals,
];

export default config;
