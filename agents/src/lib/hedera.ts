import {
  AccountCreateTransaction,
  AccountId,
  Hbar,
  KeyList,
  PrivateKey,
  TopicCreateTransaction,
  TopicId,
  TopicMessageSubmitTransaction,
  WebClient,
} from "@hiero-ledger/sdk";
import type { Address } from "viem";
import { env } from "./env.js";
import { key, type Role } from "./keys.js";

/**
 * Hedera native services (HAPI) over gRPC-web: account creation and the Consensus Service.
 * EVM calls go through the JSON-RPC relay instead (see evm.ts).
 */
const clients = new Map<Role, WebClient>();

export function hederaKey(role: Role) {
  return PrivateKey.fromStringECDSA(key(role).privateKey.replace(/^0x/, ""));
}

export function hapi(role: Role): WebClient {
  const k = key(role);
  if (!k.hederaId) throw new Error(`${role} has no Hedera account yet (run setup:hedera)`);
  if (!clients.has(role)) {
    const client = WebClient.forTestnet();
    client.setOperator(AccountId.fromString(k.hederaId), hederaKey(role));
    client.setRequestTimeout(60_000);
    clients.set(role, client);
  }
  return clients.get(role)!;
}

export async function mirror<T = any>(p: string): Promise<T> {
  for (let attempt = 0; ; attempt++) {
    const res = await fetch(`${env.mirror}/api/v1${p}`);
    if (res.ok) return (await res.json()) as T;
    if (attempt >= 4 || (res.status !== 429 && res.status < 500)) {
      throw new Error(`mirror ${p}: ${res.status} ${await res.text()}`);
    }
    await new Promise((r) => setTimeout(r, 750 * (attempt + 1)));
  }
}

export async function hederaIdOf(evm: Address): Promise<string | undefined> {
  try {
    return (await mirror<{ account: string }>(`/accounts/${evm}`)).account;
  } catch {
    return undefined;
  }
}

/** Create a Hedera account whose EVM address is the alias of `role`'s ECDSA key. */
export async function createAliasedAccount(payer: Role, role: Role, initialHbar: number) {
  const client = hapi(payer);
  const pub = hederaKey(role).publicKey;
  const tx = await new AccountCreateTransaction()
    .setECDSAKeyWithAlias(pub)
    .setInitialBalance(new Hbar(initialHbar))
    .setAccountMemo(`CapyGuard ${role}`)
    .execute(client);
  const receipt = await tx.getReceipt(client);
  return receipt.accountId!.toString();
}

/** The crew topic only accepts messages signed by a crew member (threshold 1-of-N submit key). */
export async function createCrewTopic(admin: Role, crew: Role[], memo: string) {
  const client = hapi(admin);
  const submitKey = new KeyList(crew.map((r) => hederaKey(r).publicKey), 1);
  const tx = await new TopicCreateTransaction()
    .setTopicMemo(memo)
    .setAdminKey(hederaKey(admin).publicKey)
    .setSubmitKey(submitKey)
    .execute(client);
  const receipt = await tx.getReceipt(client);
  return receipt.topicId!.toString();
}

export interface Published {
  seq: number;
  txId: string;
}

export async function publish(role: Role, topicId: string, message: object): Promise<Published> {
  const client = hapi(role);
  const body = JSON.stringify(message);
  if (Buffer.byteLength(body) > 1024) throw new Error(`HCS message too large (${Buffer.byteLength(body)} bytes)`);
  const tx = await new TopicMessageSubmitTransaction().setTopicId(TopicId.fromString(topicId)).setMessage(body).execute(client);
  const receipt = await tx.getReceipt(client);
  return { seq: Number(receipt.topicSequenceNumber), txId: tx.transactionId.toString() };
}

export interface TopicMessage<T = any> {
  seq: number;
  consensusAt: string;
  payer: string;
  message: T;
}

export async function topicMessages<T = any>(topicId: string, afterSeq = 0, limit = 100): Promise<TopicMessage<T>[]> {
  const data = await mirror<{ messages: any[] }>(
    `/topics/${topicId}/messages?sequencenumber=gt:${afterSeq}&limit=${limit}&order=asc`,
  );
  return data.messages.map((m) => ({
    seq: m.sequence_number,
    consensusAt: m.consensus_timestamp,
    payer: m.payer_account_id,
    message: safeJson(Buffer.from(m.message, "base64").toString("utf8")),
  }));
}

function safeJson(s: string) {
  try {
    return JSON.parse(s);
  } catch {
    return { text: s };
  }
}
