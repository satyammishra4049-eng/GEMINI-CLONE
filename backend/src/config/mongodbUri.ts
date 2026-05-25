import dns from 'dns';
import { logger } from '../utils/logger';

export type DnsDiagnostics = {
  srvResolved: boolean;
  txtResolved: boolean;
  hosts: string[];
  replicaSet: string | null;
  authSource: string;
  resolverUsed: string[];
  warnings: string[];
};

export type UriBuildResult = {
  uri: string;
  source: 'direct' | 'non-srv' | 'srv';
  diagnostics: DnsDiagnostics;
};

const PUBLIC_DNS = ['8.8.8.8', '1.1.1.1', '8.8.4.4'];

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/** Prefer IPv4 on Windows / Node 24 to avoid Atlas TLS issues with IPv6. */
export const configureDns = (servers?: string[]): void => {
  const list = servers?.length ? servers : PUBLIC_DNS;
  try {
    dns.setDefaultResultOrder('ipv4first');
    dns.setServers(list);
    logger.info('✅ DNS fallback initialized', { servers: list });
  } catch (error) {
    logger.warn('Could not configure process DNS servers', { error });
  }
};

const createResolver = (servers: string[]) => {
  const resolver = new dns.promises.Resolver();
  resolver.setServers(servers);
  return resolver;
};

/** Atlas shard host ac-<id>-shard-00-00.* → replicaSet atlas-<id>-shard-0 */
export const deriveReplicaSetFromHost = (hostname: string): string | null => {
  const match = hostname.match(/^ac-([a-z0-9]+)-shard-\d+/i);
  if (!match?.[1]) return null;
  return `atlas-${match[1]}-shard-0`;
};

const parseTxtParams = (txtRecords: string[][]): Record<string, string> => {
  const params: Record<string, string> = {};
  for (const record of txtRecords) {
    const joined = record.join('');
    for (const part of joined.split('&')) {
      const [key, value] = part.split('=');
      if (key && value) params[key.trim()] = value.trim();
    }
  }
  return params;
};

const mergeQueryParams = (
  existing: URLSearchParams,
  required: Record<string, string>
): string => {
  const merged = new URLSearchParams(existing);
  for (const [key, value] of Object.entries(required)) {
    if (!merged.has(key)) merged.set(key, value);
  }
  if (!merged.has('ssl') && !merged.has('tls')) {
    merged.set('ssl', 'true');
  }
  const serialized = merged.toString();
  return serialized ? `?${serialized}` : '';
};

export const sanitizeMongoUri = (uri: string): string => {
  try {
    const parsed = new URL(uri);
    if (parsed.password) parsed.password = '*****';
    return parsed.toString();
  } catch {
    return uri.replace(/:([^:@/]+)@/, ':*****@');
  }
};

export const resolveAtlasUri = async (
  inputUri: string,
  dnsServers: string[] = PUBLIC_DNS
): Promise<UriBuildResult> => {
  const diagnostics: DnsDiagnostics = {
    srvResolved: false,
    txtResolved: false,
    hosts: [],
    replicaSet: null,
    authSource: 'admin',
    resolverUsed: dnsServers,
    warnings: []
  };

  if (!inputUri.startsWith('mongodb+srv://')) {
    return { uri: inputUri, source: inputUri.startsWith('mongodb://') ? 'non-srv' : 'srv', diagnostics };
  }

  const parsed = new URL(inputUri);
  const srvHost = parsed.hostname;
  const srvName = `_mongodb._tcp.${srvHost}`;
  const dbName = parsed.pathname?.replace(/^\//, '') || '';
  const auth =
    parsed.username && parsed.password
      ? `${parsed.username}:${encodeURIComponent(parsed.password)}@`
      : parsed.username
        ? `${parsed.username}@`
        : '';

  let records: dns.SrvRecord[] = [];
  let txtRecords: string[][] = [];

  const resolvers = [
    { label: 'system', servers: dns.getServers().length ? dns.getServers() : dnsServers },
    { label: 'public', servers: dnsServers }
  ];

  for (const { label, servers } of resolvers) {
    const resolver = createResolver(servers);
    try {
      records = await resolver.resolveSrv(srvName);
      diagnostics.srvResolved = true;
      diagnostics.resolverUsed = servers;
      logger.info(`SRV records resolved via ${label} DNS`, {
        count: records.length,
        servers
      });
      break;
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : String(error);
      logger.warn(`SRV resolution failed (${label})`, { error: message });
      diagnostics.warnings.push(`SRV ${label}: ${message}`);
    }
  }

  if (!records.length) {
    throw new Error(
      `Unable to resolve MongoDB SRV for ${srvHost}. Configure MONGO_URI_DIRECT or fix DNS (Windows SRV often requires public DNS).`
    );
  }

  diagnostics.hosts = records.map((r) => `${r.name}:${r.port}`);

  for (const { label, servers } of resolvers) {
    const resolver = createResolver(servers);
    try {
      txtRecords = await resolver.resolveTxt(srvName);
      diagnostics.txtResolved = true;
      break;
    } catch {
      diagnostics.warnings.push(`TXT lookup failed (${label})`);
    }
  }

  const txtParams = parseTxtParams(txtRecords);
  const hostDerivedReplicaSet = deriveReplicaSetFromHost(records[0]?.name ?? '');
  const txtReplicaSet = txtParams.replicaSet ?? null;

  let replicaSet = hostDerivedReplicaSet ?? txtReplicaSet ?? null;
  if (hostDerivedReplicaSet && txtReplicaSet && hostDerivedReplicaSet !== txtReplicaSet) {
    diagnostics.warnings.push(
      `TXT replicaSet (${txtReplicaSet}) disagrees with host-derived (${hostDerivedReplicaSet}); using host-derived`
    );
    replicaSet = hostDerivedReplicaSet;
  }

  diagnostics.replicaSet = replicaSet;
  diagnostics.authSource = txtParams.authSource ?? 'admin';

  const hostList = diagnostics.hosts.join(',');
  const requiredParams: Record<string, string> = {
    authSource: diagnostics.authSource,
    retryWrites: parsed.searchParams.get('retryWrites') ?? 'true',
    w: parsed.searchParams.get('w') ?? 'majority',
    ssl: 'true'
  };
  if (replicaSet) requiredParams.replicaSet = replicaSet;

  const query = mergeQueryParams(parsed.searchParams, requiredParams);
  const path = dbName ? `/${dbName}` : '';
  const uri = `mongodb://${auth}${hostList}${path}${query}`;

  logger.info('Built non-SRV Atlas URI from SRV/TXT records', {
    hostCount: records.length,
    replicaSet,
    authSource: diagnostics.authSource
  });

  return { uri, source: 'non-srv', diagnostics };
};

export const buildMongoConnectionUri = async (
  rawUri: string,
  directUri?: string,
  dnsServers?: string[]
): Promise<UriBuildResult> => {
  const trimmedDirect = directUri?.trim();
  if (trimmedDirect?.startsWith('mongodb://')) {
    logger.info('Using explicit MONGO_URI_DIRECT (non-SRV)');
    return {
      uri: trimmedDirect,
      source: 'direct',
      diagnostics: {
        srvResolved: false,
        txtResolved: false,
        hosts: [],
        replicaSet: null,
        authSource: 'admin',
        resolverUsed: dnsServers ?? PUBLIC_DNS,
        warnings: []
      }
    };
  }

  const trimmed = rawUri.trim();
  if (!trimmed) {
    throw new Error('MONGO_URI is empty');
  }

  if (trimmed.startsWith('mongodb+srv://')) {
    return resolveAtlasUri(trimmed, dnsServers);
  }

  return {
    uri: trimmed,
    source: 'non-srv',
    diagnostics: {
      srvResolved: false,
      txtResolved: false,
      hosts: [],
      replicaSet: null,
      authSource: 'admin',
      resolverUsed: dnsServers ?? PUBLIC_DNS,
      warnings: []
    }
  };
};

export const fetchPublicIp = async (): Promise<string | null> => {
  const endpoints = ['https://api.ipify.org?format=json', 'https://ifconfig.me/ip'];
  for (const url of endpoints) {
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 5000);
      const response = await fetch(url, { signal: controller.signal });
      clearTimeout(timer);
      if (!response.ok) continue;
      const text = (await response.text()).trim();
      if (text.startsWith('{')) {
        const json = JSON.parse(text) as { ip?: string };
        return json.ip ?? null;
      }
      return text.split('\n')[0]?.trim() || null;
    } catch {
      await sleep(200);
    }
  }
  return null;
};
