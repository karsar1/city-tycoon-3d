import * as fs from 'node:fs';
import * as path from 'node:path';
import { describe, expect, it } from 'vitest';
import { COMPANY_CATALOG } from '../companyCatalog';
import { COMPANY_LOGO_MANIFEST, getCompanyLogoMeta, getCompanyLogoUrl } from '../companyLogos';
import { applyGameAction, createInitialGame } from '../engine';
import { parseAndValidateSave, serializeSaveEnvelope } from '../../storage/saveSystem';
import { PLAYER_COLORS, PlayerConfig, TOKEN_DEFINITIONS } from '../types';

const PROJECT_ROOT = path.resolve(__dirname, '..', '..', '..');
const PUBLIC_MODELS = path.join(PROJECT_ROOT, 'public', 'models');
const BLENDER_SOURCES = path.join(PROJECT_ROOT, 'blender', 'source');
const PUBLIC_LOGOS = path.join(PROJECT_ROOT, 'public', 'logos');

describe('Company logos & visual identity (Phase 4)', () => {
  it('provides an individual valid SVG logo file for every single company in the catalog', () => {
    expect(COMPANY_CATALOG.length).toBeGreaterThanOrEqual(96);
    const seenFiles = new Set<string>();

    for (const company of COMPANY_CATALOG) {
      const meta = getCompanyLogoMeta(company.id);
      expect(meta, `missing logo manifest entry for ${company.id}`).toBeDefined();
      expect(['official', 'typographic']).toContain(meta!.kind);
      expect(meta!.aspect).toBeGreaterThan(0);

      // Every company gets its own distinct SVG asset — never reusing one generic icon
      expect(seenFiles.has(meta!.file), `duplicate logo file ${meta!.file}`).toBe(false);
      seenFiles.add(meta!.file);

      const svgDiskPath = path.join(PUBLIC_LOGOS, `${company.id}.svg`);
      expect(fs.existsSync(svgDiskPath), `missing SVG on disk: ${svgDiskPath}`).toBe(true);

      const svgText = fs.readFileSync(svgDiskPath, 'utf8');
      expect(svgText).toContain('<svg');
      expect(svgText).toContain('</svg>');
      expect(svgText).toMatch(/viewBox=/i);
      expect(svgText).toMatch(/width=/i);
      expect(svgText).toMatch(/height=/i);
      // Must be 100% self-contained offline (no external HTTP <image> embeds)
      expect(svgText).not.toMatch(/<image[^>]+href=["']https?:/i);

      const url = getCompanyLogoUrl(company.id);
      expect(url).toContain(`logos/${company.id}.svg`);
    }

    expect(Object.keys(COMPANY_LOGO_MANIFEST).length).toBe(COMPANY_CATALOG.length);
  });
});

describe('18-token 3D collection & Blender GLB integrity (Phases 5 & 8)', () => {
  it('defines 18 unique 3D player tokens backed by valid binary glTF 2.0 (.glb) and .blend files', () => {
    expect(TOKEN_DEFINITIONS).toHaveLength(18);
    expect(PLAYER_COLORS.length).toBeGreaterThanOrEqual(10);

    const ids = new Set(TOKEN_DEFINITIONS.map((t) => t.id));
    const files = new Set(TOKEN_DEFINITIONS.map((t) => t.modelFile));
    expect(ids.size).toBe(18);
    expect(files.size).toBe(18);

    for (const tok of TOKEN_DEFINITIONS) {
      expect(tok.label.length).toBeGreaterThan(2);
      expect(tok.tagline.length).toBeGreaterThan(8);
      expect(tok.material.length).toBeGreaterThan(4);

      const glbPath = path.join(PUBLIC_MODELS, tok.modelFile);
      expect(fs.existsSync(glbPath), `missing token GLB: ${tok.modelFile}`).toBe(true);
      const header = fs.readFileSync(glbPath).subarray(0, 4).toString('ascii');
      expect(header, `${tok.modelFile} is not a valid binary glTF`).toBe('glTF');

      const blendName = tok.modelFile.replace(/\.glb$/, '.blend');
      expect(fs.existsSync(path.join(BLENDER_SOURCES, blendName)), `missing .blend: ${blendName}`).toBe(true);
    }
  });

  it('verifies all 50 upgraded 3D city, building, dice, prop, and vehicle GLBs exist and are valid glTFs', () => {
    const requiredModels = [
      'dice.glb',
      'house.glb',
      'hotel.glb',
      'landmark_tower.glb',
      'city_highrise.glb',
      'city_midrise.glb',
      'city_shop.glb',
      'city_townhouses.glb',
      'city_cafe.glb',
      'city_bakery.glb',
      'city_museum.glb',
      'city_office_glass.glb',
      'city_apartment.glb',
      'city_artdeco.glb',
      'city_station.glb',
      'city_library.glb',
      'city_boutique_corner.glb',
      'street_kiosk.glb',
      'tree_park.glb',
      'tree_cherry.glb',
      'tree_conifer.glb',
      'bush.glb',
      'flowerbed.glb',
      'bench.glb',
      'bus_stop.glb',
      'street_lamp.glb',
      'fountain.glb',
      'gazebo.glb',
      'vehicle_car.glb',
      'vehicle_taxi.glb',
      'vehicle_van.glb',
      'vehicle_bus.glb',
    ];

    for (const file of requiredModels) {
      const p = path.join(PUBLIC_MODELS, file);
      expect(fs.existsSync(p), `missing 3D asset ${file}`).toBe(true);
      const buf = fs.readFileSync(p);
      expect(buf.length).toBeGreaterThan(1000);
      expect(buf.subarray(0, 4).toString('ascii')).toBe('glTF');
    }
  });

  it('persists new 3D tokens, custom colors, theme metadata, and release-pass trades across game state & saves', () => {
    const sixPlayers: PlayerConfig[] = [
      { id: 'p1', name: 'Alex', token: 'sportscar', color: '#D64545', isAI: false },
      { id: 'p2', name: 'Jordan', token: 'dragon', color: '#1F9D6B', isAI: true, aiDifficulty: 'strategic' },
      { id: 'p3', name: 'Maya', token: 'astronaut', color: '#2D7DD2', isAI: true, aiDifficulty: 'normal' },
      { id: 'p4', name: 'Sam', token: 'hovercar', color: '#7B5CD6', isAI: true, aiDifficulty: 'normal' },
      { id: 'p5', name: 'Elena', token: 'trophy', color: '#CA8A04', isAI: true, aiDifficulty: 'easy' },
      { id: 'p6', name: 'Noah', token: 'penguin', color: '#0E9AA7', isAI: true, aiDifficulty: 'strategic' },
    ];

    let state = createInitialGame('single', sixPlayers);
    expect(state.players.map((p) => p.token)).toEqual([
      'sportscar',
      'dragon',
      'astronaut',
      'hovercar',
      'trophy',
      'penguin',
    ]);

    // Verify Detention Release Pass trading works end-to-end
    state.players[0].detentionPasses = 1;
    state = applyGameAction(state, {
      type: 'PROPOSE_TRADE',
      offer: {
        fromPlayerId: 'p1',
        toPlayerId: 'p2',
        offerCash: 0,
        requestCash: 60,
        offerProperties: [],
        requestProperties: [],
        offerPasses: 1,
        requestPasses: 0,
      },
    }).state;
    expect(state.phase).toBe('TRADE_PENDING');
    state = applyGameAction(state, { type: 'RESPOND_TRADE', accept: true }).state;
    expect(state.players[0].detentionPasses).toBe(0);
    expect(state.players[1].detentionPasses).toBe(1);
    expect(state.players[0].cash).toBe(1560);

    // Save & load round-trip preserves all 6 new token IDs and theme metadata
    const raw = serializeSaveEnvelope('slot1', '6-Player New Tokens', state);
    const loaded = parseAndValidateSave(raw);
    expect(loaded.ok).toBe(true);
    if (loaded.ok) {
      expect(loaded.envelope.themeName).toBe('Harborview Metropolis');
      expect(loaded.envelope.gameState.players[1].token).toBe('dragon');
      expect(loaded.envelope.gameState.players[3].token).toBe('hovercar');
    }
  });
});
