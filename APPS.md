# Write an app for openOS

An app is one text file with Terminal commands. It can show big words, buttons and a keyboard.

## A tiny example

This counts cups of tea and remembers the number. Save it as `tea.app`.

```sh
# Tea|1
n=0
[ -f tea.txt ] && n=$(cat tea.txt)
while true; do
  big $n
  text "cups of tea"
  k=$(pick "+1" Reset)
  [ "$k" = "+1" ] && n=$((n+1)) || n=0
  echo $n > tea.txt
done
# end
```

## The two lines every app needs

- The first line is `# Name|version`, such as `# Tea|1`. The version is a whole number from 1 up.
- The last line is `# end`. It tells the store that the whole file arrived.

## Commands for the screen

| Command | What it does |
|---|---|
| `big 42` | Shows big words. Short words and numbers get the largest letters |
| `text "of 8 glasses"` | Shows small words under them. `\n` starts a new line |
| `title "My app"` | Changes the name at the top |
| `k=$(pick Yes No)` | Shows up to 9 buttons, waits, and puts the words of the pressed one in `k` |
| `n=$(ask "How many?")` | Shows the keyboard, waits, and puts what was typed in `n`. It can be empty |
| `r=$(rand 1 6)` | Puts a number from 1 to 6 in `r` |

All other Terminal commands work too, such as `calc`, `timer 5`, `beep`, `sleep 1` and `date`. Anything they print shows under your small words. To hide it, send it to a file: `timer 5 > last.txt`.

## Choices and loops

There is no `if`. Use a test with `&&` (then) and `||` (or else):

```sh
[ "$k" = Yes ] && text "Good" || text "Maybe later"
[ $n -gt 9 ] && big "Done"
```

- Numbers: `-eq` `-ne` `-lt` `-le` `-gt` `-ge`. Words: `=` and `!=`. Is there a file: `[ -f tea.txt ]`.
- Sums: `$((n+1))` for whole numbers, `$(calc "$n*1.5")` for the rest.
- Loops: `while true; do` or `for i in 1 2 3; do`, and `done` at the end. There is no `break`. The x at the top closes the app at any time, so an endless loop is fine.
- When the app gets to its end, it shows a Close button.

## Saving things

Apps start in the folder `/apps/data`, so `echo $n > tea.txt` saves to `/apps/data/tea.txt`. All apps share this folder, so name the file after your app. The files stay when the app is deleted.

## Try it on the board

1. In Terminal, type `edit /apps/tea.app`, write the app, and press the x to save. The `#` is on the keyboard under `123` and then `#@_`.
2. Go to the home screen and swipe to the last page. Tap the app.

You can also type `open tea` in Terminal after you have been on the home screen once.

## Put it in the store

1. Put the file in the `apps` folder of this site.
2. Add one line to `apps/index.txt`: file name without `.app`, version, name, and a few words about it.

```
tea|1|Tea|Count your cups
```

For an update, raise the version in both places: the first line of the app and its line in `index.txt`.

Limits:

- The file name can have letters, numbers and `-`, up to 20 of them.
- An app can be up to 20,000 bytes. The editor on a yellow display stops at 6,000.
- `index.txt` can have up to 40 apps and 6,000 bytes.
- Keep the name under about 13 letters and the words about it under about 28, or they are cut off.

An app can do everything Terminal can, including deleting files. Read an app before you add it to the store.
