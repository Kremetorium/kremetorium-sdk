import type { RpcProvider } from '../../src/client/RpcProvider.js';
import { KremetoriumError } from '../../src/errors/KremetoriumError.js';
import { IdlRegistry } from '../../src/programs/IdlRegistry.js';

export function getDevnetRpcUrl(): string {
  return process.env.KREMETORIUM_RPC_URL ?? 'https://api.devnet.solana.com';
}

export async function pickRecentSignature(args: {
  rpc: RpcProvider;
}): Promise<string> {
  const signatures = await args.rpc.getSignaturesForAddress(IdlRegistry.PROGRAM_IDS.COMPUTE_BUDGET, {
    commitment: 'confirmed',
    limit: 20
  });

  const sig = signatures.find((s) => typeof s.signature === 'string' && s.signature.length > 0)?.signature;
  if (sig) return sig;

  throw new KremetoriumError('NOT_FOUND', 'Unable to find a recent devnet transaction signature.', {
    details: { address: IdlRegistry.PROGRAM_IDS.COMPUTE_BUDGET.toBase58() }
  });
}
