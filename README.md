# openOS 1.2 for the Cheap Yellow Display

A small operating system for ESP32 yellow displays (CYD) with a 240 x 320 touchscreen, held upright like a phone. It has 10 apps: Calculator, Clock, Notes, Paint, Browser, App Store, Chess, Files, Settings and Terminal.

Version 1.2 adds chess, a panel of shortcuts and a slider that opens the lock screen. Version 1.1 added a lock screen with an optional passcode, an island at the top of the screen, a daily alarm, a better timer, a browser and an app store.

**It has not been tested on a real board yet.** It has been run in a simulator and on an emulated chip.

| Lock screen | Home |
|---|---|
| ![Lock screen with a large clock](pictures/lock.png) | ![Home screen with twelve app icons](pictures/home.png) |

| Island | App Store |
|---|---|
| ![The island, open on a running timer](pictures/island.png) | ![A list of apps with Get and Open buttons](pictures/store.png) |

| Timer | Alarm |
|---|---|
| ![A running timer with a progress bar](pictures/timer.png) | ![The alarm set to 07:30](pictures/alarm.png) |

| Shortcuts | Chess |
|---|---|
| ![Buttons for Wi-Fi, alarm, dark mode, sound, flashlight and lock, with a brightness slider](pictures/shortcuts.png) | ![A chess game with the possible moves of a bishop marked in red](pictures/chess.png) |

| Browser |
|---|
| ![A web page shown as text and links](pictures/browser.png) |

The pictures come from the simulator.

## Boards

| Board | Touch |
|---|---|
| Freenove FNK0114A (2.4 inch), FNK0114B and FNK0114F (2.8 inch) | Stylus |
| ESP32-2432S028R (2.8 inch) | Stylus |
| ESP32-2432S028C (2.8 inch) | Finger, least certain |

Not supported: ESP32-S3 boards, and 3.2 inch or larger screens.

## Install

1. On a computer, open https://openosflasher.github.io in Chrome or Edge. To install without internet, download `index.html` and open that instead.
2. Plug the board in with a USB cable that carries data.
3. Press **Choose device and install**, pick the new port and press Connect. It takes about two minutes and erases what was on the board.

If no port shows up, the computer needs the CH340 USB driver. If the board does not answer, hold BOOT, press and let go of RST, let go of BOOT, and try again.

From a command line instead: `python -m esptool write-flash 0x0 firmware/openOS-cyd.bin`

## Update from 1.0

Follow the install steps, but turn off **Erase everything on it first** before you press the button. Your notes, files, Wi-Fi and screen setup stay, and so do your other settings. Later updates work the same way, and also keep your apps and passcode.

Use the installer page for this. The command line above keeps your files but clears Wi-Fi, the passcode, screen setup and settings.

To see which version you have, open Settings and look at About.

## First start

Tap each corner arrow with the stylus, then check that the colours look right. A finger-touch board only asks about the colours. To do this again later, open Settings > Screen setup, or hold BOOT for 3 seconds.

Settings also has Wi-Fi (2.4 GHz only), which sets the clock. The Browser and the App Store need it too. The time zone starts at UTC+7, so change it if yours is different.

For signs such as `#`, `@`, `_` and `%`, tap `123` and then `#@_` on the keyboard.

Your Wi-Fi password is saved on the board without encryption. Erase the board before you give it away.

## Home screen

It has room for 12 apps on a page: the 10 that come with it, then the ones you add. More apps make more pages. Swipe sideways, or tap the dots, to change page. Tap the big clock to lock the screen.

## Lock screen

It shows a large clock, the date, and your timer or alarm. Slide the round button to the right to go back to what you had open. A tap does nothing. Pressing BOOT briefly opens it too.

- It appears after 5 minutes without a touch. Settings > Lock screen changes that to 1 or 15 minutes, or Never.
- To open it yourself, tap the clock on the home screen, press BOOT briefly on the home screen, tap the island and then Lock, or type `lock` in Terminal.
- Once Wi-Fi is set up, it also appears when the board starts, unless you chose Never. With a passcode it always appears at the start.
- After 30 seconds it dims the screen.

## Passcode

It is off at first. Settings > Passcode turns it on: choose 4 digits and type them twice. The board then asks for them each time you open the lock screen. To change it or turn it off, go to the same place and type the one you have now.

After 5 wrong tries you have to wait 30 seconds. The next wrong tries make it 1 minute, 5 minutes, and then 15 minutes each time. Restarting does not skip the wait.

**If you forget it,** install openOS again with **Erase everything on it first** turned on. This deletes your notes, files, apps and settings.

What it does not do:

- It stops people tapping around. It does not stop someone with a USB cable and the right tools, who can read your files or remove the passcode.
- Your notes and files are not encrypted. The passcode itself is stored scrambled (a salted hash), but 4 digits are quick to guess for someone who has copied the chip.
- Anyone can still stop a ringing alarm, and pause or cancel a timer, from the lock screen without it.
- If Lock screen is set to Never, it only asks when the board starts or when you lock it yourself.

## Island

The small black pill at the top shows what is going on:

- a running or paused timer
- a snoozing alarm
- a running stopwatch
- the next alarm, in the last hour before it rings
- short messages

Tap it to open a card with buttons, such as Pause, Cancel or Turn off. Tap the time on the card to go to the Clock app. When nothing is going on, the card has a 5 minute timer and a Lock button. It closes when you tap outside it, or after 6 seconds.

## Shortcuts

Drag down from the top of the screen, or tap the top right corner. It works from any app, but not from the lock screen.

- **Wi-Fi** turns Wi-Fi off and on. It is on again after a restart.
- **Alarm** turns the alarm off and on, at the time it was last set to.
- The slider changes the brightness.
- **Dark**, **Sound** and **Lock** do what they say. **Flashlight** fills the screen with bright white. Tap to turn it off.
- **Timer**, **Calculator**, **Chess** and **Settings** open that app.

To close it, drag up, tap an empty place, or press BOOT briefly.

## Chess

Tap a piece, then tap one of the marked squares. You play White.

- The button at the bottom changes the opponent: Easy, Normal, Hard, or 2 players on one board. Hard thinks for about 2 seconds.
- **Undo** takes back your last move and the answer to it. Right after **New**, it brings the last game back.
- All the rules are there, including castling and en passant. A pawn that reaches the end always becomes a queen.
- The game is saved after each move.

## Timer and alarm

Both are in the Clock app, and both keep working while you use other apps or the lock screen.

**Timer:** choose 1 to 180 minutes and press Start. You can pause it, cancel it or add a minute. It rings for up to 1 minute.

**Alarm:** set the time and press Turn on. It rings every day at that time, for up to 5 minutes. You can stop it or snooze it for 5 minutes.

Good to know:

- The board must stay powered. A restart cancels a running timer, but the alarm is saved.
- A yellow display has no clock chip. After a power cut it needs Wi-Fi to get the time back. Without Wi-Fi you can set the hour and minute in Settings, but the date may be wrong. The alarm can't ring until then.
- They ring even when Settings > Sound is Off. That setting is for the small sounds, such as key taps.
- To hear them, your board needs a speaker. The screen turns red either way.

## Browser

Type an address or some words to search for. Searches go to DuckDuckGo. It needs Wi-Fi.

- It shows text and links only: no pictures, no JavaScript, and no logins or forms. Pages that need JavaScript may be empty.
- Long pages come in parts. Press **Next part** at the end to read on.
- Letters with accents become plain letters. Other alphabets, such as Chinese or Cyrillic, show as `?`.
- The x stops a page that is loading.

## App Store

It lists small apps from https://openosflasher.github.io/apps/ and needs Wi-Fi to do that. Press **Get** to add one. After that it is on the home screen and opens without Wi-Fi. The first ones are Dice, Coin, Counter, Tip and split, Converter, Water and Breathe.

- You can have up to 31.
- Press **Update** when a newer one is out, and **Delete** to remove one. What it saved stays in `/apps/data`.
- Apps are text files with Terminal commands, so they can change or delete your files. Add only apps you trust.

To write your own, see [APPS.md](APPS.md).

## Terminal

Type `help` to see every command, or `help timer` to read about one. New or changed in 1.1:

| Command | What it does |
|---|---|
| `lock` | Shows the lock screen |
| `alarm 7:30` | Rings every day at 7:30 (24-hour time) |
| `alarm` | Shows when the alarm rings |
| `alarm off` | Turns the alarm off |
| `timer 5` | Rings in 5 minutes |
| `timer 30s` | Rings in 30 seconds. `timer 1m30s` works too |
| `timer off` | Cancels the timer |
| `web example.com` | Opens a page in the Browser |
| `rand 1 6` | Picks a number from 1 to 6 |
| `big`, `text`, `title`, `pick`, `ask` | Draw an app screen, see [APPS.md](APPS.md) |

## Build it yourself

With PlatformIO: `cd source && pio run -t upload`. To use the board on its side instead (320 x 240), first remove `-DUPRIGHT` from `platformio.ini`. A drawing made in Paint only opens the way up it was made.

See [CHANGELOG.md](CHANGELOG.md) for what changed in each version.

openOS includes work by other people, such as the Geist font, LovyanGFX, esptool-js and the Arduino core for ESP32. Their licences are in [LICENSES.md](LICENSES.md).
