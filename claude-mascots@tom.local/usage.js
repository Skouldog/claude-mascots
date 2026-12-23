// SPDX-License-Identifier: GPL-3.0-or-later

/* How much of your Claude plan is used up. A small helper inside Claude Code
 * (hooks/usage-helper) writes it into the file "usage" next to the status
 * notes, whenever it changes:
 *     {ts, limits: [{kind, percentUsed, resetsAt}, ...]}
 *   kind   'five_hour' or 'seven_day'
 */
import GLib from 'gi://GLib';

export const USAGE_FILE = 'usage';

// Reads that file. Returns null if it is not there, or only half written:
// then what was known before still counts.
export function readUsage(folder) {
    try {
        const [, bytes] = GLib.file_get_contents(GLib.build_filenamev([folder, USAGE_FILE]));
        const {limits} = JSON.parse(new TextDecoder().decode(bytes));
        const usage = {};
        for (const {kind, percentUsed, resetsAt} of limits) {
            if (Number.isFinite(percentUsed))
                usage[kind] = {percent: percentUsed, resetsAt: Date.parse(resetsAt) || 0};
        }
        return usage;
    } catch {
        return null;
    }
}

/* What is used right now, in percent: {fiveHour, week}, each null if it is
 * not known. A limit whose reset has passed since is new again, even if no
 * Claude has said so yet. */
export function usageNow(usage) {
    const percent = limit => {
        if (!limit)
            return null;
        if (limit.resetsAt > 0 && limit.resetsAt <= Date.now())
            return 0;
        return Math.max(0, Math.min(100, limit.percent));
    };
    return {fiveHour: percent(usage?.five_hour), week: percent(usage?.seven_day)};
}
