# Focus|1
# starts the timer, so it keeps going when you close this
n=0
while true; do
  big FOCUS
  text "Work for 25 minutes, then take a break"
  k=$(pick "Work 25" "Break 5" "Break 15" Stop)
  [ "$k" = "Work 25" ] && x=$(timer 25)
  [ "$k" = "Break 5" ] && x=$(timer 5)
  [ "$k" = "Break 15" ] && x=$(timer 15)
  [ "$k" = Stop ] && timer off
  [ "$k" = Stop ] && big STOPPED || big STARTED
  [ "$k" = Stop ] && text "The timer is off"
  [ "$k" = Stop ] || text "The time is at the top of the screen"
  x=$(pick OK)
done
# end
