import {
  Connection,
  type ConnectionConfig,
  type Finality,
  type AccountInfo,
  type GetAccountInfoConfig,
  type GetMultipleAccountsConfig,
  type GetProgramAccountsConfig,
  type GetSlotConfig,
  type PublicKey,
  type RpcResponseAndContext,
  type SignatureStatus,
  type ConfirmedSignatureInfo,
  type VersionedTransactionResponse
} from '@solana/web3.js';

import { KremetoriumError } from '../errors/KremetoriumError.js';

export type RpcProviderConfig = {
  endpoint: string;
  commitment?: Finality;
  confirmTransactionInitialTimeoutMs?: number;
  httpHeaders?: Record<string, string>;
};

export class RpcProvider {
  public readonly endpoint: string;
  public readonly commitment: Finality | undefined;

  private readonly connection: Connection;

  constructor(config: RpcProviderConfig) {
    if (config.endpoint.trim().length === 0) {
      throw KremetoriumError.invalidArgument('RPC endpoint must be a non-empty string.');
    }

    this.endpoint = config.endpoint;
    this.commitment = config.commitment;

    const connConfig: ConnectionConfig = {
      ...(config.commitment ? { commitment: config.commitment } : {}),
      ...(config.confirmTransactionInitialTimeoutMs !== undefined
        ? { confirmTransactionInitialTimeout: config.confirmTransactionInitialTimeoutMs }
        : {}),
      ...(config.httpHeaders ? { httpHeaders: config.httpHeaders } : {})
    };

    this.connection = new Connection(this.endpoint, connConfig);
  }

  getConnection(): Connection {
    return this.connection;
  }

  async getGenesisHash(): Promise<string> {
    try {
      return await this.connection.getGenesisHash();
    } catch (error) {
      throw KremetoriumError.rpc('Failed to read genesis hash from RPC.', error, {
        endpoint: this.endpoint
      });
    }
  }

  async getSlot(config?: GetSlotConfig): Promise<number> {
    try {
      return await this.connection.getSlot(config);
    } catch (error) {
      throw KremetoriumError.rpc('Failed to read slot from RPC.', error, { endpoint: this.endpoint });
    }
  }

  async getTransaction(
    signature: string,
    config: {
      commitment?: Finality;
      maxSupportedTransactionVersion: number;
    }
  ): Promise<VersionedTransactionResponse | null> {
    try {
      return await this.connection.getTransaction(signature, {
        maxSupportedTransactionVersion: config.maxSupportedTransactionVersion,
        ...(config.commitment ? { commitment: config.commitment } : {})
      });
    } catch (error) {
      throw KremetoriumError.rpc('Failed to read transaction from RPC.', error, {
        endpoint: this.endpoint,
        signature
      });
    }
  }

  async getSignatureStatus(
    signature: string
  ): Promise<RpcResponseAndContext<SignatureStatus | null> | null> {
    try {
      return await this.connection.getSignatureStatus(signature, { searchTransactionHistory: true });
    } catch (error) {
      throw KremetoriumError.rpc('Failed to read signature status from RPC.', error, {
        endpoint: this.endpoint,
        signature
      });
    }
  }

  async getSignaturesForAddress(
    address: PublicKey,
    config?: { limit?: number; before?: string; until?: string; commitment?: Finality }
  ): Promise<ConfirmedSignatureInfo[]> {
    try {
      return await this.connection.getSignaturesForAddress(
        address,
        {
          ...(config?.before ? { before: config.before } : {}),
          ...(config?.until ? { until: config.until } : {}),
          ...(config?.limit !== undefined ? { limit: config.limit } : {})
        },
        config?.commitment
      );
    } catch (error) {
      throw KremetoriumError.rpc('Failed to read signatures for address from RPC.', error, {
        endpoint: this.endpoint,
        address: address.toBase58()
      });
    }
  }

  async getBlock(
    slot: number,
    config: { maxSupportedTransactionVersion: number }
  ): Promise<{
    blockTime: number | null;
    signatures: string[];
  } | null> {
    try {
      const block: unknown = await this.connection.getBlock(slot, {
        maxSupportedTransactionVersion: config.maxSupportedTransactionVersion,
        transactionDetails: 'signatures',
        rewards: false
      });
      if (!block) return null;

      // web3.js typing for `transactionDetails: 'signatures'` has historically lagged behind
      // RPC response shape. We validate at runtime and fail hard on mismatch.
      const b = block as { blockTime?: number | null; signatures?: unknown };
      const signatures = b.signatures;
      if (!Array.isArray(signatures) || !signatures.every((s) => typeof s === 'string')) {
        throw KremetoriumError.invariant('RPC returned unexpected block signature shape.', {
          slot
        });
      }

      return {
        blockTime: b.blockTime ?? null,
        signatures
      };
    } catch (error) {
      throw KremetoriumError.rpc('Failed to read block from RPC.', error, {
        endpoint: this.endpoint,
        slot
      });
    }
  }

  async getMultipleAccountsInfo(
    pubkeys: PublicKey[],
    config?: GetMultipleAccountsConfig
  ): Promise<(AccountInfo<Buffer> | null)[]> {
    try {
      return await this.connection.getMultipleAccountsInfo(pubkeys, config);
    } catch (error) {
      throw KremetoriumError.rpc('Failed to read multiple accounts from RPC.', error, {
        endpoint: this.endpoint,
        count: pubkeys.length
      });
    }
  }

  async getAccountInfo(
    pubkey: PublicKey,
    config?: GetAccountInfoConfig
  ): Promise<AccountInfo<Buffer> | null> {
    try {
      return await this.connection.getAccountInfo(pubkey, config);
    } catch (error) {
      throw KremetoriumError.rpc('Failed to read account info from RPC.', error, {
        endpoint: this.endpoint,
        pubkey: pubkey.toBase58()
      });
    }
  }

  async getProgramAccounts(
    programId: PublicKey,
    config?: GetProgramAccountsConfig
  ): Promise<ReadonlyArray<{ pubkey: PublicKey; account: AccountInfo<Buffer> }>> {
    try {
      return await this.connection.getProgramAccounts(programId, config);
    } catch (error) {
      throw KremetoriumError.rpc('Failed to read program accounts from RPC.', error, {
        endpoint: this.endpoint,
        programId: programId.toBase58()
      });
    }
  }
}
