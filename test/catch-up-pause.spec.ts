import { ConfigService } from '@nestjs/config';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { BitcoinRpcClient } from '../src/bitcoin/bitcoin-rpc.client';
import { BitcoinZmqService } from '../src/bitcoin/bitcoin-zmq.service';
import { AppConfiguration } from '../src/config/configuration';
import { IndexerCoordinator } from '../src/indexer/indexer.coordinator';
import { IndexerLeaseHandle, IndexerLeaseService } from '../src/indexer/indexer-lease.service';
import { IndexerStore } from '../src/indexer/indexer.store';
import { MempoolService } from '../src/indexer/mempool.service';
import { ReorgService } from '../src/indexer/reorg.service';
import { SyncStatusService } from '../src/indexer/sync-status.service';

const PAUSE = 7;

async function pausesUntil(target: number, catchUpPauseMs: number): Promise<number> {
  let tipHeight = 0;
  const coordinator = new IndexerCoordinator(
    {
      get: (key: string) =>
        key === 'network' ? 'regtest' : { enabled: true, confirmations: 2, catchUpPauseMs },
    } as unknown as ConfigService<AppConfiguration, true>,
    {
      getBlockHash: async (height: number) => String(height),
      getBlock: async () => ({ transactions: [] }),
    } as unknown as BitcoinRpcClient,
    {} as BitcoinZmqService,
    {
      getCheckpoint: async () => ({ tipHeight }),
      processBlock: async () => {
        tipHeight += 1;
        return { circles: [], closures: [] };
      },
    } as unknown as IndexerStore,
    {} as MempoolService,
    {} as ReorgService,
    { patch: jest.fn() } as unknown as SyncStatusService,
    { emit: jest.fn() } as unknown as EventEmitter2,
    { isCurrent: () => true } as unknown as IndexerLeaseService,
  );
  const timer = jest.spyOn(global, 'setTimeout');
  try {
    await (
      coordinator as unknown as {
        syncUntil(target: number, handle: IndexerLeaseHandle): Promise<void>;
      }
    ).syncUntil(target, {} as IndexerLeaseHandle);
    expect(tipHeight).toBe(target);
    return timer.mock.calls.filter(([, milliseconds]) => milliseconds === PAUSE).length;
  } finally {
    timer.mockRestore();
  }
}

describe('pause while catching up', () => {
  it('waits after old blocks and never near the tip', async () => {
    await expect(pausesUntil(6, PAUSE)).resolves.toBe(3);
    await expect(pausesUntil(2, PAUSE)).resolves.toBe(0);
  });

  it('is off by default', async () => {
    await expect(pausesUntil(6, 0)).resolves.toBe(0);
  });
});
