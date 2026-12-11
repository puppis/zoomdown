import { describe, expect, it } from 'vitest';
import { fromOtherSite, isAction, isLocalAddress, mayAct, refusal } from '../bin/guard.mjs';

// This computer: the loopback and one network address; a tablet or a stranger elsewhere on the network.
const own = new Set(['::1', '127.0.0.1', '192.168.1.20', 'fe80::1']);
const HOST = '192.168.1.20:8765';

function request(method: string, url: string, address: string, headers: Record<string, string> = {}) {
  return { method, url, socket: { remoteAddress: address }, headers: { host: HOST, ...headers } } as never;
}

describe('who may act through the preview server', () => {
  it('counts the loopback and the computer\'s own addresses as this computer, in every spelling', () => {
    expect(isLocalAddress('127.0.0.1', own)).toBe(true);
    expect(isLocalAddress('127.0.0.2', own)).toBe(true);
    expect(isLocalAddress('::1', own)).toBe(true);
    expect(isLocalAddress('::ffff:127.0.0.1', own)).toBe(true);
    expect(isLocalAddress('::ffff:192.168.1.20', own)).toBe(true);
    expect(isLocalAddress('FE80::1%en0', own)).toBe(true);
    expect(isLocalAddress('192.168.1.31', own)).toBe(false);
    expect(isLocalAddress('::ffff:10.0.0.5', own)).toBe(false);
    expect(isLocalAddress(undefined, own)).toBe(false);
  });

  it('treats every change, and the editor sync\'s jump and edit even when read, as actions; reading is no action', () => {
    expect(isAction('PUT', '/__zoomdown/whiteboard')).toBe(true);
    expect(isAction('POST', '/__zoomdown/recordings')).toBe(true);
    expect(isAction('DELETE', '/__zoomdown/recordings')).toBe(true);
    expect(isAction('POST', '/__zoomdown/render')).toBe(true);
    expect(isAction('POST', '/__zoomdown/export')).toBe(true);
    expect(isAction('GET', '/__zoomdown/sync/edit')).toBe(true);
    expect(isAction('GET', '/__ZOOMDOWN/SYNC/jump')).toBe(true);
    expect(isAction('GET', '/__zoomdown/sync/')).toBe(false);
    expect(isAction('GET', '/__zoomdown/recordings')).toBe(false);
    expect(isAction('HEAD', '/__zoomdown/whiteboard')).toBe(false);
    expect(isAction('GET', '/__zoomdown/pad.json')).toBe(false);
    expect(isAction('POST', '/src/main.ts')).toBe(false);
  });

  it('knows a page of another site by its Origin or its Sec-Fetch-Site, and lets the server\'s own pages and commands through', () => {
    expect(fromOtherSite({ host: HOST })).toBe(false);
    expect(fromOtherSite({ host: HOST, origin: `http://${HOST}`, 'sec-fetch-site': 'same-origin' })).toBe(false);
    expect(fromOtherSite({ host: HOST, 'sec-fetch-site': 'none' })).toBe(false);
    expect(fromOtherSite({ host: HOST, origin: 'https://example.org' })).toBe(true);
    expect(fromOtherSite({ host: HOST, origin: 'null' })).toBe(true);
    expect(fromOtherSite({ host: HOST, 'sec-fetch-site': 'cross-site' })).toBe(true);
    expect(fromOtherSite({ host: HOST, 'sec-fetch-site': 'same-site' })).toBe(true);
  });

  it('refuses actions from another device or another site, and lets reads and this computer\'s own pages through', () => {
    const save = '/__zoomdown/whiteboard?deck=x';
    expect(refusal(request('PUT', save, '192.168.1.31'), own)).toMatch(/Only the computer/);
    expect(refusal(request('DELETE', '/__zoomdown/recordings?name=talk', '192.168.1.31'), own)).toMatch(/Only the computer/);
    expect(refusal(request('GET', '/__zoomdown/sync/edit?file=/etc/hosts&line=1', '192.168.1.31'), own)).toMatch(/Only the computer/);
    expect(refusal(request('GET', '/__zoomdown/sync/edit?file=/etc/hosts&line=1', '127.0.0.1', { 'sec-fetch-site': 'cross-site' }), own)).toMatch(/another site/);
    expect(refusal(request('POST', '/__zoomdown/recordings?op=open', '127.0.0.1', { origin: 'https://example.org' }), own)).toMatch(/another site/);
    expect(refusal(request('PUT', save, '127.0.0.1', { origin: `http://${HOST}`, 'sec-fetch-site': 'same-origin' }), own)).toBeNull();
    expect(refusal(request('PUT', save, '192.168.1.20'), own)).toBeNull();
    expect(refusal(request('POST', '/__zoomdown/sync/jump', '::1'), own)).toBeNull();
    expect(refusal(request('GET', '/__zoomdown/recordings?name=talk&file=a.webm', '192.168.1.31'), own)).toBeNull();
    expect(refusal(request('GET', '/__zoomdown/pad.json', '192.168.1.31'), own)).toBeNull();
  });

  it('tells a page whether it may act', () => {
    expect(mayAct(request('GET', '/__zoomdown/actions', '127.0.0.1', { 'sec-fetch-site': 'same-origin' }), own)).toBe(true);
    expect(mayAct(request('GET', '/__zoomdown/actions', '192.168.1.31', { 'sec-fetch-site': 'same-origin' }), own)).toBe(false);
  });
});
