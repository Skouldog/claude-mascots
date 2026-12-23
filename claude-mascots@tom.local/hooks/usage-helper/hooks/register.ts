// SPDX-License-Identifier: GPL-3.0-or-later

/* Claude Mascots, the part that runs inside Claude Code. It does two things:
 *
 *   - It writes how much of the usage limits is used up into
 *     ~/.cache/claude-mascots/usage, whenever Claude Code says that it
 *     changed. The GNOME extension reads it for the lines in the title bar
 *     (usage.js).
 *   - A chat that begins in a folder with a colour of its own (see "Colours
 *     for folders" in the settings of the mascots) gets that colour, as if
 *     you had typed /color. The extension keeps the list of those folders in
 *     ~/.local/share/claude-mascots/folder-colors.
 *
 * Nothing else is read, and nothing leaves the computer.
 */
import type { EngineInterface, Register } from 'claude-code'

// What /color takes.
const COLORS = ['red', 'orange', 'yellow', 'green', 'cyan', 'blue', 'purple', 'pink']

// The colour of the folder `cwd` is in: that of the nearest folder in the list.
export function colorFor(cwd: string, list: unknown): string | null {
  if (typeof list !== 'object' || list === null) return null

  let found: string | null = null
  let nearest = 0
  for (const [folder, color] of Object.entries(list)) {
    const inside = cwd === folder || cwd.startsWith(folder.endsWith('/') ? folder : `${folder}/`)
    if (inside && folder.length > nearest && COLORS.includes(color)) {
      nearest = folder.length
      found = color
    }
  }

  return found
}

// Does the chat have a colour already? One that goes on after --resume can;
// it keeps that. (Claude Code notes it in the file of the conversation.)
async function hasColor($: EngineInterface): Promise<boolean> {
  try {
    const { transcriptPath } = await $.session.info()
    const { exitCode } = await $.process.run([
      'grep', '-q', '^{"type":"agent-color"', transcriptPath,
    ])

    return exitCode === 0
  } catch {
    return false
  }
}

export const register: Register = on => {
  // You have chosen a colour yourself: that one counts.
  let chosen = false

  on('command.run', { command: 'color' }, ($, e, next) => {
    chosen = true

    return next(e)
  })

  // (Once for every Claude that starts, never after /clear: there the chat
  // keeps the colour it had.)
  on('session.start', async ($, e, next) => {
    const result = await next(e)
    if (!e.isInteractive) return result

    const data =
      (await $.env.get('XDG_DATA_HOME')) || `${await $.env.get('HOME')}/.local/share`
    let color: string | null = null
    try {
      color = colorFor(e.cwd, JSON.parse(await $.fs.read(`${data}/claude-mascots/folder-colors`)))
    } catch {
      // no folder has a colour
    }
    if (color && !(await hasColor($))) {
      const args = color
      // (Not in here: Claude Code waits for this hook before it runs anything.)
      $.clock.after(1, async () => {
        if (chosen) return
        try {
          await $.command.run({ command: 'color', args })
        } catch {
          // Then this chat has no colour, like before.
        }
      })
    }

    return result
  })

  on('session.measure', async ($, e, next) => {
    if (e.changed.includes('rateLimits') && e.rateLimits.length > 0) {
      const cache =
        (await $.env.get('XDG_CACHE_HOME')) || `${await $.env.get('HOME')}/.cache`
      const limits = e.rateLimits.map(({ kind, percentUsed, resetsAt }) => ({
        kind,
        percentUsed,
        resetsAt,
      }))
      const ts = await $.clock.now()
      await $.fs.write(`${cache}/claude-mascots/usage`, JSON.stringify({ ts, limits }))
    }

    return next(e)
  })
}
