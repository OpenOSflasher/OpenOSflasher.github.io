# Tip and split|1
while true; do
  b=$(ask "How much is the bill?")
  b=$(calc "$b*1")
  while [ "$b" = "Check the sum" ]; do
    b=$(ask "Numbers only, like 42.50")
    b=$(calc "$b*1")
  done
  big "$b"
  text "Tip?"
  p=$(pick 0% 5% 10% 12% 15% 20%)
  text "Shared by how many?"
  m=$(pick 1 2 3 4 5 6 7 8 9)
  t=$(calc "$b+$b*$p")
  c=$(( ($t)*100/$m+0.5 ))
  big $(calc "$c/100")
  text "each, with $p tip\nTotal $t"
  k=$(pick "New bill")
done
# end
