import { setDefaultResultOrder } from 'node:dns';
import { setDefaultAutoSelectFamily } from 'node:net';

// Neon resolves to both IPv4 and IPv6. On hosts without an IPv6 route,
// Node's default family autoselection can hang before falling back to IPv4.
setDefaultResultOrder('ipv4first');
setDefaultAutoSelectFamily(false);
