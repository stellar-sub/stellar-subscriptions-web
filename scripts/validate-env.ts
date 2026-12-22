import { existsSync, readFileSync } from 'fs';
import { pathToFileURL } from 'url';

/** Minimal `.env` parser: `KEY=value`, optional quotes, `#` comments. */
function parse(contents: string): Record<string, string> {
  const out: Record<string, string> = {};
  for (const rawLine of contents.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (line.length === 0 || line.startsWith('#')) {
      continue;
    }
    const eq = line.indexOf('=');
    if (eq === -1) {
      continue;
    }
    const key = line.slice(0, eq).trim();
    let value = line.slice(eq + 1).trim();
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }
    if (key.length > 0) {
      out[key] = value;
    }
  }
  return out;
}

/**
 * Variables that have no fallback in `lib/` and therefore must be set.
 * Everything else (RPC URLs, contract ids, read accounts, the default network)
 * has a built-in default and is optional.
 */
const REQUIRED_VARS: readonly string[] = [];

const MAINNET_CONTRACT_VARS = [
  'NEXT_PUBLIC_MAINNET_SUBSCRIPTION_CONTRACT',
  'NEXT_PUBLIC_MAINNET_PLAN_CONTRACT',
  'NEXT_PUBLIC_MAINNET_REGISTRY_CONTRACT',
] as const;

const MAINNET_READ_ACCOUNT = 'NEXT_PUBLIC_MAINNET_READ_ACCOUNT';

const VALID_NETWORKS = ['testnet', 'mainnet'] as const;

function isSet(value: string | undefined): boolean {
  return typeof value === 'string' && value.trim().length > 0;
}

export function validateEnv(env: NodeJS.ProcessEnv): string[] {
  const errors: string[] = [];

  const defaultNetwork = env.NEXT_PUBLIC_DEFAULT_NETWORK;
  if (isSet(defaultNetwork) && !VALID_NETWORKS.includes(defaultNetwork as (typeof VALID_NETWORKS)[number])) {
    errors.push(
      `NEXT_PUBLIC_DEFAULT_NETWORK has invalid value "${defaultNetwork}" (expected one of: ${VALID_NETWORKS.join(', ')})`,
    );
  }

  for (const name of REQUIRED_VARS) {
    if (!isSet(env[name])) {
      errors.push(`${name} is required`);
    }
  }

  const setMainnetVars = MAINNET_CONTRACT_VARS.filter((name) => isSet(env[name]));
  const anyMainnetSet = setMainnetVars.length > 0 || isSet(env[MAINNET_READ_ACCOUNT]);

  if (anyMainnetSet) {
    for (const name of MAINNET_CONTRACT_VARS) {
      if (!isSet(env[name])) {
        errors.push(
          `${name} is required when any mainnet contract variable is set (mainnet vars must be all-or-nothing)`,
        );
      }
    }
    if (!isSet(env[MAINNET_READ_ACCOUNT])) {
      errors.push(
        `${MAINNET_READ_ACCOUNT} is required when any mainnet contract variable is set (mainnet vars must be all-or-nothing)`,
      );
    }
  }

  return errors;
}

/**
 * Loads `.env` files the way Next.js does, in Next's precedence order:
 * `.env.$(NODE_ENV).local`, `.env.local` (skipped when NODE_ENV is `test`),
 * `.env.$(NODE_ENV)`, `.env`. Existing `process.env` values win, so real
 * environment variables (CI, Vercel) are never overwritten.
 */
export function loadEnvFiles(mode: string = process.env.NODE_ENV ?? 'development'): void {
  const files = [
    `.env.${mode}.local`,
    ...(mode === 'test' ? [] : ['.env.local']),
    `.env.${mode}`,
    '.env',
  ];

  for (const file of files) {
    if (!existsSync(file)) {
      continue;
    }
    const parsed = parse(readFileSync(file, 'utf8'));
    for (const [key, value] of Object.entries(parsed)) {
      if (process.env[key] === undefined) {
        process.env[key] = value;
      }
    }
  }
}

function isCliEntry(): boolean {
  const entry = process.argv[1];
  if (!entry) {
    return false;
  }
  try {
    return import.meta.url === pathToFileURL(entry).href;
  } catch {
    return false;
  }
}

if (isCliEntry()) {
  loadEnvFiles();
  const errors = validateEnv(process.env);
  if (errors.length > 0) {
    for (const error of errors) {
      console.error(`Missing or invalid env var: ${error}`);
    }
    process.exit(1);
  } else {
    console.log('Environment variables OK');
    process.exit(0);
  }
}