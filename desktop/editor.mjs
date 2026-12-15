/**
 * The editor in which the desktop app opens a source line, for the player's E key and ⇧⌘ + click
 * (backward search). The finding is bin/editor-finder.mjs, shared with `zoomdown serve`; the app
 * gives it the editor setups' own list (editing/editors.mjs), which knows the editors that
 * ZoomDown's setup gave its keys, so that those come first. The user's pick in the menu, or
 * `--editor` or `ZOOMDOWN_EDITOR`, wins over the automatic choice (see main.mjs).
 */
import { editors as knownEditors } from '../editing/editors.mjs';
import { editorChoices as choicesFrom } from '../bin/editor-finder.mjs';

export { KNOWN_EDITORS, chosenEditor, findLauncher, pathFolders, runningEditors, runningPrograms, taskNames } from '../bin/editor-finder.mjs';

/** The editors the app can open a source line in, those with ZoomDown's keys first (see bin/editor-finder.mjs). */
export function editorChoices({ platform = process.platform, home, env = process.env, path = [], exists, list = null }) {
  return choicesFrom({ platform, home, env, path, ...(exists ? { exists } : {}), list: list ?? knownEditors({ env, home, platform }) });
}
