# Dice|1
s=6
big "D$s"
text "Tap Roll"
while true; do
  k=$(pick Roll "Change dice")
  [ "$k" = Roll ] && big $(rand 1 $s) && text "1 to $s"
  [ "$k" = Roll ] || text "How many sides?"
  [ "$k" = Roll ] || s=$(pick 4 6 8 10 12 20 100)
  [ "$k" = Roll ] || big "D$s"
  [ "$k" = Roll ] || text "Tap Roll"
done
# end
