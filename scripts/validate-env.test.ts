import { describe, expect, it } from 'vitest';
import { validateEnv } from './validate-env';

const MAINNET_VARS = {
  NEXT_PUBLIC_MAINNET_SUBSCRIPTION_CONTRACT: 'CMAINNETSUBSCRIPTION',
  NEXT_PUBLIC_MAINNET_PLAN_CONTRACT: 'CMAINNETPLAN',
  NEXT_PUBLIC_MAINNET_REGISTRY_CONTRACT: 'CMAINNETREGISTRY',
  NEXT_PUBLIC_MAINNET_READ_ACCOUNT: 'GMAINNETREADACCOUNT',
};

const FULL_ENV = {
  ...MAINNET_VARS,
  NEXT_PUBLIC_DEFAULT_NETWORK: 'testnet',
};

describe('validateEnv', () => {
  it('passes on a clean checkout where every variable has a default', () => {
    expect(validateEnv({})).toEqual([]);
  });

  it('returns an empty array when all required vars are present', () => {
    const errors = validateEnv(FULL_ENV);
    expect(errors).toEqual([]);
  });

  it('reports a partially configured Mainnet', () => {
    const env: Record<string, string | undefined> = {
      NEXT_PUBLIC_DEFAULT_NETWORK: 'testnet',
      NEXT_PUBLIC_MAINNET_SUBSCRIPTION_CONTRACT: 'CMAINNETSUBSCRIPTION',
    };

    const errors = validateEnv(env);
    expect(errors.length).toBeGreaterThan(0);
    expect(errors.some((e) => /mainnet/i.test(e))).toBe(true);
  });

  it('reports an invalid NEXT_PUBLIC_DEFAULT_NETWORK', () => {
    const env: Record<string, string | undefined> = {
      ...FULL_ENV,
      NEXT_PUBLIC_DEFAULT_NETWORK: 'not-a-network',
    };

    const errors = validateEnv(env);
    expect(errors.length).toBeGreaterThan(0);
    expect(errors.some((e) => e.includes('NEXT_PUBLIC_DEFAULT_NETWORK'))).toBe(true);
  });
});