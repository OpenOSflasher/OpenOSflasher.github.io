# Water|1
# glasses of water today. Starts again each day
n=0
d=$(date +%d-%m-%Y)
[ -f water.txt ] && [ "$(head -n 1 water.txt)" = "$d" ] && n=$(tail -n 1 water.txt)
while true; do
  big $n
  [ $n -ge 8 ] && text "glasses today. Well done!" || text "of 8 glasses today"
  k=$(pick "+1 glass" Undo)
  e=$(date +%d-%m-%Y)
  [ "$e" = "$d" ] || n=0
  d=$e
  [ "$k" = Undo ] && [ $n -gt 0 ] && n=$((n-1))
  [ "$k" = Undo ] || n=$((n+1))
  echo $d > water.txt
  echo $n >> water.txt
done
# end
