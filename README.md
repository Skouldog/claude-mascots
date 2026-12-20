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
- **Right-click** a mascot for its menu: your coins, the look of this mascot (and whether its folder keeps it), sounds on or off, and the settings (sounds, looks, animations, and who gets a mascot). The looks you have are tiles side by side: click one and the mascot wears it, and the menu stays open, so you can try them on one after the other.
- **Hover** over it to see the folder and the status.
- **One mascot per window.** Several Claudes in one window share a mascot: tabs, and the chats that Claude Code runs in the background (its agent view, the screen you get with `←` on an empty prompt or with `claude agents`). The mascot then shows the most urgent of them: one that needs you, else one that works, else one that is finished. Hover to see how many there are.
- **Or one mascot per chat.** If you use the Claude app instead of a terminal, all your chats are in one window, and one mascot for all of them says little. In the settings (right-click, **Settings**, then **Mascots**) switch on **One mascot for every chat**. A click on any of them opens the app.
- The mascot of the Claude window you are in has a soft box behind it. With one mascot per chat, it is the chat you last wrote to.
- Every mascot wears one prop, so you can tell them apart: wizard hat, archer hat, crown, dark helmet, staff, sword, bow, potion or magic orb (a blue ball of light with rings around it like an atom, which floats next to it, always in motion, and faster while Claude works). The props are drawn finer than the mascot, with light and shade, and most of them move a little now and then: a star lights up on the wizard hat, a glint runs up the sword, the potion bubbles. A new mascot gets one by chance. To choose it yourself, right-click the mascot and open **Look**.
- **A project can have a look of its own.** Right-click the mascot of a Claude in that folder, choose its look, and switch on **Keep this look for “…”**. From then on every Claude you start in that folder wears it, and no other mascot gets it, so you find that project at a glance. The settings (page **Looks**) list these folders.
- If you give a chat a colour with `/color`, the prop takes that colour. The mascot picks it up with your next message.
- **The whole window can take that colour, too.** In the settings (page **Mascots**) switch on **Tint the window in the colour of its chat**. A window with a Claude in it then takes a soft shade of the chat's colour, title bar and all, so you can tell your Claude windows apart at a glance; the text stays as it is. It is off at first and made for dark windows. With several chats in one window, it is the one you last wrote to. Like the prop, the window picks the colour up with your next message.

## Coins and new looks

Every message you send to Claude earns **one coin**. Coins unlock fifteen more looks: torch, mushroom cap, whip, shield, jester hat, battle axe, pistol, banner, knight helmet, necromancer (a staff with a skull on it, and something glows in the skull), sun crown, samurai (a helmet with a tall golden crest and laced plates at its sides), demon (horns, the wings of a bat and a tail that flicks), halo (a ring of light that floats over the head and sparkles) and fallen angel (black wings that hang heavy, one of them torn, under a halo that is broken and has gone dull; now and then it loses a feather, and while Claude works its halo remembers how to shine). They cost from 100 coins (the torch) to 3000 (the fallen angel), 16300 for all of them, so it takes a while to collect them all. A look you unlocked stays yours whatever it costs later.

Right-click a mascot and click your coins (or **Settings**, then **Looks**) to see what you can unlock: every look is a tile with its picture and its price, all of them side by side. Hold the mouse over one and its mascot works, so you see what the look does. An unlocked look joins the others: new mascots can get it, and you can pick it in the menu of a mascot.

The menu and the settings show two numbers, next to a coin that spins: the coins you have, and how many you collected in all, spent ones included.

![All props in all poses](docs/props.png)

## Coming and going

A new mascot does not just pop up. It starts as **one orange dot** that draws specks into itself, then whirls and grows: what comes out of the whirl is the mascot, wound up like something a black hole swallowed, only backwards, and it unwinds. Or a **portal** whirls open, a ring of light that throws sparks, in the colour of the chat (purple if it has none), and the mascot comes out of that, wound up the same way. Which of the two is left to chance. Only the fallen angel has a way of its own: it **falls out of the sky**. A star comes down across the bar with a tail of fire, there is a flash where it lands, light stands over the spot for a moment, and black feathers fly up and sail down.

When you close a window with Claude in it, its mascot **bursts**. The mascot next to it does it: it lunges, and the other one is gone in a splash of blood. Whoever stands next to that gets a good splash of blood, and the more windows you close, the bloodier your mascots get. (So does a mascot that shoots another one from afar, see the extras: whoever kills looks like it.) From the third burst on a mascot drips, and one that has stood next to **five** is bathed in blood: red all over, dripping, in a puddle. A mascot with nobody near swells up and bursts by itself. To clean a mascot, use `/clear` in its Claude: a clean chat, a clean mascot. Or right-click it and choose **Wash off the blood**.

A mascot only bursts when its Claude really ends. `/clear` and `/resume` keep the mascot, and so do chats that only join another mascot.

Not your thing? In the settings (right-click, **Settings**, then **Animations**) you choose how a new mascot turns up (portal, dot, by chance, or the plain pop-up: four tiles, and each shows what it looks like) and switch the bursting off. Without it the mascots just shrink away, and the blood is gone.

## Extras

Five more things, for those who want more of a show. They are **off at first**. Switch them on in the settings (right-click, **Settings**, then **Animations**, at the bottom).

- **Graves.** A mascot that bursts leaves something behind, somewhere in the bar: a gravestone, a cross of stone (sometimes with a raven on it), a fresh mound of earth, a great sword driven into the ground, a spear, a long torn banner on a leaning pole, a dead tree, a helmet on a stake, or one of the fallen, on a spear or with arrows in its back. It is a field at dusk: nearly all of it has the colour of cold steel, the tall things are as high as the bar, and some of it stands far away, small and dim. Some of it is the mascot's own: one with a sword may leave that sword, and a banner has the colour of its chat. The graves stand behind the living mascots and spread over the whole bar, wherever it is empty, so after a long day the bar looks like a battlefield. It is gone when you log out, or when you switch this off.
- **Weather over the graves.** From three graves on, fog drifts over the ground, thicker with every grave. From five on it rains as well, from dark clouds in the top of the bar, and now and then lightning lights up the sky. On every new grave, rays of light fall across the whole bar for a moment, the widest of them on the grave. The weather does not end where the graves do: it goes on over the whole bar, behind the clock and the buttons, and is more see-through there so they stay easy to read (how much is a slider in the settings; at 100 % it stays over the graves). The weather stays for as long as the graves do; it is made of small pictures that are painted once and then only moved, so it costs next to nothing. This comes with the graves and has a switch of its own.
- **Shots from afar.** A mascot somewhere else in the bar does it, if its look can, and it turns to the other one first. This comes before everything else, because it is the better show: the mascot next to the one that goes only strikes it when nobody can shoot. If several can, chance picks one, so it is not always the same shot.

  | Look | What it does |
  | --- | --- |
  | bow, archer hat | shoots an arrow |
  | magic staff | charges and throws a fireball, which explodes |
  | wizard hat | a bolt of lightning, right across the bar |
  | halo, sun crown | a holy smite: a beam of light, right across the bar |
  | fallen angel | the same beam, but violet like the sheen on its wings |
  | samurai | one cut, right across the bar: the other one stands for a moment, then its upper half slides off and it bursts |
  | necromancer | ribs come out of the ground around the other one, as if something huge lay buried under the bar; they snap shut and squeeze it, thinner and thinner, until it bursts |
  | demon | fire runs along the ground to the other one, and the ground blows up |
  | pistol | fires three bullets |
  | whip | lashes out, right across the bar |
  | dark helmet | a laser out of its eyes |
  | potion | throws a ball of plasma |
  | magic orb | sends the orb, which flies back to it |

  Fireball, lightning, smite, laser, plasma, the cut, the fire and the ground the bones come out of take the colour of the chat. A mascot that stands right next to the one that goes does not shoot: from there it strikes, as before. The one that shoots gets blood on it when it hits, from however far away, like the ones that stand next to the mess: so a mascot that has seen many others go still looks like it.
- **Strokes of fate.** Or nobody does it, and fate comes for the mascot that has nobody next to it. There are two of them, and chance picks one. **Lightning:** two thin bolts feel their way in from the two ends of the top bar and meet in the mascot. For a moment one bolt crosses the whole bar and the bar lights up, it strikes a second time, then it breaks up and fades. Every bolt is made up anew. **Dust:** the mascot goes grey and crumbles, grain by grain, from the side the wind comes from, and the wind carries the grains off along the bar. No blood, and no sound. If a mascot could shoot the other one from afar, fate is still faster one time in three.
- **Ball and chain.** A mascot whose chat has grown long drags a chain behind it, and walks a little slower. With a very long chat it drags an iron ball as well, and walks slower still. At first the chain comes at 300,000 tokens and the ball at 500,000 (so only with the large 1M context); both numbers can be changed in the settings. Hover over a mascot to see how long its chat is. `/compact` and `/clear` make a chat short again, and the chain comes off with your next message.

## Sounds

The mascots can play a sound when Claude is finished, another one when Claude needs you, and an explosion when a mascot bursts. Sounds are off at first. Switch them on with a right click on a mascot (**Sounds**), or in the settings.

In the settings (right-click, **Settings**) you choose the three sounds from the ones that come with your system (and the explosion, which comes with the mascots), or take a sound file of your own, and set how loud they are. A mascot that stands for several chats only makes a sound when it changes, that is when it walks to the corner or starts to hop.

## What you need

- **Ubuntu 24.04 or newer** with the standard GNOME desktop (GNOME 46 to 51). Other Linux systems with GNOME 46 or newer should work too.
- **Claude Code**, a recent version, in a terminal or in the Claude app.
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
- **The length of a chat** (for the ball and chain) is read from the same file: what Claude was given to read for its last answer, plus that answer. It is the same kind of guess, and it is only looked up when you send a message and when Claude is finished.
- **The Claude app** on Linux is new, and the mascots were not tried with the app itself, only with several chats in one window. If no mascot turns up there, see below.

## If something does not work

- **No mascot after installing:** did you log out and in again? Then open the *Extensions* app and check that "Claude Mascots" is switched on, and that extensions are not switched off as a whole at the top of that app.
- **Still no mascot:** send a message in Claude Code. Check that `jq` is installed (`jq --version`).
- **A mascot stays although its Claude is gone:** delete the files in `~/.cache/claude-mascots/`.
- **Errors of the extension:** `journalctl --user -b | grep -i claude-mascots`
- **No mascot in the Claude app:** run `touch ~/.cache/claude-mascots/.debug`, send one message in the app, and then run `grep '^# programs' ~/.cache/claude-mascots/.debug.log`. Put what that prints into an issue. Then delete `.debug` and `.debug.log` in that folder: while `.debug` is there, everything Claude Code reports is written down, also what it reads and writes.

## How it works

Claude Code can run a command whenever something happens in a session (a "hook"). The installer registers `hooks/mascot-hook.sh` for the start and end of a session, for your messages, for tool use, for notifications and for the end of a turn. The script writes one small status note per session into `~/.cache/claude-mascots/`, and the extension watches that folder.

A note holds the session id, the status, the folder of the session, the chat colour, the length of the chat (one number), a process number and a time. Nothing of what you or Claude write is stored, and nothing leaves your computer.

The coins are counted in `~/.local/share/claude-mascots/coins`: the script adds one letter to that file for every message. Your settings and the looks you unlocked are kept with GNOME's other settings.

## Changing the art

The pixel art of the mascots and their props is in `claude-mascots@tom.local/sprites.js`, drawn with letters. One letter of the mascot is a square of four pixels; one letter of a prop is one pixel, so a prop has room for light and shade. A new entry in `PROPS` joins the others by itself. Give it a `price` and it has to be unlocked with coins first. Give it `frames` and it moves (see the top of `PROPS`).

- `gjs -m dev/preview.js` draws every prop in every pose into `docs/props.png`.
- `gjs -m dev/preview-effects.js` draws the portal, the growing dot, the burst and the blood step by step into a picture (the art for these is in `effects.js` and `sprites.js`), and after them the extras: the graves (`graves.js`), the shots and the ball and chain (`extras.js`). A new entry in `RELICS` is a new kind of grave.
- `gjs -m dev/preview-motion.js` makes a page that shows what moves as it moves: every look, the graves, the weather over them (`weather.js`), the shots from afar and the strokes of fate (`fate.js`). Open `index.html` in the folder it names with a browser; the page plays every scene at its real size and enlarged, slower if you like, or picture by picture.
- `dev/make-burst-sound.sh FILE` makes the sound of a burst, `sounds/explosion.oga`, from Voicemod's "head explosion" (see the top of the script).
- `python3 -I dev/make-film.py NAME SHEET.png SHEET.json` turns an animation from [pixelfx](https://pixelfx.io) into a "film": a file in `films/` with every picture written in letters, smaller and with fewer colours, that the mascots can draw in any colour (see the top of the script, and `films.js`). The magic orb, the halo, the portal, the coin, the shots and the light on a new grave are made this way. On the page of an effect, download both the PNG and the JSON: the JSON alone holds no picture.
- `dev/make-films.sh FOLDER` makes all films again from the sheets in a folder. It is also the list of which part of which sheet became which film.
- `dev/test-desktop.sh` starts a hidden second GNOME Shell, to try changes without logging out (`dev/test-desktop.sh` alone shows how to use it).
- `dev/test-install.sh` tests the installer in a throwaway home folder.

## Tested on

| System | GNOME | Result |
| --- | --- | --- |
| Ubuntu 26.10 | 51 | works (tested in a test system, 100 % screen) |
| Ubuntu 26.04 | 50 | works (the laptop it was made on; 200 % and 100 % screens) |
| Ubuntu 24.04 | 46 | works (tested in a test system, 100 % screen) |

Versions 0.4 (one mascot per window), 0.5 (menu, sounds, coins), 0.6 (portal, dot, bursting, looks for folders, fresh mascots lie in the corner), 0.7 (one mascot per chat, coins in all, graves, shots from afar, ball and chain) and 0.8 (animations from pixelfx: portal, halo, coin, new shots and looks, weather; bigger graves all over the bar; fallen angel, samurai, necromancer and demon; strokes of fate; shots come before strikes) were tested on GNOME 50 only. GNOME 47, 48 and 49 are not tested. The code only uses parts of GNOME Shell that did not change between these versions, so they are expected to work. Ubuntu 22.04 (GNOME 42) is too old.

If it does not work for you, please [open an issue](https://github.com/Skouldog/claude-mascots/issues) and say which Ubuntu and GNOME version you have (`gnome-shell --version`).

## Licence

[GPL-3.0-or-later](LICENSE). Written with Claude Code.

The sound of a burst, `sounds/explosion.oga`, is cut from "head explosion" from [Voicemod](https://www.voicemod.net)'s sound library. It is not covered by the GPL.

The films in `claude-mascots@tom.local/films/` (the magic orb, the halo, the portal, the coin, the shots from afar and the light on a new grave) are made from effects of [pixelfx](https://github.com/patch-gg/pixelfx) (Copyright (c) 2026 Patch, Copyright (c) 2026 Hugo Duprez), which is under the MIT license. That license is in `claude-mascots@tom.local/films/pixelfx-LICENSE`, and every film names the effect it was made from.
