// Recorded Qwen2.5 Coder 1.5B Q2_K output. Used only by the sample viewer.
export const run={
  "plan": {
    "title": "Sunflight",
    "visual": true,
    "task": "Make a 3D game called Sunflight. Pass through 8 rings.\nStart with title \"Sunflight\", guide \"Steer left and right through 8 rings\", status \"play\", x 0, gateX 2, gateZ -60, score 0, lives 3.\nIn update(s,k) do the following in order:\n1. If s.score >= 8 set s.status to \"won\" and return. If s.lives <= 0 set s.status to \"lost\" and return.\n2. If k.left and s.x > -4.8 decrease s.x by 0.12. If k.right and s.x < 4.8 increase s.x by 0.12.\n3. Increase s.gateZ by 0.44. If s.gateZ < 0 return immediately.\n4. If Math.abs(s.x - s.gateX) is less than 1.5 increment s.score else decrement s.lives.\n5. Reset s.gateZ to -60. Set s.gateX to Math.random() times 8 minus 4.\nArt: First call a.world with theme \"sunset\" and distance t times 26. Then call a.jet at s.x, 2, 0 with size 1. Finally call a.ring at s.gateX, 2, s.gateZ with size 2.",
    "steps": [
      {
        "file": "src/game.js"
      },
      {
        "file": "src/scene.js"
      }
    ],
    "style": "3d"
  },
  "files": {
    "src/game.js": "function startGame() {\n  return {\n    title: \"Sunflight\",\n    guide: \"Steer left and right through 8 rings\",\n    score: 0,\n    lives: 3,\n    status: \"play\",\n    x: 0,\n    gateX: 2,\n    gateZ: -60\n  };\n}\n\nfunction update(s, k) {\n  if (s.score >= 8) {\n    s.status = \"won\";\n    return;\n  }\n  if (s.lives <= 0) {\n    s.status = \"lost\";\n    return;\n  }\n  if (k.left && s.x > -4.8) {\n    s.x -= 0.12;\n  }\n  if (k.right && s.x < 4.8) {\n    s.x += 0.12;\n  }\n  s.gateZ += 0.44;\n  if (s.gateZ < 0) {\n    return;\n  }\n  if (Math.abs(s.x - s.gateX) < 1.5) {\n    s.score++;\n  } else {\n    s.lives--;\n  }\n  s.gateZ = -60;\n  s.gateX = Math.random() * 8 - 4;\n}\n",
    "src/scene.js": "function draw(a, s, t) {\n  a.world(\"sunset\", t * 26);\n  a.jet(s.x, 2, 0, 1);\n  a.ring(s.gateX, 2, s.gateZ, 2);\n}\n"
  },
  "elapsed": 32.7
};
