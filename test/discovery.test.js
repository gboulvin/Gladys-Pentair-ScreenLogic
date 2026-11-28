import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createFakeGladys } from '@gladysassistant/integration-sdk/testing';
import { discoverGateways, parseGatewayReply } from '../src/screenlogic/discovery.js';
import { DISCOVERY_PORT, DISCOVERY_QUERY } from '../src/screenlogic/constants.js';

// A gateway reply, as the gateway sends it on the wire.
function gatewayReply({ ip = [192, 168, 1, 50], port = 80, name = 'Pentair: AB-CD-EF' } = {}) {
  const buffer = Buffer.alloc(40);
  buffer.writeInt32LE(2, 0);
  ip.forEach((byte, index) => buffer.writeUInt8(byte, 4 + index));
  buffer.writeUInt16LE(port, 8);
  buffer.writeUInt8(2, 10);
  buffer.writeUInt8(0, 11);
  buffer.write(name, 12, 'utf8');
  return buffer;
}

test('a gateway reply is parsed', () => {
  assert.deepEqual(parseGatewayReply(gatewayReply(), '192.168.1.50'), {
    host: '192.168.1.50',
    port: 80,
    gatewayType: 2,
    gatewaySubtype: 0,
    name: 'Pentair: AB-CD-EF',
  });
});

test('the announced address is used when the relay gives no source', () => {
  assert.equal(parseGatewayReply(gatewayReply({ ip: [10, 0, 0, 9] }), '').host, '10.0.0.9');
});

test('anything else than a gateway reply is ignored', () => {
  assert.equal(parseGatewayReply(Buffer.alloc(8), '1.2.3.4'), null);
  const wrongType = gatewayReply();
  wrongType.writeInt32LE(7, 0);
  assert.equal(parseGatewayReply(wrongType, '1.2.3.4'), null);
  assert.equal(parseGatewayReply('not a buffer', '1.2.3.4'), null);
});

test('discoverGateways asks the core to broadcast the query and dedups the replies', async () => {
  const reply = (sourceIp) => ({
    source_ip: sourceIp,
    source_port: 1444,
    payload_base64: gatewayReply().toString('base64'),
  });
  const gladys = createFakeGladys({
    scanResults: {
      'udp-active-broadcast': [
        reply('192.168.1.50'),
        reply('192.168.1.50'),
        reply('192.168.1.51'),
        { source_ip: '192.168.1.9', source_port: 1444, payload_base64: 'AAAA' },
      ],
    },
  });
  const gateways = await discoverGateways(gladys);
  assert.deepEqual(
    gateways.map((gateway) => gateway.host),
    ['192.168.1.50', '192.168.1.51'],
  );
  const [scan] = gladys.fake.scans;
  assert.equal(scan.type, 'udp-active-broadcast');
  assert.equal(scan.port, DISCOVERY_PORT);
  assert.equal(scan.payload_base64, DISCOVERY_QUERY.toString('base64'));
});
