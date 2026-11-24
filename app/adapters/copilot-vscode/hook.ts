// The installed observer for GitHub Copilot: the shared runtime plus this host's one payload map.
// The build bundles this file to out/res/copilot-vscode-hook.js; the installer copies it as-is.
import { copilot } from './adapter'
import { runHook } from '../shared/runHook'

runHook(copilot)
