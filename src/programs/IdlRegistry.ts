import { PublicKey } from '@solana/web3.js';

export class IdlRegistry {
  static readonly PROGRAM_IDS = {
    SYSTEM_PROGRAM: new PublicKey('11111111111111111111111111111111'),
    COMPUTE_BUDGET: new PublicKey('ComputeBudget111111111111111111111111111111'),
    TOKEN_PROGRAM: new PublicKey('TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA'),
    TOKEN_2022_PROGRAM: new PublicKey('TokenzQdBNbLqP5VEhdkAS6EPFLC1PHnBqCXEpPxuEb'),
    ASSOCIATED_TOKEN_PROGRAM: new PublicKey('ATokenGPvbdGVxr1b2hvZbsiqW5xWH25efTNsLJA8knL')
  } as const;

  static getProgramLabel(programId: PublicKey | string): string | undefined {
    const id = typeof programId === 'string' ? programId : programId.toBase58();

    const entries: Array<[string, string]> = [
      [IdlRegistry.PROGRAM_IDS.SYSTEM_PROGRAM.toBase58(), 'system'],
      [IdlRegistry.PROGRAM_IDS.COMPUTE_BUDGET.toBase58(), 'compute_budget'],
      [IdlRegistry.PROGRAM_IDS.TOKEN_PROGRAM.toBase58(), 'spl_token'],
      [IdlRegistry.PROGRAM_IDS.TOKEN_2022_PROGRAM.toBase58(), 'spl_token_2022'],
      [IdlRegistry.PROGRAM_IDS.ASSOCIATED_TOKEN_PROGRAM.toBase58(), 'associated_token']
    ];

    return entries.find(([k]) => k === id)?.[1];
  }
}
