# Coin|1
h=0
t=0
big COIN
while true; do
  k=$(pick Flip)
  big "..."
  sleep 0.4
  r=$(rand 1 2)
  [ $r -eq 1 ] && h=$((h+1))
  [ $r -eq 2 ] && t=$((t+1))
  [ $r -eq 1 ] && big HEADS || big TAILS
  text "Heads $h, tails $t"
done
# end
