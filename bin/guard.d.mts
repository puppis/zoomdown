import type { IncomingMessage } from 'node:http';
import type { Plugin } from 'vite';

/** Every address of this computer, the loopback and the network ones alike. */
export function ownAddresses(): Set<string>;
/** Whether a client address is this computer's: the loopback, or one of its own network addresses. */
export function isLocalAddress(address: string | undefined | null, own?: Set<string>): boolean;
/** Whether a request under `/__zoomdown/` asks the server to do something rather than to read. */
export function isAction(method: string | undefined, path: string): boolean;
/** Whether the request comes from a page of another site (or from no site at all, such as a sandboxed frame). */
export function fromOtherSite(headers: Record<string, string | string[] | undefined>): boolean;
/** Whether this client may act through the server: it is this computer, and not a page of another site. */
export function mayAct(request: Pick<IncomingMessage, 'socket' | 'headers'>, own: Set<string>): boolean;
/** Why the server refuses the request, or null when it may go on. */
export function refusal(request: Pick<IncomingMessage, 'url' | 'method' | 'socket' | 'headers'>, own: Set<string>): string | null;
/** The Vite plugin that refuses actions from other devices and other sites; it goes first among the plugins. */
export function localActions(): Plugin;
