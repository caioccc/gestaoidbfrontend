import React, { forwardRef, useEffect, useState } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import { useLanguage } from '../i18n';
import type { CardConfig, CardTheme, Member } from '../types';
import type { ChurchContact } from '../hooks/useChurchCardConfig';
import { DEFAULT_CARD_CONFIG } from '../hooks/useChurchCardConfig';
import {
  CARD_MM_H,
  CARD_MM_W,
  cardValidityDate,
  formatCardDate,
  memberQrValidationUrl,
} from '../utils/memberCard';

export const MEMBER_CARD_DISPLAY_WIDTH = 400;
export const MEMBER_CARD_DISPLAY_HEIGHT =
  (MEMBER_CARD_DISPLAY_WIDTH * CARD_MM_H) / CARD_MM_W;
const CARD_W = MEMBER_CARD_DISPLAY_WIDTH;
const CARD_H = MEMBER_CARD_DISPLAY_HEIGHT;

const BLACK_GOLD = '#d4af37';
const BLACK_GOLD_SOFT = 'rgba(212, 175, 55, 0.35)';
const BLACK_GOLD_FAINT = 'rgba(212, 175, 55, 0.25)';
const BLACK_BG_TOP = '#0f1115';
const BLACK_BG_BOTTOM = '#181a20';
const BLACK_TEXT = '#f5f2e8';
const BLACK_MUTED = '#9aa0a6';

function resolveCardTheme(cardTheme?: CardTheme, config?: CardConfig): CardTheme {
  return cardTheme ?? config?.card_theme ?? 'CLASSIC';
}

function cleanCardValue(value?: string | null): string {
  const raw = String(value ?? '').trim();
  if (!raw) return '';
  let v = raw.replace(/\uFFFD/g, '');
  // normalize broken separators from bad encoding
  v = v.replace(/\s+\?\s+/g, ' ? ');
  // common mojibake seen when UTF-8 text was decoded as Latin-1/CP1252
  const pairs: Array<[string, string]> = [
    ['??', '?'], ['??', '?'], ['??', '?'], ['??', '?'], ['??', '?'], ['??', '?'], ['??', '?'], ['??', '?'], ['??', '?'], ['??', '?'], ['??', '?'],
    ['??', '?'], ['??', '?'], ['??', '?'], ['??', '?'], ['??', '?'], ['??', '?'], ['??', '?'], ['??', '?'],
    ['??', '?'], ['??', '?'], ['???', '?'], ['???', '?'],
  ];
  for (const [bad, good] of pairs) v = v.split(bad).join(good);
  v = v.replace(/\s{2,}/g, ' ').trim();
  return v;
}

function cleanOptionalCardValue(value?: string | null): string {
  const text = cleanCardValue(value);
  return /^(?:\?|null|undefined)$/i.test(text) ? '' : text;
}

function isValidCardDateParts(year: number, month: number, day: number): boolean {
  if (year < 1 || month < 1 || month > 12 || day < 1) return false;
  const leapYear = year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0);
  const daysInMonth = [31, leapYear ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
  return day <= daysInMonth[month - 1];
}

function formatCardDateValue(value?: string | null): string {
  const text = cleanOptionalCardValue(value);
  if (!text) return '';
  const iso = /^(\d{4})-(\d{2})-(\d{2})(?:T\d{2}:\d{2}(?::\d{2}(?:\.\d+)?)?(?:Z|[+-]\d{2}:\d{2})?)?$/.exec(text);
  if (iso) {
    const [, yearText, monthText, dayText] = iso;
    if (
      !isValidCardDateParts(Number(yearText), Number(monthText), Number(dayText)) ||
      (text.includes('T') && Number.isNaN(Date.parse(text)))
    ) {
      return '';
    }
    return `${dayText}/${monthText}/${yearText}`;
  }
  const br = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(text);
  if (!br) return '';
  const [, dayText, monthText, yearText] = br;
  if (!isValidCardDateParts(Number(yearText), Number(monthText), Number(dayText))) {
    return '';
  }
  return `${dayText}/${monthText}/${yearText}`;
}

function isValidCpf(digits: string): boolean {
  if (digits.length !== 11 || /^(\d)\1{10}$/.test(digits)) return false;
  const checkDigit = (length: number) => {
    let sum = 0;
    for (let index = 0; index < length; index += 1) {
      sum += Number(digits[index]) * (length + 1 - index);
    }
    const remainder = (sum * 10) % 11;
    return remainder === 10 ? 0 : remainder;
  };
  return checkDigit(9) === Number(digits[9]) &&
    checkDigit(10) === Number(digits[10]);
}

function formatCardCpf(value?: string | null): string {
  const text = cleanOptionalCardValue(value);
  if (!text) return '';
  if (!/^[\d.\-\s]+$/.test(text)) return '';
  const digits = text.replace(/\D/g, '');
  if (!isValidCpf(digits)) return '';
  return `${digits.slice(0, 3)}.${digits.slice(3, 6)}.${digits.slice(6, 9)}-${digits.slice(9)}`;
}

interface CardFieldProps {
  label: string;
  value?: string | null;
  labelStyle: React.CSSProperties;
  valueStyle: React.CSSProperties;
  containerStyle?: React.CSSProperties;
}

function CardField({ label, value, labelStyle, valueStyle, containerStyle }: CardFieldProps) {
  const displayValue = cleanOptionalCardValue(value);
  if (!displayValue) return null;
  return (
    <div style={containerStyle}>
      <div style={labelStyle}>{label}</div>
      <div style={valueStyle}>{displayValue}</div>
    </div>
  );
}

interface CardAddressSource {
  street?: string | null;
  number?: string | null;
  neighborhood?: string | null;
  city?: string | null;
  state?: string | null;
}

function formatCardAddress(source?: CardAddressSource | null): string {
  if (!source) return '';
  const streetLine = [cleanCardValue(source.street), cleanCardValue(source.number)]
    .filter(Boolean)
    .join(', ');
  const city = cleanCardValue(source.city);
  const state = cleanCardValue(source.state);
  const cityLine = [city, state].filter(Boolean).join('/');
  return cleanCardValue([streetLine, cleanCardValue(source.neighborhood), cityLine].filter(Boolean).join(' - '));
}

interface MemberCardFacesProps {
  member: Member;
  churchName: string;
  config?: CardConfig;
  churchContact?: ChurchContact;
  cardTheme?: CardTheme;
  publicHash?: string | null;
  qrHash?: string | null;
  qrPreview?: boolean;
  logoUrl?: string | null;
  rectangular?: boolean;
}

function resolveCardQrCode(member: Member, qrHash?: string | null, qrPreview = false): string {
  if (qrPreview) return 'PREVIEW';
  return cleanCardValue(qrHash || member.qr_hash);
}

const PREVIEW_QR_URL = 'https://example.invalid/member-card-preview';
const STANDARD_BACK_VERSE =
  '"Portanto, voc\u00eas j\u00e1 n\u00e3o s\u00e3o estrangeiros nem forasteiros, mas concidad\u00e3os dos santos e membros da fam\u00edlia de Deus." \u2014 Ef\u00e9sios 2.19';
const DEFAULT_CHURCH_LOGO = '/android-icon-192x192.png';
const DEFAULT_CARD_HEADER_LOGO = '/logos/logo-no-idbcen-white.png';
const DEFAULT_CHURCH_ADDRESS = 'Rua Osvaldo Cruz, 1375 \u2014 Centen\u00e1rio, Campina Grande - PB';

function resolveChurchLogoUrl(logoUrl?: string | null): string {
  const value = cleanCardValue(logoUrl);
  return value || DEFAULT_CHURCH_LOGO;
}

function resolveChurchSiteUrl(): string {
  const origin = typeof window !== 'undefined' ? cleanCardValue(window.location.origin) : '';
  const envUrl = cleanCardValue(process.env.NEXT_PUBLIC_SITE_URL || process.env.NEXT_PUBLIC_APP_URL);
  const base = origin || envUrl;
  const normalized = cleanCardValue(base.replace(/^https?:\/\//i, '').replace(/\/$/, ''));
  if (normalized) return normalized;
  return 'idbcen.com.br';
}

function resolveChurchAddress(churchContact?: ChurchContact): string {
  return formatCardAddress(churchContact) || DEFAULT_CHURCH_ADDRESS;
}

function formatCardCnpj(value?: string | null): string {
  const cnpj = cleanOptionalCardValue(value).replace(/[^a-z\d]/gi, '').toUpperCase();
  if (!/^[A-Z\d]{12}\d{2}$/.test(cnpj)) return '';
  return `${cnpj.slice(0, 2)}.${cnpj.slice(2, 5)}.${cnpj.slice(5, 8)}/${cnpj.slice(8, 12)}-${cnpj.slice(12)}`;
}

export function MemberCardFront({ member, churchName, config, cardTheme, qrHash, qrPreview, rectangular }: MemberCardFacesProps) {
  const theme = resolveCardTheme(cardTheme, config);
  if (theme === 'BLACK_PREMIUM') {
    return <BlackPremiumCardFront member={member} churchName={churchName} config={config} cardTheme={theme} qrHash={qrHash} qrPreview={qrPreview} rectangular={rectangular} />;
  }
  return <ClassicCardFront member={member} churchName={churchName} config={config} qrHash={qrHash} qrPreview={qrPreview} rectangular={rectangular} />;
}

function ClassicCardFront({ member, churchName, config, qrHash, qrPreview, rectangular }: MemberCardFacesProps) {
  const { t } = useLanguage();
  const cfg = config ?? DEFAULT_CARD_CONFIG;
  const primary = cfg.card_primary_color || DEFAULT_CARD_CONFIG.card_primary_color;
  const secondary = cfg.card_secondary_color || DEFAULT_CARD_CONFIG.card_secondary_color;
  const [photoFailed, setPhotoFailed] = useState(false);
  useEffect(() => { setPhotoFailed(false); }, [member.photo]);
  const qrCode = resolveCardQrCode(member, qrHash, qrPreview);
  const validationUrl = qrPreview ? PREVIEW_QR_URL : qrCode ? memberQrValidationUrl(qrCode) : '';
  const baptism = formatCardDateValue(member.baptism_date);
  const site = resolveChurchSiteUrl();

  const labelStyle: React.CSSProperties = { fontSize: 9.5, color: '#64748b', textTransform: 'uppercase', letterSpacing: 0.35, lineHeight: 1.1 };
  const valueStyle: React.CSSProperties = { fontSize: 12.5, fontWeight: 700, color: '#0f172a', lineHeight: 1.2, whiteSpace: 'nowrap' };
  const cpfStyle: React.CSSProperties = { ...valueStyle, fontSize: 11.5, letterSpacing: -0.1 };
  const safe = rectangular ? 6 : 0;
  const headerH = 56;
  const footerH = 20;

  return (
    <div style={{ width: CARD_W, height: CARD_H, background: '#ffffff', borderRadius: rectangular ? 0 : 12, overflow: 'hidden', border: '1px solid #dee2e6', boxShadow: rectangular ? 'none' : '0 8px 20px rgba(0,0,0,0.18)', fontFamily: "'Segoe UI', Roboto, Arial, sans-serif", position: 'relative', boxSizing: 'border-box' }}>
      <div style={{ height: headerH, background: `linear-gradient(90deg, ${primary} 0%, ${secondary} 100%)`, padding: rectangular ? '8px 22px' : '6px 16px', color: '#ffffff', display: 'flex', justifyContent: 'space-between', alignItems: 'center', boxSizing: 'border-box' }}>
        <div style={{ minWidth: 0, paddingRight: 10 }}>
          <div style={{ fontSize: 14, fontWeight: 700, lineHeight: 1.15, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{churchName}</div>
          <div style={{ fontSize: 9, opacity: 0.92, marginTop: 2 }}>{t.memberCard.title}</div>
        </div>
        <img src={DEFAULT_CARD_HEADER_LOGO} alt="" crossOrigin="anonymous" loading="eager" decoding="sync"
          style={{ width: 42, height: 42, objectFit: 'contain', flexShrink: 0 }} />
      </div>

      <div style={{ padding: rectangular ? '12px 20px 10px' : '10px 14px 6px', display: 'flex', gap: 10, alignItems: 'flex-start', boxSizing: 'border-box', minHeight: CARD_H - headerH - footerH - safe }}>
        {member.photo && !photoFailed ? (
          <img src={member.photo} alt="" crossOrigin="anonymous" loading="eager" decoding="sync" onError={() => setPhotoFailed(true)}
            style={{ width: 82, height: 82, borderRadius: '50%', objectFit: 'cover', objectPosition: `${member.photo_position_x ?? 50}% ${member.photo_position_y ?? 50}%`, border: `2px solid ${primary}`, background: '#e9ecef', flexShrink: 0, marginTop: 2 }} />
        ) : (
          <div style={{ width: 82, height: 82, borderRadius: '50%', background: '#e0f2f1', color: primary, border: `2px solid ${primary}`, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 32, fontWeight: 700, flexShrink: 0, marginTop: 2 }}>
            {member.name?.charAt(0)?.toUpperCase() || ''}
          </div>
        )}

        <div style={{ flex: 1, minWidth: 0, paddingTop: 2 }}>
          <div style={{ fontSize: 17, fontWeight: 800, color: '#0f172a', display: '-webkit-box', WebkitBoxOrient: 'vertical', WebkitLineClamp: 2, overflow: 'hidden', overflowWrap: 'anywhere', textOverflow: 'ellipsis', whiteSpace: 'normal', lineHeight: 1.15, marginBottom: 10 }}>{member.name}</div>
          <div style={{ display: 'flex', gap: 10, alignItems: 'flex-start' }}>
            <div style={{ flex: 1, minWidth: 0, display: 'flex', gap: 10 }}>
              <div style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 8 }}>
                <CardField label={t.memberCard.registration} value={member.card_number} labelStyle={labelStyle} valueStyle={valueStyle} />
                <CardField label={t.memberCard.maritalStatus} value={cleanOptionalCardValue(member.marital_status_display) || member.marital_status} labelStyle={labelStyle} valueStyle={valueStyle} />
                <CardField label={t.memberCard.baptismDate} value={baptism} labelStyle={labelStyle} valueStyle={valueStyle} />
              </div>
              <div style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 8 }}>
                <CardField label={t.memberCard.cpf} value={formatCardCpf(member.cpf)} labelStyle={labelStyle} valueStyle={cpfStyle} />
                <CardField label={t.memberCard.birthDate} value={formatCardDateValue(member.birth_date)} labelStyle={labelStyle} valueStyle={valueStyle} />
              </div>
            </div>
            {validationUrl && (
              <div style={{ width: 98, flexShrink: 0, display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
                <div style={{ padding: 3, borderRadius: 6, background: '#ffffff', border: '1px solid #e2e8f0', display: 'inline-flex' }}>
                  <QRCodeSVG value={validationUrl} size={68} fgColor="#0f172a" bgColor="#ffffff" />
                </div>
                <div style={{ marginTop: 3, fontSize: 6.5, fontWeight: 700, color: '#475569', letterSpacing: 0.3, lineHeight: 1.2, textAlign: 'center', wordBreak: 'break-word', maxWidth: '100%' }}>
                  {qrPreview ? t.memberCard.qrPreviewLabel : qrCode}
                </div>
                <div style={{ marginTop: 2, fontSize: 5.8, color: '#64748b', lineHeight: 1.2, textAlign: 'center' }}>
                  {qrPreview ? t.memberCard.qrPreviewHint : t.memberCard.scanHint}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      <div style={{ position: 'absolute', bottom: rectangular ? 4 : 0, left: 0, right: 0, height: footerH, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 8, color: '#475569', fontWeight: 600, letterSpacing: 0.2 }}>
        {site || '?'}
      </div>
    </div>
  );
}

function BlackPremiumCardFront({ member, churchName, qrHash, qrPreview, rectangular }: MemberCardFacesProps) {
  const { t } = useLanguage();
  const [photoFailed, setPhotoFailed] = useState(false);
  useEffect(() => { setPhotoFailed(false); }, [member.photo]);
  const qrCode = resolveCardQrCode(member, qrHash, qrPreview);
  const validationUrl = qrPreview ? PREVIEW_QR_URL : qrCode ? memberQrValidationUrl(qrCode) : '';
  const baptism = formatCardDateValue(member.baptism_date);
  const site = resolveChurchSiteUrl();

  const labelStyle: React.CSSProperties = { fontSize: 9.5, color: BLACK_MUTED, textTransform: 'uppercase', letterSpacing: 0.35, lineHeight: 1.1 };
  const valueStyle: React.CSSProperties = { fontSize: 12.5, fontWeight: 700, color: BLACK_TEXT, lineHeight: 1.2, whiteSpace: 'nowrap' };
  const cpfStyle: React.CSSProperties = { ...valueStyle, fontSize: 11.5, letterSpacing: -0.1 };
  const goldValueStyle: React.CSSProperties = { ...valueStyle, color: BLACK_GOLD };
  const safe = rectangular ? 6 : 0;
  const headerH = 56;
  const footerH = 20;

  return (
    <div data-theme="BLACK_PREMIUM" style={{ width: CARD_W, height: CARD_H, background: `linear-gradient(135deg, ${BLACK_BG_TOP} 0%, ${BLACK_BG_BOTTOM} 100%)`, borderRadius: rectangular ? 0 : 12, overflow: 'hidden', border: `1px solid ${BLACK_GOLD_SOFT}`, boxShadow: rectangular ? 'none' : '0 8px 20px rgba(0,0,0,0.55)', fontFamily: "'Segoe UI', Roboto, Arial, sans-serif", position: 'relative', boxSizing: 'border-box' }}>
      <div style={{ height: headerH, padding: rectangular ? '8px 22px' : '6px 16px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: `1px solid ${BLACK_GOLD_SOFT}`, boxSizing: 'border-box' }}>
        <div style={{ minWidth: 0, paddingRight: 10 }}>
          <div style={{ fontSize: 14, fontWeight: 700, lineHeight: 1.15, color: BLACK_TEXT, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{churchName}</div>
          <div style={{ fontSize: 9, color: BLACK_GOLD, opacity: 0.95, marginTop: 2 }}>{t.memberCard.title}</div>
        </div>
        <img src={DEFAULT_CARD_HEADER_LOGO} alt="" crossOrigin="anonymous" loading="eager" decoding="sync"
          style={{ width: 42, height: 42, objectFit: 'contain', flexShrink: 0 }} />
      </div>

      <div style={{ padding: rectangular ? '12px 20px 10px' : '10px 14px 6px', display: 'flex', gap: 10, alignItems: 'flex-start', boxSizing: 'border-box', minHeight: CARD_H - headerH - footerH - safe }}>
        {member.photo && !photoFailed ? (
          <img src={member.photo} alt="" crossOrigin="anonymous" loading="eager" decoding="sync" onError={() => setPhotoFailed(true)}
            style={{ width: 82, height: 82, borderRadius: '50%', objectFit: 'cover', objectPosition: `${member.photo_position_x ?? 50}% ${member.photo_position_y ?? 50}%`, border: `2px solid ${BLACK_GOLD}`, background: '#23262d', flexShrink: 0, marginTop: 2 }} />
        ) : (
          <div style={{ width: 82, height: 82, borderRadius: '50%', background: '#1d2025', color: BLACK_GOLD, border: `2px solid ${BLACK_GOLD}`, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 32, fontWeight: 700, flexShrink: 0, marginTop: 2 }}>
            {member.name?.charAt(0)?.toUpperCase() || ''}
          </div>
        )}

        <div style={{ flex: 1, minWidth: 0, paddingTop: 2 }}>
          <div style={{ fontSize: 17, fontWeight: 800, color: BLACK_TEXT, display: '-webkit-box', WebkitBoxOrient: 'vertical', WebkitLineClamp: 2, overflow: 'hidden', overflowWrap: 'anywhere', textOverflow: 'ellipsis', whiteSpace: 'normal', lineHeight: 1.15, marginBottom: 10 }}>{member.name}</div>
          <div style={{ display: 'flex', gap: 10, alignItems: 'flex-start' }}>
            <div style={{ flex: 1, minWidth: 0, display: 'flex', gap: 10 }}>
              <div style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 8 }}>
                <CardField label={t.memberCard.registration} value={member.card_number} labelStyle={labelStyle} valueStyle={goldValueStyle} />
                <CardField label={t.memberCard.maritalStatus} value={cleanOptionalCardValue(member.marital_status_display) || member.marital_status} labelStyle={labelStyle} valueStyle={valueStyle} />
                <CardField label={t.memberCard.baptismDate} value={baptism} labelStyle={labelStyle} valueStyle={valueStyle} />
              </div>
              <div style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 8 }}>
                <CardField label={t.memberCard.cpf} value={formatCardCpf(member.cpf)} labelStyle={labelStyle} valueStyle={cpfStyle} />
                <CardField label={t.memberCard.birthDate} value={formatCardDateValue(member.birth_date)} labelStyle={labelStyle} valueStyle={valueStyle} />
              </div>
            </div>
            {validationUrl && (
              <div style={{ width: 98, flexShrink: 0, display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
                <div style={{ padding: 3, borderRadius: 6, background: '#ffffff', display: 'inline-flex' }}>
                  <QRCodeSVG value={validationUrl} size={68} fgColor="#0f1115" bgColor="#ffffff" />
                </div>
                <div style={{ marginTop: 3, fontSize: 6.5, fontWeight: 700, color: BLACK_GOLD, letterSpacing: 0.3, lineHeight: 1.2, textAlign: 'center', wordBreak: 'break-word', maxWidth: '100%' }}>
                  {qrPreview ? t.memberCard.qrPreviewLabel : qrCode}
                </div>
                <div style={{ marginTop: 2, fontSize: 5.8, color: BLACK_MUTED, lineHeight: 1.2, textAlign: 'center' }}>
                  {qrPreview ? t.memberCard.qrPreviewHint : t.memberCard.scanHint}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      <div style={{ position: 'absolute', bottom: rectangular ? 4 : 0, left: 0, right: 0, height: footerH, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 8, color: BLACK_GOLD, fontWeight: 600, letterSpacing: 0.2 }}>
        {site || '?'}
      </div>
    </div>
  );
}

export function MemberCardBack({ member, churchName, config, churchContact, cardTheme, qrHash, qrPreview, logoUrl, rectangular }: MemberCardFacesProps) {
  const theme = resolveCardTheme(cardTheme, config);
  if (theme === 'BLACK_PREMIUM') {
    return <BlackPremiumCardBack member={member} churchName={churchName} config={config} churchContact={churchContact} qrHash={qrHash} qrPreview={qrPreview} logoUrl={logoUrl} rectangular={rectangular} />;
  }
  return <ClassicCardBack member={member} churchName={churchName} config={config} churchContact={churchContact} qrHash={qrHash} qrPreview={qrPreview} logoUrl={logoUrl} rectangular={rectangular} />;
}

function ClassicCardBack({ churchName, config, churchContact, logoUrl, rectangular }: Omit<MemberCardFacesProps, 'cardTheme' | 'publicHash'>) {
  const { t } = useLanguage();
  const cfg = config ?? DEFAULT_CARD_CONFIG;
  const primary = cfg.card_primary_color || DEFAULT_CARD_CONFIG.card_primary_color;
  const secondary = cfg.card_secondary_color || DEFAULT_CARD_CONFIG.card_secondary_color;
  const logo = resolveChurchLogoUrl(logoUrl);
  const address = resolveChurchAddress(churchContact);
  const cnpj = formatCardCnpj(churchContact?.cnpj);
  const displayName = cleanCardValue(churchName) || 'Igreja';
  const validity = cardValidityDate(cfg);
  const safe = rectangular ? 6 : 0;
  const headerH = 44;
  const footerH = 32;

  return (
    <div style={{ width: CARD_W, height: CARD_H, background: '#ffffff', borderRadius: rectangular ? 0 : 12, overflow: 'hidden', border: '1px solid #dee2e6', boxShadow: rectangular ? 'none' : '0 8px 20px rgba(0,0,0,0.18)', fontFamily: "'Segoe UI', Roboto, Arial, sans-serif", position: 'relative', boxSizing: 'border-box' }}>
      <div style={{ height: headerH, background: `linear-gradient(90deg, ${primary} 0%, ${secondary} 100%)`, padding: rectangular ? '0 22px' : '0 16px', color: '#ffffff', display: 'flex', justifyContent: 'space-between', alignItems: 'center', boxSizing: 'border-box' }}>
        <div style={{ minWidth: 0, paddingRight: 10 }}>
          <div style={{ fontSize: 12, fontWeight: 700, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{displayName}</div>
          {cnpj && <div style={{ fontSize: 8, lineHeight: 1.2, opacity: 0.92 }}>CNPJ: {cnpj}</div>}
        </div>
        <div style={{ fontSize: 10, opacity: 0.92, flexShrink: 0 }}>{t.memberCard.backTitle}</div>
      </div>

      <div style={{ padding: rectangular ? '8px 22px 14px' : '5px 16px 10px', display: 'flex', flexDirection: 'column', height: CARD_H - headerH - footerH - safe, boxSizing: 'border-box' }}>
        <div style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '2px 0' }}>
          <div style={{ fontSize: 11, fontStyle: 'italic', fontWeight: 600, color: '#1e293b', textAlign: 'center', lineHeight: 1.3, width: '100%' }}>{STANDARD_BACK_VERSE}</div>
        </div>

        <div style={{ height: 1, background: 'linear-gradient(90deg, transparent, #cbd5e1, transparent)', margin: '3px 0' }} />

        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 3, textAlign: 'center' }}>
          <div style={{ width: '100%', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 2, margin: '0 auto', textAlign: 'center' }}>
            <img src={logo} alt="" crossOrigin="anonymous" loading="eager" decoding="sync" style={{ width: 44, height: 44, objectFit: 'contain', flexShrink: 0, borderRadius: 6 }} />
            <div style={{ width: '100%', maxWidth: '100%', fontSize: 13, fontWeight: 800, color: '#0f172a', lineHeight: 1.15, textAlign: 'center', overflowWrap: 'anywhere', boxSizing: 'border-box' }}>{displayName}</div>
          </div>
          <div>
            <div style={{ fontSize: 7, color: '#64748b', textTransform: 'uppercase', letterSpacing: 0.6, fontWeight: 700 }}>Sede / Local</div>
            <div style={{ fontSize: 9, color: '#0f172a', lineHeight: 1.3, marginTop: 1 }}>{address}</div>
          </div>
          <div>
            <div style={{ fontSize: 7, color: '#64748b', textTransform: 'uppercase', letterSpacing: 0.6, fontWeight: 700 }}>{t.memberCard.validity}</div>
            <div style={{ fontSize: 9.5, color: '#0f172a', fontWeight: 800, marginTop: 1 }}>{formatCardDate(validity)}</div>
          </div>
        </div>
      </div>

      <div style={{ position: 'absolute', bottom: rectangular ? 4 : 0, left: 0, right: 0, height: footerH, display: 'flex', alignItems: 'center', justifyContent: 'center', borderTop: '1px solid #e2e8f0', background: '#f8fafc', fontSize: 9, color: '#64748b', fontWeight: 600 }}>
        {t.memberCard.nationalValidity}
      </div>
    </div>
  );
}

interface BlackPremiumCardBackProps {
  member: Member;
  churchName: string;
  config?: CardConfig;
  churchContact?: ChurchContact;
  qrHash?: string | null;
  qrPreview?: boolean;
  logoUrl?: string | null;
  rectangular?: boolean;
}

function BlackPremiumCardBack({ churchName, churchContact, config, logoUrl, rectangular }: BlackPremiumCardBackProps) {
  const { t } = useLanguage();
  const cfg = config ?? DEFAULT_CARD_CONFIG;
  const logo = resolveChurchLogoUrl(logoUrl);
  const address = resolveChurchAddress(churchContact);
  const cnpj = formatCardCnpj(churchContact?.cnpj);
  const displayName = cleanCardValue(churchName) || 'Igreja';
  const validity = cardValidityDate(cfg);
  const safe = rectangular ? 6 : 0;
  const headerH = 44;
  const footerH = 32;

  return (
    <div style={{ width: CARD_W, height: CARD_H, background: `linear-gradient(135deg, ${BLACK_BG_TOP} 0%, ${BLACK_BG_BOTTOM} 100%)`, borderRadius: rectangular ? 0 : 12, overflow: 'hidden', border: `1px solid ${BLACK_GOLD_SOFT}`, boxShadow: rectangular ? 'none' : '0 8px 20px rgba(0,0,0,0.55)', fontFamily: "'Segoe UI', Roboto, Arial, sans-serif", position: 'relative', boxSizing: 'border-box' }}>
      <div style={{ height: headerH, padding: rectangular ? '0 22px' : '0 16px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: `1px solid ${BLACK_GOLD_SOFT}`, boxSizing: 'border-box' }}>
        <div style={{ minWidth: 0, paddingRight: 10 }}>
          <div style={{ fontSize: 12, fontWeight: 700, color: BLACK_TEXT, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{displayName}</div>
          {cnpj && <div style={{ fontSize: 8, lineHeight: 1.2, color: BLACK_GOLD }}>CNPJ: {cnpj}</div>}
        </div>
        <div style={{ fontSize: 10, color: BLACK_GOLD, letterSpacing: 1, textTransform: 'uppercase', flexShrink: 0 }}>{t.memberCard.backTitle}</div>
      </div>

      <div style={{ padding: rectangular ? '8px 22px 14px' : '5px 16px 10px', display: 'flex', flexDirection: 'column', height: CARD_H - headerH - footerH - safe, boxSizing: 'border-box' }}>
        <div style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '2px 0' }}>
          <div style={{ fontSize: 11, fontStyle: 'italic', fontWeight: 600, color: BLACK_TEXT, textAlign: 'center', lineHeight: 1.3, width: '100%' }}>{STANDARD_BACK_VERSE}</div>
        </div>

        <div style={{ height: 1, background: `linear-gradient(90deg, transparent, ${BLACK_GOLD_SOFT}, transparent)`, margin: '3px 0' }} />

        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 3, textAlign: 'center' }}>
          <div style={{ width: '100%', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 2, margin: '0 auto', textAlign: 'center' }}>
            <div style={{ width: 44, height: 44, borderRadius: 8, background: '#ffffff', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0, padding: 4, boxSizing: 'border-box' }}>
              <img src={logo} alt="" crossOrigin="anonymous" loading="eager" decoding="sync" style={{ width: '100%', height: '100%', objectFit: 'contain' }} />
            </div>
            <div style={{ width: '100%', maxWidth: '100%', fontSize: 13, fontWeight: 800, color: BLACK_TEXT, lineHeight: 1.15, textAlign: 'center', overflowWrap: 'anywhere', boxSizing: 'border-box' }}>{displayName}</div>
          </div>
          <div>
            <div style={{ fontSize: 7, color: BLACK_MUTED, textTransform: 'uppercase', letterSpacing: 0.6, fontWeight: 700 }}>Sede / Local</div>
            <div style={{ fontSize: 9, color: BLACK_TEXT, lineHeight: 1.3, marginTop: 1 }}>{address}</div>
          </div>
          <div>
            <div style={{ fontSize: 7, color: BLACK_MUTED, textTransform: 'uppercase', letterSpacing: 0.6, fontWeight: 700 }}>{t.memberCard.validity}</div>
            <div style={{ fontSize: 9.5, color: BLACK_TEXT, fontWeight: 800, marginTop: 1 }}>{formatCardDate(validity)}</div>
          </div>
        </div>
      </div>

      <div style={{ position: 'absolute', bottom: rectangular ? 4 : 0, left: 0, right: 0, height: footerH, display: 'flex', alignItems: 'center', justifyContent: 'center', borderTop: `1px solid ${BLACK_GOLD_FAINT}`, fontSize: 9, color: BLACK_GOLD, fontWeight: 600 }}>
        {t.memberCard.nationalValidity}
      </div>
    </div>
  );
}

interface MemberCardProps extends MemberCardFacesProps {
  interactive?: boolean;
}

const MemberCard = forwardRef<HTMLDivElement, MemberCardProps>(
  ({ member, churchName, config, churchContact, cardTheme, publicHash, qrHash, qrPreview, logoUrl, interactive = true, rectangular = false }, ref) => {
    const { t } = useLanguage();
    const [flipped, setFlipped] = useState(false);
    const theme = resolveCardTheme(cardTheme, config);

    return (
      <div
        ref={ref}
        style={{ width: CARD_W, height: CARD_H, perspective: 1200 }}
        onClick={interactive ? () => setFlipped((v) => !v) : undefined}
        title={interactive ? t.memberCard.flipHint : undefined}
        role={interactive ? 'button' : undefined}
        data-testid="member-card-flip"
        data-theme={theme}
      >
        <div style={{ position: 'relative', width: CARD_W, height: CARD_H, transformStyle: 'preserve-3d', transition: 'transform 0.45s ease', transform: flipped ? 'rotateY(180deg)' : 'rotateY(0deg)', cursor: interactive ? 'pointer' : 'default' }}>
          <div style={{ position: 'absolute', inset: 0, backfaceVisibility: 'hidden', WebkitBackfaceVisibility: 'hidden' }}>
            <MemberCardFront member={member} churchName={churchName} config={config} churchContact={churchContact} cardTheme={cardTheme} qrHash={qrHash} qrPreview={qrPreview} rectangular={rectangular} />
          </div>
          <div style={{ position: 'absolute', inset: 0, backfaceVisibility: 'hidden', WebkitBackfaceVisibility: 'hidden', transform: 'rotateY(180deg)' }}>
            <MemberCardBack member={member} churchName={churchName} config={config} churchContact={churchContact} cardTheme={cardTheme} publicHash={publicHash} qrHash={qrHash} qrPreview={qrPreview} logoUrl={logoUrl} rectangular={rectangular} />
          </div>
        </div>
      </div>
    );
  }
);

MemberCard.displayName = 'MemberCard';

export const MemberCardPair = forwardRef<HTMLDivElement, MemberCardFacesProps>(
  ({ member, churchName, config, churchContact, cardTheme, publicHash, qrHash, qrPreview, logoUrl, rectangular }, ref) => {
    return (
      <div ref={ref} style={{ width: CARD_W, display: 'flex', flexDirection: 'column', gap: 14, background: 'transparent' }}>
        <MemberCardFront member={member} churchName={churchName} config={config} churchContact={churchContact} cardTheme={cardTheme} qrHash={qrHash} qrPreview={qrPreview} rectangular={rectangular} />
        <MemberCardBack member={member} churchName={churchName} config={config} churchContact={churchContact} cardTheme={cardTheme} publicHash={publicHash} qrHash={qrHash} qrPreview={qrPreview} logoUrl={logoUrl} rectangular={rectangular} />
      </div>
    );
  }
);

MemberCardPair.displayName = 'MemberCardPair';

export default MemberCard;
