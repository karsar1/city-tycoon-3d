import { Building2, Home, Lock, Unlock, X } from 'lucide-react';
import { BOARD_SPACES, DISTRICT_NAMES, isOwnableSpace } from '../core/boardData';
import { COMPANY_BY_ID } from '../core/companyCatalog';
import {
  canBuildOnProperty,
  canMortgageProperty,
  canSellBuilding,
  canUnmortgageProperty,
  getPlayerById,
} from '../core/rules';
import { GameAction, GameState } from '../core/types';
import {
  translateDistrict,
  translateSpaceName,
  translateTier,
  useI18n,
} from '../i18n/i18n';
import { BrandBadgeCrest } from './CompanyBadge';

interface PropertyDeedCardProps {
  gameState: GameState;
  spaceIndex: number;
  actingPlayerId: string;
  onAction: (action: GameAction) => void;
  onClose?: () => void;
}

export function PropertyDeedCard({
  gameState,
  spaceIndex,
  actingPlayerId,
  onAction,
  onClose,
}: PropertyDeedCardProps) {
  const { lang, t, pluralHouses } = useI18n();
  const space = BOARD_SPACES[spaceIndex];
  if (!space) return null;

  const displayName = translateSpaceName(space.id, space.name, lang, Boolean(space.brand));
  const districtLabel = space.district
    ? translateDistrict(space.district, DISTRICT_NAMES[space.district], lang)
    : space.type === 'transit'
    ? (lang === 'ru' ? 'Автосалон' : 'Car Dealership')
    : space.type === 'utility'
    ? (lang === 'ru' ? 'Городская служба' : 'Civic Utility')
    : space.type.replace('_', ' ');

  const prop = gameState.properties[spaceIndex];
  const owner = prop?.ownerId ? getPlayerById(gameState, prop.ownerId) : null;
  const isMine = prop?.ownerId === actingPlayerId;
  const headerColor =
    space.color ??
    (space.type === 'transit'
      ? '#2B3A4A'
      : space.type === 'utility'
      ? '#2D7DD2'
      : space.type === 'start'
      ? '#1F9D6B'
      : '#64748B');

  const buildCheck = isMine ? canBuildOnProperty(gameState, actingPlayerId, spaceIndex) : null;
  const sellCheck = isMine ? canSellBuilding(gameState, actingPlayerId, spaceIndex) : null;
  const mortCheck = isMine ? canMortgageProperty(gameState, actingPlayerId, spaceIndex) : null;
  const unmortCheck = isMine ? canUnmortgageProperty(gameState, actingPlayerId, spaceIndex) : null;

  return (
    <div className="deed-card">
      <div className="deed-header" style={{ background: headerColor, position: 'relative', padding: '12px 42px' }}>
        {onClose && (
          <button
            onClick={onClose}
            aria-label={t('close')}
            style={{
              position: 'absolute',
              top: 8,
              right: 8,
              zIndex: 5,
              background: 'rgba(0,0,0,0.28)',
              color: '#fff',
              border: 'none',
              borderRadius: '50%',
              width: 28,
              height: 28,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              cursor: 'pointer',
            }}
          >
            <X size={16} />
          </button>
        )}
        <div className="deed-header-kicker" style={{ pointerEvents: 'none' }}>
          {districtLabel}
        </div>
        <div className="deed-header-title" style={{ pointerEvents: 'none' }}>{displayName}</div>
      </div>

      <div className="deed-body">
        {space.brand && (
          <div className="deed-logo-banner">
            <BrandBadgeCrest badge={space.brand} size={46} variant="wide" />
            {COMPANY_BY_ID[space.brand.companyId] && (
              <div className="deed-logo-meta">
                <strong>{COMPANY_BY_ID[space.brand.companyId].industry}</strong>
                <span>
                  {COMPANY_BY_ID[space.brand.companyId].country} · {translateTier(space.brand.tier, lang)}
                </span>
              </div>
            )}
          </div>
        )}

        {isOwnableSpace(space) ? (
          <>
            <div className="deed-row">
              <span>{t('status')}</span>
              <strong style={{ color: owner ? owner.color : '#1F9D6B' }}>
                {owner ? `${owner.name}${prop?.mortgaged ? ` (${t('mortgaged')})` : ''}` : t('available')}
              </strong>
            </div>
            <div className="deed-row">
              <span>{t('purchasePrice')}</span>
              <strong>${space.price}</strong>
            </div>

            {space.brand && COMPANY_BY_ID[space.brand.companyId] && (
              <div className="deed-row">
                <span>{lang === 'ru' ? 'Компания' : 'Company'}</span>
                <strong style={{ textAlign: 'right' }}>
                  {COMPANY_BY_ID[space.brand.companyId].country} · {COMPANY_BY_ID[space.brand.companyId].industry}
                </strong>
              </div>
            )}

            {space.type === 'property' && space.rents && (
              <>
                <div className="deed-row">
                  <span>{t('baseRentMonopoly')}</span>
                  <strong>${space.rents[0]} / ${space.rents[0] * 2}</strong>
                </div>
                <div className="deed-row"><span>{t('house1')}</span><strong>${space.rents[1]}</strong></div>
                <div className="deed-row"><span>{t('house2')}</span><strong>${space.rents[2]}</strong></div>
                <div className="deed-row"><span>{t('house3')}</span><strong>${space.rents[3]}</strong></div>
                <div className="deed-row"><span>{t('house4')}</span><strong>${space.rents[4]}</strong></div>
                <div className="deed-row"><span>{t('hotel')}</span><strong>${space.rents[5]}</strong></div>
                <div className="deed-row"><span>{t('buildCost')}</span><strong>${space.houseCost}</strong></div>
                <div className="deed-row">
                  <span>{t('currentLevel')}</span>
                  <strong>
                    {prop?.level === 5 ? t('hotel') : prop?.level ? pluralHouses(prop.level) : t('empty')}
                  </strong>
                </div>
              </>
            )}

            {space.type === 'transit' && (
              <>
                <div className="deed-row"><span>{t('rail1')}</span><strong>$25</strong></div>
                <div className="deed-row"><span>{t('rail2')}</span><strong>$50</strong></div>
                <div className="deed-row"><span>{t('rail3')}</span><strong>$100</strong></div>
                <div className="deed-row"><span>{t('rail4')}</span><strong>$200</strong></div>
              </>
            )}

            {space.type === 'utility' && (
              <>
                <div className="deed-row"><span>{t('util1')}</span><strong>4{t('diceRollMult')}</strong></div>
                <div className="deed-row"><span>{t('util2')}</span><strong>10{t('diceRollMult')}</strong></div>
              </>
            )}

            <div className="deed-row">
              <span>{t('mortgageValue')}</span>
              <strong>${space.mortgageValue}</strong>
            </div>

            {isMine && (
              <div className="deed-actions">
                {space.type === 'property' && (
                  <>
                    <button
                      className="btn btn-primary btn-sm"
                      disabled={!buildCheck?.ok}
                      onClick={() => onAction({ type: 'BUILD_PROPERTY', spaceIndex })}
                    >
                      {prop && prop.level === 4 ? <Building2 size={15} /> : <Home size={15} />}
                      {prop && prop.level === 4
                        ? `${t('upgradeHotel')} ($${space.houseCost})`
                        : `${t('buildHouse')} ($${space.houseCost})`}
                    </button>
                    {!buildCheck?.ok && buildCheck?.reason && (
                      <div className="deed-reason">{buildCheck.reason}</div>
                    )}
                    {prop && prop.level > 0 && (
                      <button
                        className="btn btn-secondary btn-sm"
                        disabled={!sellCheck?.ok}
                        onClick={() => onAction({ type: 'SELL_BUILDING', spaceIndex })}
                      >
                        {t('sellBuilding')} (+${Math.floor((space.houseCost ?? 0) / 2)})
                      </button>
                    )}
                  </>
                )}

                {!prop?.mortgaged ? (
                  <button
                    className="btn btn-secondary btn-sm"
                    disabled={!mortCheck?.ok}
                    onClick={() => onAction({ type: 'MORTGAGE_PROPERTY', spaceIndex })}
                  >
                    <Lock size={14} /> {t('mortgage')} (+${space.mortgageValue})
                  </button>
                ) : (
                  <button
                    className="btn btn-amber btn-sm"
                    disabled={!unmortCheck?.ok}
                    onClick={() => onAction({ type: 'UNMORTGAGE_PROPERTY', spaceIndex })}
                  >
                    <Unlock size={14} /> {t('unmortgage')} (-${unmortCheck?.cost})
                  </button>
                )}
              </div>
            )}
          </>
        ) : (
          <p style={{ margin: 0, color: 'var(--text-muted)', lineHeight: 1.45 }}>
            {space.type === 'start' && t('startDesc')}
            {space.type === 'tax' && (lang === 'ru'
              ? `Уплатите $${space.taxAmount} в городскую казну при остановке на этой клетке.`
              : `Pay $${space.taxAmount} to the City Treasury when landing here.`)}
            {space.type === 'pulse' && t('pulseDesc')}
            {space.type === 'civic' && t('civicDesc')}
            {space.type === 'detention' && t('detentionDesc')}
            {space.type === 'plaza' && t('plazaDesc')}
            {space.type === 'go_to_detention' && t('goDetentionDesc')}
          </p>
        )}
      </div>
    </div>
  );
}
