import test from 'node:test';
import assert from 'node:assert/strict';
import { SUPPLY_POD_DROP_TIME, SUPPLY_POD_FIRST_DELAY, TACTICAL_KITS } from './config';
import { BattleRoyaleRoom } from './serverSim';
import type { ServerMessage } from './types';

test('two human players join a BattleRoyaleRoom on a chosen map and sync custom profiles, Field Kits, & combat', () => {
  const room = new BattleRoyaleRoom('TEST', false, 'frostbite');
  const p1Msgs: ServerMessage[] = [];
  const p2Msgs: ServerMessage[] = [];

  room.addHumanPlayer(
    'human-1',
    {
      name: 'Sable',
      clanTag: 'VEX',
      skin: 'arctic',
      kit: 'smoke',
      nameColor: 'cyan',
      emblem: 'wing',
    },
    (m) => p1Msgs.push(m),
  );
  room.addHumanPlayer(
    'human-2',
    {
      name: 'Kestrel',
      clanTag: 'ARC',
      skin: 'ghost',
      kit: 'aegis',
      nameColor: 'emerald',
      emblem: 'skull',
    },
    (m) => p2Msgs.push(m),
  );

  assert.equal(room.mapId, 'frostbite');
  assert.equal(room.getHumanCount(), 2);
  assert.equal(room.getAliveCount(), 16);

  const joinedP2 = p2Msgs.find((m) => m.type === 'joined');
  assert.ok(joinedP2 && joinedP2.type === 'joined');
  assert.equal(joinedP2.mapId, 'frostbite');

  room.handleInput('human-1', {
    moveX: 1,
    moveY: 0,
    aimAngle: 0,
    firing: true,
    sprinting: false,
    crouching: false,
    ads: false,
  });

  // Trigger Smoke Screen for human-1 and Field Aegis for human-2
  room.handleUseKit('human-1');
  room.handleUseKit('human-2');

  room.step(0.05);
  room.step(0.05);

  const lastStateForP2 = [...p2Msgs].reverse().find((m) => m.type === 'state');
  assert.ok(lastStateForP2 && lastStateForP2.type === 'state');
  assert.equal(lastStateForP2.mapId, 'frostbite');
  assert.equal(lastStateForP2.humanPlayers, 2);

  const p1InView = lastStateForP2.players.find((p) => p.id === 'human-1');
  const p2InView = lastStateForP2.players.find((p) => p.id === 'human-2');
  assert.ok(p1InView, 'Player 2 must see Player 1 in room state');
  assert.ok(p2InView, 'Player 2 must see self in room state');
  assert.equal(p1InView.name, 'Sable');
  assert.equal(p1InView.clanTag, 'VEX');
  assert.equal(p1InView.skin, 'arctic');
  assert.equal(p1InView.kit, 'smoke');
  assert.ok(p1InView.kitCooldown > TACTICAL_KITS.smoke.cooldownSec - 1);
  assert.ok(lastStateForP2.smokes.length >= 1, 'Smoke Screen kit must spawn a synced volumetric smoke cloud');

  assert.equal(p2InView.kit, 'aegis');
  assert.ok(p2InView.kitActiveTimer > 0, 'Field Aegis must activate overdrive timer');
  assert.ok(p2InView.boost >= 20, 'Field Aegis must grant adrenaline boost');
  assert.ok(p2InView.vestLevel >= 1, 'Field Aegis must repair or deploy tactical vest');

  // Cooldown guard prevents double-triggering
  const smokeCountBefore = lastStateForP2.smokes.length;
  room.handleUseKit('human-1');
  room.step(0.05);
  const afterCooldownRetry = [...p2Msgs].reverse().find((m) => m.type === 'state');
  assert.ok(afterCooldownRetry && afterCooldownRetry.type === 'state');
  assert.equal(afterCooldownRetry.smokes.length, smokeCountBefore);

  const kitEvent = p2Msgs.find(
    (m) => m.type === 'event' && m.event.kind === 'kit' && m.event.ownerId === 'human-1',
  );
  assert.ok(kitEvent, 'Player 2 must receive Player 1 Field Kit broadcast event');

  const shotEventForP2 = p2Msgs.find(
    (m) => m.type === 'event' && m.event.kind === 'shot' && m.event.ownerId === 'human-1',
  );
  assert.ok(shotEventForP2, 'Player 2 must receive Player 1 shot broadcast event');

  room.handleThrowGrenade('human-2', p2InView.x + 150, p2InView.y);
  room.step(0.05);
  const postThrow = [...p2Msgs].reverse().find((m) => m.type === 'state');
  assert.ok(postThrow && postThrow.type === 'state');
  assert.equal(postThrow.inventory.grenades, 0);
  assert.ok(postThrow.grenades.length >= 1);

  room.removeHumanPlayer('human-1');
  assert.equal(room.getHumanCount(), 1);
});

test('Orbital Supply Pod spawns on schedule and transitions from incoming to landed', () => {
  const room = new BattleRoyaleRoom('POD1', false, 'dustline');
  const msgs: ServerMessage[] = [];
  room.addHumanPlayer(
    'solo-1',
    {
      name: 'Drifter',
      clanTag: '',
      skin: 'ranger',
      kit: 'recon',
      nameColor: 'amber',
      emblem: 'crosshair',
    },
    (m) => msgs.push(m),
  );

  // Step past first supply pod spawn delay
  const spawnSteps = Math.ceil((SUPPLY_POD_FIRST_DELAY + 0.5) / 0.1);
  for (let i = 0; i < spawnSteps; i++) {
    room.step(0.1);
  }

  const incomingEvent = msgs.find(
    (m) => m.type === 'event' && m.event.kind === 'supplyPod' && m.event.status === 'incoming',
  );
  assert.ok(incomingEvent, 'Supply pod must announce incoming drop');

  // Step past drop countdown to land
  const landSteps = Math.ceil((SUPPLY_POD_DROP_TIME + 0.5) / 0.1);
  for (let i = 0; i < landSteps; i++) {
    room.step(0.1);
  }

  const landedEvent = msgs.find(
    (m) => m.type === 'event' && m.event.kind === 'supplyPod' && m.event.status === 'landed',
  );
  assert.ok(landedEvent, 'Supply pod must transition to landed state');

  const latestState = [...msgs].reverse().find((m) => m.type === 'state');
  assert.ok(latestState && latestState.type === 'state');
  assert.ok(
    latestState.supplyPods.some((p) => p.status === 'landed' || p.status === 'opened'),
    'Synced state must include landed Orbital Supply Pod',
  );
});
