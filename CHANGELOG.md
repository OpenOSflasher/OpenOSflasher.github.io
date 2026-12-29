# Changelog

## 1.2

New:

- Chess, against the board at three levels or for 2 players. It saves the game by itself.
- Shortcuts: drag down from the top for Wi-Fi, alarm, brightness, dark mode, sound, a flashlight and more.
- Slide to open: the lock screen now opens with a slider. A tap no longer opens it. Pressing BOOT still does.
- The timer can be set in seconds too: 10 or 30 seconds with one tap, or any minutes and seconds. In Terminal, `timer 30s` and `timer 1m30s` work.

Settings, notes and files from 1.1 carry over if you turn off "Erase everything on it first" when you update.

Not tested on a real board yet.

## 1.1

New:

- Held upright, like a phone. Every screen has a new layout, and apps show the time and Wi-Fi at the top.
- Lock screen with a large clock, the date, and your timer or alarm. It appears after 5 minutes without a touch, or when you tap the clock on the home screen. Change the wait in Settings > Lock screen.
- Passcode with 4 digits, in Settings > Passcode. It is off at first. After 5 wrong tries you have to wait. It stops people tapping around, not someone with a USB cable and tools.
- Island: a small pill at the top that shows your timer, snooze, stopwatch, next alarm and messages. Tap it for buttons.
- Daily alarm in the Clock app, with a 5 minute snooze. It is saved when the board restarts.
- Browser that shows web pages as text and links, with search. No pictures or JavaScript.
- App Store with 7 small apps, and commands to write your own. See APPS.md.
- Terminal commands `lock`, `alarm`, `timer off`, `web`, `rand`, `big`, `text`, `title`, `pick` and `ask`.

Changed:

- The home screen shows 12 apps on a page. With more apps it has more pages. Swipe, or tap the dots.
- The timer can be set to any whole minute from 1 to 180. It has a progress bar and a button that adds a minute.
- When the timer or alarm rings, the whole screen turns red with a large Stop button.
- The timer and alarm ring even with Sound off.
- Pressing BOOT on the home screen opens the lock screen.

Good to know: a yellow display has no clock chip, so after a power cut it needs Wi-Fi to get the time back. The alarm can't ring until it has the time.

Settings, notes and files from 1.0 carry over if you turn off "Erase everything on it first" when you update.

Not tested on a real board yet.

## 1.0

This version showed itself as 1.4 on the device and on the installer page. It is older than 1.1.

- Runs on 2.4 and 2.8 inch yellow displays, with Calculator, Clock, Files, Terminal, Notes, Paint and Settings.
- Installs from a web page in Chrome or Edge.
- Screen setup for touch and colours on the first start.
- Wi-Fi, which also sets the clock.

Not tested on a real board.
