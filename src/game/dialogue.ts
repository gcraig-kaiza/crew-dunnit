import { CHARACTER_DEFINITIONS, ZONES } from './config';
import { CharacterId, DialogueTopic, SimulationState } from './types';

export interface DialogueResponse {
  speakerId: CharacterId;
  speakerName: string;
  speakerRole: string;
  topic: DialogueTopic;
  lines: string[];
  sharedObservationId?: string;
}

function formatTimeAgo(currentSec: number, eventSec: number): string {
  const diff = Math.max(0, Math.round(currentSec - eventSec));
  if (diff < 15) return 'just a few seconds ago';
  if (diff < 60) return `about ${diff} seconds ago`;
  const mins = Math.round(diff / 60);
  return mins === 1 ? 'about a minute ago' : `about ${mins} minutes ago`;
}

export function generateNpcDialogue(
  state: SimulationState,
  targetId: CharacterId,
  topic: DialogueTopic,
  rng: () => number
): DialogueResponse {
  const npc = state.characters[targetId];
  const def = CHARACTER_DEFINITIONS[targetId];
  const isSaboteur = state.hidden.saboteurId === targetId;

  const pick = <T,>(arr: T[]): T => arr[Math.floor(rng() * arr.length)];

  if (topic === 'working_on') {
    if (isSaboteur) {
      const excuses = [
        `Just flat out on the tools, Baz. ${npc.lastActivityDescription || 'Checking the gear and keeping things moving.'}`,
        `Nothing out of the ordinary, mate. Just sorting out ${ZONES[npc.currentZone].name}.`,
        `Don't look at me, I've got the paperwork right here. Been flat chat all shift.`,
        `Mate, I just work here. Just doing my bit so we hit pour before knock-off.`,
      ];
      return {
        speakerId: targetId,
        speakerName: def.name,
        speakerRole: def.roleTitle,
        topic,
        lines: [pick(excuses)],
      };
    }

    const linesByNpc: Partial<Record<CharacterId, string[]>> = {
      smoko_steve: [
        `I've been at smoko, mate. Kettle was busted so it took twice as long.`,
        `Just finishing me pie before heading back to ${ZONES[npc.currentZone].name}.`,
      ],
      checklist_charlie: [
        `Cross-checking the ITP sign-offs! ${npc.lastActivityDescription || 'Every hold point needs three signatures.'}`,
        `Don't look at me, I've got the paperwork. Currently auditing ${ZONES[npc.currentZone].name}.`,
      ],
      deadline_dave: [
        `No time to yarn, Baz! ${npc.lastActivityDescription || 'We are burning daylight!'}` ,
        `Moving between jobs at ${ZONES[npc.currentZone].name}. Gotta beat the concrete truck!`,
      ],
      rookie_riley: [
        `Uh, ${npc.lastActivityDescription || 'trying to tie this reo without pinching me fingers'}, Bazza!`,
        `Still getting the hang of ${ZONES[npc.currentZone].name}. Tell me if I stuffed anything up.`,
      ],
      shortcut_scotty: [
        `She'll be right, Baz. ${npc.lastActivityDescription || 'Found a faster way to brace it up.'}`,
        `That's not how we did it on the last job, mate, but we're getting it done.`,
      ],
      methodical_mel: [
        `${npc.lastActivityDescription || 'Taking measurements and checking tolerances.'} Everything in ${ZONES[npc.currentZone].name} needs a proper eye.`,
      ],
      shifty_shane: [
        `Just... checking supplies around ${ZONES[npc.currentZone].name}. Why, someone say something?`,
        `Mate, I just work here. Keeping an eye on things.`,
      ],
    };

    const pool = linesByNpc[targetId] ?? [
      `${npc.lastActivityDescription || `Working around ${ZONES[npc.currentZone].name}`}.`,
    ];

    return {
      speakerId: targetId,
      speakerName: def.name,
      speakerRole: def.roleTitle,
      topic,
      lines: [pick(pool)],
    };
  }

  if (topic === 'where_been') {
    const history = npc.recentZoneHistory.slice(-3);
    if (isSaboteur) {
      // Saboteur gives a plausible but slightly evasive or incomplete alibi
      const safeZones = history
        .filter((h) => h.zoneId !== 'foundation_area' && h.zoneId !== 'rebar_area')
        .map((h) => ZONES[h.zoneId].name);
      const mentioned =
        safeZones.length > 0
          ? safeZones.join(' and ')
          : ZONES[def.traits.preferredZones[0]].name;
      return {
        speakerId: targetId,
        speakerName: def.name,
        speakerRole: def.roleTitle,
        topic,
        lines: [
          pick([
            `Mostly around ${mentioned}, Baz. Why do ya ask?`,
            `Wasn't me, mate. I've just been floating around ${mentioned}.`,
            `Up and down near ${mentioned} all morning, honest.`,
          ]),
        ],
      };
    }

    if (history.length === 0) {
      return {
        speakerId: targetId,
        speakerName: def.name,
        speakerRole: def.roleTitle,
        topic,
        lines: [`Haven't moved far from ${ZONES[npc.currentZone].name} yet, mate.`],
      };
    }

    const zoneList = Array.from(new Set(history.map((h) => ZONES[h.zoneId].name)));
    return {
      speakerId: targetId,
      speakerName: def.name,
      speakerRole: def.roleTitle,
      topic,
      lines: [
        `Let's see... I've been over at ${zoneList.join(', then ')}. Currently in ${ZONES[npc.currentZone].name}.`,
      ],
    };
  }

  if (topic === 'anything_dodgy') {
    if (isSaboteur) {
      return {
        speakerId: targetId,
        speakerName: def.name,
        speakerRole: def.roleTitle,
        topic,
        lines: [
          pick([
            `Wasn't me, mate. Everything looked sweet when I walked past.`,
            `Scotty reckons she's right. I'm not so sure, maybe check on him.`,
            `Haven't seen a single dodgy thing all shift, Baz. Quiet as.`,
          ]),
        ],
      };
    }

    const suspiciousObs = [...npc.observations]
      .reverse()
      .find((o) => o.isSuspicious || o.witnessedDefectId);

    if (suspiciousObs) {
      const subjName = CHARACTER_DEFINITIONS[suspiciousObs.subjectId].name;
      const when = formatTimeAgo(state.elapsedSeconds, suspiciousObs.timestamp);
      return {
        speakerId: targetId,
        speakerName: def.name,
        speakerRole: def.roleTitle,
        topic,
        lines: [
          `Actually, yeah! I spotted ${subjName} over in ${suspiciousObs.zoneName} ${when} — ${suspiciousObs.activity}. Looked pretty suss to me.`,
        ],
        sharedObservationId: suspiciousObs.id,
      };
    }

    const recentObs = npc.observations[npc.observations.length - 1];
    if (recentObs) {
      const subjName = CHARACTER_DEFINITIONS[recentObs.subjectId].name;
      const when = formatTimeAgo(state.elapsedSeconds, recentObs.timestamp);
      return {
        speakerId: targetId,
        speakerName: def.name,
        speakerRole: def.roleTitle,
        topic,
        lines: [
          `Nothing blatantly dodgy, Baz. Only saw ${subjName} near ${recentObs.zoneName} ${when}.`,
        ],
        sharedObservationId: recentObs.id,
      };
    }

    return {
      speakerId: targetId,
      speakerName: def.name,
      speakerRole: def.roleTitle,
      topic,
      lines: [
        pick([
          `Haven't clocked anything suss myself, mate. Been heads down.`,
          `Nothing to report, Baz. Keep your eyes peeled though.`,
          `No clue, mate. I've barely seen a soul.`,
        ]),
      ],
    };
  }

  // topic === 'seen_near_defect'
  if (isSaboteur) {
    return {
      speakerId: targetId,
      speakerName: def.name,
      speakerRole: def.roleTitle,
      topic,
      lines: [
        pick([
          `Defects? Mate, I wouldn't know. Maybe ask Riley, the kid's still learning.`,
          `Something's a bit suss over near the formwork, but I didn't see who was there.`,
          `Nah, nobody was near it when I wasn't looking... I mean, when I walked past!`,
        ]),
      ],
    };
  }

  const discoveredDefects = Object.values(state.defects).filter((d) => d.discovered);
  if (discoveredDefects.length === 0) {
    return {
      speakerId: targetId,
      speakerName: def.name,
      speakerRole: def.roleTitle,
      topic,
      lines: [`We haven't logged any defects yet, Baz. Everything's looking clean so far.`],
    };
  }

  // Look for any observation in the same zone as a discovered defect
  for (const defect of [...discoveredDefects].reverse()) {
    const matchObs = [...npc.observations]
      .reverse()
      .find(
        (o) =>
          o.zoneId === defect.zoneId &&
          Math.abs(o.timestamp - defect.createdAt) < 120
      );
    if (matchObs) {
      const subjName = CHARACTER_DEFINITIONS[matchObs.subjectId].name;
      const when = formatTimeAgo(state.elapsedSeconds, matchObs.timestamp);
      return {
        speakerId: targetId,
        speakerName: def.name,
        speakerRole: def.roleTitle,
        topic,
        lines: [
          `Now that you mention ${ZONES[defect.zoneId].name}, I saw ${subjName} hanging around there ${when} (${matchObs.activity}).`,
        ],
        sharedObservationId: matchObs.id,
      };
    }
  }

  return {
    speakerId: targetId,
    speakerName: def.name,
    speakerRole: def.roleTitle,
    topic,
    lines: [
      `Sorry Baz, I didn't see anyone near ${ZONES[discoveredDefects[0].zoneId].name} when that happened.`,
    ],
  };
}
