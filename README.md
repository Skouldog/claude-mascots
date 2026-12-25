# Claude Mascots

One little mascot in the GNOME top bar for every window with [Claude Code](https://claude.com/claude-code) in it. You see at a glance which Claude is still working and which one is waiting for you.

![Mascots type at the left side of the top bar while Claude works, and wait in the right corner when it is your turn](docs/demo.gif)

> **Unofficial fan project.** It is not made, endorsed or supported by Anthropic. "Claude" and the Claude Code mascot belong to Anthropic.

## What the mascots do

| Claude is… | The mascot… |
| --- | --- |
| open, nothing asked yet | lies on the floor in the right corner |
| working | types, at the left side of the bar |
| finished | walks to the right corner, hops once and waits there (and goes on hopping if Claude says that it is your turn, see [Whose turn is it?](#whose-turn-is-it)) |
| finished, but only waiting for its helper agents | sits down in the middle of the bar and watches them (only if Claude says so, see [Whose turn is it?](#whose-turn-is-it)) |
| asking a question or for a permission | walks to the right corner and keeps hopping |

So the left side is for the Claudes that are busy, and the right corner for all that wait for you. A mascot walks to the left with your message and comes back when it is your turn again.

- **Click** a mascot to bring up its window.
- **Right-click** a mascot for its menu: your coins, the look of this mascot (and whether its folder keeps it), sounds on or off, and the settings (sounds, looks, animations, and who gets a mascot). The looks you have are tiles side by side: click one and the mascot wears it, and the menu stays open, so you can try them on one after the other.
- **Hover** over it to see the folder and the status.
- **Drag** a mascot out of the bar and let go, and it is dead (see below).
- **One mascot per window.** Several Claudes in one window share a mascot: tabs, and the chats that Claude Code runs in the background (its agent view, the screen you get with `←` on an empty prompt or with `claude agents`). The mascot then shows the most urgent of them: one that needs you, else one that says it is your turn, else one that works, else one that is finished, else one that waits for its agents. Hover to see how many there are.
- **The king.** A chat that starts other chats in the background (a master chat that hands out the work, with `claude --bg`) is the king: its mascot wears a big crown for as long as one of those chats is there. Each of those chats has a mascot of its own, and you see at the left who is still working for him. You can switch this off in the settings (page **Mascots**).
- **Helper agents, too.** Most master chats do not start other chats, but have helper agents at work in the background, inside the chat itself. Such a chat is the king as well, and every helper has a mascot of its own for as long as it works. There is nothing to set up for this: any chat becomes the king as soon as its Claude sends off an agent that works in the background, by itself or because you asked for it. Next to it stands one word of its job, so you see who is who. That way the king can wait for you in the corner while you see at the left who is still working.
  - A **click** on a helper, or on its name, always brings up the window of its chat, whatever it is doing.
  - A helper that is **finished** dies, and something of it waits for you at the right end of the bar, with a ✓ and its name. Click that, and it goes home to the king (and the window of the chat comes up). If there is new work, it comes back by itself, and with it a new helper. With more than six of them you see their number instead of the names; hover to read them. To send all of them home at once, right-click the king, or any of them.
  - One that needs a **permission** walks to the corner and hops, with a !. The vines of the Shadow king let go of it for that, and hold it again there; the helpers of the other kings take along what holds them.
  - **Hover** over the king for the list: who works, who is finished, and for how long.
  - If the bar is too narrow for all the names, they get shorter, and at last only the ! and the ✓ are left. They never cover the clock.
  - **Each of the eight kings has a way of his own** to get his helpers and to be rid of them:

    | King | He sends | At work it is | The end | What waits for you |
    | --- | --- | --- | --- | --- |
    | **Shadow king** (the one you start with) | two ravens: one turns into the helper, the other one sits down on its arm | held by vines full of thorns, and tears at them | the vines crush it | its raven, on a branch |
    | **Fire king** | a ball of fire; where it strikes stands a pillar of fire, with somebody in it | ablaze, in glowing chains, or turning to ashes | from its feet up it turns to coal, and bursts | its flame, in an iron basket, and it looks at you |
    | **Ice king** | a lance of ice, out of which a block grows, with somebody in it | frozen into the block, or up to the chest, and rams the ice from inside | the ice turns red and goes to pieces, and so does the helper | the helper, in an icicle |
    | **Bone king** | a soul, which goes into the ground; a hand of bones comes out with somebody in its fist | in a cage of ribs, which close whenever it throws itself against them | the ribs snap shut, and for a moment only its bones stand there | its skull |
    | **Raven king** | all his ravens: they close in to a black lump, and when they fly up somebody is in it | pulled apart by two ravens, while a third one pecks | they all come back, and are hungry | an egg in a nest, which looks out through the crack |
    | **Fallen king** | his broken sword; blood wells up where it sticks, and somebody rises from it | pierced by swords, and on a chain | it rains swords, and the last one takes its head | the head, on a sword |
    | **Moon king** | a boulder, which runs into another one; the rubble gathers again, as the moon itself has come to be, and somebody is in it | on the threads of the full moon, chained to the crescent, or half swallowed by the new moon | a boulder as big as the bar comes down on it | a small boulder on its flat face |
    | **Golden king** | a coin, which melts; a figure of gold rises from it | gold up to the waist, and the gold rises | the die comes down, and it is coined | the coin, with its face on it |
  - With every helper that dies there is **more blood**: on what holds the others, and on whoever stands next to it. From the fifth on they are bathed in it. **Wash off the blood** in the menu of the king cleans him, his helpers and what holds them, and he begins to count anew; so does a new chat. Nobody dies for good: a helper has no grave, brings no coins and does not count as a kill. If you switched the bursting off, there is not a drop of it.
  - The chats that a master chat started with `claude --bg` do the same, only that they live on: what waits at the right end of the bar says that such a chat is finished, or that it is your turn there, and after your click it does not come back before the chat works again.
  - Helpers that only look something up for their chat (Explore, Plan and the like) are gone as soon as they are finished (they die as well, but nothing waits for you: it goes straight home), and those that work in the foreground get no mascot: then the chat itself is busy.
- **Or one mascot per chat.** If you use the Claude app instead of a terminal, all your chats are in one window, and one mascot for all of them says little. In the settings (right-click, **Settings**, then **Mascots**) switch on **One mascot per chat**. A click on any of them opens the app.
- The mascot of the Claude window you are in has a soft box behind it. With one mascot per chat, it is the chat you last wrote to.
- **At rest a mascot is calm, at work it is busy, and when it needs you it hops.** That goes for every look, with all it wears and all that is behind it, so one glance at the bar is enough.
- Every mascot wears one prop, so you can tell them apart: wizard hat, archer hat, crown, dark helmet, staff, sword, bow, potion or magic orb (a blue ball of light with rings around it like an atom, which floats next to it, always in motion, and faster while Claude works). The props are drawn finer than the mascot, with light and shade, and most of them move a little now and then: a star lights up on the wizard hat, a glint runs up the sword, the potion bubbles. A new mascot gets one by chance. To choose it yourself, right-click the mascot and open **Look**.
- **A project can have a look of its own.** Right-click the mascot of a Claude in that folder, choose its look, and switch on **Keep look for “…”**. From then on every Claude you start in that folder wears it, and no other mascot gets it, so you find that project at a glance. The settings (page **Looks**) list these folders.
- **Choose your king.** There are eight: the Shadow king (the one you start with), the Bone king, the Raven king, the Fallen king, the Fire king with wings of flames, the Ice king before a cathedral of ice, the Moon king under an arch with the phases of the moon, and the golden one. Choose him in the settings (page **Looks**), or right-click the king. All that is his goes with him: how his helpers come, what holds them while they work, how they die and what is left of them (see the table above), and his place in the title bar. If you change him in the middle of it, whoever is just coming or dying does so in the old way, and the next one in the new.

  ![The Shadow king and his helpers: at the left they work, held by vines, each with a raven; one is just being crushed; at the right two ravens wait for you on their branch, and one helper needs you](docs/king.png)

  ![The other seven kings. From left to right: the king, two helpers at work, one that is just dying, and what waits for you at the right end of the bar: a flame in a basket, somebody in an icicle, a boulder, a skull, an egg in a nest, a head on a sword, a coin](docs/kings.png)
- If you give a chat a colour with `/color`, the prop takes that colour. The mascot picks it up with your next message.
- **A project can have a colour of its own.** In the settings (page **Looks**, **Colours for folders**) choose a folder and a colour. Every new chat you start in that folder, or in one inside it, then begins with that colour. A colour you gave a chat yourself stays.
- **The whole window can take that colour, too.** In the settings (page **Mascots**) switch on **Tint in the chat’s colour**. A window with a Claude in it then takes a soft shade of the chat's colour, title bar and all, so you can tell your Claude windows apart at a glance; the text stays as it is. It is off at first and made for dark windows. With several chats in one window, it is the one you last wrote to. Like the prop, the window picks the colour up with your next message.

- **The mascot can live in the title bar, with your usage.** In the settings (page **Mascots**) switch on **Mascot and usage in the title bar**. The mascot then also stands in the title bar of its terminal, in a small place of its own: a **castle**, a **tree** or a **camp**. Two thin lines next to it show how much of your 5-hour limit and of your weekly limit is used up. The fuller of the two decides how the place looks: the castle cracks and becomes a ruin, the tree turns yellow, loses its leaves and dies, the fire goes out and the tent falls down, and the mascot fades to grey. After a reset all of it is as good as new. Every new mascot gets one of the places by chance. The legendary looks have a place of their own instead: a ring of stones in the moor, a temple in the evening sun, towers above the clouds, a battlefield, a desert with something large in it. Those are wider, fall apart like the others, and move faster while Claude works. The fallen angel is Icarus there: small, with its wings wide open, it falls from the sun into a charred hell, a little further with every percent you use. While Claude rests it hangs in the air; while Claude works the clouds rush past. **And every king has a place of his own**, for as long as his chat is one: the Shadow king a hall that thorns take over, pane by pane, the Fire king a hall full of fires that go out one after the other, the Ice king a palace of ice that melts, the Bone king the bones of something huge, the Raven king the tree in which his ravens sleep, the Fallen king a hall with the last of his knights, the Moon king the moon on chains, until it breaks, and the golden one a pair of scales, gold against lead. All of this is off at first. It works in GNOME's own terminals (Ptyxis, GNOME Terminal, Console; tried out in Ptyxis), not in full screen, and in a narrow window less is seen of a wide place, then the lines go, then all of it. The numbers come with Claude's next answer, and only if you have a Claude subscription.

  ![The title bar of a terminal: at the left a mascot in a ring of stones, next to it two lines for the 5-hour limit and the weekly limit, then the title of the chat](docs/titlebar.png)

  ![The places of the six legendary looks, each as good as new, when more than half of the limit is used up, and when nearly all of it is: the ring of stones falls down, the temple of the sun and the towers become ruins, the battlefield goes dark, only bones are left of the worm in the desert, and the angel falls from the sun into a burning hell](docs/places.png)

  ![The places of the eight kings, each as good as new, when more than half of the limit is used up, and when nearly all of it is](docs/kingplaces.png)

## Whose turn is it?

A chat that hands out work to helper agents often finishes an answer only to say that it is waiting for them. There is nothing for you to do then, but its mascot would stand in the right corner as if it were your turn.

Only Claude knows the difference, so let Claude say it. This is an extra: everything else works without it, and there is nothing to install for it, because the hooks from `install.sh` read the line already. All you do is ask Claude to write it. Put this into the instructions of such a chat (the `CLAUDE.md` of its folder, a skill you start it with, or simply your first message):

```
End every answer with a last line of its own that says nothing but
"Turn: True" or "Turn: False". True means that it is my turn: you asked me
something, or everything is done. False means that you are only waiting for
your agents, and I have nothing to do.
```

- **`Turn: False`**: the mascot sits down in the middle of the bar, next to the clock, and looks over to its helpers. It does not hop, and there is no sound. Hover over it, and it says **waiting for its agents**.

  ![The Ice king sits in the middle of the bar, next to the clock, and looks over to his three helpers, who work at the left](docs/turn.png)

  - It ends by itself: when a helper reports back and Claude goes on, when you write something, or when the chat ends.
  - **It cannot get stuck there.** If nobody is at work for the chat any more and it does not go on, the mascot walks to the right corner after a minute or two. The same happens if its helpers have not been heard of for half an hour, because they crashed or were stopped.
- **`Turn: True`**: the mascot walks to the right corner and hops there, one hop after the other, until you have been to see it. There is one sound at the beginning, as ever.
  - Click on it, and it calms down. So it does when you bring the window of its chat to the front in some other way, when you write something, or when Claude goes on. If the window was in front all the time, it goes on hopping: you may have left the computer. (With one mascot per chat, only a click counts: the window could show another chat.)
  - It hops with its arms down. One that needs an answer or a permission throws its arms up, hops twice and rests a while.
  - If animations are switched off in GNOME, it just stands there.
- **No such line**: all is as ever, so nothing changes for your other chats. (If you put the instruction into `~/.claude/CLAUDE.md`, it goes for all your chats. Then every one that is finished hops until you come.)
- Only the last line counts, wherever else those words turn up. Capital letters, spaces, `*` and backticks around it do not matter.

## Coins and new looks

Every message you send to Claude earns **one coin**. For 400 coins you open a **chest**, and in every chest there is one look. **Coins are only ever earned, never bought: there is no real money in this, anywhere.**

Right-click a mascot and click your coins (or **Settings**, then **Looks**). There you see your coins, the chest, what each tier can do, and all 22 looks that can be in one, side by side: in colour if you have it, grey if not. Hold the mouse over one and its mascot works, so you see what the look does.

![The page with the chest, the chances, what each tier can do, and all the looks that can be in a chest](docs/chests.png)

The four cards are a ladder. **Common** looks are drawn for themselves, and rest and work like every mascot. **Rare** ones have gear that works along: while Claude works the pistol is tossed up and caught, the banner flies in the wind, the knight helmet rattles like the lid of a pot, the sun crown sweeps the sky like a lighthouse, and souls leave the staff of the necromancer. **Epic** ones have an effect and a way to kill of their own as well (the demon juggles fire), and **legendary** ones count their kills, and change with every death right next to them.

The chances are no secret. They stand next to the chest, and they are the same for every chest:

| | Chance | Looks | Twice: you get back | Without a chest |
| --- | --- | --- | --- | --- |
| **Common** | 55 % | torch, mushroom cap, whip, shield, jester hat, battle axe | 100 | 600 |
| **Rare** | 28 % | pistol, banner, knight helmet, necromancer (a staff with a skull on it, and something glows in the skull), sun crown | 200 | 1,200 |
| **Epic** | 13 % | samurai (a helmet with a tall golden crest and laced plates at its sides), demon (horns, the wings of a bat and a tail that flicks), halo (a ring of light that floats over the head and sparkles), Zeus (a crackling thunderbolt in his hand), frost stag (covered in hoarfrost, with small antlers and a breath one can see) | 400 | 2,400 |
| **Legendary** | 4 % | desert nomad (a hood of sand-coloured cloth, with a scarf over the mouth that blows about in the wind), fallen angel (black wings that hang heavy, one of them torn, under a halo that is broken and has gone dull; now and then it loses a feather, and while Claude works its halo remembers how to shine), wind rose (its needles spin in the wind, with a red scarf), stone wreath (rocks that float around a green ring), sun wheel (golden rays that turn around a dark disc), golden gates (a warrior with a sword, and blades that come out of four golden gates) | 1,000 | 4,400 |

- **Bad luck has an end.** After 19 chests without a legendary look, the 20th is sure to hold one. The page says how many are left until then.
- **An epic or legendary look never comes twice** while one of its kind is still missing. For any look you have already, you get some coins back.
- **What runs by on the chain** when a chest opens comes with the same chances as what is in the chests. Nothing is made to look as if you had only just missed it.
- **No patience?** Click a missing look to buy it directly. That costs about twice as much: 48,000 coins for all 22, against about 24,000 with chests on average. (Luck varies: one in twenty pays more than about 30,000.)
- **What was in a chest is yours the moment it is paid for.** Close the window in the middle of it and nothing is lost.
- **Legendary looks count their kills**, for ever (see below for how a mascot kills). An iron plaque below the bar shows the new number for a moment. You also find it when you hover over the mascot, in its menu, and in the settings.
- **And they grow with every death**, for as long as they live: that is another count, of those that this one mascot has killed since it appeared, and of those that died right next to it, whoever did it. (Each counts once, helper agents do not count.) Most of them are another one after 1, 3 and 5 deaths, the fallen angel after each of the first five. The eyes of the desert nomad turn blue, then sand whirls around it, then a worm comes up behind it. The wings of the fallen angel burn a little more each time, and with the fifth its halo breaks, and it has open wings of fire. The needles of the wind rose grow, and more and more blood runs down over their ice, the stone wreath cracks and becomes crystal, the sun wheel catches fire and ends white hot around a black sun, and around the golden gates' warrior more gates open and swords stick in the ground. When its chat is closed (or cleared with `/clear`), that is over, and the next one begins from the start. The lock screen and washing off the blood take nothing away. (The numbers are in `levels.js`.)

  ![The six legendary looks: above as they come out of the chest, below after five deaths](docs/legendary.png)

Looks you unlocked in an older version stay yours, and so do your coins. A new look joins the others: new mascots can get it, and you can pick it in the menu of a mascot. The menu shows the coins you have, next to a coin that spins. The settings also show how many you collected in all, spent ones included.

![All props in all poses](docs/props.png)

## Coming and going

A new mascot does not just pop up. It starts as **one orange dot** that draws specks into itself, then whirls and grows: what comes out of the whirl is the mascot, wound up like something a black hole swallowed, only backwards, and it unwinds. Or a **portal** whirls open, a ring of light that throws sparks, in the colour of the chat (purple if it has none), and the mascot comes out of that, wound up the same way. Which of the two is left to chance. Only the fallen angel has a way of its own: it **falls out of the sky**. A star comes down across the bar with a tail of fire, there is a flash where it lands, light stands over the spot for a moment, and black feathers fly up and sail down.

When you close a window with Claude in it, its mascot **bursts**. The mascot next to it does it: it lunges, and the other one is gone in a splash of blood. Whoever stands next to that gets a good splash of blood, and the more windows you close, the bloodier your mascots get. (So does a mascot that shoots another one from afar, see the extras: whoever kills looks like it.) From the third burst on a mascot drips, and one that has stood next to **five** is bathed in blood: red all over, dripping, in a puddle. A mascot with nobody near swells up and bursts by itself. To clean a mascot, right-click it and choose **Wash off the blood**.

**`/clear` kills its mascot, too.** It goes like any other, with blood on its neighbours, and then a new, clean one turns up in the same place, with the same look and the same colour.

**You can kill one yourself.** Take it with the mouse, pull it out of the bar (it runs with its legs in the air) and let go: it bursts right there. Let go inside the bar, or press Esc, and it goes back to its place. Only the mascot dies, never the Claude. This also gets rid of one that was left over for some reason. If its Claude still runs, a new mascot comes as soon as that Claude does something.

`/resume` keeps the mascot, and so do chats that only join another mascot.

Not your thing? In the settings (right-click, **Settings**, then **Animations**) you choose how a new mascot turns up (portal, dot, by chance, or the plain pop-up: four tiles, and each shows what it looks like) and switch the bursting off. Without it the mascots just shrink away, and the blood is gone.

## Extras

Five more things, for those who want more of a show. The shots are always on (as long as mascots burst). The others are **off at first**: switch them on in the settings (right-click, **Settings**, then **Animations**).

- **Graves.** A mascot that bursts leaves something behind, somewhere in the bar: a gravestone, a cross of stone (sometimes with a raven on it), a fresh mound of earth, a great sword driven into the ground, a spear, a long torn banner on a leaning pole, a dead tree, a helmet on a stake, or one of the fallen, on a spear or with arrows in its back. It is a field at dusk: nearly all of it has the colour of cold steel, the tall things are as high as the bar, and some of it stands far away, small and dim. Some of it is the mascot's own: one with a sword may leave that sword, and a banner has the colour of its chat. The graves stand behind the living mascots and spread over the whole bar, wherever it is empty, so after a long day the bar looks like a battlefield. It is gone when you log out, or when you switch this off.
- **Weather over the graves.** From three graves on, fog drifts over the ground, thicker with every grave. From five on it rains as well, from dark clouds in the top of the bar, and now and then lightning lights up the sky. On every new grave, rays of light fall across the whole bar for a moment, the widest of them on the grave. The weather does not end where the graves do: it goes on over the whole bar, behind the clock and the buttons, and is more see-through there so they stay easy to read (how much is a slider in the settings; at 100 % it stays over the graves). The weather stays for as long as the graves do; it is made of small pictures that are painted once and then only moved, so it costs next to nothing. This comes with the graves and has a switch of its own.
- **Shots from afar.** A mascot somewhere else in the bar does it, if its look can, and it turns to the other one first. This comes before everything else, because it is the better show: the mascot next to the one that goes only strikes it when nobody can shoot. If several can, chance picks one, so it is not always the same shot.

  | Look | What it does |
  | --- | --- |
  | bow, archer hat | shoots an arrow |
  | magic staff | charges and throws a fireball, which explodes |
  | wizard hat | a bolt of lightning, right across the bar |
  | sun crown | a holy smite: a beam of light, right across the bar |
  | halo | flies like a discus right through the other one, turns, and comes back through it; the other one falls into three pieces, and the halo settles on the head again |
  | fallen angel | its feathers race along the bar and become two black wings around the other one; they close, light breaks out of the gap between them, and they are torn open |
  | samurai | one cut, right across the bar: the other one stands for a moment, then its upper half slides off and it bursts |
  | necromancer | ribs come out of the ground around the other one, as if something huge lay buried under the bar; they snap shut and squeeze it, thinner and thinner, until it bursts |
  | demon | fire runs along the ground to the other one, and the ground blows up |
  | Zeus | throws his thunderbolt: it sticks in the other one, whose bones light up, and goes off; a new one falls out of the sky into his hand |
  | desert nomad | a wave of sand races along the bar, and a sandworm leaps out of it and swallows the other one |
  | wind rose | a storm runs along the bar and becomes a whirlwind around the other one, which spins, faster and faster, and is torn up and out of the bar; what is left of it rains down |
  | stone wreath | the rocks leave the ring on his back, stop around the other one and close to one block, which goes up and falls; then they fly home with blood on them |
  | sun wheel | the wheel rolls along the bar and leaves fire behind it, stands up around the other one and shuts, blade by blade, until it is a whole sun; that goes out, and ashes are left |
  | golden gates | gates open all over the bar, and out of each flies a sword; then a large one opens above the other one, and out of it falls a sword as high as the bar |
  | frost stag | the ground freezes all the way to the other one, and ice climbs up on it; the block cracks and falls to pieces, with what is in it |
  | pistol | fires three bullets |
  | whip | lashes out, right across the bar |
  | dark helmet | a laser out of its eyes |
  | potion | throws a ball of plasma |
  | magic orb | sends the orb, which flies back to it |

  Fireball, lightning, smite, thunderbolt, laser, plasma, the light between the wings, the cut, the fire and the ground the bones come out of take the colour of the chat. A mascot that stands right next to the one that goes does not shoot: from there it strikes, as before. The one that shoots gets blood on it when it hits, from however far away, like the ones that stand next to the mess: so a mascot that has seen many others go still looks like it.
- **Turn to dust.** Or nobody is there to do it, because the mascot is alone or the others are too far away and cannot shoot. Then it **turns to dust**: it goes grey and crumbles, grain by grain, from the side the wind comes from, and the wind carries the grains off along the bar. No blood, and no sound.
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

The installer never needs `sudo`. It does four things:

1. It copies the extension to `~/.local/share/gnome-shell/extensions/claude-mascots@tom.local`.
2. It adds a few hooks to Claude Code's `~/.claude/settings.json`, so Claude Code tells the mascots what it is doing. Your other settings and hooks stay as they are, and a backup of the file is made first.
3. It copies a small helper to `~/.claude/skills/mascots-usage`. It tells the mascots how much of your usage limits is used up (for the title bar), and gives a new chat the colour of its folder, if you chose one in the settings. It does nothing else. Claude Code loads it the next time you start it.
4. It switches the extension on.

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

This removes the hooks from Claude Code's settings (again with a backup), the usage helper, the extension, its status notes, its settings and your coins.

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
- **A mascot stays although its Claude is gone:** drag it out of the bar.
- **Errors of the extension:** `journalctl --user -b | grep -i claude-mascots`
- **No mascot in the Claude app:** run `touch ~/.cache/claude-mascots/.debug`, send one message in the app, and then run `grep '^# programs' ~/.cache/claude-mascots/.debug.log`. Put what that prints into an issue. Then delete `.debug` and `.debug.log` in that folder: while `.debug` is there, everything Claude Code reports is written down, also what it reads and writes.

## How it works

Claude Code can run a command whenever something happens in a session (a "hook"). The installer registers `hooks/mascot-hook.sh` for the start and end of a session, for your messages, for tool use, for permissions and notifications, for the start and end of a helper agent, and for the end of a turn. The script writes one small status note per session into `~/.cache/claude-mascots/`, and the extension watches that folder.

A note holds the session id, the status, the folder of the session, the chat colour, the length of the chat (one number), a process number and a time. If Claude said whose turn it is, the note holds that, too, and while the chat waits for its helper agents also the folder where Claude Code keeps their conversations (the mascots only look at when those last changed) and how many other things run in the background. A helper agent has a note of its own, which also holds the name of its job. Nothing of what you or Claude write is stored, and nothing leaves your computer.

The coins are counted in `~/.local/share/claude-mascots/coins`: the script adds one letter to that file for every message. Your settings and the looks you unlocked are kept with GNOME's other settings.

## Changing the art

The pixel art of the mascots and their props is in `claude-mascots@tom.local/sprites.js`, drawn with letters. One letter of the mascot is a square of four pixels; one letter of a prop is one pixel, so a prop has room for light and shade. A new entry in `PROPS` joins the others by itself. Give it a `tier` (`common`, `rare`, `epic` or `legendary`) and it is in the chests; what the chests cost and hold is in `chests.js`, and what you see when one opens is in `chestfilm.js`. Give it `frames` and it moves (see the top of `PROPS`). What some looks do with their gear while Claude works is in `gear.js`. The kings and their people are in `court.js`; the kings of fire, ice and the moon in `elements.js`, their people in `captives.js`, and those of the other kings in `prisoners.js`. What a king sends, how somebody rises from it, dies, and what waits for you is his way: the list is in `ways.js`, which also says what a way consists of, and each king has a file of his own (`wayfire.js`, `wayice.js`, `waybone.js`, `wayraven.js`, `wayfallen.js`, `waymoon.js`, `waygold.js`). They are built with `waykit.js`, `gore.js` (blood), `moonrock.js`, `strokes.js` and `sketch.js`. The way of the Shadow king (`wayshadow.js`) is older, and in more files: the vines in `bound.js`, the raven that turns into a helper in `change.js`, the end in `crush.js`, the branch in `branch.js` and the flights in `wing.js`. For all kings, what happens when is in `flow.js`, who stands where in `row.js`, and `shadowstage.js` puts it on the bar. The places in the title bar are in `places.js`, those of the legendary looks in `ownplaces.js`, the fall of the angel in `icarus.js`, those of the kings in `kingplaces.js` with a file for each (`placeshadow.js` and so on), and the brushes for these in `placekit.js` and `kingkit.js`. The looks with a scenery are in `legends.js`, what the desert nomad gets with its kills in `desert.js`, how many kills it takes in `levels.js`, and what all of these are built with in `scenery.js`. What a look can do is written down in `SKILLS` in `chests.js`: the settings show it.

- `gjs -m dev/preview.js` draws every prop in every pose into `docs/props.png`.
- `gjs -m dev/preview-effects.js` draws the portal, the growing dot, the burst and the blood step by step into a picture (the art for these is in `effects.js` and `sprites.js`), and after them the extras: the graves (`graves.js`), the shots and the ball and chain (`extras.js`). A new entry in `RELICS` is a new kind of grave.
- `gjs -m dev/preview-motion.js` makes a page that shows what moves as it moves: every look, the graves, the weather over them (`weather.js`), the shots from afar, the strokes of fate (`fate.js`) and the places in the title bar. Open `index.html` in the folder it names with a browser; the page plays every scene at its real size and enlarged, slower if you like, or picture by picture.
- `dev/make-burst-sound.sh FILE` makes the sound of a burst, `sounds/explosion.oga`, from Voicemod's "head explosion" (see the top of the script).
- `python3 -I dev/make-film.py NAME SHEET.png SHEET.json` turns an animation from [pixelfx](https://pixelfx.io) into a "film": a file in `films/` with every picture written in letters, smaller and with fewer colours, that the mascots can draw in any colour (see the top of the script, and `films.js`). The magic orb, the halo, the portal, the coin, the shots and the light on a new grave are made this way. On the page of an effect, download both the PNG and the JSON: the JSON alone holds no picture.
- `dev/make-films.sh FOLDER` makes all films again from the sheets in a folder. It is also the list of which part of which sheet became which film.
- `dev/test-desktop.sh` starts a hidden second GNOME Shell, to try changes without logging out (`dev/test-desktop.sh` alone shows how to use it). With `MASCOTS_TEST_LEAN=1` in front it does without GNOME's helpers in the background, and needs only a third of the file watchers; this also works for the tests below.
- `dev/test-install.sh` tests the installer in a throwaway home folder.
- `gjs -m dev/test-looks.js` draws every look in everything it does, and checks that one can see whether Claude works, that nothing is cut off, and that the gear of a rare look works along. With `-v` it says how much each look moves.
- `dev/test-chests.sh` tests the chests: the chances, the promise after bad luck, what comes back, and that the coins always add up.
- `gjs -m dev/test-flow.js` tests what becomes of the helpers of all eight kings, with a clock that is moved by hand, and `dev/test-shadow.sh` the same in the hidden desktop, from the notes to the bar (that takes some minutes). It also changes the king in the middle of it, looks after his place in the title bar, covers the bar with a window, locks the screen meanwhile, and lets a Claude end while you hold its mascot with the mouse.
- `dev/test-turn.sh` tests whose turn it is: what the status script reads out of the last line of an answer, and how long the mascots believe it (`turn.js`).
- `dev/prototypes/` holds drafts, with several versions to choose from (see the top of `make.js`).

## Tested on

| System | GNOME | Result |
| --- | --- | --- |
| Ubuntu 26.10 | 51 | works (tested in a test system, 100 % screen) |
| Ubuntu 26.04 | 50 | works (the laptop it was made on; 200 % and 100 % screens) |
| Ubuntu 24.04 | 46 | works (tested in a test system, 100 % screen) |

Versions 0.4 (one mascot per window), 0.5 (menu, sounds, coins), 0.6 (portal, dot, bursting, looks for folders, fresh mascots lie in the corner), 0.7 (one mascot per chat, coins in all, graves, shots from afar, ball and chain), 0.8 (animations from pixelfx: portal, halo, coin, new shots and looks, weather; bigger graves all over the bar; fallen angel, samurai, necromancer and demon; strokes of fate; shots come before strikes), 0.9 (kings, ravens and helper agents, the bound, chests, kills that count, usage in the title bar, colours for folders, desert nomad and Zeus), 1.0 (the ravens, vines and branch of the Shadow king; whose turn it is; the kings of fire, ice and the moon; five new looks; legendary looks that grow with every death, with places of their own in the title bar) and 1.1 (a way and a place of his own for each king; gear that works along) were tested on GNOME 50 only. GNOME 47, 48 and 49 are not tested. The code only uses parts of GNOME Shell that did not change between these versions, so they are expected to work. Ubuntu 22.04 (GNOME 42) is too old.

If it does not work for you, please [open an issue](https://github.com/Skouldog/claude-mascots/issues) and say which Ubuntu and GNOME version you have (`gnome-shell --version`).

## Licence

[GPL-3.0-or-later](LICENSE). Written with Claude Code.

The sound of a burst, `sounds/explosion.oga`, is cut from "head explosion" from [Voicemod](https://www.voicemod.net)'s sound library. It is not covered by the GPL.

The films in `claude-mascots@tom.local/films/` (the magic orb, the halo, the portal, the coin, the shots from afar and the light on a new grave) are made from effects of [pixelfx](https://github.com/patch-gg/pixelfx) (Copyright (c) 2026 Patch, Copyright (c) 2026 Hugo Duprez), which is under the MIT license. That license is in `claude-mascots@tom.local/films/pixelfx-LICENSE`, and every film names the effect it was made from.
