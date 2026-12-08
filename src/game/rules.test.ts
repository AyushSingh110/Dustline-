import test from 'node:test';
import assert from 'node:assert/strict';
import {
  BUILDINGS,
  GRENADE_BLAST_RADIUS,
  GRENADE_MAX_DAMAGE,
  MAP_LIST,
  MAP_WALLS,
  TACTICAL_KIT_LIST,
  WEAPONS,
} from './config';
import {
  angleToCompassHeading,
  applyArmoredBulletDamage,
  computeBountyTier,
  computeGrenadeDamage,
  computeWeaponSpread,
  findBuildingContaining,
  formatOperatorName,
  getBountyLabel,
  hasLineOfSight,
  isLineBlockedBySmoke,
  isOutsideSafeZone,
  resolveCircleWalls,
  sanitizeCallsign,
  sanitizeClanTag,
  sanitizeEmblemId,
  sanitizeKitId,
  sanitizeMapId,
  sanitizeNameColor,
  sanitizeProfile,
  sanitizeRoomCode,
  sanitizeSkinId,
} from './rules';

test('sanitizers strip unsafe characters and enforce allowlists on callsigns, squad tags, kits, profiles, and room codes', () => {
  assert.equal(sanitizeCallsign('<script>Sable</script>'), 'scriptSablescrip');
  assert.equal(sanitizeCallsign('   '), 'Drifter');
  assert.equal(sanitizeClanTag('v@e#x99'), 'VEX9');
  assert.equal(sanitizeRoomCode('ab-92!z'), 'AB92Z');
  assert.equal(sanitizeMapId('frostbite'), 'frostbite');
  assert.equal(sanitizeMapId('unknown-map'), 'dustline');
  assert.equal(sanitizeSkinId('arctic'), 'arctic');
  assert.equal(sanitizeSkinId('invalid'), 'ranger');
  assert.equal(sanitizeKitId('smoke'), 'smoke');
  assert.equal(sanitizeKitId('invalid-kit'), 'recon');
  assert.equal(sanitizeNameColor('cyan'), 'cyan');
  assert.equal(sanitizeNameColor('neonpink'), 'amber');
  assert.equal(sanitizeEmblemId('wing'), 'wing');
  assert.equal(sanitizeEmblemId('bad'), 'crosshair');

  const profile = sanitizeProfile({
    callsign: 'Kestrel',
    clanTag: 'arc',
    skin: 'arctic',
    kit: 'aegis',
    nameColor: 'cyan',
    emblem: 'wing',
    mapId: 'verdant',
  });
  assert.equal(profile.kit, 'aegis');
  assert.equal(formatOperatorName(profile.callsign, profile.clanTag), '[ARC] Kestrel');
  assert.equal(formatOperatorName('Drifter', ''), 'Drifter');
});

test('all 4 original battlegrounds and arsenal define complete unique geometry and original names', () => {
  assert.equal(MAP_LIST.length, 4);
  const ids = new Set(MAP_LIST.map((m) => m.id));
  assert.equal(ids.size, 4);
  assert.deepEqual(
    MAP_LIST.map((m) => m.name),
    ['Ironsteppe', 'Redmesa', 'Borealis', 'Kestrel Cay'],
  );

  assert.equal(WEAPONS.p1911.name, 'Kestrel-45');
  assert.equal(WEAPONS.m416.name, 'VX-4 Carbine');
  assert.equal(WEAPONS.akm.name, 'Korsak-76');
  assert.equal(WEAPONS.s12k.name, 'Breacher-12');
  assert.equal(WEAPONS.kar98k.name, 'Longbow-M9');
  assert.equal(TACTICAL_KIT_LIST.length, 4);

  for (const map of MAP_LIST) {
    assert.ok(map.buildings.length >= 6, `${map.id} must have >= 6 buildings`);
    assert.ok(map.walls.length > map.buildings.length * 4, `${map.id} must have building walls and cover`);
    assert.ok(map.bushes.length >= 10, `${map.id} must have tactical foliage`);
    assert.ok(map.pois.length >= 5, `${map.id} must have named POIs`);
    assert.ok(map.previewImage.startsWith('/src/assets/images/'), `${map.id} must reference generated image`);
  }
});

test('armor mitigation reduces damage by tier and degrades durability cleanly', () => {
  const unarmored = applyArmoredBulletDamage({
    rawDamage: 40,
    helmetLevel: 0,
    helmetDurability: 0,
    vestLevel: 0,
    vestDurability: 0,
    isHeadshot: false,
  });
  assert.equal(unarmored.hpDamage, 40);
  assert.equal(unarmored.armored, false);

  const lv3Vest = applyArmoredBulletDamage({
    rawDamage: 40,
    helmetLevel: 0,
    helmetDurability: 0,
    vestLevel: 3,
    vestDurability: 220,
    isHeadshot: false,
  });
  assert.equal(lv3Vest.hpDamage, 20);
  assert.equal(lv3Vest.armored, true);
  assert.ok(lv3Vest.vestDurability < 220);

  const breakHelmet = applyArmoredBulletDamage({
    rawDamage: 80,
    helmetLevel: 1,
    helmetDurability: 10,
    vestLevel: 0,
    vestDurability: 0,
    isHeadshot: true,
  });
  assert.equal(breakHelmet.helmetDurability, 0);
  assert.equal(breakHelmet.helmetLevel, 0);
});

test('weapon spread tightens when crouching or aiming down sights and widens while moving', () => {
  const hipStand = computeWeaponSpread('kar98k', 'stand', false, false);
  const adsStand = computeWeaponSpread('kar98k', 'stand', true, false);
  const adsCrouch = computeWeaponSpread('kar98k', 'crouch', true, false);
  const movingHip = computeWeaponSpread('m416', 'stand', false, true);
  const stillHip = computeWeaponSpread('m416', 'stand', false, false);

  assert.ok(adsStand < hipStand);
  assert.ok(adsCrouch < adsStand);
  assert.ok(movingHip > stillHip);
});

test('building interior detection, wall collisions, and tactical smoke LOS blocking work accurately', () => {
  const hangar = BUILDINGS[0];
  const inside = findBuildingContaining(hangar.x + 80, hangar.y + 80, BUILDINGS);
  assert.equal(inside?.id, hangar.id);
  assert.equal(findBuildingContaining(100, 100, BUILDINGS), null);

  const wall = MAP_WALLS[0];
  const pushed = resolveCircleWalls(wall.x + 10, wall.y + 8, 17, MAP_WALLS);
  assert.equal(pushed.collided, true);

  const blocked = hasLineOfSight(
    wall.x + wall.w / 2,
    wall.y - 30,
    wall.x + wall.w / 2,
    wall.y + wall.h + 30,
    MAP_WALLS,
  );
  assert.equal(blocked, false);

  const smokes = [{ x: 500, y: 500, radius: 140 }];
  assert.equal(isLineBlockedBySmoke(200, 500, 800, 500, smokes), true);
  assert.equal(isLineBlockedBySmoke(200, 200, 800, 200, smokes), false);
});

test('Stormfront detection, grenade falloff, bounty tiers, and compass heading match rules', () => {
  const zone = {
    phase: 1,
    totalPhases: 5,
    currentX: 1500,
    currentY: 1500,
    currentRadius: 800,
    nextX: 1500,
    nextY: 1500,
    nextRadius: 500,
    shrinking: false,
    phaseTimer: 15,
    damagePerSec: 4,
  };
  assert.equal(isOutsideSafeZone(1500, 1500, zone), false);
  assert.equal(isOutsideSafeZone(2400, 1500, zone), true);

  const centerBlast = computeGrenadeDamage(0, GRENADE_BLAST_RADIUS, GRENADE_MAX_DAMAGE);
  const midBlast = computeGrenadeDamage(GRENADE_BLAST_RADIUS * 0.5, GRENADE_BLAST_RADIUS, GRENADE_MAX_DAMAGE);
  const edgeMiss = computeGrenadeDamage(GRENADE_BLAST_RADIUS + 5, GRENADE_BLAST_RADIUS, GRENADE_MAX_DAMAGE);
  assert.equal(centerBlast, GRENADE_MAX_DAMAGE);
  assert.ok(midBlast > 0 && midBlast < centerBlast);
  assert.equal(edgeMiss, 0);

  assert.equal(computeBountyTier(0), 0);
  assert.equal(computeBountyTier(1), 1);
  assert.equal(computeBountyTier(2), 2);
  assert.equal(computeBountyTier(4), 3);
  assert.equal(getBountyLabel(1, true), 'APEX HVT');
  assert.equal(getBountyLabel(2, false), 'BOUNTY');
  assert.equal(getBountyLabel(0, false), '');

  assert.equal(angleToCompassHeading(-Math.PI / 2), 0);
  assert.equal(angleToCompassHeading(0), 90);
  assert.equal(angleToCompassHeading(Math.PI / 2), 180);
});
