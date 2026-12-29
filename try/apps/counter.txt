# Counter|1
# counts anything, and remembers it
n=0
[ -f counter.txt ] && n=$(cat counter.txt)
while true; do
  big $n
  k=$(pick "+1" "-1" Reset)
  [ "$k" = "+1" ] && n=$((n+1))
  [ "$k" = "-1" ] && n=$((n-1))
  [ "$k" = Reset ] && n=0
  echo $n > counter.txt
done
# end
