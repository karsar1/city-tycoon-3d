import { useMemo, useState } from 'react';
import {
  Check,
  Globe,
  Layers,
  Palette,
  Pencil,
  Plus,
  Save,
  Search,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import { LocalPlayerProfile } from '../storage/profileStore';
import { CustomBoardDraft } from '../state/useGameController';
import {
  CompanyIndustry,
  CompanyRegion,
  CompanyTier,
  TIER_CRITERIA,
  CATALOG_LEGAL_NOTICE,
  COMPANY_CATALOG,
  COMPANY_INDUSTRIES,
  COMPANY_REGIONS,
  COMPANY_TIERS,
  COMPANY_BY_ID,
  filterCatalogCompanies,
  toBrandBadge,
} from '../core/companyCatalog';
import {
  BoardThemeDefinition,
  CURATED_BOARD_THEMES,
  DISTRICT_SLOT_PLAN,
  autoFillStreetSelection,
  generateBoardSpaces,
  orderStreetCompaniesByTier,
  validateCustomBoardSelection,
} from '../core/boardGenerator';
import { DISTRICT_NAMES } from '../core/boardData';
import { BoardSpace, DistrictId } from '../core/types';
import { BrandBadgeCrest } from './CompanyBadge';

interface BoardThemesModalProps {
  activeTheme: BoardThemeDefinition;
  profile: LocalPlayerProfile;
  onApplyTheme: (theme: BoardThemeDefinition) => boolean;
  onSaveCustomBoard: (draft: CustomBoardDraft) => BoardThemeDefinition | null;
  onDeleteCustomBoard: (id: string) => void;
  onClose: () => void;
}

type TabId = 'themes' | 'catalog' | 'builder';

/** Board index (0..39) -> 1-based row/column inside an 11x11 ring grid. */
function ringCell(idx: number): [number, number] {
  if (idx === 0) return [11, 11];
  if (idx <= 10) return [11, 11 - idx];
  if (idx <= 20) return [11 - (idx - 10), 1];
  if (idx <= 30) return [1, 1 + (idx - 20)];
  return [1 + (idx - 30), 11];
}

function spaceColor(space: BoardSpace): string {
  if (space.type === 'property') return space.color ?? '#8B5E3C';
  switch (space.type) {
    case 'transit':
      return '#2B3A4A';
    case 'utility':
      return '#2D7DD2';
    case 'tax':
      return '#D64545';
    case 'pulse':
      return '#E68A1E';
    case 'civic':
      return '#4E8FD6';
    case 'start':
      return '#1F9D6B';
    case 'detention':
    case 'go_to_detention':
      return '#D64545';
    case 'plaza':
      return '#7BAE7F';
    default:
      return '#9AA4B2';
  }
}

/** Compact 40-space miniature board preview with the current district colors & company crests. */
function RingPreview({ spaces, label }: { spaces: BoardSpace[] | null; label: string }) {
  const byIndex = useMemo(() => {
    const map = new Map<number, BoardSpace>();
    if (spaces) for (const s of spaces) map.set(s.index, s);
    return map;
  }, [spaces]);

  return (
    <div className="ring-preview" role="img" aria-label={label}>
      {Array.from({ length: 40 }, (_, idx) => {
        const space = byIndex.get(idx);
        const [row, col] = ringCell(idx);
        return (
          <div
            key={idx}
            className="ring-cell"
            style={{ gridRow: row, gridColumn: col, background: space ? spaceColor(space) : '#E3DDD0' }}
            title={space ? `${idx}. ${space.name}${space.price ? ` — $${space.price}` : ''}` : ''}
          >
            {space?.brand ? (
              <BrandBadgeCrest badge={space.brand} size={15} className="ring-cell-logo" />
            ) : null}
          </div>
        );
      })}
      <div className="ring-center" style={{ gridRow: '2 / 11', gridColumn: '2 / 11' }}>
        <Globe size={18} />
        <span>{label}</span>
      </div>
    </div>
  );
}

function TierPill({ tier }: { tier: CompanyTier }) {
  return <span className={`tier-pill tier-${tier.toLowerCase()}`}>{tier}</span>;
}

export function BoardThemesModal({
  activeTheme,
  profile,
  onApplyTheme,
  onSaveCustomBoard,
  onDeleteCustomBoard,
  onClose,
}: BoardThemesModalProps) {
  const [tab, setTab] = useState<TabId>('themes');
  const [selectedThemeId, setSelectedThemeId] = useState(activeTheme.id);

  // Catalog filters
  const [region, setRegion] = useState<CompanyRegion | 'ALL'>('ALL');
  const [industry, setIndustry] = useState<CompanyIndustry | 'ALL'>('ALL');
  const [tier, setTier] = useState<CompanyTier | 'ALL'>('ALL');
  const [search, setSearch] = useState('');
  const [inspectId, setInspectId] = useState<string | null>(null);

  // Custom board builder state
  const [streetSel, setStreetSel] = useState<string[]>(() => [...activeTheme.streetCompanyIds]);
  const [transitSel, setTransitSel] = useState<string[]>(() => [...(activeTheme.transitCompanyIds ?? [])]);
  const [utilitySel, setUtilitySel] = useState<string[]>(() => [...(activeTheme.utilityCompanyIds ?? [])]);
  const [boardName, setBoardName] = useState(activeTheme.isCustom ? activeTheme.name : 'My Custom Board');
  const [editingId, setEditingId] = useState<string | undefined>(activeTheme.isCustom ? activeTheme.id : undefined);

  const allThemes = useMemo<BoardThemeDefinition[]>(
    () => [...CURATED_BOARD_THEMES, ...profile.savedCustomBoards],
    [profile.savedCustomBoards]
  );
  const selectedTheme = allThemes.find((t) => t.id === selectedThemeId) ?? allThemes[0];
  const previewSpaces = useMemo(() => {
    try {
      return generateBoardSpaces(selectedTheme);
    } catch {
      return null;
    }
  }, [selectedTheme]);

  const filtered = useMemo(
    () => filterCatalogCompanies({ region, industry, tier, search }),
    [region, industry, tier, search]
  );

  const inspected = inspectId ? COMPANY_BY_ID[inspectId] : null;

  const validation = useMemo(
    () => validateCustomBoardSelection(streetSel, transitSel, utilitySel),
    [streetSel, transitSel, utilitySel]
  );

  const districtSlots = useMemo(() => {
    const ordered = orderStreetCompaniesByTier(streetSel);
    let cursor = 0;
    return DISTRICT_SLOT_PLAN.map(({ district, indices }) => ({
      district,
      slots: indices.map(() => ordered[cursor++] ?? null),
    }));
  }, [streetSel]);

  const draftTheme = useMemo<BoardThemeDefinition>(
    () => ({
      id: editingId ?? 'custom-draft',
      name: boardName.trim() || 'Custom Board',
      subtitle: 'Custom company board',
      regionFocus: 'Custom',
      isClassic: false,
      isCustom: true,
      streetCompanyIds: streetSel,
      transitCompanyIds: transitSel.length > 0 ? transitSel : undefined,
      utilityCompanyIds: utilitySel.length > 0 ? utilitySel : undefined,
    }),
    [boardName, editingId, streetSel, transitSel, utilitySel]
  );

  const draftSpaces = useMemo(() => {
    if (!validation.valid) return null;
    try {
      return generateBoardSpaces(draftTheme);
    } catch {
      return null;
    }
  }, [draftTheme, validation.valid]);

  const classicSpaces = useMemo(() => generateBoardSpaces(CURATED_BOARD_THEMES[0]), []);

  const toggleCompany = (id: string, kind: 'street' | 'transit' | 'utility') => {
    const cur = kind === 'street' ? streetSel : kind === 'transit' ? transitSel : utilitySel;
    if (cur.includes(id)) {
      if (kind === 'street') setStreetSel((p) => p.filter((x) => x !== id));
      else if (kind === 'transit') setTransitSel((p) => p.filter((x) => x !== id));
      else setUtilitySel((p) => p.filter((x) => x !== id));
      return;
    }
    if (kind === 'street' && streetSel.length >= 22) return;
    if (kind === 'transit' && transitSel.length >= 4) return;
    if (kind === 'utility' && utilitySel.length >= 2) return;
    setStreetSel((p) => p.filter((x) => x !== id));
    setTransitSel((p) => p.filter((x) => x !== id));
    setUtilitySel((p) => p.filter((x) => x !== id));
    if (kind === 'street') setStreetSel((p) => [...p, id]);
    else if (kind === 'transit') setTransitSel((p) => [...p, id]);
    else setUtilitySel((p) => [...p, id]);
  };

  const handleAutoFill = () => {
    const excluded = new Set([...transitSel, ...utilitySel]);
    const pool = COMPANY_CATALOG.filter((c) => !excluded.has(c.id));
    setStreetSel(autoFillStreetSelection(streetSel, pool).slice(0, 22));
  };

  const handleClearBuilder = () => {
    setStreetSel([]);
    setTransitSel([]);
    setUtilitySel([]);
  };

  const handleSaveCustom = () => {
    const saved = onSaveCustomBoard({ ...draftTheme, id: editingId });
    if (saved) {
      setEditingId(saved.id);
      setBoardName(saved.name);
      setSelectedThemeId(saved.id);
    }
  };

  const handleEditSaved = (theme: BoardThemeDefinition) => {
    setStreetSel([...theme.streetCompanyIds]);
    setTransitSel([...(theme.transitCompanyIds ?? [])]);
    setUtilitySel([...(theme.utilityCompanyIds ?? [])]);
    setBoardName(theme.name);
    setEditingId(theme.id);
    setTab('builder');
  };

  const handleNewBuilder = () => {
    handleClearBuilder();
    setBoardName('My Custom Board');
    setEditingId(undefined);
  };

  const selectionKind = (id: string): 'street' | 'transit' | 'utility' | null =>
    streetSel.includes(id) ? 'street' : transitSel.includes(id) ? 'transit' : utilitySel.includes(id) ? 'utility' : null;

  return (
    <div className="modal-backdrop">
      <div className="modal-card themes-modal">
        <div className="modal-header" style={{ marginBottom: 10 }}>
          <h2 className="modal-title" style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <Palette size={20} color="#1F9D6B" /> Board Themes &amp; Company Catalog
          </h2>
          <button className="btn btn-ghost icon-btn" onClick={onClose} aria-label="Close board themes">
            <X size={18} />
          </button>
        </div>

        <div className="seg-tabs" role="tablist">
          <button role="tab" aria-selected={tab === 'themes'} className={`seg-tab ${tab === 'themes' ? 'active' : ''}`} onClick={() => setTab('themes')}>
            <Layers size={15} /> Board Themes
          </button>
          <button role="tab" aria-selected={tab === 'catalog'} className={`seg-tab ${tab === 'catalog' ? 'active' : ''}`} onClick={() => setTab('catalog')}>
            <Globe size={15} /> Global Company Catalog
          </button>
          <button role="tab" aria-selected={tab === 'builder'} className={`seg-tab ${tab === 'builder' ? 'active' : ''}`} onClick={() => setTab('builder')}>
            <Sparkles size={15} /> Custom Board Builder
          </button>
        </div>

        {/* ============ TAB 1: CURATED & SAVED THEMES ============ */}
        {tab === 'themes' && (
          <div className="themes-grid">
            <div className="theme-list">
              {allThemes.map((theme) => {
                const isActive = theme.id === activeTheme.id;
                const isSelected = theme.id === selectedTheme.id;
                const sampleBadges = theme.streetCompanyIds
                  .slice(0, 6)
                  .map((id) => COMPANY_BY_ID[id])
                  .filter(Boolean);
                return (
                  <button
                    key={theme.id}
                    className={`theme-card ${isSelected ? 'selected' : ''} ${isActive ? 'active' : ''}`}
                    onClick={() => setSelectedThemeId(theme.id)}
                  >
                    <div className="theme-card-head">
                      <strong>{theme.name}</strong>
                      {isActive && (
                        <span className="badge badge-gold">
                          <Check size={11} /> Active
                        </span>
                      )}
                      {theme.isCustom && <span className="badge badge-ai">Custom</span>}
                    </div>
                    <div className="theme-card-sub">{theme.subtitle}</div>
                    <div className="theme-card-foot">
                      <span className="theme-focus">{theme.regionFocus}</span>
                      <span className="theme-badges">
                        {theme.isClassic ? (
                          <span style={{ fontSize: 11, color: 'var(--text-muted)' }}>Original 8 districts</span>
                        ) : (
                          sampleBadges.map((c) => (
                            <BrandBadgeCrest key={c.id} badge={toBrandBadge(c)} size={22} />
                          ))
                        )}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>

            <div className="theme-preview-panel">
              <div style={{ fontWeight: 900, fontSize: 17 }}>{selectedTheme.name}</div>
              <div style={{ fontSize: 12.5, color: 'var(--text-muted)', marginBottom: 10 }}>{selectedTheme.subtitle}</div>
              <div style={{ display: 'flex', justifyContent: 'center', marginBottom: 12 }}>
                <RingPreview spaces={previewSpaces} label={selectedTheme.name} />
              </div>
              <div className="theme-stats">
                <div>
                  <strong>{selectedTheme.isClassic ? '22 original streets' : `${selectedTheme.streetCompanyIds.length} companies`}</strong>
                  <span>Street properties</span>
                </div>
                <div>
                  <strong>${'60 – $400'}</strong>
                  <span>Balanced price ladder</span>
                </div>
                <div>
                  <strong>40 spaces</strong>
                  <span>Corners &amp; specials kept</span>
                </div>
              </div>
              {previewSpaces && (
                <div className="theme-samples">
                  {previewSpaces
                    .filter((s) => s.type === 'property' && s.brand)
                    .slice(0, 8)
                    .map((s) => (
                      <span key={s.index} className="theme-sample-chip" title={s.name}>
                        <BrandBadgeCrest badge={s.brand!} size={20} /> {s.name}
                      </span>
                    ))}
                </div>
              )}
              <div style={{ display: 'flex', gap: 8, marginTop: 12 }}>
                <button
                  className="btn btn-primary"
                  style={{ flex: 1 }}
                  disabled={selectedTheme.id === activeTheme.id}
                  onClick={() => onApplyTheme(selectedTheme)}
                >
                  {selectedTheme.id === activeTheme.id ? (
                    <>
                      <Check size={16} /> Active Theme
                    </>
                  ) : (
                    <>
                      <Sparkles size={16} /> Apply Theme
                    </>
                  )}
                </button>
                {selectedTheme.isCustom && (
                  <button
                    className="btn btn-secondary"
                    onClick={() => handleEditSaved(selectedTheme)}
                    title="Edit this custom board"
                  >
                    <Pencil size={15} /> Edit
                  </button>
                )}
              </div>
              <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 8 }}>
                Applying a theme updates the live 3D board behind this menu and becomes the board for your next game.
              </div>
            </div>
          </div>
        )}

        {/* ============ TAB 2: GLOBAL COMPANY CATALOG ============ */}
        {tab === 'catalog' && (
          <div className="catalog-wrap">
            <div className="catalog-filters">
              <div className="catalog-search">
                <Search size={15} />
                <input
                  className="input"
                  placeholder="Search company, country, industry…"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  aria-label="Search companies"
                />
              </div>
              <select className="input catalog-select" value={region} onChange={(e) => setRegion(e.target.value as CompanyRegion | 'ALL')} aria-label="Filter by region">
                <option value="ALL">All regions ({COMPANY_REGIONS.length})</option>
                {COMPANY_REGIONS.map((r) => (
                  <option key={r} value={r}>{r}</option>
                ))}
              </select>
              <select className="input catalog-select" value={industry} onChange={(e) => setIndustry(e.target.value as CompanyIndustry | 'ALL')} aria-label="Filter by industry">
                <option value="ALL">All industries ({COMPANY_INDUSTRIES.length})</option>
                {COMPANY_INDUSTRIES.map((ind) => (
                  <option key={ind} value={ind}>{ind}</option>
                ))}
              </select>
              <select className="input catalog-select" value={tier} onChange={(e) => setTier(e.target.value as CompanyTier | 'ALL')} aria-label="Filter by tier">
                <option value="ALL">All tiers ({COMPANY_TIERS.length})</option>
                {COMPANY_TIERS.map((t) => (
                  <option key={t} value={t}>{t}</option>
                ))}
              </select>
            </div>

            <div className="catalog-result-line">
              Showing <strong>{filtered.length}</strong> of {COMPANY_CATALOG.length} companies · {streetSel.length}/22 street slots selected
            </div>

            <div className="catalog-layout">
              <div className="catalog-grid">
                {filtered.map((c) => {
                  const kind = selectionKind(c.id);
                  return (
                    <div
                      key={c.id}
                      className={`company-card ${inspectId === c.id ? 'inspecting' : ''} ${kind ? 'selected' : ''}`}
                      onClick={() => setInspectId(c.id)}
                      role="button"
                      tabIndex={0}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          setInspectId(c.id);
                        }
                      }}
                    >
                      <div className="company-card-head">
                        <BrandBadgeCrest badge={toBrandBadge(c)} size={40} />
                        <div style={{ minWidth: 0 }}>
                          <div className="company-name">{c.name}</div>
                          <div className="company-country">{c.country} · {c.region}</div>
                        </div>
                      </div>
                      <div className="company-card-tags">
                        <span className="industry-chip">{c.industry}</span>
                        <TierPill tier={c.tier} />
                      </div>
                      <button
                        className={`btn btn-sm ${kind ? 'btn-amber' : 'btn-secondary'}`}
                        onClick={(e) => {
                          e.stopPropagation();
                          toggleCompany(c.id, 'street');
                        }}
                        disabled={!kind && streetSel.length >= 22}
                      >
                        {kind ? <Check size={13} /> : <Plus size={13} />}
                        {kind === 'street' ? 'In custom board' : kind ? `Used as ${kind}` : 'Add to custom board'}
                      </button>
                    </div>
                  );
                })}
                {filtered.length === 0 && (
                  <div style={{ padding: 24, color: 'var(--text-muted)', fontSize: 13 }}>
                    No companies match these filters. Try clearing the search or filters.
                  </div>
                )}
              </div>

              <aside className="company-detail">
                {inspected ? (
                  <>
                    <div className="company-detail-logo-hero">
                      <BrandBadgeCrest badge={toBrandBadge(inspected)} size={54} variant="wide" />
                    </div>
                    <div className="company-detail-head">
                      <div>
                        <div style={{ fontWeight: 900, fontSize: 17 }}>{inspected.name}</div>
                        <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                          {inspected.country} · {inspected.region}
                        </div>
                      </div>
                    </div>
                    <div className="company-card-tags" style={{ margin: '8px 0' }}>
                      <span className="industry-chip">{inspected.industry}</span>
                      <TierPill tier={inspected.tier} />
                    </div>
                    <p className="company-detail-summary">{inspected.summary}</p>
                    <div className="company-detail-row">
                      <span>Gameplay price band</span>
                      <strong>{TIER_CRITERIA[inspected.tier].boardPriceRange}</strong>
                    </div>
                    <div className="company-detail-row">
                      <span>Board districts</span>
                      <strong>{TIER_CRITERIA[inspected.tier].targetDistricts}</strong>
                    </div>
                    <div className="company-detail-row">
                      <span>Classification type</span>
                      <strong>
                        {inspected.classificationBasis === 'public_market_tier_band'
                          ? 'Estimated public-market scale band'
                          : 'Manually curated regional leader'}
                      </strong>
                    </div>
                    <p className="company-detail-note">{TIER_CRITERIA[inspected.tier].criteriaSummary}</p>
                    <div className="company-detail-actions">
                      <button
                        className={`btn btn-sm ${streetSel.includes(inspected.id) ? 'btn-amber' : 'btn-primary'}`}
                        onClick={() => toggleCompany(inspected.id, 'street')}
                        disabled={!streetSel.includes(inspected.id) && streetSel.length >= 22}
                      >
                        {streetSel.includes(inspected.id) ? <Check size={14} /> : <Plus size={14} />}
                        {streetSel.includes(inspected.id) ? 'Street slot selected' : 'Add as street property'}
                      </button>
                      <button
                        className={`btn btn-sm ${transitSel.includes(inspected.id) ? 'btn-amber' : 'btn-secondary'}`}
                        onClick={() => toggleCompany(inspected.id, 'transit')}
                        disabled={
                          !transitSel.includes(inspected.id) &&
                          (transitSel.length >= 4 || inspected.industry !== 'Automotive')
                        }
                        title={
                          inspected.industry === 'Automotive'
                            ? 'Place this car marque on one of the 4 dealership spaces'
                            : 'Dealership spaces only accept Automotive car marques'
                        }
                      >
                        {transitSel.includes(inspected.id) ? <Check size={14} /> : <Plus size={14} />}
                        {inspected.industry === 'Automotive'
                          ? `Car Marque (${transitSel.length}/4)`
                          : 'Car Marques: Automotive only'}
                      </button>
                      <button
                        className={`btn btn-sm ${utilitySel.includes(inspected.id) ? 'btn-amber' : 'btn-secondary'}`}
                        onClick={() => toggleCompany(inspected.id, 'utility')}
                        disabled={!utilitySel.includes(inspected.id) && utilitySel.length >= 2}
                      >
                        {utilitySel.includes(inspected.id) ? <Check size={14} /> : <Plus size={14} />}
                        Utility ({utilitySel.length}/2)
                      </button>
                    </div>
                    <p className="company-detail-legal">{CATALOG_LEGAL_NOTICE}</p>
                  </>
                ) : (
                  <>
                    <div style={{ fontWeight: 900, fontSize: 15, marginBottom: 6 }}>Company Info</div>
                    <p style={{ fontSize: 12.5, color: 'var(--text-muted)', marginTop: 0 }}>
                      Select any company to view its country, industry, gameplay tier, classification basis and balanced price band.
                    </p>
                    <p className="company-detail-legal">{CATALOG_LEGAL_NOTICE}</p>
                  </>
                )}
              </aside>
            </div>
          </div>
        )}

        {/* ============ TAB 3: CUSTOM BOARD BUILDER ============ */}
        {tab === 'builder' && (
          <div className="builder-wrap">
            <div className="builder-top">
              <div style={{ flex: 1, minWidth: 200 }}>
                <label style={{ fontWeight: 800, fontSize: 12, display: 'block', marginBottom: 4 }}>Custom board name</label>
                <input
                  className="input"
                  value={boardName}
                  maxLength={40}
                  onChange={(e) => setBoardName(e.target.value)}
                  aria-label="Custom board name"
                />
              </div>
              <button className="btn btn-sm btn-secondary" onClick={handleAutoFill}>
                <Sparkles size={14} /> Auto-fill remaining slots
              </button>
              <button className="btn btn-sm btn-secondary" onClick={handleClearBuilder}>
                Clear
              </button>
              <button className="btn btn-sm btn-secondary" onClick={handleNewBuilder}>
                <Plus size={14} /> New
              </button>
            </div>

            <div className={`validation-banner ${validation.valid ? 'valid' : 'invalid'}`}>
              <div style={{ fontWeight: 800 }}>
                {validation.valid
                  ? `Board ready — 22/22 street slots, ${transitSel.length === 4 ? '4/4' : 'default'} car dealerships, ${utilitySel.length === 2 ? '2/2' : 'default'} utilities.`
                  : validation.errors[0]}
              </div>
              {validation.valid && (
                <div style={{ fontSize: 11.5, marginTop: 3, display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                  {COMPANY_TIERS.map((t) => (
                    <span key={t}>
                      {t}: <strong>{validation.tierCounts[t]}</strong>
                    </span>
                  ))}
                </div>
              )}
              {validation.warnings.map((w) => (
                <div key={w} style={{ fontSize: 11.5, marginTop: 3 }}>{w}</div>
              ))}
            </div>

            <div className="builder-layout">
              <div className="builder-slots">
                {districtSlots.map(({ district, slots }) => {
                  const plan = DISTRICT_SLOT_PLAN.find((d) => d.district === district)!;
                  const prices = plan.indices.map((i) => classicSpaces[i].price ?? 0);
                  const lo = Math.min(...prices);
                  const hi = Math.max(...prices);
                  const swatch = classicSpaces[plan.indices[0]].color ?? '#8B5E3C';
                  return (
                    <div key={district} className="district-slot-group">
                      <div className="district-slot-head">
                        <span className="district-swatch" style={{ background: swatch }} />
                        <strong>{DISTRICT_NAMES[district as DistrictId]}</strong>
                        <span className="district-price">{lo === hi ? `$${lo}` : `$${lo}–$${hi}`}</span>
                      </div>
                      {slots.map((comp, i) => (
                        <div key={i} className={`slot-row ${comp ? 'filled' : ''}`}>
                          {comp ? (
                            <>
                              <BrandBadgeCrest badge={toBrandBadge(comp)} size={24} />
                              <span className="slot-name">{comp.name}</span>
                              <TierPill tier={comp.tier} />
                              <button
                                className="slot-remove"
                                aria-label={`Remove ${comp.name}`}
                                onClick={() => toggleCompany(comp.id, 'street')}
                              >
                                <X size={13} />
                              </button>
                            </>
                          ) : (
                            <span className="slot-empty">Empty slot — add companies in the Catalog tab</span>
                          )}
                        </div>
                      ))}
                    </div>
                  );
                })}
              </div>

              <div className="builder-side">
                <div style={{ display: 'flex', justifyContent: 'center' }}>
                  <RingPreview spaces={draftSpaces} label="Custom preview" />
                </div>
                <div className="builder-counter">
                  <span>Street: <strong>{streetSel.length}/22</strong></span>
                  <span>Car Marques: <strong>{transitSel.length}/4</strong></span>
                  <span>Utility: <strong>{utilitySel.length}/2</strong></span>
                </div>
                <button className="btn btn-primary" disabled={!validation.valid} onClick={handleSaveCustom}>
                  <Save size={16} /> {editingId ? 'Update & Apply Custom Board' : 'Save & Apply Custom Board'}
                </button>

                <div style={{ fontWeight: 800, fontSize: 13, marginTop: 6 }}>Saved custom boards</div>
                {profile.savedCustomBoards.length === 0 && (
                  <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                    No saved custom boards yet. Save one and it will be available for future games.
                  </div>
                )}
                {profile.savedCustomBoards.map((b) => (
                  <div key={b.id} className="saved-board-row">
                    <div style={{ minWidth: 0 }}>
                      <div style={{ fontWeight: 800, fontSize: 13, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                        {b.name}
                      </div>
                      <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>
                        {b.streetCompanyIds.length} street companies{b.id === activeTheme.id ? ' · active' : ''}
                      </div>
                    </div>
                    <div style={{ display: 'flex', gap: 4 }}>
                      <button className="btn btn-sm btn-ghost icon-btn" title="Edit" onClick={() => handleEditSaved(b)}>
                        <Pencil size={14} />
                      </button>
                      <button className="btn btn-sm btn-ghost icon-btn" title="Delete" onClick={() => onDeleteCustomBoard(b.id)}>
                        <Trash2 size={14} />
                      </button>
                      <button
                        className="btn btn-sm btn-primary"
                        disabled={b.id === activeTheme.id}
                        onClick={() => onApplyTheme(b)}
                      >
                        Apply
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
