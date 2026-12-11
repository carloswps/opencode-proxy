import packageJson from '../../package.json';

export const GATEWAY_VERSION: string =
  typeof packageJson.version === 'string' ? packageJson.version : '0.0.0';
