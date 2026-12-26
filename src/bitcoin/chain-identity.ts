import { WitnessNetworkName } from '../protocol';

interface ChainIdentity {
  /** Name that Bitcoin Core reports. */
  chain: string;
  genesisHash: string;
  /** Every Signet has the same name and genesis block. Only the challenge tells them apart. */
  signetChallenge?: string;
}

const CHAINS: Record<WitnessNetworkName, ChainIdentity> = {
  mainnet: {
    chain: 'main',
    genesisHash: '000000000019d6689c085ae165831e934ff763ae46a2a6c172b3f1b60a8ce26f',
  },
  testnet3: {
    chain: 'test',
    genesisHash: '000000000933ea01ad0ee984209779baaec3ced90fa3f408719526f8d77f4943',
  },
  signet: {
    chain: 'signet',
    genesisHash: '00000008819873e925422c1ff0f99f7cc9bbb232af63a077a480a3633bee1ef6',
    signetChallenge:
      '512103ad5e0edad18cb1f0fc0d28a3d4f1f3e445640337489abb10404f2d1e086be430210359ef5021964fe22d6f8e05b2463c9540ce96883fe3b278760f048f5189f2e6c452ae',
  },
  regtest: {
    chain: 'regtest',
    genesisHash: '0f9188f13cb7b2c71f2a335e3a4fc328bf5beb436012afca590b1a11466e2206',
  },
};

/** Why this node must not be used for the network, or null when it is the right one. */
export function chainProblem(
  network: WitnessNetworkName,
  info: { chain: string; signet_challenge?: string },
): string | null {
  const expected = CHAINS[network];
  if (info.chain !== expected.chain) {
    return `Bitcoin Core chain ${info.chain} does not match WITNESS_NETWORK=${network}`;
  }
  // Older versions of Bitcoin Core do not report it. Unknown is not good enough.
  if (expected.signetChallenge && info.signet_challenge !== expected.signetChallenge) {
    return 'Bitcoin Core follows another Signet, or does not say which one';
  }
  return null;
}

export function genesisProblem(network: WitnessNetworkName, genesisHash: string): string | null {
  return genesisHash === CHAINS[network].genesisHash
    ? null
    : `Bitcoin Core has another first block than ${network}`;
}
