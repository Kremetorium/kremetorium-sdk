import bs58 from 'bs58';

import { PublicKey } from '@solana/web3.js';

import { KremetoriumError } from '../errors/KremetoriumError.js';

export function assertSignatureBase58(signature: string): void {
  if (signature.trim().length === 0) {
    throw KremetoriumError.invalidArgument('Signature must be a non-empty string.');
  }

  let decoded: Uint8Array;
  try {
    decoded = bs58.decode(signature);
  } catch (error) {
    throw KremetoriumError.invalidArgument('Signature must be valid base58.', {
      signature,
      cause: error
    });
  }

  if (decoded.length !== 64) {
    throw KremetoriumError.invalidArgument('Signature must decode to 64 bytes.', {
      signature,
      decodedLength: decoded.length
    });
  }
}

export function parsePublicKey(value: string, context?: string): PublicKey {
  if (value.trim().length === 0) {
    throw KremetoriumError.invalidArgument('Public key must be a non-empty string.', {
      context
    });
  }

  try {
    return new PublicKey(value);
  } catch (error) {
    throw KremetoriumError.invalidArgument('Public key must be valid base58-encoded 32 bytes.', {
      value,
      context,
      cause: error
    });
  }
}
