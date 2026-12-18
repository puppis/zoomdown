import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

// The app joins the apps that can open a PDF on each system, and never becomes the default one.
const root = join(__dirname, '..');
const build = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8')).build;

describe('PDF files in Open With', () => {
  it('macOS: a PDF viewer of rank Alternate, which Launch Services never makes the default', () => {
    const types = build.mac.extendInfo.CFBundleDocumentTypes;
    expect(types).toEqual([{ CFBundleTypeName: 'PDF document', CFBundleTypeRole: 'Viewer', LSHandlerRank: 'Alternate', LSItemContentTypes: ['com.adobe.pdf'] }]);
  });

  it('electron-builder associates no PDF itself: its association takes the default on macOS and Windows', () => {
    const all = [...(build.fileAssociations ?? []), ...(build.mac.fileAssociations ?? []), ...(build.win?.fileAssociations ?? []), ...(build.linux.fileAssociations ?? [])];
    expect(all.map((association: { ext: string }) => association.ext)).toEqual(['zd']);
  });

  it('Linux: the desktop entry names the PDF type, and the system keeps its own default', () => {
    expect(build.linux.mimeTypes).toEqual(['application/pdf']);
  });

  it('Windows: the installer adds its own class to the Open With list of .pdf and leaves the default alone', () => {
    expect(build.nsis.include).toBe('desktop/installer.nsh');
    expect(build.files).toContain('!desktop/installer.nsh');
    const script = readFileSync(join(root, build.nsis.include), 'utf8');
    const install = script.match(/!macro customInstall\n([\s\S]*?)!macroend/)![1];
    const uninstall = script.match(/!macro customUnInstall\n([\s\S]*?)!macroend/)![1];
    expect(install).toContain('WriteRegNone SHELL_CONTEXT "Software\\Classes\\.pdf\\OpenWithProgids" "ZoomDown.pdf"');
    expect(install).toContain(`WriteRegStr SHELL_CONTEXT "Software\\Classes\\ZoomDown.pdf\\shell\\open\\command" "" '"$appExe" "%1"'`);
    // The value of the .pdf key itself names the default class: nothing writes it.
    expect(script).not.toMatch(/"Software\\Classes\\\.pdf"/);
    expect(uninstall).toContain('DeleteRegValue SHELL_CONTEXT "Software\\Classes\\.pdf\\OpenWithProgids" "ZoomDown.pdf"');
    expect(uninstall).toContain('DeleteRegKey SHELL_CONTEXT "Software\\Classes\\ZoomDown.pdf"');
    expect(existsSync(join(root, 'desktop', 'installer.nsh'))).toBe(true);
  });
});
