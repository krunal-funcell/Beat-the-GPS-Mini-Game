# Makes the 18 sound effects with earshot (optional). Or put your own wav files with these names in sounds/
E=${EARSHOT:-earshot}; mkdir -p sounds; n=0
while read name id; do $E make --sound "$id" -o sounds/$name.wav --threads 1 >/dev/null 2>&1 || echo "could not make $name" & n=$((n+1)); [ $((n%5)) = 0 ] && wait; done <<'L'
line pop/soft
swipe whoosh/airy
token pickup/blip
near success/rise
short level_up/fanfare
over purchase/chime
full power_up/rise
boost fire/whoosh
rocket rocket/launch
splash splash/big
wade step/puddle
screech tyres/screech
cheer crowd/cheer
bump hit/crit
jam error/double
route notify/single
start car_engine/start
heavy whoosh/heavy
L
wait; ffmpeg -v error -y -ss 2.1 -t 1.3 -i sounds/start.wav sounds/engine.wav; ls sounds
