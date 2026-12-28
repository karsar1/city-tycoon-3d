import { useEffect, useState } from 'react';
import { COMPANY_BY_ID } from '../core/companyCatalog';
import { getCompanyLogoMeta, getCompanyLogoUrl } from '../core/companyLogos';
import { BrandBadge } from '../core/types';

interface BrandBadgeCrestProps {
  badge: BrandBadge;
  size?: number;
  variant?: 'compact' | 'wide';
  className?: string;
}

/**
 * Renders the company's individual vector logo (preserving original aspect ratio and brand colors)
 * inside a high-contrast plaque, with an automatic clean typographic fallback so broken images never occur.
 */
export function BrandBadgeCrest({
  badge,
  size = 34,
  variant = 'compact',
  className = '',
}: BrandBadgeCrestProps) {
  const [failed, setFailed] = useState(false);
  const company = COMPANY_BY_ID[badge.companyId];
  const meta = getCompanyLogoMeta(badge.companyId);
  const logoUrl = getCompanyLogoUrl(badge.companyId);

  useEffect(() => {
    setFailed(false);
  }, [badge.companyId]);

  const isWide = variant === 'wide';
  const boxW = isWide ? Math.round(size * 2.15) : size;
  const boxH = size;
  const pad = Math.max(2, Math.round(size * (size <= 22 ? 0.1 : 0.13)));
  const radius = Math.max(4, Math.round(size * 0.24));

  if (failed) {
    const label = isWide && company ? company.name : badge.monogram;
    return (
      <span
        className={`company-logo-frame company-logo-fallback ${className}`}
        title={company?.name ?? badge.monogram}
        style={{
          width: boxW,
          height: boxH,
          borderRadius: radius,
          borderColor: `${badge.color}55`,
          color: badge.color,
          fontSize: isWide
            ? Math.max(10, Math.round(size * 0.28))
            : Math.max(8, Math.round(size * (badge.monogram.length > 2 ? 0.3 : 0.38))),
        }}
      >
        <span className="company-logo-fallback-text">{label}</span>
      </span>
    );
  }

  return (
    <span
      className={`company-logo-frame ${isWide ? 'company-logo-wide' : ''} ${className}`}
      title={company ? `${company.name}${meta?.kind === 'typographic' ? '' : ''}` : badge.monogram}
      style={{
        width: boxW,
        height: boxH,
        padding: pad,
        borderRadius: radius,
        borderColor: `${badge.color}38`,
      }}
    >
      <img
        src={logoUrl}
        alt={`${company?.name ?? badge.monogram} logo`}
        loading="lazy"
        decoding="async"
        draggable={false}
        onError={() => setFailed(true)}
        style={{
          maxWidth: '100%',
          maxHeight: '100%',
          width: 'auto',
          height: 'auto',
          objectFit: 'contain',
          display: 'block',
        }}
      />
    </span>
  );
}
