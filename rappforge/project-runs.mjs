// Saved results for the public demos only. No demo source is passed to inference.
export const runs={
 "tiny": {
  "brief": "Title: Starlit Catch\nGuide: Move with left and right. Catch 8 suns before you miss 3.\nStart: Return an object literal with x 300, y 10, drop 160, score 0 and lives 3.\nInput: When keys.ArrowLeft is true, subtract 6 from s.x. When keys.ArrowRight is true, add 6 to s.x.\nStep: Use Math.max and Math.min to keep s.x between 36 and 564.\nStep: Increment s.y by 4.\nStep: When s.y exceeds 365 check if Math.abs(s.drop-s.x) is below 38. If so increment s.score, else decrement s.lives. After the check reset s.y to zero and set s.drop to a random number between 24 and 576. Do nothing if s.y is below 365.\nEnd: If s.lives is 0 return 'lost'. If s.score>=8 return 'won'. Otherwise return 'play'.\nDraw: Set ctx.fillStyle to aqua then use ctx.fillRect to draw the paddle at s.x-36,370 with width 72 and height 12.\nDraw: Use ctx.arc with center x = s.drop, y = s.y and radius 14. Fill the circle with color gold.",
  "out": [
   {
    "file": "src/startGame.js",
    "text": "  return {\n    x: 300,\n    y: 10,\n    drop: 160,\n    score: 0,\n    lives: 3\n  };\n}",
    "seconds": 3.08,
    "tokens": 41
   },
   {
    "file": "src/readInput.js",
    "text": "    if (keys.ArrowLeft) {\n        s.x -= 6;\n    }\n    if (keys.ArrowRight) {\n        s.x += 6;\n    }\n    return s.x;\n}",
    "seconds": 2.52,
    "tokens": 42
   },
   {
    "file": "src/update.js",
    "text": "    s.x = Math.max(36, Math.min(564, s.x));\n}",
    "seconds": 1.15,
    "tokens": 21
   },
   {
    "file": "src/update2.js",
    "text": "  s.y += 4;\n}",
    "seconds": 0.4,
    "tokens": 8
   },
   {
    "file": "src/update3.js",
    "text": "    if (s.y > 365) {\n        if (Math.abs(s.drop - s.x) < 38) {\n            s.score++;\n        } else {\n            s.lives--;\n        }\n        s.y = 0;\n        s.drop = Math.floor(Math.random() * (576 - 24 + 1)) + 24;\n    }\n}",
    "seconds": 4.52,
    "tokens": 81
   },
   {
    "file": "src/checkResult.js",
    "text": "  if (s.lives === 0) {\n    return 'lost';\n  } else if (s.score >= 8) {\n    return 'won';\n  } else {\n    return 'play';\n  }\n}",
    "seconds": 2.94,
    "tokens": 45
   },
   {
    "file": "src/render.js",
    "text": "    ctx.fillStyle = \"aqua\";\n    ctx.fillRect(s.x-36,370,72,12);\n}",
    "seconds": 1.5,
    "tokens": 28
   },
   {
    "file": "src/render2.js",
    "text": "    ctx.arc(s.drop, s.y, 14, 0, Math.PI * 2);\n    ctx.fillStyle = \"gold\";\n    ctx.fill();\n}",
    "seconds": 1.95,
    "tokens": 34
   }
  ],
  "model": "Qwen Coder 0.5B",
  "seconds": 18.06
 },
 "balanced": {
  "brief": "Title: Prism Drift\nGuide: Dodge the pink comets with up and down. Survive 14 passes.\nStart: Return an object with y 200, x 600, enemyY 140, score 0, lives 3.\nInput: Subtract 5 from s.y if keys.ArrowUp. Add 5 to s.y if keys.ArrowDown. Limit s.y between 16 and 384 using Math.min and Math.max.\nStep: Subtract 5 from s.x. Only update s.x.\nStep: If s.x is below 70 and Math.abs(s.y - s.enemyY) is below 36, decrement only s.lives. If s.x is below 70 but the absolute difference is at least 36, increment only s.score.\nStep: If s.x is less than 70, reset s.x to 600 and set s.enemyY to a random Y coordinate from 30 to 370 using Math.random().\nStep: Use Math.min to restrict s.enemyY to at most 370.\nEnd: Return 'lost' when s.lives is zero, 'won' when s.score is at least 14, otherwise 'play'.\nDraw: Using ctx begin a path, draw a filled white triangle joining (50,s.y-15), (86,s.y) and (50,s.y+15).\nDraw: Draw a filled circle in hotpink using ctx.arc with center s.x, s.enemyY, radius 21 and angles 0 to two pi.",
  "out": [
   {
    "file": "src/startGame.js",
    "text": "  return {\n    y: 200,\n    x: 600,\n    enemyY: 140,\n    score: 0,\n    lives: 3\n  };\n}",
    "seconds": 3.14,
    "tokens": 43
   },
   {
    "file": "src/readInput.js",
    "text": "  if (keys.ArrowUp) {\n    s.y -= 5;\n    if (s.y < 16) s.y = 16;\n  }\n  if (keys.ArrowDown) {\n    s.y += 5;\n    if (s.y > 384) s.y = 384;\n  }\n  return s.y;\n}",
    "seconds": 5.91,
    "tokens": 78
   },
   {
    "file": "src/update.js",
    "text": "  s.x -= 5;\n  return s;\n}",
    "seconds": 1.39,
    "tokens": 12
   },
   {
    "file": "src/update2.js",
    "text": "  if (s.x < 70 && Math.abs(s.y - s.enemyY) < 36) {\n    s.lives--;\n  } else if (s.x < 70 && Math.abs(s.y - s.enemyY) >= 36) {\n    s.score++;\n  }\n}",
    "seconds": 4.49,
    "tokens": 64
   },
   {
    "file": "src/update3.js",
    "text": "  if (s.x < 70) {\n    s.x = 600;\n    s.enemyY = Math.floor(Math.random() * 400) + 30;\n  }\n}",
    "seconds": 2.94,
    "tokens": 44
   },
   {
    "file": "src/update4.js",
    "text": "  s.enemyY = Math.min(370, s.enemyY);\n}",
    "seconds": 1.18,
    "tokens": 17
   },
   {
    "file": "src/checkResult.js",
    "text": "  if (s.lives === 0) {\n    return 'lost';\n  } else if (s.score >= 14) {\n    return 'won';\n  } else {\n    return 'play';\n  }\n}",
    "seconds": 3.24,
    "tokens": 46
   },
   {
    "file": "src/render.js",
    "text": "  ctx.beginPath();\n  ctx.fillStyle = 'white';\n  ctx.moveTo(50, s.y - 15);\n  ctx.lineTo(86, s.y);\n  ctx.lineTo(50, s.y + 15);\n  ctx.fill();\n}",
    "seconds": 3.59,
    "tokens": 54
   },
   {
    "file": "src/render2.js",
    "text": "    ctx.beginPath();\n    ctx.arc(s.x, s.enemyY, 21, 0, 2 * Math.PI);\n    ctx.fillStyle = \"hotpink\";\n    ctx.fill();\n}",
    "seconds": 4.09,
    "tokens": 40
   }
  ],
  "model": "Qwen Coder 1.5B",
  "seconds": 29.97
 },
 "deepseek": {
  "brief": "Make a game where I move a basket left and right to catch falling stars. Win after 8 catches or lose after 3 misses.",
  "model": "DeepSeek Coder 1.3B",
  "seconds": 30.71,
  "out": [
   {
    "file": "src/startGame.js",
    "text": "    return {\n        x: 300,\n        y: 10,\n        drop: 160,\n        score: 0,\n        lives: 3\n    };\n}",
    "seconds": 3.197,
    "tokens": 47
   },
   {
    "file": "src/readInput.js",
    "text": "  if (keys.ArrowLeft) {\n    s.x -= 6;\n  }\n  if (keys.ArrowRight) {\n    s.x += 6;\n  }\n}",
    "seconds": 2.147,
    "tokens": 46
   },
   {
    "file": "src/update.js",
    "text": "  s.x = Math.max(36, Math.min(564, s.x));\n  return s;\n}",
    "seconds": 1.59,
    "tokens": 31
   },
   {
    "file": "src/update2.js",
    "text": "  s.y += 4;\n  return s;\n}",
    "seconds": 0.802,
    "tokens": 14
   },
   {
    "file": "src/update3.js",
    "text": "  if (s.y > 365) {\n    if (Math.abs(s.drop - s.x) < 38) {\n      s.score++;\n    } else {\n      s.lives--;\n    }\n  }\n}",
    "seconds": 9.065,
    "tokens": 61
   },
   {
    "file": "src/update4.js",
    "text": "  if (s.y > 365) {\n    s.y = 0;\n    s.drop = Math.floor(Math.random() * (576 - 24 + 1)) + 24;\n  }\n}",
    "seconds": 5.632,
    "tokens": 55
   },
   {
    "file": "src/checkResult.js",
    "text": "    if (s.lives === 0) {\n        return 'lost';\n    } else if (s.score >= 8) {\n        return 'won';\n    } else {\n        return 'play';\n    }\n}",
    "seconds": 3.313,
    "tokens": 53
   },
   {
    "file": "src/render.js",
    "text": "    ctx.fillStyle = \"aqua\";\n    ctx.fillRect(s.x-36,370,72,12);\n}",
    "seconds": 2.26,
    "tokens": 36
   },
   {
    "file": "src/render2.js",
    "text": "    ctx.beginPath();\n    ctx.arc(s.drop, s.y, 14, 0, 2 * Math.PI, false);\n    ctx.fillStyle = \"gold\";\n    ctx.fill();\n}",
    "seconds": 2.692,
    "tokens": 54
   }
  ]
 },
 "granite": {
  "brief": "Make a game where I move a basket left and right to catch falling stars. Win after 8 catches or lose after 3 misses.",
  "model": "IBM Granite 3.3 2B",
  "seconds": 67.98,
  "out": [
   {
    "file": "src/startGame.js",
    "text": " return {\n x: 300,\n y: 10,\n drop: 160,\n score: 0,\n lives: 3\n };\n}",
    "seconds": 4.376,
    "tokens": 40
   },
   {
    "file": "src/readInput.js",
    "text": "\tif (keys.ArrowLeft) {\n\t\ts.x -= 6;\n\t}\n\tif (keys.ArrowRight) {\n\t\ts.x += 6;\n\t}\n}",
    "seconds": 8.931,
    "tokens": 45
   },
   {
    "file": "src/update.js",
    "text": "\tlet x = s.x;\n\tlet y = s.y;\n\tx = Math.max(36, Math.min(x, 564));\n\ty = Math.max(36, Math.min(y, 564));\n\ts.x = x;\n\ts.y = y;\n}",
    "seconds": 16.108,
    "tokens": 79
   },
   {
    "file": "src/update2.js",
    "text": "\ts.y += 4;\n\treturn s;\n}",
    "seconds": 2.584,
    "tokens": 15
   },
   {
    "file": "src/update3.js",
    "text": "\tif (s.y > 365) {\n\t\tif (Math.abs(s.drop - s.x) < 38) {\n\t\t\ts.score++;\n\t\t} else {\n\t\t\ts.lives--;\n\t\t}\n\t}\n}",
    "seconds": 11.232,
    "tokens": 61
   },
   {
    "file": "src/update4.js",
    "text": "\tif (s.y > 365) {\n\t\ts.y = 0;\n\t\ts.drop = Math.floor(Math.random() * (576 - 24 + 1) + 24);\n\t}\n}",
    "seconds": 5.746,
    "tokens": 59
   },
   {
    "file": "src/checkResult.js",
    "text": "\tif (s.lives == 0) {\n\t\treturn 'lost';\n\t} else if (s.score >= 8) {\n\t\treturn 'won';\n\t} else {\n\t\treturn 'play';\n\t}\n}",
    "seconds": 4.551,
    "tokens": 54
   },
   {
    "file": "src/render.js",
    "text": " ctx.fillStyle = 'aqua';\n ctx.fillRect(s.x-36, 370, 72, 12);\n}",
    "seconds": 4.785,
    "tokens": 35
   },
   {
    "file": "src/render2.js",
    "text": " ctx.beginPath();\n ctx.arc(s.drop, s.y, 14, 0, 2 * Math.PI);\n ctx.fillStyle = 'gold';\n ctx.fill();\n}",
    "seconds": 9.648,
    "tokens": 46
   }
  ]
 },
 "smollm": {
  "brief": "Make a game where I move a basket left and right to catch falling stars. Win after 8 catches or lose after 3 misses.",
  "model": "SmolLM2 1.7B",
  "seconds": 69.48,
  "out": [
   {
    "file": "src/startGame.js",
    "text": " let game = {\n x: 300,\n y: 10,\n drop: 160,\n score: 0,\n lives: 3\n };\n return game;\n}",
    "seconds": 5.971,
    "tokens": 47
   },
   {
    "file": "src/readInput.js",
    "text": "\tif (keys.ArrowLeft) {\n\t\ts.x -= 6;\n\t}\n\tif (keys.ArrowRight) {\n\t\ts.x += 6;\n\t}\n}",
    "seconds": 9.934,
    "tokens": 47
   },
   {
    "file": "src/update.js",
    "text": "\tif (s.x < 36) {\n\t\ts.x = 36;\n\t} else if (s.x > 564) {\n\t\ts.x = 564;\n\t}\n}",
    "seconds": 8.873,
    "tokens": 54
   },
   {
    "file": "src/update2.js",
    "text": "\ts.y += 4;\n}",
    "seconds": 1.83,
    "tokens": 10
   },
   {
    "file": "src/update3.js",
    "text": "\tif (s.y > 365) {\n\t\tif (Math.abs(s.drop - s.x) < 38) {\n\t\t\ts.score += 1;\n\t\t} else {\n\t\t\ts.lives -= 1;\n\t\t}\n\t}\n}",
    "seconds": 9.56,
    "tokens": 67
   },
   {
    "file": "src/update4.js",
    "text": " if (s.y > 365) {\n  s.y = 0;\n  s.drop = Math.floor(Math.random() * 576);\n }\n}",
    "seconds": 3.918,
    "tokens": 43
   },
   {
    "file": "src/checkResult.js",
    "text": "if (s.lives === 0) return 'lost';\nif (s.score >= 8) return 'won';\nreturn 'play';\n}",
    "seconds": 5.046,
    "tokens": 36
   },
   {
    "file": "src/render.js",
    "text": "ctx.fillStyle = \"#00ffff\";\nctx.fillRect(s.x-36,370,72,12);\n}",
    "seconds": 6.016,
    "tokens": 35
   },
   {
    "file": "src/render2.js",
    "text": "ctx.beginPath();\nctx.arc(s.drop, s.y, 14, 0, 2 * Math.PI);\nctx.fillStyle = 'gold';\nctx.fill();\n}",
    "seconds": 18.304,
    "tokens": 48
   }
  ]
 }
};
