// Saved sample only. The generator never imports this file.
export const saved={
  "plan": {
    "title": "Starwake",
    "visual": true,
    "task": "Make a game called Starwake. Dodge red comets with Up and Down. Start with 3 lives, shipY 270, cometX 940, cometY 140. On every call do the following in order.\n1. Up decreases shipY by 6. Down increases shipY by 6. Keep shipY between 20 and 520.\n2. Decrease cometX by 8. If cometX is still above 135 return immediately.\n3. Compare the absolute difference of shipY and cometY with 36. If the difference is at least 36, add one to score. Else subtract one life.\n4. Reset cometX to 940. Randomize cometY from 20 to 520.\n5. Win at 10 points. Lose at 0 lives.\nArt: Use a midnight purple sky fading into orange, stars, a huge glowing moon, indigo hills and a dark violet city on the horizon. Draw a mint ship facing right at (135,s.shipY) with a long engine trail. Draw the red comet at (s.cometX,s.cometY) with a fiery tail. Both have radius 18.",
    "steps": [
      {
        "file": "src/game.js"
      },
      {
        "file": "src/scene.js"
      }
    ],
    "style": "art"
  },
  "files": {
    "src/game.js": "const startGame = () => ({\n  title: \"Starwake\",\n  guide: \"Avoid red comets: Up/Down to dodge. 3 lives start.\",\n  score: 0,\n  lives: 3,\n  status: \"play\",\n  shipY: 270,\n  cometX: 940,\n  cometY: 140\n});\n\nconst update = (s, k) => {\n  // Movement\n  if (k.up) s.shipY = Math.max(20, s.shipY - 6);\n  if (k.down) s.shipY = Math.min(520, s.shipY + 6);\n\n  // Comet movement\n  s.cometX -= 8;\n  if (s.cometX > 135) return;\n\n  // Collision\n  const diff = Math.abs(s.shipY - s.cometY);\n  if (diff >= 36) s.score++;\n  else s.lives--;\n\n  // Reset comet\n  s.cometX = 940;\n  s.cometY = Math.floor(Math.random() * 500) + 20;\n\n  // End conditions\n  if (s.score >= 10) s.status = \"won\";\n  if (s.lives <= 0) s.status = \"lost\";\n};\n",
    "src/scene.js": "const draw = (ctx, s, a, t) => {\n  ctx.fillStyle = '#0A022A';\n  ctx.fillRect(0, 0, 960, 540);\n\n  a.sky('#000033', '#1A001A');\n  a.stars(150, 42, t);\n  a.glow(480, 200, 120, '#FF00FF');\n  a.orb(480, 200, 80, '#FFFFFF');\n  a.trail(135, s.shipY, 0, -10, 18, '#00FFFF');\n\n  a.hills(500, 120, '#003366', -10 * t);\n  a.city(520, 80, '#1A001A', -15 * t);\n\n  a.ship(135, s.shipY, 18, 1.57);\n  a.trail(135, s.shipY, 0, -10, 18, '#00FFFF');\n\n  a.ring(s.cometX, s.cometY, 18, '#FF0000');\n  a.trail(s.cometX, s.cometY, 8, -15, 20, '#FF0000');\n  a.burst(s.cometX, s.cometY, 18, '#FF0000', 0.5 + Math.sin(t * 2));\n};\n"
  },
  "instruction": "Correct the comparison. Return immediately only while cometX is GREATER than 135. Output just this single if statement in JavaScript.",
  "model": "Ministral 3 3B Instruct"
};
