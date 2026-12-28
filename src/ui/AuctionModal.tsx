import { Gavel } from 'lucide-react';
import { BOARD_SPACES } from '../core/boardData';
import { getMinAuctionBid, getPlayerById } from '../core/rules';
import { GameAction, GameState } from '../core/types';
import { BrandBadgeCrest } from './CompanyBadge';
import { translateSpaceName, useI18n } from '../i18n/i18n';

interface AuctionModalProps {
  gameState: GameState;
  onAction: (action: GameAction) => void;
}

export function AuctionModal({ gameState, onAction }: AuctionModalProps) {
  const { lang, t } = useI18n();
  const auction = gameState.auction;
  if (!auction) return null;

  const space = BOARD_SPACES[auction.spaceIndex];
  const currentBidderId = auction.eligiblePlayerIds[auction.currentBidderIndex];
  const bidder = getPlayerById(gameState, currentBidderId);
  const highestBidder = auction.highestBidderId ? getPlayerById(gameState, auction.highestBidderId) : null;
  const minBid = getMinAuctionBid(gameState);

  if (!bidder) return null;

  return (
    <div className="modal-backdrop">
      <div className="modal-card" style={{ maxWidth: 460 }}>
        <div className="modal-header">
          <h2 className="modal-title" style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <Gavel size={22} color="#E68A1E" /> {t('propertyAuction')}
          </h2>
          <span className="badge badge-gold">{t('listPrice')} ${space.price}</span>
        </div>

        <div
          style={{
            background: space.color ?? '#2B3A4A',
            color: '#fff',
            borderRadius: 14,
            padding: '14px 16px',
            marginBottom: 14,
            textAlign: 'center',
          }}
        >
          {space.brand && (
            <div style={{ display: 'flex', justifyContent: 'center', marginBottom: 8 }}>
              <BrandBadgeCrest badge={space.brand} size={42} variant="wide" />
            </div>
          )}
          <div style={{ fontSize: 20, fontWeight: 900 }}>
            {translateSpaceName(space.id, space.name, lang, Boolean(space.brand))}
          </div>
          <div style={{ fontSize: 13, opacity: 0.92, marginTop: 4 }}>
            {highestBidder
              ? `${t('highestBid')}: $${auction.highestBid} — ${highestBidder.name}`
              : t('noBidsYet')}
          </div>
        </div>

        <div style={{ marginBottom: 14, display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <span style={{ display: 'flex', alignItems: 'center', gap: 8, fontWeight: 800 }}>
            <span className="player-dot" style={{ background: bidder.color }} />
            {bidder.name} {bidder.isAI ? `(${t('aiBadge')})` : ''}
          </span>
          <strong style={{ color: '#1F9D6B' }}>{t('cashLabel')}: ${bidder.cash}</strong>
        </div>

        {!bidder.isAI ? (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 8 }}>
              {[minBid, minBid + 20, minBid + 50].map((amt) => (
                <button
                  key={amt}
                  className="btn btn-primary btn-touch"
                  disabled={bidder.cash < amt}
                  onClick={() => onAction({ type: 'PLACE_BID', amount: amt })}
                >
                  {t('bidBtn')} ${amt}
                </button>
              ))}
            </div>
            <button
              className="btn btn-secondary btn-touch"
              onClick={() => onAction({ type: 'PASS_AUCTION' })}
            >
              {t('passAuction')}
            </button>
          </div>
        ) : (
          <div style={{ textAlign: 'center', color: 'var(--text-muted)', fontWeight: 700, padding: 12 }}>
            {bidder.name} {t('aiThinking')}
          </div>
        )}
      </div>
    </div>
  );
}
