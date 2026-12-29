# Breathe|1
big BREATHE
text "In for 4, hold for 4, out for 4"
k=$(pick Start)
for i in 1 2 3 4 5; do
  text "Round $i of 5"
  big "IN"
  sleep 4
  big "HOLD"
  sleep 4
  big "OUT"
  sleep 4
done
big DONE
text "Nice and calm"
# end
