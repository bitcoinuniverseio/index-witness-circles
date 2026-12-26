import { ConfigService } from '@nestjs/config';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { BitcoinRpcClient } from '../src/bitcoin/bitcoin-rpc.client';
import { BitcoinZmqService } from '../src/bitcoin/bitcoin-zmq.service';
import { chainProblem, genesisProblem } from '../src/bitcoin/chain-identity';
import { AppConfiguration } from '../src/config/configuration';
import { IndexerCoordinator } from '../src/indexer/indexer.coordinator';
import { IndexerLeaseService } from '../src/indexer/indexer-lease.service';
import { IndexerStore } from '../src/indexer/indexer.store';
import { MempoolService } from '../src/indexer/mempool.service';
import { ReorgService } from '../src/indexer/reorg.service';
import { SyncStatusService } from '../src/indexer/sync-status.service';

const GENESIS = '00000008819873e925422c1ff0f99f7cc9bbb232af63a077a480a3633bee1ef6';
const CHALLENGE =
  '512103ad5e0edad18cb1f0fc0d28a3d4f1f3e445640337489abb10404f2d1e086be430210359ef5021964fe22d6f8e05b2463c9540ce96883fe3b278760f048f5189f2e6c452ae';

describe('chain identity', () => {
  it('accepts only the Signet with the known challenge', () => {
    expect(chainProblem('signet', { chain: 'signet', signet_challenge: CHALLENGE })).toBeNull();
    expect(chainProblem('signet', { chain: 'signet', signet_challenge: '51' })).toMatch(/another/);
    expect(chainProblem('signet', { chain: 'signet' })).toMatch(/does not say/);
    expect(chainProblem('signet', { chain: 'main' })).toMatch(/does not match/);
    expect(chainProblem('mainnet', { chain: 'main' })).toBeNull();
  });

  it('compares the first block', () => {
    expect(genesisProblem('signet', GENESIS)).toBeNull();
    expect(genesisProblem('mainnet', GENESIS)).toMatch(/another first block/);
  });

  it.each([
    ['another challenge', { chain: 'signet', signet_challenge: '51' }, GENESIS],
    ['another first block', { chain: 'signet', signet_challenge: CHALLENGE }, '00'.repeat(32)],
  ])('does not start on a node with %s', async (_name, info, genesis) => {
    const zmq = { start: jest.fn() };
    const lease = { start: jest.fn() };
    const coordinator = new IndexerCoordinator(
      {
        get: (key: string) => (key === 'network' ? 'signet' : { enabled: true }),
      } as unknown as ConfigService<AppConfiguration, true>,
      {
        getBlockchainInfo: jest.fn().mockResolvedValue({ blocks: 1, ...info }),
        getBlockHash: jest.fn().mockResolvedValue(genesis),
      } as unknown as BitcoinRpcClient,
      zmq as unknown as BitcoinZmqService,
      {} as IndexerStore,
      {} as MempoolService,
      {} as ReorgService,
      { patch: jest.fn() } as unknown as SyncStatusService,
      {} as EventEmitter2,
      lease as unknown as IndexerLeaseService,
    );
    await expect(coordinator.onApplicationBootstrap()).rejects.toThrow();
    expect(zmq.start).not.toHaveBeenCalled();
    expect(lease.start).not.toHaveBeenCalled();
  });
});
