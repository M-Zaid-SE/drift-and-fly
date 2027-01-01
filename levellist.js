// THE LIST OF LEVELS: 20 for each of the five areas. Every level copies an idea from the real sport.
//
// What the words mean:
//   name, real = the title, and what happens in the real sport
//   s, t = the world (its place in the WORLDS list) and the light: 0 day, 1 evening, 2 night
//   kind = the ride you need, in areas with two kinds of ride
//   sec = how long the level is, in seconds of fast driving.  laps = use whole laps instead
//   obs = the obstacles and how many of each. The kinds are in obstacles.js
// THE TASKS:
//   gates = slalom gates. bank = 'flat' or 'knife' for planes: how you must hold the wings in the gate
//   stops = places where you must stop (hold = for how many seconds).  surface = places where a submarine comes up
//   slow = [how many zones, highest speed in km/h, what it is called]
//   trap = [how many speed traps, how many you need, lowest speed in km/h]
//   items = [how many there are, how many you need, what they are]
//   rivals = how many, top = the place you need, d = how good they are (0 to 2), ahead = their head start in metres
//   knock = seconds between knockouts: the last one is out.  joker = you must take the joker gate once
//   drift = metres, jumps = how many, low = seconds of low flying, hits = how many times you must hit a rival
// OTHER RULES: limits = you may not leave the track, slip = boost fills up close behind a rival,
//   wet = rain and less grip, fog = how many times thicker the air is, hearts = normally 3, spare = extra time on the clock
'use strict';

const LEVELS = {
  // CARS: rally, rallycross, gymkhana, drifting, desert raids and ice racing.
  car: [
    {
      name: 'Shakedown',
      real: 'A rally starts with a short practice run called the shakedown.',
      s: 3,
      t: 0,
      sec: 28,
      obs: 'block:5'
    },
    {
      name: 'Cone Slalom',
      real: 'In autocross you drive between cones. A mistake costs seconds.',
      s: 5,
      t: 0,
      sec: 32,
      gates: 8
    },
    {
      name: 'Forest Stage',
      real: 'Rally cars race alone against the clock on closed forest roads.',
      s: 0,
      t: 0,
      sec: 42,
      obs: 'block:8 slick:3'
    },
    {
      name: 'Drift Show',
      real: 'In drifting, sliding in style counts more than speed.',
      s: 1,
      t: 1,
      sec: 55,
      drift: 250,
      obs: 'block:4'
    },
    {
      name: 'Joker Lap',
      real: 'In rallycross everybody must take a longer way, the joker, once in every race.',
      s: 4,
      t: 0,
      laps: 1,
      rivals: 3,
      top: 2,
      d: 0,
      joker: 1
    },
    {
      name: 'Thousand Lakes',
      real: 'The rally in Finland is famous for its long, high jumps.',
      s: 2,
      t: 0,
      sec: 52,
      jumps: 3,
      obs: 'block:7'
    },
    {
      name: 'Head to Head',
      real: 'On a super special stage two cars race each other.',
      s: 6,
      t: 1,
      laps: 1,
      rivals: 1,
      top: 1,
      d: 1
    },
    {
      name: 'Log Roll',
      real: 'Jungle raids send 4x4s through deep mud and over fallen trees.',
      s: 14,
      t: 1,
      sec: 48,
      obs: 'roller:7 slick:5 block:5'
    },
    {
      name: 'Desert Waypoints',
      real: 'In a desert rally you must find hidden waypoints. Miss too many and you are out.',
      s: 11,
      t: 1,
      sec: 60,
      items: [12, 9, 'waypoints'],
      fog: 3,
      obs: 'block:6'
    },
    {
      name: 'Night Stage',
      real: 'In Monte Carlo drivers cross icy mountain roads in the dark.',
      s: 2,
      t: 2,
      sec: 55,
      obs: 'block:12 slick:6'
    },
    {
      name: 'Ice Trophy',
      real: 'Ice racing: full grids, door to door, on a frozen track.',
      s: 1,
      t: 0,
      laps: 2,
      rivals: 5,
      top: 3,
      d: 1
    },
    {
      name: 'Time Control',
      real: 'Rally crews must stop at a time control before every stage.',
      s: 3,
      t: 1,
      sec: 58,
      stops: 3,
      hold: 2,
      obs: 'block:9 slider:5'
    },
    {
      name: 'Hammer Street',
      real: 'Not a real sport, luckily. Time it right.',
      s: 5,
      t: 1,
      sec: 52,
      obs: 'hammer:7 spinner:5 block:6'
    },
    {
      name: 'Road Section',
      real: 'Between two stages rally cars use normal roads and must keep the speed limit.',
      s: 6,
      t: 0,
      sec: 58,
      slow: [4, 70, 'Speed limit'],
      obs: 'block:10 slider:5'
    },
    {
      name: 'Hunt the Leader',
      real: 'Cars start minutes apart. Catching the one in front is the best feeling in rallying.',
      s: 0,
      t: 1,
      laps: 1,
      rivals: 1,
      top: 1,
      d: 1,
      ahead: 150
    },
    {
      name: 'Knockout Cross',
      real: 'Rallycross goes from heats to semi-finals to the final. The slowest go home.',
      s: 4,
      t: 1,
      rivals: 4,
      knock: 20,
      d: 1
    },
    {
      name: 'Monsoon',
      real: 'In the Safari Rally a dry road can turn into a river of mud in minutes.',
      s: 14,
      t: 0,
      sec: 62,
      wet: 1,
      fog: 2,
      obs: 'block:8 roller:6 gate:4 slick:5'
    },
    {
      name: 'Gymkhana',
      real: 'Gymkhana mixes it all: slalom, slides and perfect timing between moving things.',
      s: 5,
      t: 2,
      sec: 70,
      gates: 9,
      drift: 160,
      obs: 'spinner:5 slider:6 laser:4'
    },
    {
      name: 'Power Stage',
      real: 'The last stage of a rally gives extra points, so everyone takes big risks.',
      s: 2,
      t: 1,
      sec: 70,
      hearts: 2,
      obs: 'block:12 gate:5 hammer:4 slider:4'
    },
    {
      name: 'Champion’s Run',
      real: 'Everything you have learned, in one run. Good luck.',
      s: 0,
      t: 2,
      sec: 84,
      hearts: 2,
      gates: 6,
      stops: 1,
      hold: 2,
      obs: 'block:10 mover:4 hammer:4 roller:5 laser:3 jaws:3'
    }
  ],

  // BIKES: motocross, supercross, enduro, trials, MotoGP and speedway.
  bike: [
    {
      name: 'Practice Loop',
      real: 'Every motocross day starts with a few slow laps to learn the track.',
      s: 3,
      t: 0,
      sec: 28,
      obs: 'block:6'
    },
    {
      name: 'Holeshot',
      real: 'The first rider out of the first bend gets the holeshot. Get in front early.',
      s: 4,
      t: 0,
      sec: 24,
      rivals: 5,
      top: 2,
      d: 0
    },
    {
      name: 'Whoops',
      real: 'Supercross tracks are built with steep jumps inside a stadium.',
      s: 2,
      t: 1,
      sec: 48,
      jumps: 3,
      obs: 'block:6'
    },
    {
      name: 'Hard Enduro',
      real: 'Hard enduro goes through real forest, over logs and rocks.',
      s: 14,
      t: 0,
      sec: 46,
      obs: 'roller:6 block:9'
    },
    {
      name: 'Long Lap Penalty',
      real: 'In MotoGP a mistake can mean a long lap: a detour that costs 2 to 4 seconds.',
      s: 10,
      t: 0,
      laps: 1,
      rivals: 3,
      top: 2,
      d: 0,
      joker: 1
    },
    {
      name: 'Cone Course',
      real: 'Riders learn control by weaving between cones.',
      s: 6,
      t: 0,
      sec: 46,
      gates: 13
    },
    {
      name: 'Track Limits',
      real: 'In MotoGP you are punished when you ride outside the track.',
      s: 11,
      t: 0,
      sec: 50,
      limits: 1,
      obs: 'block:8 slick:4'
    },
    {
      name: 'Ice Speedway',
      real: 'Ice speedway riders use spikes on their tyres to slide around a frozen oval.',
      s: 1,
      t: 0,
      laps: 2,
      rivals: 3,
      top: 2,
      d: 0
    },
    {
      name: 'Balance Check',
      real: 'In trials you win by precision, not by speed. Stop exactly in the box.',
      s: 3,
      t: 1,
      sec: 52,
      stops: 4,
      hold: 1.5,
      obs: 'block:10'
    },
    {
      name: 'Slipstream',
      real: 'Close behind another bike there is less wind, so you go faster.',
      s: 10,
      t: 1,
      laps: 1,
      rivals: 5,
      top: 2,
      d: 1,
      slip: 1,
      limits: 1
    },
    {
      name: 'Straw Maze',
      real: 'Old street races had straw bales along the road to catch the riders.',
      s: 5,
      t: 0,
      sec: 52,
      obs: 'block:20 gate:6'
    },
    {
      name: 'Rally Raid',
      real: 'In a desert rally riders find the way alone with a road book.',
      s: 11,
      t: 1,
      sec: 62,
      items: [13, 10, 'waypoints'],
      fog: 3,
      obs: 'block:7 slider:5'
    },
    {
      name: 'Wet Race',
      real: 'When it rains, riders swap to a bike with rain tyres and brake much earlier.',
      s: 10,
      t: 2,
      laps: 1,
      rivals: 5,
      top: 3,
      d: 1,
      wet: 1,
      fog: 2
    },
    {
      name: 'Log Jam',
      real: 'Endurocross brings logs, rocks and tyres into an arena.',
      s: 4,
      t: 1,
      sec: 58,
      obs: 'roller:10 spinner:6 block:8'
    },
    {
      name: 'Sprint Finals',
      real: 'Supercross has heats first. Only the best ride in the main event.',
      s: 3,
      t: 2,
      rivals: 5,
      knock: 17,
      d: 1
    },
    {
      name: 'Speed Trap',
      real: 'MotoGP bikes have passed 360 km/h on the longest straights.',
      s: 10,
      t: 0,
      laps: 1,
      trap: [4, 3, 200],
      obs: 'slick:6 gate:5'
    },
    {
      name: 'Snow Storm',
      real: 'Winter enduro: no grip, no view, no mercy.',
      s: 0,
      t: 1,
      sec: 64,
      fog: 6,
      wet: 2,
      obs: 'block:12 slider:5 roller:6'
    },
    {
      name: 'Island Road Race',
      real: 'On the Isle of Man riders start one by one and race the clock on public roads.',
      s: 6,
      t: 1,
      sec: 72,
      hearts: 2,
      slow: [2, 90, 'Village'],
      obs: 'block:14 gate:6 mover:5'
    },
    {
      name: 'Last-Lap Duel',
      real: 'Some races are decided in the very last corner.',
      s: 11,
      t: 2,
      laps: 2,
      rivals: 2,
      top: 1,
      d: 2,
      slip: 1,
      limits: 1
    },
    {
      name: 'King of Enduro',
      real: 'The hardest enduros have hundreds of riders, and only a few reach the finish.',
      s: 14,
      t: 2,
      sec: 84,
      hearts: 2,
      gates: 5,
      stops: 2,
      hold: 1.5,
      obs: 'block:10 roller:6 hammer:4 spinner:4 mover:4 jaws:3'
    }
  ],

  // F1: one race weekend after another, with the real rules.
  f1: [
    {
      name: 'Free Practice',
      real: 'The weekend starts with one-hour practice sessions to learn the track.',
      s: 10,
      t: 0,
      sec: 30,
      obs: 'block:5'
    },
    {
      name: 'Track Limits',
      real: 'At least one wheel must stay inside the white line.',
      s: 11,
      t: 0,
      sec: 36,
      limits: 1,
      obs: 'slick:4'
    },
    {
      name: 'Pit Stop',
      real: 'In the pit lane the limit is usually 80 km/h. Then you must stop exactly in the box.',
      s: 10,
      t: 0,
      sec: 44,
      slow: [1, 80, 'Pit lane'],
      stops: 1,
      hold: 2.5,
      pit: 1
    },
    {
      name: 'Qualifying Q1',
      real: 'In Q1 the slowest drivers are out.',
      s: 11,
      t: 1,
      laps: 1,
      spare: 1.42,
      limits: 1
    },
    {
      name: 'Lights Out',
      real: 'Five red lights, and then the whole field fights for the first bend.',
      s: 10,
      t: 0,
      sec: 32,
      rivals: 7,
      top: 3,
      d: 0
    },
    {
      name: 'DRS Zone',
      real: 'Within one second of the car ahead, a driver may open the rear wing and overtake.',
      s: 10,
      t: 1,
      laps: 1,
      rivals: 5,
      top: 2,
      d: 0,
      slip: 1
    },
    {
      name: 'Yellow Flags',
      real: 'Yellow means danger: slow down, and no overtaking.',
      s: 11,
      t: 0,
      sec: 54,
      slow: [4, 120, 'Yellow flag'],
      obs: 'block:8'
    },
    {
      name: 'Speed Trap',
      real: 'On the long straights F1 cars go faster than 350 km/h.',
      s: 10,
      t: 0,
      laps: 1,
      trap: [4, 3, 235],
      obs: 'block:4'
    },
    {
      name: 'Street Race',
      real: 'Monaco is so narrow that qualifying is almost more important than the race.',
      s: 5,
      t: 0,
      sec: 50,
      obs: 'block:14 gate:4'
    },
    {
      name: 'Sprint',
      real: 'A Sprint is a short race of about 100 km without a required pit stop.',
      s: 11,
      t: 1,
      laps: 2,
      rivals: 5,
      top: 3,
      d: 1
    },
    {
      name: 'Wet Race',
      real: 'Rain tyres push hundreds of litres of water away in a few seconds.',
      s: 10,
      t: 1,
      sec: 58,
      wet: 1,
      fog: 2.5,
      obs: 'slick:10 block:9'
    },
    {
      name: 'Tyre Trouble',
      real: 'In a dry race you must use two kinds of tyre, so everyone stops at least once.',
      s: 11,
      t: 0,
      laps: 1,
      slow: [2, 80, 'Pit lane'],
      stops: 2,
      hold: 2,
      pit: 1,
      obs: 'roller:8'
    },
    {
      name: 'Chicane Attack',
      real: 'Chicanes force the cars to slow down and change direction twice.',
      s: 6,
      t: 0,
      sec: 56,
      gates: 16
    },
    {
      name: 'Safety Car',
      real: 'After a crash the safety car slows everyone down, until the road is clear.',
      s: 10,
      t: 1,
      sec: 64,
      slow: [3, 140, 'Safety car'],
      obs: 'block:12 slider:7'
    },
    {
      name: 'Night Race',
      real: 'Singapore was the first night race, on a street circuit under 1,500 lights.',
      s: 5,
      t: 2,
      sec: 62,
      obs: 'block:14 gate:6 laser:5'
    },
    {
      name: 'Q1, Q2, Q3',
      real: 'Qualifying has three parts. After each part the slowest are out, until only the best are left.',
      s: 11,
      t: 1,
      rivals: 5,
      knock: 18,
      d: 1
    },
    {
      name: 'Undercut',
      real: 'Stop earlier than your rival, and fly past while they are in the pits.',
      s: 10,
      t: 0,
      laps: 2,
      rivals: 5,
      top: 3,
      d: 0,
      slow: [1, 80, 'Pit lane'],
      stops: 1,
      hold: 2,
      pit: 1,
      slip: 1
    },
    {
      name: 'Spray',
      real: 'In heavy rain drivers see almost nothing behind another car.',
      s: 11,
      t: 2,
      sec: 72,
      hearts: 2,
      wet: 1,
      fog: 6,
      limits: 1,
      obs: 'block:12 slick:9 mover:5'
    },
    {
      name: 'Title Fight',
      real: 'The championship has been decided in the last race, and even on the last lap.',
      s: 10,
      t: 2,
      laps: 2,
      rivals: 7,
      top: 1,
      d: 1,
      slip: 1,
      limits: 1
    },
    {
      name: 'The Grand Prix',
      real: 'The full weekend in one run: pit stop, yellow flags, traffic and tyres.',
      s: 11,
      t: 2,
      laps: 2,
      hearts: 2,
      slow: [2, 110, 'Yellow flag'],
      stops: 1,
      hold: 2,
      pit: 1,
      limits: 1,
      obs: 'block:16 slider:8 gate:6 hammer:5 roller:6'
    }
  ],

  // WATER: powerboat racing, offshore races, rescue boats and submarine contests.
  water: [
    {
      name: 'Lagoon Lap',
      real: 'Powerboat racers start with practice laps on a calm lagoon.',
      kind: 'boat',
      s: 12,
      t: 0,
      sec: 30,
      obs: 'block:6'
    },
    {
      name: 'Buoy Slalom',
      real: 'In powerboat racing you must turn around the buoys on the right side.',
      kind: 'boat',
      s: 15,
      t: 1,
      sec: 36,
      gates: 9
    },
    {
      name: 'First Dive',
      real: 'In submarine races you may not touch the bottom or come up to the surface.',
      kind: 'sub',
      s: 12,
      t: 0,
      sec: 32,
      obs: 'ball:8'
    },
    {
      name: 'Jetty Start',
      real: 'F1 boats start side by side from a jetty with dead engines.',
      kind: 'boat',
      s: 12,
      t: 1,
      sec: 34,
      rivals: 5,
      top: 3,
      d: 0
    },
    {
      name: 'Red and White Pipes',
      real: 'In the RoboSub contest robots swim a slalom between red and white pipes.',
      kind: 'sub',
      s: 12,
      t: 0,
      sec: 42,
      gates: 10
    },
    {
      name: 'Sea Rescue',
      real: 'Rescue boats race out, stop beside each person, and hurry on.',
      kind: 'boat',
      s: 12,
      t: 0,
      sec: 48,
      stops: 4,
      hold: 1.5,
      obs: 'block:6'
    },
    {
      name: 'Village Limit',
      real: 'Near harbours and swimmers boats must slow down, so their waves hurt nobody.',
      kind: 'boat',
      s: 15,
      t: 0,
      sec: 52,
      slow: [4, 50, 'No wake'],
      obs: 'block:8 slick:5'
    },
    {
      name: 'Treasure Dive',
      real: 'Divers and small submarines bring things up from old wrecks.',
      kind: 'sub',
      s: 13,
      t: 0,
      sec: 54,
      items: [14, 11, 'chests'],
      obs: 'ball:6'
    },
    {
      name: 'Offshore Jump',
      real: 'Offshore boats fly from wave to wave at more than 200 km/h.',
      kind: 'boat',
      s: 13,
      t: 0,
      sec: 52,
      jumps: 3,
      obs: 'block:8'
    },
    {
      name: 'Torpedo Test',
      real: 'RoboSub robots score points by firing small torpedoes at a target.',
      kind: 'sub',
      s: 12,
      t: 1,
      laps: 1,
      rivals: 4,
      d: 0,
      hits: 5
    },
    {
      name: 'Sprint Heat',
      real: 'F1 powerboat weekends have two 15-minute sprint races before the Grand Prix.',
      kind: 'boat',
      s: 15,
      t: 1,
      laps: 1,
      rivals: 5,
      top: 2,
      d: 1
    },
    {
      name: 'Come Up for Air',
      real: 'In the last RoboSub task the robot must surface inside a floating octagon.',
      kind: 'sub',
      s: 12,
      t: 1,
      sec: 60,
      surface: 5,
      obs: 'ball:9 lift:4'
    },
    {
      name: 'Log Drive',
      real: 'On big rivers whole forests of timber used to float downstream.',
      kind: 'boat',
      s: 15,
      t: 0,
      sec: 58,
      obs: 'slider:10 block:12 roller:6'
    },
    {
      name: 'Long Lap',
      real: 'Offshore racers must take a longer lap a fixed number of times.',
      kind: 'boat',
      s: 13,
      t: 1,
      laps: 1,
      rivals: 4,
      top: 2,
      d: 1,
      joker: 1
    },
    {
      name: 'Under the Ice',
      real: 'Research submarines map the sea under the polar ice.',
      kind: 'sub',
      s: 13,
      t: 2,
      sec: 62,
      fog: 1.5,
      obs: 'ball:12 wall:7 slide:6'
    },
    {
      name: 'Group Knockout',
      real: 'In F1 powerboat qualifying only 12 boats reach Q2, and only 6 reach Q3.',
      kind: 'boat',
      s: 12,
      t: 1,
      rivals: 5,
      knock: 18,
      d: 1
    },
    {
      name: 'Minefield',
      real: 'Minesweepers clear old sea mines, one by one. You have less time.',
      kind: 'sub',
      s: 12,
      t: 2,
      sec: 66,
      hearts: 2,
      obs: 'ball:16 lift:8 orbit:6 mill:4'
    },
    {
      name: 'Storm Warning',
      real: 'Lifeboats go out when everyone else goes home.',
      kind: 'boat',
      s: 13,
      t: 1,
      sec: 72,
      hearts: 3,
      wet: 1,
      fog: 3,
      stops: 3,
      hold: 1.5,
      obs: 'block:10 roller:6 spinner:4'
    },
    {
      name: 'Torpedo Alley',
      real: 'Everything in the sea is coming towards you.',
      kind: 'sub',
      s: 13,
      t: 1,
      sec: 72,
      hearts: 2,
      gates: 6,
      obs: 'rocket:12 wall:6 laser:5 slide:7'
    },
    {
      name: 'River Grand Prix',
      real: 'All of it at once, on the river where you learned to race.',
      kind: 'boat',
      s: 15,
      t: 1,
      sec: 88,
      hearts: 3,
      gates: 6,
      slow: [1, 60, 'No wake'],
      obs: 'block:10 mover:3 spinner:4 laser:4 roller:5 jaws:3'
    }
  ],

  // AIR: air racing, aerobatics, helicopter contests and rescue flying.
  air: [
    {
      name: 'First Solo',
      real: 'Every pilot remembers the first flight alone.',
      kind: 'plane',
      s: 7,
      t: 0,
      sec: 34,
      obs: 'ball:6'
    },
    {
      name: 'Level Gates',
      real: 'In air racing you must fly through the blue gates with level wings. Wrong costs 2 seconds.',
      kind: 'plane',
      s: 9,
      t: 1,
      sec: 42,
      gates: 8,
      bank: 'flat'
    },
    {
      name: 'Hover Test',
      real: 'In helicopter contests crews must hold still above one exact spot.',
      kind: 'heli',
      s: 7,
      t: 0,
      sec: 40,
      stops: 3,
      hold: 2
    },
    {
      name: 'Balloon Festival',
      real: 'At the biggest balloon festivals more than 500 balloons fly at once. Mind the gap.',
      kind: 'plane',
      s: 9,
      t: 0,
      sec: 46,
      obs: 'ball:18'
    },
    {
      name: 'The Chicane',
      real: 'The chicane is a row of pylons. You weave through them like a skier.',
      kind: 'plane',
      s: 7,
      t: 1,
      sec: 46,
      gates: 14,
      bank: 'any'
    },
    {
      name: 'Canyon Patrol',
      real: 'Pilots train to fly low through valleys, where nobody can see them.',
      kind: 'plane',
      s: 9,
      t: 1,
      sec: 54,
      low: 10
    },
    {
      name: 'Heli Slalom',
      real: 'The world championship has a slalom: twelve gates, side by side, against the clock.',
      kind: 'heli',
      s: 9,
      t: 0,
      sec: 48,
      gates: 12,
      bank: 'any'
    },
    {
      name: 'Airdrop',
      real: 'Mountain villages get food and medicine from the air when roads are closed.',
      kind: 'heli',
      s: 8,
      t: 0,
      sec: 56,
      items: [13, 10, 'parcels'],
      obs: 'ball:7'
    },
    {
      name: 'Knife Edge',
      real: 'In red gates you must put the wings on edge: 90 degrees in real races.',
      kind: 'plane',
      s: 7,
      t: 1,
      sec: 52,
      gates: 9,
      bank: 'knife'
    },
    {
      name: 'Round of 8',
      real: 'In the Air Race, pilots meet one against one. The loser flies home.',
      kind: 'plane',
      s: 8,
      t: 0,
      laps: 1,
      rivals: 5,
      top: 2,
      d: 1
    },
    {
      name: 'Mountain Rescue',
      real: 'Rescue helicopters hover beside steep walls to pick people up.',
      kind: 'heli',
      s: 8,
      t: 1,
      sec: 60,
      stops: 4,
      hold: 3,
      obs: 'ball:8 lift:4'
    },
    {
      name: 'Dogfight School',
      real: 'Pilots practise by chasing each other. Get behind and aim.',
      kind: 'plane',
      s: 9,
      t: 0,
      laps: 1,
      rivals: 4,
      d: 0,
      hits: 5
    },
    {
      name: 'Windmill Valley',
      real: 'Wind farms are marked on every pilot’s map, for a good reason.',
      kind: 'plane',
      s: 8,
      t: 1,
      sec: 60,
      obs: 'mill:10 ball:8 wall:3'
    },
    {
      name: 'Storm Front',
      real: 'Hurricane hunters fly straight into the storm to measure it.',
      kind: 'plane',
      s: 7,
      t: 0,
      sec: 62,
      wet: 1,
      fog: 7,
      obs: 'ball:12 lift:8 slide:6'
    },
    {
      name: 'Final Four',
      real: 'The fastest four pilots fly the last round for the title.',
      kind: 'plane',
      s: 9,
      t: 1,
      rivals: 4,
      knock: 24,
      d: 1
    },
    {
      name: 'Night Rescue',
      real: 'At night crews fly with goggles that make the dark green and bright.',
      kind: 'heli',
      s: 7,
      t: 2,
      sec: 68,
      hearts: 3,
      stops: 4,
      hold: 2.5,
      obs: 'ball:8 wall:4 orbit:4'
    },
    {
      name: 'Red and Blue',
      real: 'A real air race mixes level gates and knife-edge gates. You need to read them early.',
      kind: 'plane',
      s: 7,
      t: 1,
      sec: 66,
      hearts: 2,
      gates: 14,
      bank: 'mix',
      obs: 'ball:6'
    },
    {
      name: 'Rocket Range',
      real: 'Nobody flies over a rocket range on a working day. Except you.',
      kind: 'plane',
      s: 9,
      t: 2,
      sec: 70,
      hearts: 2,
      obs: 'rocket:12 wall:6 laser:5 mill:5'
    },
    {
      name: 'Air Navigation',
      real: 'Helicopter crews must find small targets on the ground and arrive on the second.',
      kind: 'heli',
      s: 8,
      t: 2,
      sec: 78,
      hearts: 3,
      items: [12, 9, 'markers'],
      stops: 2,
      hold: 2,
      obs: 'ball:8 lift:4 mover:4'
    },
    {
      name: 'World Final',
      real: 'Everything the sky can throw at you, in one flight.',
      kind: 'plane',
      s: 8,
      t: 1,
      sec: 88,
      hearts: 3,
      gates: 8,
      bank: 'mix',
      obs: 'ball:10 wall:3 mover:3 mill:3 rocket:5 orbit:3 jaws:3'
    }
  ]
};
