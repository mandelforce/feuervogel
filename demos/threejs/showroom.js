/* FEUERVOGEL 89, Three.js demo: the showroom (index.html?showroom). Every 3D model the demo has so far, one at a time on a turntable:
   the Feuervogel, the planes, the tanks, the trains, the boats, the ground defences, the carrier's guns, the carrier, the Iron Leviathan. The models are main.js's own builders, fed
   from the real game in its hidden frame (its sprites, its carrier deck, its level 1 boss), so what is shown here is what the demo flies.
   Drag to turn the view, wheel or pinch to zoom; arrows or the list to choose; ?showroom&item=<key> opens one. No game is played. */
export default function showroom(api) {
  const { THREE, scene, camera, renderer, composer, bloom, stage, sun, loadEl, loadText } = api;
  const TAU = Math.PI * 2, qs = new URLSearchParams(location.search);
  document.body.classList.add('showroom');

  /* ---------- the page around the view */
  const css = document.createElement('style');
  css.textContent = `
    body.showroom #stage { left: 0; transform: none; width: 100vw; }
    body.showroom #side, body.showroom #fps { display: none; }
    #sr { position: absolute; inset: 0; pointer-events: none; z-index: 4; }
    #sr .list { position: absolute; left: 10px; top: 10px; bottom: 10px; width: 210px; overflow-y: auto; pointer-events: auto; background: rgba(12,10,16,.72); border: 1px solid #3a3242; padding: 8px 0; }
    #sr h1 { margin: 0 12px 8px; color: var(--hot); font-size: 14px; font-weight: normal; letter-spacing: .25em; }
    #sr h2 { margin: 10px 12px 3px; color: var(--dim); font-size: 10px; font-weight: normal; letter-spacing: .2em; }
    #sr button.it { display: block; width: 100%; text-align: left; background: none; border: 0; color: var(--ink); font: inherit; padding: 4px 12px 4px 18px; cursor: pointer; }
    #sr button.it:hover { background: #241e2a; }
    #sr button.it.on { background: #3a2a1a; color: var(--hot); }
    #sr .card { position: absolute; left: 50%; transform: translateX(-50%); bottom: 14px; width: min(560px, calc(100vw - 260px)); margin-left: 110px; text-align: center; text-shadow: 0 1px 0 #000, 0 0 6px #000; }
    #sr .card b { display: block; color: var(--hot); font-size: 18px; font-weight: normal; letter-spacing: .25em; }
    #sr .card p { margin: 6px 0 0; color: var(--ink); font-size: 11px; line-height: 1.5; text-transform: none; letter-spacing: .03em; }
    #sr .card small { display: block; margin-top: 6px; color: var(--dim); font-size: 10px; }
    #sr .tools { position: absolute; right: 10px; top: 10px; display: flex; gap: 6px; pointer-events: auto; }
    #sr .tools button { font: inherit; background: rgba(20,16,24,.8); color: var(--ink); border: 1px solid #3a3242; padding: 4px 8px; cursor: pointer; }
    #sr .tools button.on { color: var(--hot); border-color: #7a5a32; }
    #sr .tools a { color: var(--dim); padding: 4px 6px; text-decoration: none; }
    #sr .nav { position: absolute; top: 50%; pointer-events: auto; font: inherit; font-size: 22px; background: rgba(20,16,24,.6); color: var(--ink); border: 1px solid #3a3242; width: 36px; height: 48px; cursor: pointer; }
    #sr .nav.prev { left: 232px; } #sr .nav.next { right: 10px; }
    #sr .fps { position: absolute; right: 12px; bottom: 10px; color: var(--dim); font-size: 10px; }
    @media (max-width: 700px) { #sr .list { top: auto; height: 34vh; width: auto; right: 10px; } #sr .card { width: calc(100vw - 20px); margin-left: 0; bottom: calc(34vh + 20px); } #sr .nav.prev { left: 10px; } }
  `;
  document.head.appendChild(css);
  const ui = document.createElement('div'); ui.id = 'sr';
  ui.innerHTML = `<div class="list"><h1>SHOWROOM</h1></div>
    <div class="tools"><button type="button" data-models class="on" aria-label="which models of the small things">BOTH</button><button type="button" data-k="spin" class="on">SPIN</button><button type="button" data-k="night">NIGHT</button><button type="button" data-k="bloom" class="on">BLOOM</button><a href="./">FLY THE DEMO</a></div>
    <button type="button" class="nav prev" aria-label="previous">&lsaquo;</button><button type="button" class="nav next" aria-label="next">&rsaquo;</button>
    <div class="card"><b></b><p></p><small>DRAG TO TURN · WHEEL / PINCH TO ZOOM · ARROWS TO CHOOSE · SPACE SPIN · N NIGHT</small></div><div class="fps"></div>`;
  stage.appendChild(ui);
  const $ = s => ui.querySelector(s);
  api.resize();

  /* ---------- the stage: a turntable for the aircraft and tanks, the sea for the ships */
  const root = new THREE.Group(); scene.add(root);
  const plinthMat = new THREE.MeshStandardMaterial({ color: 0x2a2630, roughness: 0.7, metalness: 0.3 });
  const plinth = new THREE.Mesh(new THREE.CylinderGeometry(1, 1.04, 1, 64), plinthMat); plinth.receiveShadow = true; scene.add(plinth);
  const ringM = new THREE.Mesh(new THREE.RingGeometry(0.97, 1, 64).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xb06a28 })); scene.add(ringM);
  const deep = new THREE.Mesh(new THREE.CircleGeometry(1400, 48).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x0c2a40, roughness: 1 })); deep.position.y = -40; scene.add(deep);
  /* a soft light from the viewer's side, so a model is never lost in the dark (stronger at night) */
  const fill = new THREE.DirectionalLight(0xdfe6ff, 0.35); scene.add(fill, fill.target);
  const look = { spin: true, night: qs.get('night') === '1', bloom: true };

  /* ---------- the models (all nose south, 1 unit = 1 game pixel; the carrier and its guns in the carrier's own units) */
  const shadows = o => { o.traverse(q => { if (q.isMesh) { q.castShadow = true; q.receiveShadow = true; } }); return o; };
  const plane = key => () => {
    const K = api.planeKitFor(key); if (!K) return null;
    const g = new THREE.Group(), body = new THREE.Group(), mesh = new THREE.Mesh(K.geo, K.mat); g.add(body); body.add(mesh); shadows(body);
    if (K.pg) { const pm = new THREE.Mesh(K.pg, new THREE.MeshBasicMaterial({ color: 0xdcdcd2, transparent: true, opacity: 0.3, side: THREE.DoubleSide, depthWrite: false })); pm.renderOrder = 7; body.add(pm); }
    return { obj: g, lift: 0.35, anim: t => { body.rotation.z = Math.sin(t * 0.9) * 0.3; body.rotation.x = Math.sin(t * 0.6) * 0.05; K.mat.emissiveIntensity = look.night ? 0.3 : 0; } };
  };
  const tank = key => () => {
    const K = api.tankKitFor(key); if (!K) return null;
    const o = api.tankBuild(K);
    return { obj: o.grp, base: K.under, anim: (t, f) => { o.turret.rotation.y = Math.sin(t * 0.5) * 0.9; api.tankHot(o, K, false, (f >> 3) & 1); } };
  };
  const train = key => () => {
    const K = api.trainKitFor(key); if (!K) return null;
    const o = api.trainBuild(K);
    return { obj: o.grp, base: 0, anim: t => { if (o.gun) o.gun.rotation.y = Math.sin(t * 0.6) * 1.2; if (o.tank) o.tank.turret.rotation.y = Math.sin(t * 0.5) * 0.9; } };
  };
  const boat = key => () => {
    const K = api.boatKitFor(key); if (!K) return null;
    const o = api.boatBuild(K);
    return { obj: o.grp, anim: t => { o.guns.forEach((g, i) => { g.t.rotation.y = Math.sin(t * 0.6 + i * 1.7) * 1.1; }); o.body.rotation.z = Math.sin(t * 1.1) * 0.025; o.grp.position.y = Math.sin(t * 1.4) * 0.12; } };
  };
  const rv = key => () => {
    const K = api.rvKitFor(key); if (!K) return null;
    const o = api.rvBuild(K);
    return { obj: o.grp, base: 0, anim: t => { o.bodyG.position.y = K.lift + Math.sin(t * 6) * 0.1; } };
  };
  const def = key => () => {
    const K = api.defKitFor(key); if (!K) return null;
    const o = api.defBuild(K);
    return { obj: o.grp, base: 0, anim: t => {
      o.guns.forEach((g, i) => { g.t.rotation.y = Math.sin(t * 0.5 + i * 1.3) * 1.2; });
      if (o.ant) o.ant.rotation.y = t * 1.5;
      if (o.lamp) { o.lamp.rotation.order = 'YXZ'; o.lamp.rotation.y = Math.sin(t * 0.4) * 0.9; o.lamp.rotation.x = -0.42; o.lens.material = look.night ? api.lensMat : api.lensOff; o.beam.visible = false; }
      if (o.pop) { const f = Math.min(1, Math.max(0, Math.sin(t * 0.7) * 1.6 + 0.4)); for (const d of o.doors) d.position.x = d.userData.sd * (3.2 + f * 6); o.pop.position.y = -7.5 + 6.3 * f; o.pop.visible = f > 0; o.popGun.visible = f > 0.6; o.popGun.scale.set(1, 1, Math.max(0.1, f)); o.pop.rotation.y = Math.sin(t * 0.5) * 1.2; }
    } };
  };
  const ITEMS = [
    ...Object.keys(api.FORMS).map(k => ({ key: k === api.STANDARD ? 'feuervogel' : 'ship-' + k, group: api.FORMS[k].trial ? 'FEUERVOGEL TRIALS' : 'THE PLAYER', name: api.FORMS[k].name, note: api.FORMS[k].note,
      make: () => { const g = api.playerModel(k); shadows(g.userData.body); const fl = g.userData.flames; return { obj: g, lift: 0.35, anim: (t, f) => { g.userData.body.rotation.z = Math.sin(t * 0.9) * 0.35; if (g.userData.pose) g.userData.pose({ turn: -Math.sin(t * 0.9), speed: Math.sin(t * 0.55), heat: Math.max(0, Math.sin(t * 0.4)), t: f }); for (const [i, c] of fl.entries()) c.scale.set(1, 1, 0.8 + 0.3 * Math.abs(Math.sin(f * 0.7 + i * 1.7))); } }; } })),
    { key: 'talon', group: 'THE PLAYER', name: 'TALON', note: 'The escort drone, up to two: a steel claw with crystal edges round a violet gem. It flies above the wing, fires with the ship and stops small shots. Its claw spreads and folds as it flies and snaps with each shot.',
      make: () => { const o = api.talonBuild(); return { obj: o.grp, anim: (t, f) => { o.body.rotation.z = Math.sin(t * 0.9) * 0.4; api.talonPose(o.claws, { turn: -Math.sin(t * 0.9), speed: Math.sin(t * 0.7), kick: Math.max(0, 1 - (t * 1.5 % 1) * 3), t: f }); o.jet.scale.set(1, 1, 0.8 + 0.2 * Math.sin(t * 40)); } }; } },
    ...[['axis', 'SOLDIERS', 'The enemy: riflemen and machine gunners in blotched camouflage. '], ['allied', 'ALLIED SOLDIERS', 'The desert army, on level 2: wide pale-rimmed helmets, shorts, bare forearms, plain khaki. Riflemen with packs, light machine gunners with a net on the helmet. ']].map(([look, name, more]) => ({ key: look === 'axis' ? 'troop' : 'troop-' + look, group: 'SOLDIERS', name, note: more + 'Tiny in the game, so built for a view from far above: a big helmet, broad shoulders, long strides. On the march, running from a blast, at a gun, with a crate, with a fire hose, giving up, under a parachute.',
      make: () => { const T = api.troopBuild(look), put = m => api.troopPut(T, { ...m, mg: m.x < -4 && m.x > -9 || m.x > 10 || m.x < -12.5 && m.z > 0, x: m.x * 0.72, z: m.z * 0.72 }); for (const x of [-16, 16]) for (const z of [-9, 9]) put({ x, y: 0, z }); api.troopSend(T); return { obj: T.grp, anim: t => { const w = t * 6; api.troopClear(T);
        put({ x: -14, y: 0, z: -7, legs: Math.sin(w) * 0.75, lean: 0.1 }); put({ x: -6, y: 0, z: -7, legs: Math.sin(w) * 0.75, lean: 0.1 }); put({ x: 4, y: 0, z: -7, legs: Math.sin(w * 1.6), lean: 0.28, arms: 'up', swing: Math.sin(w * 3) * 0.45 }); put({ x: 14, y: 0, z: -7, splay: 0.2, arms: 'up', flag: Math.sin(t * 9) * 0.5 });
        put({ x: -13, y: 0, z: 7, splay: 0.2, arms: 'load', swing: Math.sin(t * 4) * 0.35, lean: 0.12 }); put({ x: -3, y: 0, z: 7, legs: Math.sin(w * 0.8) * 0.6, arms: 'crate', lean: -0.08 }); put({ x: 6, y: 0, z: 7, splay: 0.2, arms: 'hose' }); put({ x: 15, y: 1.1, z: 9, lean: -Math.PI / 2, splay: 0.35, legs: 0.3, arms: 'up', c: 4 }); api.troopSend(T); } }; } })),
    { key: 'fighter', group: 'PLANES', name: 'FIGHTER', note: 'The enemy fighter, built by hand in the sprite\'s size and colours: camouflaged wings, a framed canopy, guns, a spinner. In the demo it turns to the game\'s heading and rolls into its turns.', make: plane('fighter') },
    { key: 'fighterL', group: 'PLANES', name: 'FIGHTER LEADER', note: 'The leader of a fighter flight: the fighter in its leader\'s colours.', make: plane('fighterL') },
    { key: 'pfeil', group: 'PLANES', name: 'PFEIL', note: 'The Pfeil, built by hand: long and slim, a propeller at either end, a cross-shaped tail (the Kolibri flies the same model).', make: plane('pfeil') },
    { key: 'pfeilL', group: 'PLANES', name: 'PFEIL LEADER', note: 'The Pfeil flight\'s leader, with its yellow bands.', make: plane('pfeilL') },
    { key: 'heavy', group: 'PLANES', name: 'HEAVY FIGHTER', note: 'The heavy fighter, built by hand: two long engines, a slim body with a glazed cockpit between them, a twin tail.', make: plane('heavy') },
    { key: 'bomber', group: 'PLANES', name: 'BOMBER', note: 'The four-engined bomber, built by hand: a glazed nose, a gun turret on its back, a twin tail. In the demo it banks with the game\'s own bank.', make: plane('bomber') },
    { key: 'sower', group: 'PLANES', name: 'SOWER', note: 'The Sower, built by hand: a big twin-engined bomber in splinter camouflage under a long glazed roof. It flies the player\'s way, so its nose points up the screen. In the demo it banks with the game\'s own bank.', make: plane('sower') },
    ...[['pod', 'WEAPON POD', 'A violet alien shell with a teal crystal and light inside. Shot open, it leaves a weapon.'], ['missile', 'HOMING MISSILE', 'Fired by submarines, missile sites, pop-up turrets and bosses. From the ground it climbs, nose up, then turns after you.'], ['rdrone', 'RAVEN DRONE', 'The Black Fortress launches them in pairs from its bay: a small iron raven with a caught orb on its back.'], ['flare', 'STAR SHELL', 'Hangs under its parachute in the night and lights you up for the Night Hammer.']].map(([key, name, note]) => ({ key, group: 'SMALL FLYERS', name, note,
      make: () => { const o = api.smallBuild(api.smallKitFor(key)); return { obj: o.grp, anim: t => { if (key === 'pod') o.body.rotation.set(Math.sin(t * 1.9) * 0.14, t * 0.8, Math.cos(t * 2.4) * 0.16); else if (key === 'flare') o.body.rotation.set(0, 0, Math.sin(t * 2) * 0.16); else o.body.rotation.z = key === 'missile' ? t * 3 : Math.sin(t * 1.4) * 0.6; if (o.jet) o.jet.scale.set(1, 1, 1 + 0.15 * Math.sin(t * 40)); } }; } })),
    ...[['foe', 'ENEMY FIRE', 'Bullet, big bullet, shell, flak; rocket, salvo rocket, the great shot; aerial mine, flying bomb, mortar shell.', () => { const U = Math.PI / 2; return { foe: [['orb', -15, -12, U, 5, 5, {}], ['big', -5, -12, U, 7, 7, {}], ['shell', 5, -12, U, 3, 7, {}], ['flak', 14, -12, U, 5, 5, {}], ['rocket', -14, 1, U, 3, 8, {}], ['salvo', -4, 1, U, 4, 8, {}], ['mega', 11, 1, U, 12, 12, {}], ['mine', -13, 14, U, 7, 7, {}], ['bomb', 0, 14, U, 5, 9, {}], ['mortar', 13, 14, U, 7, 9, { dive: 0.3 }]], mine: [] }; }],
      ['pickups', 'PICKUPS', 'The four weapons, each in its glass ball (Scatter, Lance, Seekers, Arc; with ?letters=1 their letters), the Nova, the ace\'s gem, a medal and a spark.', () => ({ foe: [], mine: [], items: [['weapon', -27, -8, 0, 'S'], ['weapon', -9, -8, 9, 'L'], ['weapon', 9, -8, 18, 'H'], ['weapon', 27, -8, 27, 'A'], ['nova', -20, 12, 0], ['gem', 0, 12, 0], ['medal', 15, 12, 0], ['spark', 26, 12, 0]] })],
      ['beams', 'THE BLACK FORTRESS\'S BEAMS', 'The fire laser from its beak, with flames licking off both edges, and one of the thin lances under its wing tips.', () => ({ foe: [], mine: [], beams: [{ k: 'fire', x: -14, y: -60, a: Math.PI / 2, w: 22, l: 120, env: 1, clash: null }, { k: 'lance', x: 26, y: -60, a: Math.PI / 2, w: 5, l: 120, env: 1 }] })],
      ['shots', 'YOUR SHOTS', 'The Lance, the Seekers\' laser, the Scatter\'s crystals, the Seekers and the Talons\' bolts, at their first, third and fifth level.', () => { const U = -Math.PI / 2, mine = []; [1, 3, 5].forEach((lv, i) => { const y = -20 + i * 24; mine.push(['lance', -26, y, U, [7, 11, 17][i], 15 + 2 * lv, { lv, t: 9, tail: 4 + lv * 2 }], ['laser', -8, y, U, [3, 5, 11][i], [9, 14, 28][i] * 0.8, { lv, t: 9, tail: i * 3 }], ['dart', 6, y, U, 2.6 + i * 0.8, 6 + i * 3, { lv, tail: i * 4 }], ['seeker', 18, y, U, [3, 5, 8][i], [6, 10, 16][i], { lv, tail: 5 }], ['bolt', 28, y, U, 2, 14, { lv }]); }); return { foe: [], mine }; }]].map(([key, name, note, list]) => ({ key, group: 'SHOTS', name, note,
      make: () => { const o = api.shotBuild(), L = Object.assign({ arcs: [], beam: null, items: [], beams: [], gf: 0 }, list()), at = v => v, Y = key === 'pickups' ? 13 : 9; api.shotsPose(o, L, at, at, Y); /* (once now: the view is fitted to what is there) */ return { obj: o.grp, anim: t => { api.shotGain(); for (const q of [...L.foe, ...L.mine]) { q[6].t = t * 40; q[6].blink = (t * 4 | 0) & 1; } L.gf = Math.floor(t * 60); for (const q of L.items) q[3] = t * 60; api.shotsPose(o, L, at, at, Y); } }; } })),
    { key: 'truck', group: 'ROAD VEHICLES', name: 'TRUCK', note: 'The Blitz, built by hand: a canvas over its hoops on a wooden bed, the cab with its split windscreen, the bonnet, grille and lamps, the body riding above its wheels.', make: rv('truck') },
    { key: 'ftruck', group: 'ROAD VEHICLES', name: 'FUEL TRUCK', note: 'The tanker, built by hand: a riveted fuel tank with its hatches and hazard marks behind the truck\'s cab.', make: rv('ftruck') },
    { key: 'acar', group: 'ROAD VEHICLES', name: 'ARMOURED CAR', note: 'The armoured car, built by hand: sloped plates on four big wheels, a small turret with a stout gun.', make: rv('acar') },
    { key: 'staff', group: 'ROAD VEHICLES', name: 'STAFF CAR', note: 'The Kuebel, built by hand: an open car with its seats, windscreen, spare wheel and driver.', make: rv('staff') },
    { key: 'moto', group: 'ROAD VEHICLES', name: 'MOTORCYCLE AND SIDECAR', note: 'The Gespann, built by hand: the motorcycle with its rider, the sidecar with its gunner.', make: rv('moto') },
    { key: 'tank', group: 'TANKS', name: 'TANK', note: 'The light tank, built by hand: crisp plates on a toy\'s proportions, as its sprite is drawn: broad tracks, a compact hull with two lamps, and a big camouflaged turret with a short stout gun that turns on its own.', make: tank('tank') },
    { key: 'htank', group: 'TANKS', name: 'HEAVY TANK', note: 'The heavy tank, built by hand: broad and pale grey, a thick gun with a double muzzle brake, spare links on its front.', make: tank('htank') },
    { key: 'ally', group: 'TANKS', name: 'ALLIED TANK', note: 'The Allies\' tank, built by hand: a cast dome of a turret, pale sand with olive waves, a white star on its deck. In level 2 (new land) a column of them is held up before the fort.', make: tank('ally') },
    { key: 'drillG', group: 'TANKS', name: 'DRILLING', note: 'The Enigma Run\'s Drilling, built by hand: low and wide, skirts over its tracks, three guns side by side in one collar.', make: tank('drillG') },
    { key: 'drillS', group: 'TANKS', name: 'DRILLING (SILVER)', note: 'The Drilling in its silver finish.', make: tank('drillS') },
    { key: 'buechseD', group: 'TANKS', name: 'BUECHSE', note: 'The Enigma Run\'s Buechse, built by hand: narrow and long, a small turret with the range finder\'s arms out to both sides, and a very long gun.', make: tank('buechseD') },
    { key: 'buechseN', group: 'TANKS', name: 'BUECHSE (SILVER)', note: 'The Buechse in its silver finish.', make: tank('buechseN') },
    { key: 'loco', group: 'TRAINS', name: 'STEAM LOCOMOTIVE', note: 'The steam engine, built by hand: tender, cab, a banded boiler with its domes and tall stack, big driving wheels. In the demo its stack smokes while it runs.', make: train('loco') },
    { key: 'locoD', group: 'TRAINS', name: 'ARMOURED DIESEL', note: 'The armoured diesel engine, built by hand: sloped armour, grilles, gun boxes.', make: train('locoD') },
    { key: 'boxcar', group: 'TRAINS', name: 'BOXCAR', note: 'The boxcar, built by hand: a van with ribs, sliding doors and a curved roof.', make: train('boxcar') },
    { key: 'ammocar', group: 'TRAINS', name: 'AMMUNITION CAR', note: 'Level 5\'s explosives car, built by hand: the red van with its yellow and black band and the warning diamond on its roof.', make: train('ammocar') },
    { key: 'flatcar', group: 'TRAINS', name: 'FLAK CAR', note: 'The flatcar, built by hand, with its flak gun in a ring of sandbags; the gun turns to the game\'s aim.', make: train('flatcar') },
    { key: 'tankcar', group: 'TRAINS', name: 'TANK CAR', note: 'The flatcar carrying a tank: the 3D tank on its deck, its turret turning.', make: train('tankcar') },
    { key: 'pt', group: 'BOATS', name: 'PT BOAT', note: 'The PT boat, built by hand: a stout, grim little boat: a dark steel deck, a plated wheelhouse with lit windows, railings, torpedoes, and a small armoured turret with one gun, turning to the game\'s aim.', sea: true, make: boat('pt') },
    { key: 'destroyer', group: 'BOATS', name: 'DESTROYER', note: 'The destroyer, built by hand: stout and grim: dark steel decks with some rust, a stepped bridge with lit windows, a sooty funnel (smoking in the demo), torpedoes, railings, and two big plated turrets with short stout guns, each turning on its own.', sea: true, make: boat('destroyer') },
    { key: 'sub', group: 'BOATS', name: 'SUBMARINE', note: 'The submarine, surfaced, built by hand: a low round hull with a dark steel deck, the tower with its open bridge and periscope, the deck gun. In the demo it dives and surfaces as the game\'s does.', sea: true, make: boat('sub') },
    { key: 'flak1', group: 'GROUND DEFENCES', name: 'FLAK GUN', note: 'The flak gun, built by hand, in its ring of sandbags, turning to the game\'s aim.', make: def('flak') },
    { key: 'flak2', group: 'GROUND DEFENCES', name: 'FLAK GUN (2 BARRELS)', note: 'The two-barrel flak gun on the same pit.', make: def('flak2') },
    { key: 'flak4', group: 'GROUND DEFENCES', name: 'FLAK GUN (4 BARRELS)', note: 'The four-barrel flak gun.', make: def('flak4') },
    { key: 'flakZ', group: 'GROUND DEFENCES', name: 'TWIN FLAK', note: 'The Enigma Run\'s twin flak (it flies both the 2 and the 4 barrel guns): a light twin mount in a sandbag pit with its ammunition crates.', make: def('flakZ') },
    { key: 'bunker', group: 'GROUND DEFENCES', name: 'BUNKER', note: 'The concrete bunker, its gun turning on the roof.', make: def('bunker') },
    { key: 'aatower', group: 'GROUND DEFENCES', name: 'AA FORT', note: 'The four-gun AA fort: the concrete tower the game raises 14 px, its command hub, and a twin gun in each corner pit, each turning on its own.', make: def('aatower') },
    { key: 'fortgun', group: 'GROUND DEFENCES', name: 'ARMOURED CUPOLA', note: 'The armoured gun cupola: a riveted concrete ring, a steel dome and one heavy barrel that recoils when it fires.', make: def('fortgun') },
    { key: 'sam', group: 'GROUND DEFENCES', name: 'MISSILE SITE', note: 'The missile site, built by hand: its pad and the three-rail launcher (one missile gone after a launch) on its turntable.', make: def('sam') },
    { key: 'arty', group: 'GROUND DEFENCES', name: 'ARTILLERY', note: 'The artillery piece, built by hand: a long barrel behind a shield in a sandbagged pit.', make: def('arty') },
    { key: 'popup', group: 'GROUND DEFENCES', name: 'POP-UP TURRET', note: 'The pop-up turret: its doors slide open, the turret rises out of the ground and shows its guns, then sinks again.', make: def('popup') },
    { key: 'search', group: 'GROUND DEFENCES', name: 'SEARCHLIGHT', note: 'The searchlight: a lamp on a yoke turning to the game\'s beam. At night it shines, a cone of light sweeping the sky.', make: def('search') },
    { key: 'radar', group: 'GROUND DEFENCES', name: 'RADAR', note: 'The radar: a concrete base and a mast, its antenna turning as the game\'s does.', make: def('radar') },
    { key: 'flak', group: 'THE CARRIER', name: 'ANTI-AIRCRAFT GUNS', note: 'The carrier\'s three kinds of gun: the twin open deck mount behind its shield (the game\'s deck guns), the island\'s enclosed 10.5 cm twin turret and the single 2 cm gun of the AA tubs.',
      make: () => { const g = new THREE.Group(), ms = []; for (const [k, x] of [['heavy', -20], ['turret', 0], ['light', 16]]) { const m = api.aaMount(k); m.grp.position.x = x; m.yaw.rotation.y = Math.PI / 2; g.add(m.grp); ms.push(m); }
        return { obj: g, anim: t => { ms.forEach((m, i) => { m.yaw.rotation.y = Math.PI / 2 + Math.sin(t * 0.7 + i) * 0.8; m.pitch.rotation.z = 0.5 + Math.sin(t * 0.45 + i * 2) * 0.3; }); } }; } },
    { key: 'carrier', group: 'THE CARRIER', name: 'GRAF ZEPPELIN', note: 'Enigma level 1\'s carrier, built by hand on the outlines the game paints it from: a flight deck of dark steel plates, elevators, catapults, the raven\'s mark, the island with its bridge, funnel, mast and directors, 14 guns that turn and the game\'s six deck guns. Its planes and crew are the game\'s own, as models.', sea: true,
      make: () => {
        const L = api.B.carrierLive(); if (!L) return null;
        const C = api.carrierModel(); api.playRoot.remove(C.grp); C.grp.visible = true; api.carrierLife(C, L);
        const guns = api.B.CV.GUNS.map(([u, v]) => { const m = api.aaMount('heavy'); m.grp.position.set(u, api.CV_DT - 2, v); m.yaw.rotation.y = u > 0 ? 0 : Math.PI; C.grp.add(m.grp); return m; });
        const all = [...C.mounts, ...guns], base = all.map(m => m.yaw.rotation.y);
        return { obj: C.grp, anim: t => all.forEach((m, i) => { m.yaw.rotation.y = base[i] + Math.sin(t * 0.4 + i * 0.7) * 0.7; }) };
      } },
    { key: 'leviathan', group: 'BOSSES', name: 'IRON LEVIATHAN', note: 'Level 1\'s boss: a battleship built like a sea monster. A beast\'s head at the bow, a tower of six storeys, four triple turrets, and a reactor under eight petals of armour that open once the turrets are gone.', sea: true,
      make: () => {
        const a = api.B.bossArt(api.actx, 0, 0, 512); if (!a) return null; api.atlasTex.needsUpdate = true;
        const L = api.leviathan(a); if (!L) return null; api.playRoot.remove(L.grp); api.leviathanGuns(L, a);
        return { obj: L.grp, anim: t => { a.core.armored = Math.sin(t * 0.5) < 0; api.leviathanGuns(L, a); L.grp.position.y = Math.sin(t * 0.8) * 0.3; L.grp.rotation.z = Math.sin(t * 0.55) * 0.01; (L.guns || []).forEach((g, i) => { g.m.yaw.rotation.y = -Math.PI / 2 + Math.sin(t * 0.4 + i * 0.9) * 0.8 + (a.bp[i].y < 0 ? Math.PI : 0); }); } };
      } },
    { key: 'colossus', group: 'BOSSES', name: 'SAND COLOSSUS', note: 'Level 2\'s boss: a crawling fortress. Burning eyes over a steel plough\'s blade that crushes boulders, giant running tracks, a triple turret with an Eye of Horus on either cheek, and a furnace behind. Cracks in its armour glow brighter the more its core is worn down.',
      make: () => {
        const e = api.B.fortress(), o = api.colossus(e); api.playRoot.remove(o.grp); let t0 = 0;
        return { obj: o.grp, anim: t => { e.bp.forEach((p, i) => { p.a = Math.PI / 2 + Math.sin(t * 0.35 + i * 1.1) * (p.k === 'core' ? 0.8 : 1.2); }); e.fort.hp = 0.5 + 0.5 * Math.cos(t * 0.3); api.colossusGuns(o, e); api.fortBelts(o, 0, Math.min(0.1, Math.max(0, t - t0)) * 16, 0, 0); t0 = t; } };
      } },
    { key: 'hammer', group: 'BOSSES', name: 'NIGHT HAMMER', note: 'Level 3\'s boss: a supergun on two railway tracks. Its barrel is the shaft of a hammer, the muzzle brake its head. Rings round the barrel light up one after another as it winds up a shot; two searchlights look for you; behind it a wagon of shells as tall as a man, and more on their way to the breech.',
      make: () => {
        const e = api.B.hammer(), o = api.hammer(e); api.playRoot.remove(o.grp);
        return { obj: o.grp, anim: t => { const c = t % 7; e.bp.forEach((p, i) => { p.a = Math.PI / 2 + Math.sin(t * 0.35 + i * 1.1) * (p.k === 'core' ? 0.35 : 1.2); }); e.rail.heat = c > 3 && c < 5.5 ? (c - 3) / 2.5 : 0; api.hammerGuns(o, e); o.core.slide.position.x = c > 5.5 ? -9 * Math.exp(-(c - 5.5) * 3) : -e.rail.heat; } };
      } },
    { key: 'castle', group: 'BOSSES', name: 'RAVENHOLD', note: 'Level 4\'s boss: a castle. An iron raven spreads its wings over the keep, its beak over the gate. The tower carries the core: an eye that follows you, half shut until its guns are gone. In play the whole castle is here: moat, walls, gates, yards, and the Ravens\' prototype on its pad behind the keep.',
      make: () => {
        const e = api.B.castle(), o = api.castle(e); api.playRoot.remove(o.grp, o.keep, o.crows); o.keep.position.set(0, 0, 0); e.cas.t = [0, 0]; e.cas.th = 5; /* (seen from the side, its tower stands upright, as tall as it looks in play) */
        return { obj: o.keep, anim: t => { const c = t % 14; e.bp.forEach((p, i) => { p.a = Math.PI / 2 + Math.sin(t * 0.35 + i * 1.1) * (p.k === 'core' ? 0.9 : 1.2); }); e.cas.open = c > 5; e.cas.wheel = c > 9 ? [200, 1, (c - 9) * 1.2] : null; api.castleGuns(o, e); } };
      } },
    { key: 'wolf', group: 'BOSSES', name: 'WINTER WOLF', note: 'Level 5\'s boss: two armoured trains, Alpha the grey wolf and Omega the white one. The locomotive is the head: the core burns in its forehead, the snow plough is its lower jaw. It throws its head back and howls, and six rockets leave the rack behind it. The last car ends in a tail.',
      make: () => {
        const e = api.B.wolf(), o = api.wolf(e); api.playRoot.remove(o.grp); api.wolfFrame(o, e); o.grp.position.set(-o.trains[0].cars[0].grp.position.x - 22, 0, 0);
        return { obj: o.grp, anim: t => { const c = t % 9; e.bp.forEach((p, i) => { p.a = Math.PI / 2 + Math.sin(t * 0.35 + i * 1.1) * 1.2; }); e.wolf.forEach((q, i) => { q.pack = c > 3 + i * 0.6 && c < 7 ? [(c - 3 - i * 0.6) * 60, Math.max(0, Math.floor((c - 4.4) * 4))] : null; }); o.gf = -1; api.wolfFrame(o, e); } };
      } },
    { key: 'ravenorb', group: 'BOSSES', name: 'RAVEN PROTOTYPE', note: 'The Ravens\' first prototype, half the size of the Black Fortress that came after it: a heavy bomber with the Feuervogel\'s technology built in. The Ravens caged power orbs in iron and run its engines and guns on them.',
      make: () => {
        const e = api.B.raven(), m = e.raven, o = api.ravenBuild('orb'); api.playRoot.remove(o.grp); let t0 = 0;
        return { obj: o.grp, anim: t => { const c = t % 6; m.mouth = c > 3 && c < 4.6 ? 1 : 0; api.ravenPose(o, m, Math.min(6, Math.max(0, t - t0) * 60), 0); t0 = t; o.body.rotation.z = Math.sin(t * 0.5) * 0.1; o.flames.forEach((f, i) => f.scale.set(1, 1, 1 + 0.15 * Math.sin(t * 40 + i * 2))); } };
      } },
    { key: 'raven', group: 'BOSSES', name: 'RAVEN PROTOTYPE, BARE STEEL', note: 'An earlier look for the prototype, without the orbs: bare metal, red lead, a wing never closed, turret rings with nothing in them. It stands on its pad behind Ravenhold and gets away; it comes back in level 6, before the fortress. Its beak opens to fire.',
      make: () => {
        const e = api.B.raven(), m = e.raven, o = api.ravenBuild('steel'); api.playRoot.remove(o.grp); let t0 = 0;
        return { obj: o.grp, anim: t => { const c = t % 6; m.mouth = c > 3 && c < 4.6 ? 1 : 0; api.ravenPose(o, m, Math.min(6, Math.max(0, t - t0) * 60), 0); t0 = t; o.body.rotation.z = Math.sin(t * 0.5) * 0.1; o.flames.forEach((f, i) => f.scale.set(1, 1, 1 + 0.15 * Math.sin(t * 40 + i * 2))); } };
      } },
    { key: 'skyfort', group: 'BOSSES', name: 'BLACK FORTRESS', note: 'Level 6\'s boss, twice the size of the prototype it was built after. A great caught orb on its back feeds four engines, each with an orb of its own: shot out, an engine goes dark and the ship leans to that side. The violet core burns between the halves of its beak, which open as it charges the fire laser. Two lances can unfold under its wing tips. Beaten, it breaks in two.',
      make: () => {
        const e = api.B.sky(), F = e.sky, o = api.sky(e); api.playRoot.remove(o.grp); let k = 0;
        return { obj: o.grp, anim: t => { const c = t % 12; e.bp.forEach((p, i) => { if (p.k === 'main' || p.k === 'aa') p.a = Math.PI / 2 + Math.sin(t * 0.4 + i) * 1.3; if (p.k === 'lance') p.off = c < 7 || c > 11; }); F.charge = c > 2 && c < 4 ? (c - 2) / 2 : 0; F.fire = c >= 4 && c < 5; F.lance = c > 9 && c < 10.6 ? 'charge' : ''; F.bay = c > 5.4 && c < 6.6 ? 1 : 0; o.gf = -1; api.skyFrame(o, e); o.grp.position.set(0, 4, 0); o.engines.forEach(q => { q.prop.rotation.z = t * 24; }); } };
      } },
    { key: 'moth', group: 'BOSSES', name: 'THE MOTH', note: 'The Ravens\' second prototype: a bomber built like a death\'s-head moth. It flies in the Daily Sortie and in the Campaign\'s second loop. The gold-ringed eyespots on its forewings open, glow and spray dust that chokes your laser; four engines hang under the wings; its trunk is a gun.',
      make: () => {
        const e = api.B.moth(), m = e.raven, o = api.mothBuild(); api.playRoot.remove(o.grp); let t0 = 0;
        return { obj: o.grp, anim: t => { const c = t % 8; m.dust = c < 4 ? 0 : c < 5 ? c - 4 : c < 6.2 ? 2 : 0; api.mothPose(o, m, Math.min(6, Math.max(0, t - t0) * 60), 1, 0); t0 = t; o.body.rotation.z = Math.sin(t * 0.6) * 0.12; o.flames.forEach((f, i) => f.scale.set(1, 1, 1 + 0.15 * Math.sin(t * 40 + i * 2))); } };
      } },
    ...[['SHADOW WING', 'Level 1. The mini boss in the middle of every level: a flying wing with narrow red eyes. Bare grey, two cannon with a gunner behind each, a nose gun, and on its back a turret with eight barrels for its rings of shots.'], ['SHADOW WING: DUST', 'Level 2. Painted for the desert: sand filters on its engines, booms on its wing tips, four more guns along its front edge.'],
      ['SHADOW WING: NIGHT', 'Level 3. A bat: raised wings, glowing exhausts, a red and a green light on its tips.'], ['SHADOW WING: IRON', 'Level 4. Splinter camouflage, a third engine, extra armour, and a heavy gun in the turret on its back that follows you.'],
      ['SHADOW WING: FROST', 'Level 5. White, on long skis with ice along their edges. The heavy gun, and two guns in the skis that close you in.'], ['SHADOW WING: EMBER', 'Level 6. Burnt black by the war, still smouldering through its holes, with a big gun nacelle under either wing.']].map(([name, note], v) => ({ key: 'wing' + v, group: 'MINI BOSSES', name, note,
      make: () => { const e = api.B.wing(v), m = e.wing, V = api.B.WING_V[v], o = api.swingBuild(v); api.playRoot.remove(o.grp); let t0 = 0; const COL = { burst: '#ffd24a', fan: '#ff6aa8', ring: '#5ad8ff', curtain: '#ff9a4a', spiral: '#b48aff', triple: '#ff5050', lanes: '#c8ff4a', twin: '#5ad8ff' }, own = n => { const z = V.muz; return (n === 'burst' ? z.burst : n === 'fan' ? [z.nose] : n === 'curtain' ? z.ports : n === 'triple' ? [z.heavy] : n === 'lanes' ? z.lanes : [z.center]).map(String); };
        return { obj: o.grp, anim: t => { const c = t % 3; m.name = V.seq[Math.floor(t / 3) % V.seq.length]; m.col = COL[m.name]; m.tell = c > 1 && c < 1.8 ? (c - 1) / 0.8 : 0; m.fire = c >= 1.8 && c < 2.6; m.at = m.tell ? own(m.name) : []; m.kicks = m.fire ? own(m.name).map(a => [a, ((c - 1.8) * 60) % 24]) : []; m.aim = Math.PI / 2 + Math.sin(t * 0.7) * 0.5; api.swingPose(o, m, Math.min(6, Math.max(0, t - t0) * 60), 0); t0 = t; o.body.rotation.z = Math.sin(t * 0.6) * 0.08; o.flames.forEach((f, i) => f.scale.set(1, 1, 1 + 0.15 * Math.sin(t * 40 + i * 2))); } }; } })),
  ];

  /* ---------- the list */
  const list = $('.list'); let lastG = '';
  /* what has a simpler model beside the detailed one (models-simple.js): either, or both side by side, the detailed one on the left */
  const TWO = ['TANKS', 'ROAD VEHICLES', 'BOATS', 'GROUND DEFENCES'], asked = ['simple', 'detailed'].includes(qs.get('models')) ? qs.get('models') : null; let which = asked || 'both';
  const make = it => {
    if (!TWO.includes(it.group)) return it.make(); const own = api.models, as = m => { api.models = m; try { return it.make(); } finally { api.models = own; } }; if (which !== 'both') return as(which); /* (the game's own choice stays as it was) */
    const two = ['detailed', 'simple'].map(as), w = two.map(m => new THREE.Box3().setFromObject(m.obj).getSize(new THREE.Vector3()).x), g = new THREE.Group();
    two.forEach((m, i) => { const at = new THREE.Group(); at.add(m.obj); at.position.x = (i ? 1 : -1) * (Math.max(...w) / 2 + 3); g.add(at); }); return Object.assign({}, two[0], { obj: g, anim: (t, f) => two.forEach(m => m.anim && m.anim(t, f)) });
  };
  const modelsBtn = $('[data-models]'); modelsBtn.textContent = which.toUpperCase();
  modelsBtn.onclick = () => { which = { both: 'detailed', detailed: 'simple', simple: 'both' }[which]; modelsBtn.textContent = which.toUpperCase(); show(cur); };
  ITEMS.forEach((it, i) => {
    if (it.group !== lastG) { const h = document.createElement('h2'); h.textContent = it.group; list.appendChild(h); lastG = it.group; }
    const b = document.createElement('button'); b.type = 'button'; b.className = 'it'; b.textContent = it.name; b.onclick = () => show(i); it.btn = b; list.appendChild(b);
  });

  /* ---------- the view: an orbit round the model, by hand */
  const orb = { th: 0.7, ph: 1.05, d: 100, d0: 100, ty: 0 };
  let cur = -1, M = null, t = 0, f = 0;
  function show(i) {
    i = (i + ITEMS.length) % ITEMS.length; const it = ITEMS[i];
    if (M) { root.remove(M.obj); }
    if (!it.built || (TWO.includes(it.group) && it.as !== which)) { it.as = which; try { it.built = make(it); } catch (e) { console.warn('showroom: ' + it.key, e); it.built = null; } }
    cur = i; M = it.built;
    for (const q of ITEMS) q.btn.classList.toggle('on', q === it);
    modelsBtn.hidden = !TWO.includes(it.group); it.btn.scrollIntoView({ block: 'nearest' });
    $('.card b').textContent = it.name; $('.card p').textContent = M ? it.note : 'Not available in this build of the game.';
    if (!M) return;
    root.add(M.obj); root.rotation.y = 0; M.obj.position.set(0, 0, 0); root.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(M.obj), sz = box.getSize(new THREE.Vector3()), r = Math.max(4, Math.hypot(sz.x, sz.z) / 2);
    /* centred on the table; resting on it, flying a little above it, or floating */
    const cx = (box.min.x + box.max.x) / 2, cz = (box.min.z + box.max.z) / 2;
    const y = it.sea ? 0 : M.lift ? r * M.lift - box.min.y : M.base !== undefined ? M.base : -box.min.y;
    M.obj.position.set(-cx, y, -cz);
    M.r = r; M.h = sz.y;
    plinth.visible = ringM.visible = !it.sea; deep.visible = !!it.sea; if (api.water) api.water.visible = !!it.sea;
    plinth.scale.set(r * 1.25, Math.max(1, r * 0.08), r * 1.25); plinth.position.y = -plinth.scale.y / 2; ringM.scale.set(r * 1.25, 1, r * 1.25); ringM.position.y = 0.02;
    orb.d = orb.d0 = r / Math.tan(camera.fov * Math.PI / 360) * (it.sea ? 0.85 : 1.5); orb.ty = it.sea ? 4 : y + sz.y * 0.3;
    orb.th = it.sea ? 0.9 : 0.7; orb.ph = it.sea ? 0.95 : 1.05;
    camera.near = Math.max(0.5, orb.d * 0.02); camera.far = orb.d * 20; camera.updateProjectionMatrix();
    scene.fog = new THREE.Fog(scene.background, orb.d * 4, orb.d * 12);
    const sc = sun.shadow.camera, R = r * 1.4; Object.assign(sc, { left: -R, right: R, top: R, bottom: -R, near: r * 0.5, far: r * 12 }); sc.updateProjectionMatrix();
    sun.shadow.bias = -0.0004; sun.shadow.normalBias = Math.max(0.05, r * 0.004);
    if (qs.get('item') !== it.key) history.replaceState(null, '', location.pathname + '?showroom&item=' + it.key + (look.night ? '&night=1' : '') + (which === 'both' ? '' : '&models=' + which));
  }
  function setNight(n) {
    look.night = n; api.setLook(n); if (api.water) api.water.visible = !!(ITEMS[cur] && ITEMS[cur].sea);
    plinthMat.color.set(n ? 0x16141c : 0x2a2630);
    if (cur >= 0) scene.fog = new THREE.Fog(scene.background, orb.d * 4, orb.d * 12);
    $('[data-k="night"]').classList.toggle('on', n);
  }

  /* ---------- input */
  const ptr = new Map(); let pinch0 = 0;
  const cvs = renderer.domElement; cvs.style.touchAction = 'none';
  cvs.addEventListener('pointerdown', e => { cvs.setPointerCapture(e.pointerId); ptr.set(e.pointerId, { x: e.clientX, y: e.clientY }); if (ptr.size === 2) { const [a, b] = [...ptr.values()]; pinch0 = Math.hypot(a.x - b.x, a.y - b.y); } });
  cvs.addEventListener('pointermove', e => {
    const p = ptr.get(e.pointerId); if (!p) return;
    if (ptr.size === 1) { orb.th -= (e.clientX - p.x) * 0.008; orb.ph = Math.min(1.5, Math.max(0.15, orb.ph - (e.clientY - p.y) * 0.006)); }
    p.x = e.clientX; p.y = e.clientY;
    if (ptr.size === 2) { const [a, b] = [...ptr.values()], d = Math.hypot(a.x - b.x, a.y - b.y); if (pinch0) zoom(pinch0 / d); pinch0 = d; }
  });
  const up = e => { ptr.delete(e.pointerId); pinch0 = 0; };
  cvs.addEventListener('pointerup', up); cvs.addEventListener('pointercancel', up);
  cvs.addEventListener('wheel', e => { e.preventDefault(); zoom(Math.exp(e.deltaY * 0.001)); }, { passive: false });
  function zoom(k) { orb.d = Math.min(orb.d0 * 3, Math.max(orb.d0 * 0.3, orb.d * k)); }
  const tools = { spin: () => { look.spin = !look.spin; }, night: () => setNight(!look.night), bloom: () => { look.bloom = !look.bloom; } };
  ui.querySelectorAll('.tools button[data-k]').forEach(b => { b.onclick = () => { tools[b.dataset.k](); b.classList.toggle('on', look[b.dataset.k]); }; });
  $('.prev').onclick = () => show(cur - 1); $('.next').onclick = () => show(cur + 1);
  addEventListener('keydown', e => {
    if (e.key === 'ArrowRight' || e.key === 'ArrowDown') { show(cur + 1); e.preventDefault(); }
    else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') { show(cur - 1); e.preventDefault(); }
    else if (e.key === ' ') { tools.spin(); $('[data-k="spin"]').classList.toggle('on', look.spin); e.preventDefault(); }
    else if (e.key === 'n' || e.key === 'N') setNight(!look.night);
  });

  /* ---------- the frame loop */
  let last = performance.now(), fpsN = 0, fpsT = 0, viewK = '';
  function frame(now) {
    requestAnimationFrame(frame);
    const dt = Math.min(0.1, (now - last) / 1000); last = now; t += dt; f++;
    fpsN++; fpsT += dt; if (fpsT > 0.5) { $('.fps').textContent = Math.round(fpsN / fpsT) + ' FPS · ' + renderer.info.render.calls + ' DRAWS'; fpsN = 0; fpsT = 0; }
    if (!M) return;
    if (look.spin && !ptr.size) root.rotation.y += dt * 0.35;
    if (M.anim) M.anim(t, f);
    const sp = Math.sin(orb.ph);
    camera.position.set(Math.sin(orb.th) * sp * orb.d, orb.ty + Math.cos(orb.ph) * orb.d, Math.cos(orb.th) * sp * orb.d);
    camera.lookAt(0, orb.ty, 0);
    /* (the model in the middle of the free space: right of the list on a wide screen, and a little up, clear of the caption) */
    const cw = cvs.clientWidth, ch = cvs.clientHeight, lw = innerWidth > 700 ? list.offsetWidth + 10 : 0, vk = cw + 'x' + ch + 'x' + lw;
    if (vk !== viewK) { viewK = vk; camera.setViewOffset(cw, ch, -lw / 2, Math.round(ch * 0.07), cw, ch); }
    const r = M.r; sun.target.position.set(0, 0, 0); sun.position.set(-r * 2.6, r * 4.2, -r * 2.2); sun.castShadow = true;
    fill.position.copy(camera.position); fill.position.y += M.r; fill.intensity = look.night ? 1.6 : 0.35;
    renderer.info.reset();
    bloom.strength = look.night ? 0.7 : 0.35;
    if (look.bloom) composer.render(); else renderer.render(scene, camera);
  }

  /* ---------- start: the game up, then level 1 (the carrier at its start, the boss's art), then the first model */
  loadText.textContent = 'STARTING THE GAME';
  const wait = setInterval(() => {
    const B = api.B; if (!B) return; clearInterval(wait);
    loadText.textContent = 'BUILDING THE MODELS';
    setTimeout(() => {
      B.start(1); setNight(look.night);
      /* (the game finishes setting up the level's art a moment after its start: build nothing before it has) */
      setTimeout(() => {
        const k = ITEMS.findIndex(it => it.key === qs.get('item'));
        show(k < 0 ? 0 : k);
        loadEl.style.display = 'none';
        window.__fv3room.ready = true;
        requestAnimationFrame(frame);
      }, 400);
    }, 30);
  }, 50);
  window.__fv3room = { ready: false, ITEMS, show, get cur() { return cur; }, get model() { return M; }, get which() { return which; }, modelsBtn, look, orb, renderer, camera, setNight };
}
