import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const glisseEntry = path.resolve(__dirname, '..', 'node_modules', 'glisse', 'dist', 'index.js');

if (!fs.existsSync(glisseEntry)) {
  process.exit(0);
}

let source = fs.readFileSync(glisseEntry, 'utf8');
let changed = false;

const replacements = [
  // Ensure optical Glisse refraction remains active in attach() and rehearse()
  [
    `\t\tconst isFlat = flat(bar);\n\t\tif (!isFlat && (lift > .01 !== lensing)) {\n\t\t\tlensing = lift > .01;\n\t\t\tbar.toggleAttribute("data-lensing", lensing);\n\t\t\trefraction.setActive(lensing);\n\t\t}\n\t\tconst amount = clamp$1(lift, 0, 1);\n\t\tconst under = clamp$1((lift - UNDER) / .5, 0, 1);\n\t\tlens.style.setProperty("--lg-rest", String(clamp$1(1 - lift / UNDER, 0, 1)));\n\t\tlens.style.setProperty("--lg-under", String(under));\n\t\tbar.toggleAttribute("data-under", lift > UNDER);\n\t\tif (!isFlat) {\n\t\t\trefraction.update(amount);\n\t\t\tbackdrop?.update(under);\n\t\t}`,
    `\t\tif (lift > .01 !== lensing) {\n\t\t\tlensing = lift > .01;\n\t\t\tbar.toggleAttribute("data-lensing", lensing);\n\t\t\trefraction.setActive(lensing);\n\t\t}\n\t\tconst amount = clamp$1(lift, 0, 1);\n\t\tconst under = clamp$1((lift - UNDER) / .5, 0, 1);\n\t\tlens.style.setProperty("--lg-rest", String(clamp$1(1 - lift / UNDER, 0, 1)));\n\t\tlens.style.setProperty("--lg-under", String(under));\n\t\tbar.toggleAttribute("data-under", lift > UNDER);\n\t\trefraction.update(amount);\n\t\tbackdrop?.update(under);`,
  ],
  [
    'if (quiet() || index < 0 || flat(bar) || unseen(bar)) return done();',
    'if (quiet() || index < 0 || unseen(bar)) return done();',
  ],
  // Smooth Liquid Glass TabBar & SegmentedControl spring + avoid DRAG rocket on simple taps
  [
    `const REST = [\n\t1024,\n\t58.9,\n\t676,\n\t47.8\n];`,
    `const REST = [\n\t290,\n\t30.5,\n\t440,\n\t39\n];`,
  ],
  [
    'const [slideStiffness, slideDamping, liftStiffness, liftDamping] = gesture ? DRAG : REST;',
    'const [slideStiffness, slideDamping, liftStiffness, liftDamping] = (gesture && gesture.moved) ? DRAG : REST;',
  ],
  // Pure GPU transform on lens/thumb + row inverse
  [
    'const transform = `translateX(${x}px) scale(${sx}, ${sy})`;',
    'const transform = `translate3d(${x}px, 0, 0) scale(${sx}, ${sy})`;',
  ],
  [
    'row.style.transform = `scale(${1 / sx}, ${1 / sy}) translate(${-x + (sx - 1) * (inset + width / 2)}px, ${(sy - 1) * (inset + height / 2)}px)`;',
    'row.style.transform = sx === 1 && sy === 1 ? `translate3d(${-x}px, 0, 0) scale(1, 1)` : `scale(${1 / sx}, ${1 / sy}) translate3d(${-x + (sx - 1) * (inset + width / 2)}px, ${(sy - 1) * (inset + height / 2)}px, 0)`;',
  ],
  // GPU Compositor transition on taps/clicks (pre-armed on pointerdown, launches on Frame 1 before React renders heavy tabs) while keeping 1:1 JS tracking on drag
  [
    `\tlet tapGlide = false;\n\tlet tapUntil = 0;\n\tconst setTapTransition = (on) => {\n\t\tlens.style.transition = on ? "transform 0.25s cubic-bezier(0.16, 1, 0.3, 1), opacity 0.14s, background-color 0.14s" : "";\n\t\ttint.style.transition = on ? "transform 0.25s cubic-bezier(0.16, 1, 0.3, 1), opacity 0.14s, background-color 0.14s" : "";\n\t\trow.style.transition = on ? "transform 0.25s cubic-bezier(0.16, 1, 0.3, 1)" : "";\n\t\tif (thumb) thumb.style.transition = on ? "transform 0.25s cubic-bezier(0.16, 1, 0.3, 1), opacity 0.14s" : "";\n\t};`,
    `\tlet tapGlide = false;\n\tlet tapUntil = 0;\n\tlet pendingTapFrame = 0;\n\tlet pendingTapTimer = 0;\n\tlet pendingTapFallback = 0;\n\tconst clearPendingTap = () => {\n\t\tcancelAnimationFrame(pendingTapFrame);\n\t\tclearTimeout(pendingTapTimer);\n\t\tclearTimeout(pendingTapFallback);\n\t\tpendingTapFrame = pendingTapTimer = pendingTapFallback = 0;\n\t};\n\tconst setTapTransition = (on) => {\n\t\tlens.style.transition = on ? "transform 0.22s cubic-bezier(0.2, 0.95, 0.3, 1), opacity 0.14s, background-color 0.14s" : "";\n\t\ttint.style.transition = on ? "transform 0.22s cubic-bezier(0.2, 0.95, 0.3, 1), opacity 0.14s, background-color 0.14s" : "";\n\t\trow.style.transition = on ? "transform 0.22s cubic-bezier(0.2, 0.95, 0.3, 1)" : "";\n\t\tif (thumb) thumb.style.transition = on ? "transform 0.22s cubic-bezier(0.2, 0.95, 0.3, 1), opacity 0.14s" : "";\n\t};`,
  ],
  [
    `\t\t\tif (!instant && shown && tapGlide && Math.abs(active * slot - state.x) > 1) {\n\t\t\t\ttapUntil = performance.now() + 260;`,
    `\t\t\tif (!instant && shown && tapGlide && Math.abs(active * slot - state.x) > 1) {\n\t\t\t\ttapUntil = performance.now() + 230;`,
  ],
  [
    `\tconst move = (target, lifted, instant = false) => {\n\t\tconst [slideStiffness, slideDamping, liftStiffness, liftDamping] = (gesture && gesture.moved) ? DRAG : REST;\n\t\tx.tune(slideStiffness, slideDamping);\n\t\tlift.tune(liftStiffness, liftDamping);\n\t\tx.set(target, instant);\n\t\tlift.set(lifted ? 1 : 0, instant);\n\t};\n\tconst settle = (instant = false) => {\n\t\tmark();\n\t\tif (gesture) return;\n\t\tconst show = active >= 0;\n\t\tif (show) delete bar.dataset.hidden;\n\t\telse bar.dataset.hidden = "";\n\t\tif (show) move(active * slot, false, instant || !shown);\n\t\tshown = show;\n\t};`,
    `\tlet tapGlide = false;\n\tlet tapUntil = 0;\n\tlet pendingTapFrame = 0;\n\tlet pendingTapTimer = 0;\n\tlet pendingTapFallback = 0;\n\tconst clearPendingTap = () => {\n\t\tcancelAnimationFrame(pendingTapFrame);\n\t\tclearTimeout(pendingTapTimer);\n\t\tclearTimeout(pendingTapFallback);\n\t\tpendingTapFrame = pendingTapTimer = pendingTapFallback = 0;\n\t};\n\tconst setTapTransition = (on) => {\n\t\tlens.style.transition = on ? "transform 0.22s cubic-bezier(0.2, 0.95, 0.3, 1), opacity 0.14s, background-color 0.14s" : "";\n\t\ttint.style.transition = on ? "transform 0.22s cubic-bezier(0.2, 0.95, 0.3, 1), opacity 0.14s, background-color 0.14s" : "";\n\t\trow.style.transition = on ? "transform 0.22s cubic-bezier(0.2, 0.95, 0.3, 1)" : "";\n\t\tif (thumb) thumb.style.transition = on ? "transform 0.22s cubic-bezier(0.2, 0.95, 0.3, 1), opacity 0.14s" : "";\n\t};\n\tconst move = (target, lifted, instant = false) => {\n\t\tconst [slideStiffness, slideDamping, liftStiffness, liftDamping] = (gesture && gesture.moved) ? DRAG : REST;\n\t\tx.tune(slideStiffness, slideDamping);\n\t\tlift.tune(liftStiffness, liftDamping);\n\t\tx.set(target, instant);\n\t\tlift.set(lifted ? 1 : 0, instant);\n\t};\n\tconst settle = (instant = false) => {\n\t\tmark();\n\t\tif (gesture) return;\n\t\tconst show = active >= 0;\n\t\tif (show) delete bar.dataset.hidden;\n\t\telse bar.dataset.hidden = "";\n\t\tif (show) {\n\t\t\tif (!instant && shown && tapGlide && Math.abs(active * slot - state.x) > 1) {\n\t\t\t\ttapUntil = performance.now() + 230;\n\t\t\t\tsetTapTransition(true);\n\t\t\t\tx.tune(REST[0], REST[1]);\n\t\t\t\tlift.tune(REST[2], REST[3]);\n\t\t\t\tx.set(active * slot, true);\n\t\t\t\tlift.set(0, true);\n\t\t\t} else if (performance.now() >= tapUntil || instant || Math.abs(active * slot - state.x) > 1) {\n\t\t\t\ttapUntil = 0;\n\t\t\t\tsetTapTransition(false);\n\t\t\t\tmove(active * slot, false, instant || !shown);\n\t\t\t}\n\t\t}\n\t\ttapGlide = false;\n\t\tshown = show;\n\t};`,
  ],
  [
    `\t\tcancelAnimationFrame(settleFrame);\n\t\tsettleFrame = 0;\n\t\tfit();`,
    `\t\tclearPendingTap();\n\t\tcancelAnimationFrame(settleFrame);\n\t\tsettleFrame = 0;\n\t\tfit();`,
  ],
  [
    `\t\t\tconst targetTab = tabs[index];\n\t\t\tif (!moved && targetTab && !targetTab.disabled && targetTab.getAttribute("aria-disabled") !== "true") {\n\t\t\t\tactive = index;\n\t\t\t\tsettle();\n\t\t\t} else {\n\t\t\t\tsettleFrame = requestAnimationFrame(() => {\n\t\t\t\t\tsettleFrame = 0;\n\t\t\t\t\tsettle();\n\t\t\t\t});\n\t\t\t}\n\t\t\ttargetTab?.click();`,
    `\t\t\tconst targetTab = tabs[index];\n\t\t\tif (!moved && targetTab && !targetTab.disabled && targetTab.getAttribute("aria-disabled") !== "true") {\n\t\t\t\tactive = index;\n\t\t\t\tsettle();\n\t\t\t\tclearPendingTap();\n\t\t\t\tlet fired = false;\n\t\t\t\tconst fire = () => {\n\t\t\t\t\tif (fired) return;\n\t\t\t\t\tfired = true;\n\t\t\t\t\tclearPendingTap();\n\t\t\t\t\ttargetTab.click();\n\t\t\t\t};\n\t\t\t\tpendingTapFrame = requestAnimationFrame(() => {\n\t\t\t\t\tpendingTapTimer = setTimeout(fire, 0);\n\t\t\t\t});\n\t\t\t\tpendingTapFallback = setTimeout(fire, 24);\n\t\t\t} else {\n\t\t\t\tsettleFrame = requestAnimationFrame(() => {\n\t\t\t\t\tsettleFrame = 0;\n\t\t\t\t\tsettle();\n\t\t\t\t});\n\t\t\t\ttargetTab?.click();\n\t\t\t}`,
  ],
  [
    `\t\tsuppressClick = false;\n\t\tbar.dataset.lifted = "";\n\t\tbar.dataset.refracting = "";\n\t\tdelete bar.dataset.hidden;\n\t\tlens.dataset.pressed = "";\n\t\tlight(event, box, gesture.scale);\n\t\tmove(gesture.anchor, true, !shown);\n\t\tshown = true;\n\t};\n\tconst onPointerMove = (event) => {\n\t\tif (event.pointerId !== gesture?.id) return;\n\t\tif (!gesture.moved && Math.abs(event.clientX - gesture.x) > 6) {\n\t\t\tgesture.moved = true;\n\t\t\tbar.setPointerCapture(event.pointerId);\n\t\t}\n\t\tif (gesture.moved) move(position(event), true);\n\t\tlight(event, gesture.box, gesture.scale);\n\t};\n\tconst onPointerEnd = (event) => {\n\t\tif (event.pointerId !== gesture?.id) return;\n\t\tif (event.type === "lostpointercapture" && event.target !== bar) return;\n\t\tconst index = Math.round(position(event) / slot);\n\t\tconst { moved, box } = release();\n\t\tconst near = event.clientY >= box.top - 24 && event.clientY <= box.bottom + 24;\n\t\tif (event.type === "pointerup" && (moved || near)) {\n\t\t\tsuppressClick = true;\n\t\t\tsettleFrame = requestAnimationFrame(() => {\n\t\t\t\tsettleFrame = 0;\n\t\t\t\tsettle();\n\t\t\t});\n\t\t\ttabs[index]?.click();\n\t\t} else {\n\t\t\tsuppressClick = moved;\n\t\t\tsettle();\n\t\t}\n\t};`,
    `\t\tconst clickedIndex = tabs.indexOf(tab);\n\t\tsuppressClick = false;\n\t\tdelete bar.dataset.hidden;\n\t\tlens.dataset.pressed = "";\n\t\tlight(event, box, gesture.scale);\n\t\tif (clickedIndex === active || !shown) {\n\t\t\ttapUntil = 0;\n\t\t\tsetTapTransition(false);\n\t\t\tbar.dataset.lifted = "";\n\t\t\tbar.dataset.refracting = "";\n\t\t\tmove(gesture.anchor, true, !shown);\n\t\t} else {\n\t\t\tsetTapTransition(true);\n\t\t}\n\t\tshown = true;\n\t};\n\tconst onPointerMove = (event) => {\n\t\tif (event.pointerId !== gesture?.id) return;\n\t\tif (!gesture.moved && Math.abs(event.clientX - gesture.x) > 6) {\n\t\t\tgesture.moved = true;\n\t\t\ttapUntil = 0;\n\t\t\tsetTapTransition(false);\n\t\t\tbar.dataset.lifted = "";\n\t\t\tbar.dataset.refracting = "";\n\t\t\tbar.setPointerCapture(event.pointerId);\n\t\t}\n\t\tif (gesture.moved) move(position(event), true);\n\t\tlight(event, gesture.box, gesture.scale);\n\t};\n\tconst onPointerEnd = (event) => {\n\t\tif (event.pointerId !== gesture?.id) return;\n\t\tif (event.type === "lostpointercapture" && event.target !== bar) return;\n\t\tconst index = Math.round(position(event) / slot);\n\t\tconst { moved, box } = release();\n\t\tconst near = event.clientY >= box.top - 24 && event.clientY <= box.bottom + 24;\n\t\tif (event.type === "pointerup" && (moved || near)) {\n\t\t\tsuppressClick = true;\n\t\t\ttapGlide = !moved;\n\t\t\tconst targetTab = tabs[index];\n\t\t\tif (!moved && targetTab && !targetTab.disabled && targetTab.getAttribute("aria-disabled") !== "true") {\n\t\t\t\tactive = index;\n\t\t\t\tsettle();\n\t\t\t\tclearPendingTap();\n\t\t\t\tlet fired = false;\n\t\t\t\tconst fire = () => {\n\t\t\t\t\tif (fired) return;\n\t\t\t\t\tfired = true;\n\t\t\t\t\tclearPendingTap();\n\t\t\t\t\ttargetTab.click();\n\t\t\t\t};\n\t\t\t\tpendingTapFrame = requestAnimationFrame(() => {\n\t\t\t\t\tpendingTapTimer = setTimeout(fire, 0);\n\t\t\t\t});\n\t\t\t\tpendingTapFallback = setTimeout(fire, 24);\n\t\t\t} else {\n\t\t\t\tsettleFrame = requestAnimationFrame(() => {\n\t\t\t\t\tsettleFrame = 0;\n\t\t\t\t\tsettle();\n\t\t\t\t});\n\t\t\t\ttargetTab?.click();\n\t\t\t}\n\t\t} else {\n\t\t\tsuppressClick = moved;\n\t\t\ttapGlide = !moved;\n\t\t\tsettle();\n\t\t}\n\t};`,
  ],
  [
    `\t\tsetActive(index) {\n\t\t\tcancelAnimationFrame(settleFrame);\n\t\t\tsettleFrame = 0;\n\t\t\tactive = index;\n\t\t\tsettle();\n\t\t},`,
    `\t\tsetActive(index) {\n\t\t\tcancelAnimationFrame(settleFrame);\n\t\t\tsettleFrame = 0;\n\t\t\tif (!gesture && index === active && performance.now() < tapUntil) return;\n\t\t\tactive = index;\n\t\t\tif (!gesture) tapGlide = true;\n\t\t\tsettle();\n\t\t},`,
  ],
  [
    `\tconst reset = () => {\n\t\tcancelAnimationFrame(settleFrame);`,
    `\tconst reset = () => {\n\t\tclearPendingTap();\n\t\tcancelAnimationFrame(settleFrame);`,
  ],
  [
    `\t\tdestroy() {\n\t\t\tready();\n\t\t\tcancelAnimationFrame(settleFrame);`,
    `\t\tdestroy() {\n\t\t\tready();\n\t\t\tclearPendingTap();\n\t\t\tcancelAnimationFrame(settleFrame);`,
  ],
  // Account for horizontal container scroll while dragging wide SegmentedControl droplets
  [
    'const position = (event) => clamp$1(gesture.anchor + (event.clientX - gesture.x) / gesture.scale, 0, slot * (tabs.length - 1));',
    'const position = (event) => clamp$1(gesture.anchor + (event.clientX - gesture.x + (gesture.boxLeft - bar.getBoundingClientRect().left)) / gesture.scale, 0, slot * (tabs.length - 1));',
  ],
  [
    `\t\t\tbox,\n\t\t\tscale: bar.offsetWidth && box.width ? box.width / bar.offsetWidth : 1,`,
    `\t\t\tbox,\n\t\t\tboxLeft: box.left,\n\t\t\tscale: bar.offsetWidth && box.width ? box.width / bar.offsetWidth : 1,`,
  ],
  // Retina 2x rim smoothing (eliminates jagged pill rims on dark backgrounds, cached once per size)
  [
    '\tconst density = 1;\n\tconst bezel = clamp$4(Math.min(width, height) * .12, 4, 10);',
    '\tconst density = Math.min(devicePixelRatio || 1, 2);\n\tconst bezel = clamp$4(Math.min(width, height) * .12, 4, 10);',
  ],
  [
    '\tconst density = Math.min(devicePixelRatio || 1, 2);\n\tconst bezel = clamp$4(Math.min(width, height) * .12, 4, 10);',
    '\tconst density = Math.min(devicePixelRatio || 1, 2);\n\tconst bezel = clamp$4(Math.min(width, height) * .12, 4, 10);',
  ],
  [
    'const url = (moving ? slicedRim : rimPicture)(shape, shine, edge, Math.min(devicePixelRatio || 1, 3));',
    'const url = (moving ? slicedRim : rimPicture)(shape, shine, edge, Math.min(devicePixelRatio || 1, 2));',
  ],
  [
    'const url = (moving ? slicedRim : rimPicture)(shape, shine, edge, Math.min(devicePixelRatio || 1, 1.5));',
    'const url = (moving ? slicedRim : rimPicture)(shape, shine, edge, Math.min(devicePixelRatio || 1, 2));',
  ],
  // Performance 2: 2x feDisplacementMap non-inked backdrop lens
  [
    `\t\tconst rays = CHANNELS.map((_, i) => {\n\t\t\tconst across = svg("feDisplacementMap", {\n\t\t\t\tin: "SourceGraphic",\n\t\t\t\tin2: \`across-pull-\${k}\`,\n\t\t\t\txChannelSelector: "R",\n\t\t\t\tyChannelSelector: "A",\n\t\t\t\tresult: \`across-\${k}-\${i}\`\n\t\t\t});\n\t\t\tconst down = svg("feDisplacementMap", {\n\t\t\t\tin: \`across-\${k}-\${i}\`,\n\t\t\t\tin2: \`down-pull-\${k}\`,\n\t\t\t\txChannelSelector: "A",\n\t\t\t\tyChannelSelector: "R",\n\t\t\t\tresult: \`ray-\${k}-\${i}\`\n\t\t\t});\n\t\t\tboxed.push(across);\n\t\t\tfilter.append(across, down);\n\t\t\treturn [across, down];\n\t\t});\n\t\tfilter.append(...ink ? inked(k, ink) : spread(k));`,
    `\t\tlet rays;\n\t\tif (!ink) {\n\t\t\tconst across = svg("feDisplacementMap", {\n\t\t\t\tin: "SourceGraphic",\n\t\t\t\tin2: \`across-pull-\${k}\`,\n\t\t\t\txChannelSelector: "R",\n\t\t\t\tyChannelSelector: "A",\n\t\t\t\tresult: \`across-\${k}-0\`\n\t\t\t});\n\t\t\tconst down = svg("feDisplacementMap", {\n\t\t\t\tin: \`across-\${k}-0\`,\n\t\t\t\tin2: \`down-pull-\${k}\`,\n\t\t\t\txChannelSelector: "A",\n\t\t\t\tyChannelSelector: "R",\n\t\t\t\tresult: \`bent-\${k}\`\n\t\t\t});\n\t\t\tboxed.push(across);\n\t\t\tfilter.append(across, down);\n\t\t\trays = [[across, down]];\n\t\t} else {\n\t\t\trays = CHANNELS.map((_, i) => {\n\t\t\t\tconst across = svg("feDisplacementMap", {\n\t\t\t\t\tin: "SourceGraphic",\n\t\t\t\t\tin2: \`across-pull-\${k}\`,\n\t\t\t\t\txChannelSelector: "R",\n\t\t\t\t\tyChannelSelector: "A",\n\t\t\t\t\tresult: \`across-\${k}-\${i}\`\n\t\t\t\t});\n\t\t\t\tconst down = svg("feDisplacementMap", {\n\t\t\t\t\tin: \`across-\${k}-\${i}\`,\n\t\t\t\t\tin2: \`down-pull-\${k}\`,\n\t\t\t\t\txChannelSelector: "A",\n\t\t\t\t\tyChannelSelector: "R",\n\t\t\t\t\tresult: \`ray-\${k}-\${i}\`\n\t\t\t\t});\n\t\t\t\tboxed.push(across);\n\t\t\t\tfilter.append(across, down);\n\t\t\t\treturn [across, down];\n\t\t\t});\n\t\t\tfilter.append(...inked(k, ink));\n\t\t}`,
  ],
  // Performance 3: 1x selectionLens feDisplacementMap
  [
    `\tfor (const [name, factor, values] of [\n\t\t[\n\t\t\t"r",\n\t\t\t1.035,\n\t\t\t"1 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 1 0"\n\t\t],\n\t\t[\n\t\t\t"g",\n\t\t\t1,\n\t\t\t"0 0 0 0 0 0 1 0 0 0 0 0 0 0 0 0 0 0 1 0"\n\t\t],\n\t\t[\n\t\t\t"b",\n\t\t\t.965,\n\t\t\t"0 0 0 0 0 0 0 0 0 0 0 0 1 0 0 0 0 0 1 0"\n\t\t]\n\t]) filter.append(svg("feDisplacementMap", {\n\t\tin: "SourceGraphic",\n\t\tin2: "field",\n\t\tscale: scale * factor,\n\t\txChannelSelector: "R",\n\t\tyChannelSelector: "G",\n\t\tresult: \`\${name}-ray\`\n\t}), svg("feColorMatrix", {\n\t\tin: \`\${name}-ray\`,\n\t\ttype: "matrix",\n\t\tvalues,\n\t\tresult: name\n\t}));\n\tfilter.append(svg("feComposite", {\n\t\tin: "r",\n\t\tin2: "g",\n\t\toperator: "arithmetic",\n\t\tk2: 1,\n\t\tk3: 1,\n\t\tresult: "rg"\n\t}), svg("feComposite", {\n\t\tin: "rg",\n\t\tin2: "b",\n\t\toperator: "arithmetic",\n\t\tk2: 1,\n\t\tk3: 1\n\t}));`,
    `\tfilter.append(svg("feDisplacementMap", {\n\t\tin: "SourceGraphic",\n\t\tin2: "field",\n\t\tscale,\n\t\txChannelSelector: "R",\n\t\tyChannelSelector: "G"\n\t}));`,
  ],
  // Performance 4: 4-step SVG filter cache
  [
    `\tconst draw = () => {\n\t\tif (!fitted || !built) return;\n\t\tconst { width, height, dispersion, blur } = fitted;\n\t\tconst reach = fitted.reach * amount;\n\t\tplace$1(built, [{\n\t\t\tx: 0,\n\t\t\ty: 0,\n\t\t\twidth,\n\t\t\theight,\n\t\t\treach,\n\t\t\tdispersion,\n\t\t\tblur: blur * amount\n\t\t}], width, height, false);\n\t\tbuilt.filter.id = \`\${name}-\${++version}\`;\n\t\tglass.style.setProperty("--lg-filter", \`url("#\${built.filter.id}")\`);\n\t};`,
    `\tconst draw = () => {\n\t\tif (!fitted || !built) return;\n\t\tif (amount <= 0) {\n\t\t\tglass.style.removeProperty("--lg-filter");\n\t\t\treturn;\n\t\t}\n\t\tconst { width, height, dispersion, blur } = fitted;\n\t\tconst reach = fitted.reach * amount;\n\t\tplace$1(built, [{\n\t\t\tx: 0,\n\t\t\ty: 0,\n\t\t\twidth,\n\t\t\theight,\n\t\t\treach,\n\t\t\tdispersion,\n\t\t\tblur: blur * amount\n\t\t}], width, height, false);\n\t\tconst bucket = Math.round(amount * 4);\n\t\tconst nextId = \`\${name}-s\${bucket}\`;\n\t\tif (built.filter.id !== nextId) built.filter.id = nextId;\n\t\tglass.style.setProperty("--lg-filter", \`url("#\${nextId}")\`);\n\t};`,
  ],
  [
    'next = Math.round(clamp$6(next, 0, 1) * 20) / 20;',
    'next = Math.round(clamp$6(next, 0, 1) * 4) / 4;',
  ],
  [
    'next = Math.round(clamp$6(next, 0, 1) * 8) / 8;',
    'next = Math.round(clamp$6(next, 0, 1) * 4) / 4;',
  ],
  // Visible fluid Liquid Glass glide + lens lift pulse on Switch taps and row clicks
  [
    `\tconst springs = useRef(null);\n\tconst rehearsal = useRef(null);\n\tuseImperativeHandle(forwardedRef, () => ref.current);\n\tuseEffect(() => {\n\t\tlatest.current = {\n\t\t\tchecked,\n\t\t\tsetChecked,\n\t\t\ttravel\n\t\t};\n\t\tsprings.current?.position.set(checked ? 1 : 0);\n\t\tsprings.current?.color.set(checked ? 1 : 0);\n\t}, [`,
    `\tconst springs = useRef(null);\n\tconst rehearsal = useRef(null);\n\tconst lastCheckedRef = useRef(checked);\n\tuseImperativeHandle(forwardedRef, () => ref.current);\n\tuseEffect(() => {\n\t\tconst didToggle = lastCheckedRef.current !== checked;\n\t\tlastCheckedRef.current = checked;\n\t\tlatest.current = {\n\t\t\tchecked,\n\t\t\tsetChecked,\n\t\t\ttravel\n\t\t};\n\t\tsprings.current?.position.set(checked ? 1 : 0);\n\t\tsprings.current?.color.set(checked ? 1 : 0);\n\t\tif (didToggle) springs.current?.pulseLift?.();\n\t}, [`,
  ],
  [
    `\t\tconst initial = latest.current.checked ? 1 : 0;\n\t\tconst position = createSpring(initial, 1e3, 80, (value) => {\n\t\t\tx = value * latest.current.travel;\n\t\t\tpaint();\n\t\t});\n\t\tconst color = createSpring(initial, 1e3, 80, (value) => {\n\t\t\tfor (const fill of fills) fill.style.opacity = String(unit(value));\n\t\t});\n\t\tconst lift = createSpring(0, 2e3, 80, (value) => {\n\t\t\tscale = .65 + .25 * value;\n\t\t\tface.style.opacity = String(1 - .85 * unit(value));\n\t\t\tel.style.setProperty("--lg-lift", String(unit(value)));\n\t\t\tlens.setActive(value > .01);\n\t\t\tpaint();\n\t\t});\n\t\tsprings.current = {\n\t\t\tposition,\n\t\t\tcolor\n\t\t};\n\t\tposition.paint();\n\t\tcolor.paint();\n\t\tlift.paint();\n\t\tlet gesture = null;\n\t\tlet ignoreClick = false;\n\t\tconst busy = () => !!gesture || el.disabled;\n\t\tconst ready = drawn ? liftAhead((amount) => lift.set(amount, true), busy) : rehearsal.current = rehearse(el, () => latest.current.travel, busy);\n\t\tconst sync = () => {\n\t\t\tposition.set(latest.current.checked ? 1 : 0);\n\t\t\tcolor.set(latest.current.checked ? 1 : 0);\n\t\t};\n\t\tconst settle = (next) => {\n\t\t\tconst old = gesture;\n\t\t\tgesture = null;\n\t\t\tlift.set(0);\n\t\t\tif (old && el.hasPointerCapture(old.id)) el.releasePointerCapture(old.id);\n\t\t\tif (next === void 0 || next === latest.current.checked) return sync();\n\t\t\tlatest.current.setChecked(next);\n\t\t\trequestAnimationFrame(sync);\n\t\t};`,
    `\t\tconst initial = latest.current.checked ? 1 : 0;\n\t\tconst position = createSpring(initial, 155, 21, (value) => {\n\t\t\tx = value * latest.current.travel;\n\t\t\tpaint();\n\t\t});\n\t\tconst color = createSpring(initial, 175, 25, (value) => {\n\t\t\tfor (const fill of fills) fill.style.opacity = String(unit(value));\n\t\t});\n\t\tconst lift = createSpring(0, 200, 22, (value) => {\n\t\t\tscale = .65 + .25 * value;\n\t\t\tface.style.opacity = String(1 - .85 * unit(value));\n\t\t\tel.style.setProperty("--lg-lift", String(unit(value)));\n\t\t\tlens.setActive(value > .01);\n\t\t\tpaint();\n\t\t});\n\t\tlet gesture = null;\n\t\tlet ignoreClick = false;\n\t\tlet liftPulseTimer = 0;\n\t\tconst pulseLift = () => {\n\t\t\tclearTimeout(liftPulseTimer);\n\t\t\tlift.set(1);\n\t\t\tliftPulseTimer = setTimeout(() => {\n\t\t\t\tif (!gesture) lift.set(0);\n\t\t\t}, 210);\n\t\t};\n\t\tsprings.current = {\n\t\t\tposition,\n\t\t\tcolor,\n\t\t\tpulseLift\n\t\t};\n\t\tposition.paint();\n\t\tcolor.paint();\n\t\tlift.paint();\n\t\tconst busy = () => !!gesture || el.disabled;\n\t\tconst ready = drawn ? liftAhead((amount) => lift.set(amount, true), busy) : rehearsal.current = rehearse(el, () => latest.current.travel, busy);\n\t\tconst sync = () => {\n\t\t\tposition.set(latest.current.checked ? 1 : 0);\n\t\t\tcolor.set(latest.current.checked ? 1 : 0);\n\t\t};\n\t\tconst settle = (next) => {\n\t\t\tconst old = gesture;\n\t\t\tgesture = null;\n\t\t\tif (old && el.hasPointerCapture(old.id)) el.releasePointerCapture(old.id);\n\t\t\tif (next === void 0 || next === latest.current.checked) {\n\t\t\t\tclearTimeout(liftPulseTimer);\n\t\t\t\tlift.set(0);\n\t\t\t\treturn sync();\n\t\t\t}\n\t\t\tif (!old?.moved) pulseLift();\n\t\t\telse {\n\t\t\t\tclearTimeout(liftPulseTimer);\n\t\t\t\tlift.set(0);\n\t\t\t}\n\t\t\tlatest.current.setChecked(next);\n\t\t\trequestAnimationFrame(sync);\n\t\t};`,
  ],
  [
    `\t\tconst initial = latest.current.checked ? 1 : 0;\n\t\tconst position = createSpring(initial, 240, 26, (value) => {\n\t\t\tx = value * latest.current.travel;\n\t\t\tpaint();\n\t\t});\n\t\tconst color = createSpring(initial, 240, 30, (value) => {\n\t\t\tfor (const fill of fills) fill.style.opacity = String(unit(value));\n\t\t});\n\t\tconst lift = createSpring(0, 300, 28, (value) => {`,
    `\t\tconst initial = latest.current.checked ? 1 : 0;\n\t\tconst position = createSpring(initial, 155, 21, (value) => {\n\t\t\tx = value * latest.current.travel;\n\t\t\tpaint();\n\t\t});\n\t\tconst color = createSpring(initial, 175, 25, (value) => {\n\t\t\tfor (const fill of fills) fill.style.opacity = String(unit(value));\n\t\t});\n\t\tconst lift = createSpring(0, 200, 22, (value) => {`,
  ],
  [
    `\t\t\t\tif (!gesture) lift.set(0);\n\t\t\t}, 145);`,
    `\t\t\t\tif (!gesture) lift.set(0);\n\t\t\t}, 210);`,
  ],
  [
    `\t\treturn () => {\n\t\t\tsprings.current = null;\n\t\t\trehearsal.current = null;`,
    `\t\treturn () => {\n\t\t\tclearTimeout(liftPulseTimer);\n\t\t\tsprings.current = null;\n\t\t\trehearsal.current = null;`,
  ],
];

for (const [target, replacement] of replacements) {
  if (source.includes(target)) {
    source = source.replace(target, replacement);
    changed = true;
  }
}

if (changed) {
  fs.writeFileSync(glisseEntry, source, 'utf8');
  console.log('[tuneGlisse] Applied GPU-compositor tap glide + 1-pass optical shader + drag spring.');
}
