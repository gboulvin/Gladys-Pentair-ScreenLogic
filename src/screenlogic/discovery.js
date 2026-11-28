// -----------------------------------------------------------------------------
// Local discovery of the ScreenLogic gateways.
//
// The gateway answers an 8-byte UDP query broadcast on port 1444. The
// integration container sits on a Docker bridge network that LAN broadcasts
// never cross, so the Gladys core (host network) broadcasts the query on our
// behalf (`gladys.scanNetwork('udp-active-broadcast')`, declared in the
// manifest `network_discovery`) and relays the raw replies: this module forges
// the query and parses the replies, the core never interprets them.
// -----------------------------------------------------------------------------

import { createLogger } from '@gladysassistant/integration-sdk';
import { DISCOVERY_PORT, DISCOVERY_QUERY } from './constants.js';

const logger = createLogger({ name: 'discovery' });

// A gateway reply: int32 type (2 = ScreenLogic gateway), 4 bytes of IPv4,
// int16 port, uint8 gateway type, uint8 subtype, then the zero-padded name
// ("Pentair: XX-XX-XX"). 40 bytes in practice.
const GATEWAY_REPLY_TYPE = 2;
const MIN_REPLY_LENGTH = 40;

/**
 * Parse one gateway reply. Returns `null` for anything that is not one.
 * @param {Buffer} payload raw datagram
 * @param {string} sourceIp address the reply came from (unicast)
 */
export function parseGatewayReply(payload, sourceIp) {
  if (!Buffer.isBuffer(payload) || payload.length < MIN_REPLY_LENGTH) {
    return null;
  }
  if (payload.readInt32LE(0) !== GATEWAY_REPLY_TYPE) {
    return null;
  }
  const announcedIp = [4, 5, 6, 7].map((offset) => payload.readUInt8(offset)).join('.');
  const name = payload
    .toString('utf8', 12, Math.min(payload.length, 40))
    .replace(/\0.*$/s, '')
    .trim();
  return {
    // The source of the datagram is what unicast reaches; the announced
    // address is a fallback for a relayed reply without a source.
    host: sourceIp || announcedIp,
    port: payload.readUInt16LE(8) || 80,
    gatewayType: payload.readUInt8(10),
    gatewaySubtype: payload.readUInt8(11),
    name,
  };
}

/**
 * Ask the Gladys core to broadcast the discovery query and return the
 * gateways that answered, deduplicated by address.
 * @returns {Promise<Array<{ host, port, name, gatewayType, gatewaySubtype }>>}
 */
export async function discoverGateways(gladys, { timeoutSeconds = 3 } = {}) {
  const replies = await gladys.scanNetwork('udp-active-broadcast', {
    port: DISCOVERY_PORT,
    payload: DISCOVERY_QUERY,
    timeoutSeconds,
  });
  const gateways = new Map();
  for (const reply of replies ?? []) {
    const gateway = parseGatewayReply(
      Buffer.from(reply.payload_base64 ?? '', 'base64'),
      reply.source_ip,
    );
    if (gateway && !gateways.has(gateway.host)) {
      gateways.set(gateway.host, gateway);
    }
  }
  logger.info(`Discovery: ${gateways.size} ScreenLogic gateway(s) found`);
  return [...gateways.values()];
}
