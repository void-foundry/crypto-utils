import { z } from 'zod';

export const ChainConfig = z.object({
  chainId: z.number().int().positive(),
  name: z.string(),
  rpcUrl: z.string().url(),
  explorerUrl: z.string().url(),
  nativeTokenSymbol: z.string(),
  maxReorgDepthBlocks: z.number().int().positive().optional(),
  pendingTimeoutSeconds: z.number().int().positive().optional(),
});

export const BlockchainTx = z.object({
  hash: z.string(),
  from: z.string(),
  to: z.string().nullable(),
  blockNumber: z.string(),
  chainId: z.number(),
  status: z.enum(['pending', 'confirmed', 'failed']),
});

export const TokenTransfer = z.object({
  transactionHash: z.string(),
  logIndex: z.number(),
  blockNumber: z.string(),
  tokenAddress: z.string(),
  from: z.string(),
  to: z.string(),
  value: z.string(),
  tokenStandard: z.literal('ERC-20'),
  chainId: z.number(),
});

export const TxReceipt = z.object({
  transactionHash: z.string(),
  blockNumber: z.string(),
  status: z.number(),
  logs: z.array(z.record(z.any())),
});

export type ChainConfig = z.infer<typeof ChainConfig>;
export type BlockchainTx = z.infer<typeof BlockchainTx>;
export type TokenTransfer = z.infer<typeof TokenTransfer>;
export type TxReceipt = z.infer<typeof TxReceipt>;
