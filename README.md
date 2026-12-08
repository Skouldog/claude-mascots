# Claude Mascots

One little mascot in the GNOME top bar for every window with [Claude Code](https://claude.com/claude-code) in it. You see at a glance which Claude is still working and which one is waiting for you.

![Mascots type at the left side of the top bar while Claude works, and wait in the right corner when it is your turn](docs/demo.gif)

> **Unofficial fan project.** It is not made, endorsed or supported by Anthropic. "Claude" and the Claude Code mascot belong to Anthropic.

## What the mascots do

| Claude is… | The mascot… |
| --- | --- |
| open, nothing asked yet | lies on the floor in the right corner |
| working | types, at the left side of the bar |
| finished | walks to the right corner, hops once and waits there |
| asking a question or for a permission | walks to the right corner and keeps hopping |

So the left side is for the Claudes that are busy, and the right corner for all that wait for you. A mascot walks to the left with your message and comes back when it is your turn again.

- **Click** a mascot to bring up its window.
- **Right-click** a mascot for its menu: your coins, the look of this mascot (and whether its folder keeps it), sounds on or off, and the settings (sounds, looks, animations).
- **Hover** over it to see the folder and the status.
- **One mascot per window.** Several Claudes in one window share a mascot: tabs, and the chats that Claude Code runs in the background (its agent view, the screen you get with `←` on an empty prompt or with `claude agents`). The mascot then shows the most urgent of them: one that needs you, else one that works, else one that is finished. Hover to see how many there are.
- The mascot of the Claude window you are in has a soft box behind it.
- Every mascot wears one prop, so you can tell them apart: wizard hat, archer hat, crown, dark helmet, staff, sword, bow, potion or magic orb (a glowing ball that floats next to it, always in motion, and faster while Claude works). A new mascot gets one by chance. To choose it yourself, right-click the mascot and open **Look**.
- **A project can have a look of its own.** Right-click the mascot of a Claude in that folder, choose its look, and switch on **Keep this look for “…”**. From then on every Claude you start in that folder wears it, and no other mascot gets it, so you find that project at a glance. The settings (page **Looks**) list these folders.
- If you give a chat a colour with `/color`, the prop takes that colour. The mascot picks it up with your next message.

## Coins and new looks

Every message you send to Claude earns **one coin**. Coins unlock eight more looks: torch, mushroom cap, shield, jester hat, battle axe, banner, knight helmet and halo. They cost from 15 to 200 coins.

Right-click a mascot and click your coins (or **Settings**, then **Looks**) to see what you can unlock. An unlocked look joins the others: new mascots can get it, and you can pick it under **Look**.

![All props in all poses](docs/props.png)

## Coming and going

A new mascot does not just pop up. It starts as **one orange dot** that draws specks into itself, then whirls and grows: what comes out of the whirl is the mascot, wound up like something a black hole swallowed, only backwards, and it unwinds. Or a **portal** whirls open and the mascot comes out of that, wound up the same way. Which of the two is left to chance.

When you close a window with Claude in it, its mascot **bursts**. The mascot next to it does it: it lunges, and the other one is gone in a splash of blood. Whoever stands next to that gets a good splash of blood, and the more windows you close, the bloodier your mascots get. From the third burst on a mascot drips, and one that has stood next to **five** is bathed in blood: red all over, dripping, in a puddle. A mascot with nobody near swells up and bursts by itself. To clean a mascot, use `/clear` in its Claude: a clean chat, a clean mascot. Or right-click it and choose **Wash off the blood**.

A mascot only bursts when its Claude really ends. `/clear` and `/resume` keep the mascot, and so do chats that only join another mascot.

Not your thing? In the settings (right-click, **Settings**, then **Animations**) you choose how a new mascot turns up (portal, dot, by chance, or the plain pop-up) and switch the bursting off. Without it the mascots just shrink away, and the blood is gone.

## Sounds

The mascots can play a sound when Claude is finished, another one when Claude needs you, and an explosion when a mascot bursts. Sounds are off at first. Switch them on with a right click on a mascot (**Sounds**), or in the settings.

In the settings (right-click, **Settings**) you choose the three sounds from the ones that come with your system (and the explosion, which comes with the mascots), or take a sound file of your own, and set how loud they are. A mascot that stands for several chats only makes a sound when it changes, that is when it walks to the corner or starts to hop.

## What you need

- **Ubuntu 24.04 or newer** with the standard GNOME desktop (GNOME 46 to 51). Other Linux systems with GNOME 46 or newer should work too.
- **Claude Code**, a recent version.
- **jq**, a small tool the status script uses: `sudo apt install jq`

## Install

```bash
git clone https://github.com/Skouldog/claude-mascots.git
cd claude-mascots
./install.sh
```

Then **log out and log in again once**, so GNOME finds the new extension. Start Claude Code in a terminal, and a mascot appears in the top bar.

No git? Download the ZIP from the [latest release](https://github.com/Skouldog/claude-mascots/releases/latest), unpack it, and run `./install.sh` in that folder.

The installer never needs `sudo`. It does three things:

1. It copies the extension to `~/.local/share/gnome-shell/extensions/claude-mascots@tom.local`.
2. It adds a few hooks to Claude Code's `~/.claude/settings.json`, so Claude Code tells the mascots what it is doing. Your other settings and hooks stay as they are, and a backup of the file is made first.
3. It switches the extension on.

## Update

```bash
cd claude-mascots
git pull
./install.sh
```

Log out and log in again to load the new version.

## Uninstall

```bash
./uninstall.sh
```

This removes the hooks from Claude Code's settings (again with a backup), the extension, its status notes, its settings and your coins.

## Good to know

- **Which window is which:** a mascot learns its window when you start Claude there or send a message. Before that, a click may tell you it does not know the window yet.
- **Background chats** join the mascot of the window where you last used them. If that window is closed and the chats are still busy, they get one mascot of their own until you open them again.
- **Permission questions** show up a few seconds late. That is when Claude Code reports them.
- **After you allow a long command,** the mascot stays in the corner until that command has finished.
- **The chat colour** is read from the file where Claude Code keeps the conversation. That is not an official feature, so an update of Claude Code can break it. The props then keep their own colours.

## If something does not work

- **No mascot after installing:** did you log out and in again? Then open the *Extensions* app and check that "Claude Mascots" is switched on, and that extensions are not switched off as a whole at the top of that app.
- **Still no mascot:** send a message in Claude Code. Check that `jq` is installed (`jq --version`).
- **A mascot stays although its Claude is gone:** delete the files in `~/.cache/claude-mascots/`.
- **Errors of the extension:** `journalctl --user -b | grep -i claude-mascots`

## How it works

Claude Code can run a command whenever something happens in a session (a "hook"). The installer registers `hooks/mascot-hook.sh` for the start and end of a session, for your messages, for tool use, for notifications and for the end of a turn. The script writes one small status note per session into `~/.cache/claude-mascots/`, and the extension watches that folder.

A note holds the session id, the status, the folder of the session, the chat colour, a process number and a time. Nothing of what you or Claude write is stored, and nothing leaves your computer.

The coins are counted in `~/.local/share/claude-mascots/coins`: the script adds one letter to that file for every message. Your settings and the looks you unlocked are kept with GNOME's other settings.

## Changing the art

All pixel art is in `claude-mascots@tom.local/sprites.js`, drawn with letters. A new entry in `PROPS` joins the others by itself. Give it a `price` and it has to be unlocked with coins first.

- `gjs -m dev/preview.js` draws every prop in every pose into `docs/props.png`.
- `gjs -m dev/preview-effects.js` draws the portal, the growing dot, the burst and the blood step by step into a picture (the art for these is in `effects.js` and `sprites.js`).
- `dev/make-burst-sound.sh FILE` makes the sound of a burst, `sounds/explosion.oga`, from Voicemod's "head explosion" (see the top of the script).
- `dev/test-desktop.sh` starts a hidden second GNOME Shell, to try changes without logging out (`dev/test-desktop.sh` alone shows how to use it).
- `dev/test-install.sh` tests the installer in a throwaway home folder.

## Tested on

| System | GNOME | Result |
| --- | --- | --- |
| Ubuntu 26.10 | 51 | works (tested in a test system, 100 % screen) |
| Ubuntu 26.04 | 50 | works (the laptop it was made on; 200 % and 100 % screens) |
| Ubuntu 24.04 | 46 | works (tested in a test system, 100 % screen) |

Versions 0.4 (one mascot per window), 0.5 (menu, sounds, coins) and 0.6 (portal, dot, bursting, looks for folders, fresh mascots lie in the corner) were tested on GNOME 50 only. GNOME 47, 48 and 49 are not tested. The code only uses parts of GNOME Shell that did not change between these versions, so they are expected to work. Ubuntu 22.04 (GNOME 42) is too old.

If it does not work for you, please [open an issue](https://github.com/Skouldog/claude-mascots/issues) and say which Ubuntu and GNOME version you have (`gnome-shell --version`).

## Licence

[GPL-3.0-or-later](LICENSE). Written with Claude Code.

The sound of a burst, `sounds/explosion.oga`, is cut from "head explosion" from [Voicemod](https://www.voicemod.net)'s sound library. It is not covered by the GPL.
