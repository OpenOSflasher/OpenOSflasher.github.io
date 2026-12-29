# Converter|1
while true; do
  big CONVERT
  text ""
  k=$(pick "km > miles" "miles > km" "C > F" "F > C" "kg > lb" "lb > kg" "cm > inch" "inch > cm")
  v=$(ask "$k")
  while [ "$(calc "($v)*1")" = "Check the sum" ]; do v=$(ask "Numbers only, like 12.5"); done
  [ "$k" = "km > miles" ] && r=$(calc "($v)*0.621371")
  [ "$k" = "miles > km" ] && r=$(calc "($v)*1.609344")
  [ "$k" = "C > F" ] && r=$(calc "($v)*9/5+32")
  [ "$k" = "F > C" ] && r=$(calc "(($v)-32)*5/9")
  [ "$k" = "kg > lb" ] && r=$(calc "($v)*2.204623")
  [ "$k" = "lb > kg" ] && r=$(calc "($v)*0.453592")
  [ "$k" = "cm > inch" ] && r=$(calc "($v)/2.54")
  [ "$k" = "inch > cm" ] && r=$(calc "($v)*2.54")
  big $r
  text "$v, $k"
  k=$(pick Again)
done
# end
