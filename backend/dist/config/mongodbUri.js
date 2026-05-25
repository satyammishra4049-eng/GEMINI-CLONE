"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.fetchPublicIp = exports.buildMongoConnectionUri = exports.resolveAtlasUri = exports.sanitizeMongoUri = exports.deriveReplicaSetFromHost = exports.configureDns = void 0;
const dns_1 = __importDefault(require("dns"));
const logger_1 = require("../utils/logger");
const PUBLIC_DNS = ['8.8.8.8', '1.1.1.1', '8.8.4.4'];
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
/** Prefer IPv4 on Windows / Node 24 to avoid Atlas TLS issues with IPv6. */
const configureDns = (servers) => {
    const list = servers?.length ? servers : PUBLIC_DNS;
    try {
        dns_1.default.setDefaultResultOrder('ipv4first');
        dns_1.default.setServers(list);
        logger_1.logger.info('✅ DNS fallback initialized', { servers: list });
    }
    catch (error) {
        logger_1.logger.warn('Could not configure process DNS servers', { error });
    }
};
exports.configureDns = configureDns;
const createResolver = (servers) => {
    const resolver = new dns_1.default.promises.Resolver();
    resolver.setServers(servers);
    return resolver;
};
/** Atlas shard host ac-<id>-shard-00-00.* → replicaSet atlas-<id>-shard-0 */
const deriveReplicaSetFromHost = (hostname) => {
    const match = hostname.match(/^ac-([a-z0-9]+)-shard-\d+/i);
    if (!match?.[1])
        return null;
    return `atlas-${match[1]}-shard-0`;
};
exports.deriveReplicaSetFromHost = deriveReplicaSetFromHost;
const parseTxtParams = (txtRecords) => {
    const params = {};
    for (const record of txtRecords) {
        const joined = record.join('');
        for (const part of joined.split('&')) {
            const [key, value] = part.split('=');
            if (key && value)
                params[key.trim()] = value.trim();
        }
    }
    return params;
};
const mergeQueryParams = (existing, required) => {
    const merged = new URLSearchParams(existing);
    for (const [key, value] of Object.entries(required)) {
        if (!merged.has(key))
            merged.set(key, value);
    }
    if (!merged.has('ssl') && !merged.has('tls')) {
        merged.set('ssl', 'true');
    }
    const serialized = merged.toString();
    return serialized ? `?${serialized}` : '';
};
const sanitizeMongoUri = (uri) => {
    try {
        const parsed = new URL(uri);
        if (parsed.password)
            parsed.password = '*****';
        return parsed.toString();
    }
    catch {
        return uri.replace(/:([^:@/]+)@/, ':*****@');
    }
};
exports.sanitizeMongoUri = sanitizeMongoUri;
const resolveAtlasUri = async (inputUri, dnsServers = PUBLIC_DNS) => {
    const diagnostics = {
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
    const auth = parsed.username && parsed.password
        ? `${parsed.username}:${encodeURIComponent(parsed.password)}@`
        : parsed.username
            ? `${parsed.username}@`
            : '';
    let records = [];
    let txtRecords = [];
    const resolvers = [
        { label: 'system', servers: dns_1.default.getServers().length ? dns_1.default.getServers() : dnsServers },
        { label: 'public', servers: dnsServers }
    ];
    for (const { label, servers } of resolvers) {
        const resolver = createResolver(servers);
        try {
            records = await resolver.resolveSrv(srvName);
            diagnostics.srvResolved = true;
            diagnostics.resolverUsed = servers;
            logger_1.logger.info(`SRV records resolved via ${label} DNS`, {
                count: records.length,
                servers
            });
            break;
        }
        catch (error) {
            const message = error instanceof Error ? error.message : String(error);
            logger_1.logger.warn(`SRV resolution failed (${label})`, { error: message });
            diagnostics.warnings.push(`SRV ${label}: ${message}`);
        }
    }
    if (!records.length) {
        throw new Error(`Unable to resolve MongoDB SRV for ${srvHost}. Configure MONGO_URI_DIRECT or fix DNS (Windows SRV often requires public DNS).`);
    }
    diagnostics.hosts = records.map((r) => `${r.name}:${r.port}`);
    for (const { label, servers } of resolvers) {
        const resolver = createResolver(servers);
        try {
            txtRecords = await resolver.resolveTxt(srvName);
            diagnostics.txtResolved = true;
            break;
        }
        catch {
            diagnostics.warnings.push(`TXT lookup failed (${label})`);
        }
    }
    const txtParams = parseTxtParams(txtRecords);
    const hostDerivedReplicaSet = (0, exports.deriveReplicaSetFromHost)(records[0]?.name ?? '');
    const txtReplicaSet = txtParams.replicaSet ?? null;
    let replicaSet = hostDerivedReplicaSet ?? txtReplicaSet ?? null;
    if (hostDerivedReplicaSet && txtReplicaSet && hostDerivedReplicaSet !== txtReplicaSet) {
        diagnostics.warnings.push(`TXT replicaSet (${txtReplicaSet}) disagrees with host-derived (${hostDerivedReplicaSet}); using host-derived`);
        replicaSet = hostDerivedReplicaSet;
    }
    diagnostics.replicaSet = replicaSet;
    diagnostics.authSource = txtParams.authSource ?? 'admin';
    const hostList = diagnostics.hosts.join(',');
    const requiredParams = {
        authSource: diagnostics.authSource,
        retryWrites: parsed.searchParams.get('retryWrites') ?? 'true',
        w: parsed.searchParams.get('w') ?? 'majority',
        ssl: 'true'
    };
    if (replicaSet)
        requiredParams.replicaSet = replicaSet;
    const query = mergeQueryParams(parsed.searchParams, requiredParams);
    const path = dbName ? `/${dbName}` : '';
    const uri = `mongodb://${auth}${hostList}${path}${query}`;
    logger_1.logger.info('Built non-SRV Atlas URI from SRV/TXT records', {
        hostCount: records.length,
        replicaSet,
        authSource: diagnostics.authSource
    });
    return { uri, source: 'non-srv', diagnostics };
};
exports.resolveAtlasUri = resolveAtlasUri;
const buildMongoConnectionUri = async (rawUri, directUri, dnsServers) => {
    const trimmedDirect = directUri?.trim();
    if (trimmedDirect?.startsWith('mongodb://')) {
        logger_1.logger.info('Using explicit MONGO_URI_DIRECT (non-SRV)');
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
        return (0, exports.resolveAtlasUri)(trimmed, dnsServers);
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
exports.buildMongoConnectionUri = buildMongoConnectionUri;
const fetchPublicIp = async () => {
    const endpoints = ['https://api.ipify.org?format=json', 'https://ifconfig.me/ip'];
    for (const url of endpoints) {
        try {
            const controller = new AbortController();
            const timer = setTimeout(() => controller.abort(), 5000);
            const response = await fetch(url, { signal: controller.signal });
            clearTimeout(timer);
            if (!response.ok)
                continue;
            const text = (await response.text()).trim();
            if (text.startsWith('{')) {
                const json = JSON.parse(text);
                return json.ip ?? null;
            }
            return text.split('\n')[0]?.trim() || null;
        }
        catch {
            await sleep(200);
        }
    }
    return null;
};
exports.fetchPublicIp = fetchPublicIp;
