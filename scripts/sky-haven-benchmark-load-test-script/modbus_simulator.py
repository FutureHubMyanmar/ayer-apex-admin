#!/usr/bin/env python3
"""Disposable Modbus TCP FC01/FC05 relay simulator; never connects to devices."""
import argparse
import asyncio
import struct

coils = {}


def respond(unit, pdu):
    if len(pdu) != 5:
        return bytes([pdu[0] | 128, 3])
    fc, address, value = struct.unpack('>BHH', pdu)
    if fc == 5:
        if value not in (0, 0xff00):
            return bytes([fc | 128, 3])
        coils[(unit, address)] = value == 0xff00
        return pdu
    if fc == 1:
        if not 1 <= value <= 2000 or address + value > 65536:
            return bytes([fc | 128, 3])
        bits = bytearray((value + 7) // 8)
        for i in range(value):
            if coils.get((unit, address + i), False):
                bits[i // 8] |= 1 << (i % 8)
        return bytes([fc, len(bits)]) + bits
    return bytes([fc | 128, 1])


async def client(reader, writer):
    try:
        while True:
            header = await asyncio.wait_for(reader.readexactly(7), 30)
            transaction, protocol, length, unit = struct.unpack('>HHHB', header)
            if protocol != 0 or not 2 <= length <= 254:
                break
            pdu = await asyncio.wait_for(reader.readexactly(length - 1), 30)
            reply = respond(unit, pdu)
            writer.write(struct.pack('>HHHB', transaction, 0, len(reply) + 1, unit) + reply)
            await writer.drain()
    except (asyncio.IncompleteReadError, asyncio.TimeoutError, ConnectionError):
        pass
    finally:
        writer.close()
        await writer.wait_closed()


async def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--bind', default='127.0.0.1')
    parser.add_argument('--port', type=int, default=1502)
    args = parser.parse_args()
    server = await asyncio.start_server(client, args.bind, args.port)
    print(f'BENCH simulator listening on {args.bind}:{args.port}; restrict access to application EC2.')
    async with server:
        await server.serve_forever()


if __name__ == '__main__':
    try:
        asyncio.run(main())
    except KeyboardInterrupt:
        pass
