import React, { useMemo, useState } from 'react';
import {
  Check,
  Copy,
  ExternalLink,
  FileDown,
  Image as ImageIcon,
  ImageDown,
  MessageCircle,
  Share2,
  X,
} from 'lucide-react';
import type { BodyCompositionReading, CoachProfile, Customer, FollowUp } from '../types';
import {
  buildReportHtml,
  copyReportPngToClipboard,
  downloadReportAsPng,
  printReportAsPdf,
  renderReportPngBlob,
} from '../services/reportService';
import type { WellnessCalculationResult } from '../services/progressService';
import {
  buildWhatsAppHref,
  normalizeCountryCode,
  normalizePhoneForWhatsApp,
} from '../services/whatsappService';

export interface VoiceWhatsAppDraftPayload {
  customer: Customer;
  messageType: 'report' | 'certificate' | 'followup' | 'custom';
  phone: string;
  defaultCountryCode: string;
  message: string;
  graphicalHtml?: string;
  latest?: BodyCompositionReading | null;
  previous?: BodyCompositionReading | null;
  readingsHistory?: BodyCompositionReading[];
  wellness?: WellnessCalculationResult | null;
  coachNote?: string;
  followUp?: FollowUp | null;
}

interface VoiceWhatsAppDispatchModalProps {
  coach: CoachProfile;
  draft: VoiceWhatsAppDraftPayload;
  onClose: () => void;
  onSaveCustomerPhone?: (customerId: string, phone: string) => void;
}

export const VoiceWhatsAppDispatchModal: React.FC<VoiceWhatsAppDispatchModalProps> = ({
  coach,
  draft,
  onClose,
  onSaveCustomerPhone,
}) => {
  const [phoneInput, setPhoneInput] = useState(draft.phone);
  const [message, setMessage] = useState(draft.message);
  const [viewMode, setViewMode] = useState<'text' | 'card'>('text');
  const [copiedText, setCopiedText] = useState(false);
  const [copiedCard, setCopiedCard] = useState(false);
  const [phoneSaved, setPhoneSaved] = useState(false);
  const [notice, setNotice] = useState('');

  const defaultCC = normalizeCountryCode(draft.defaultCountryCode);
  const isReportType = draft.messageType === 'report' || draft.messageType === 'certificate';
  const hasGraphical = Boolean(draft.graphicalHtml);

  const normalized = useMemo(
    () => normalizePhoneForWhatsApp(phoneInput, defaultCC),
    [phoneInput, defaultCC]
  );

  const waHref = useMemo(
    () => (normalized.isValid ? buildWhatsAppHref(normalized.digits, message) : '#'),
    [normalized.isValid, normalized.digits, message]
  );

  const phoneChanged = Boolean(
    onSaveCustomerPhone &&
      phoneInput.trim() &&
      phoneInput.trim() !== (draft.customer.phone || '').trim()
  );

  const supportsFileShare = useMemo(() => {
    if (typeof navigator === 'undefined' || typeof navigator.canShare !== 'function') {
      return false;
    }
    try {
      const probe = new File([''], 'report.png', { type: 'image/png' });
      return navigator.canShare({ files: [probe] });
    } catch {
      return false;
    }
  }, []);

  const persistPhoneIfChanged = () => {
    if (phoneChanged && !phoneSaved && normalized.isValid) {
      onSaveCustomerPhone?.(draft.customer.id, normalized.display);
      setPhoneInput(normalized.display);
      setPhoneSaved(true);
    }
  };

  const handleCopyText = async () => {
    try {
      await navigator.clipboard.writeText(message);
      setCopiedText(true);
      setNotice('WhatsApp message copied to clipboard.');
      setTimeout(() => setCopiedText(false), 2200);
    } catch {
      setCopiedText(false);
    }
  };

  const handleCopyCardImage = async () => {
    if (!isReportType) return;
    const ok = await copyReportPngToClipboard({
      coach,
      customer: draft.customer,
      latest: draft.latest || null,
      previous: draft.previous || null,
      wellness: draft.wellness || null,
      coachNote: draft.coachNote,
      reportType: draft.messageType === 'certificate' ? 'certificate' : 'summary',
    });
    if (ok) {
      setCopiedCard(true);
      setNotice('Report PNG card copied — paste directly (Ctrl+V / Cmd+V) in WhatsApp Web.');
      setTimeout(() => setCopiedCard(false), 2600);
    } else {
      const filename = downloadReportAsPng({
        coach,
        customer: draft.customer,
        latest: draft.latest || null,
        previous: draft.previous || null,
        wellness: draft.wellness || null,
        coachNote: draft.coachNote,
        reportType: draft.messageType === 'certificate' ? 'certificate' : 'summary',
      });
      setNotice(
        filename
          ? `Clipboard image copy is restricted here — downloaded ${filename} so you can attach it in WhatsApp.`
          : 'Downloaded PNG card so you can attach it in WhatsApp.'
      );
    }
  };

  const handleSavePdf = () => {
    if (!isReportType) return;
    const reportType = draft.messageType === 'certificate' ? 'certificate' : 'summary';
    const html = buildReportHtml({
      coach,
      customer: draft.customer,
      latest: draft.latest || null,
      previous: draft.previous || null,
      readingsHistory: draft.readingsHistory || [],
      wellness: draft.wellness || null,
      coachNote: draft.coachNote || '',
      reportType,
    });
    printReportAsPdf(
      `${draft.customer.name} — ${
        reportType === 'certificate' ? 'Best Progress Recognition' : 'Wellness Report'
      }`,
      html
    );
    setNotice('Opened print-to-PDF view — save as PDF and attach in WhatsApp.');
  };

  const handleNativeShare = async () => {
    if (!isReportType || typeof navigator.share !== 'function') return;
    const rendered = await renderReportPngBlob({
      coach,
      customer: draft.customer,
      latest: draft.latest || null,
      previous: draft.previous || null,
      wellness: draft.wellness || null,
      coachNote: draft.coachNote,
      reportType: draft.messageType === 'certificate' ? 'certificate' : 'summary',
    });
    if (!rendered) return;
    try {
      const file = new File([rendered.blob], rendered.filename, { type: 'image/png' });
      await navigator.share({
        title: `${draft.customer.name} — Wellness Report`,
        text: message,
        files: [file],
      });
      persistPhoneIfChanged();
      setNotice('Shared report card and message via your device share sheet.');
    } catch {
      // User canceled native share sheet
    }
  };

  const handleDownloadAndLaunch = (e: React.MouseEvent<HTMLAnchorElement>) => {
    if (!normalized.isValid) {
      e.preventDefault();
      setNotice(normalized.error || 'Please enter a valid WhatsApp phone number first.');
      return;
    }
    persistPhoneIfChanged();
    if (isReportType) {
      const filename = downloadReportAsPng({
        coach,
        customer: draft.customer,
        latest: draft.latest || null,
        previous: draft.previous || null,
        wellness: draft.wellness || null,
        coachNote: draft.coachNote,
        reportType: draft.messageType === 'certificate' ? 'certificate' : 'summary',
      });
      setNotice(
        filename
          ? `Downloaded ${filename} and opened WhatsApp for ${normalized.display} — attach the card and hit Send.`
          : `Opened WhatsApp for ${normalized.display} with your formatted message.`
      );
    }
  };

  const handleLaunchTextOnly = (e: React.MouseEvent<HTMLAnchorElement>) => {
    if (!normalized.isValid) {
      e.preventDefault();
      setNotice(normalized.error || 'Please enter a valid WhatsApp phone number first.');
      return;
    }
    persistPhoneIfChanged();
    setNotice(`Opened WhatsApp chat for ${normalized.display} — review and click Send.`);
  };

  const typeSubtitle =
    draft.messageType === 'certificate'
      ? 'Progress Recognition Certificate'
      : draft.messageType === 'report'
      ? 'Wellness & Body Composition Report'
      : draft.messageType === 'followup'
      ? 'Follow-up Check-in Reminder'
      : 'Coach WhatsApp Message';

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#0F2A1D]/60 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label="Send Customer WhatsApp"
    >
      <div className="w-full max-w-2xl rounded-2xl bg-white border border-[#C9D8C7] shadow-2xl overflow-hidden flex flex-col max-h-[92vh]">
        {/* Header */}
        <div className="flex items-center justify-between gap-3 px-5 py-3.5 bg-[#0F2A1D] text-[#F5F9EF]">
          <div className="flex items-center gap-2.5 min-w-0">
            <MessageCircle className="w-4 h-4 text-[#86EFAC] shrink-0" />
            <div className="min-w-0">
              <h2 className="text-sm font-bold truncate">
                Ready to WhatsApp — {draft.customer.name}
              </h2>
              <p className="text-[11px] text-[#AEC3B0] truncate">
                {typeSubtitle} · Free pre-filled coach chat
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-[#AEC3B0] hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
            aria-label="Close WhatsApp dialog"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="p-5 space-y-4 overflow-y-auto">
          {hasGraphical && (
            <div className="flex items-center gap-1 p-1 rounded-xl bg-[#F2F6EE] border border-[#C9D8C7]">
              <button
                type="button"
                onClick={() => setViewMode('text')}
                className={`flex-1 rounded-lg px-3 py-2 text-xs font-bold transition-colors whitespace-nowrap cursor-pointer ${
                  viewMode === 'text'
                    ? 'bg-[#375534] text-[#F5F9EF]'
                    : 'text-[#4A6650] hover:text-[#0F2A1D]'
                }`}
              >
                WhatsApp Message
              </button>
              <button
                type="button"
                onClick={() => setViewMode('card')}
                className={`flex-1 rounded-lg px-3 py-2 text-xs font-bold transition-colors whitespace-nowrap cursor-pointer ${
                  viewMode === 'card'
                    ? 'bg-[#375534] text-[#F5F9EF]'
                    : 'text-[#4A6650] hover:text-[#0F2A1D]'
                }`}
              >
                Visual Report Card Preview
              </button>
            </div>
          )}

          {/* Customer WhatsApp Phone Input */}
          <div>
            <div className="flex items-center justify-between gap-2 mb-1">
              <label
                htmlFor="wa-customer-phone"
                className="block text-xs font-semibold text-[#4A6650]"
              >
                Customer WhatsApp Number
              </label>
              {phoneChanged && !phoneSaved && normalized.isValid && (
                <button
                  type="button"
                  onClick={() => {
                    onSaveCustomerPhone?.(draft.customer.id, normalized.display);
                    setPhoneInput(normalized.display);
                    setPhoneSaved(true);
                    setNotice(`Saved ${normalized.display} to ${draft.customer.name}'s profile.`);
                  }}
                  className="text-[11px] font-bold text-[#375534] hover:underline cursor-pointer whitespace-nowrap"
                >
                  Save to profile
                </button>
              )}
            </div>
            <input
              id="wa-customer-phone"
              type="tel"
              value={phoneInput}
              onChange={(e) => {
                setPhoneInput(e.target.value);
                setPhoneSaved(false);
              }}
              placeholder={`${defaultCC} 98765 43210`}
              className="w-full rounded-xl border border-[#C9D8C7] px-3.5 py-2.5 text-sm font-medium text-[#0F2A1D] tabular-nums focus:outline-none focus:border-[#375534]"
            />
            <div className="mt-1.5 flex flex-wrap items-center justify-between gap-2 text-[11px]">
              {normalized.isValid ? (
                <span className="text-[#375534] font-medium tabular-nums">
                  WhatsApp destination: <strong className="text-[#0F2A1D]">{normalized.display}</strong> · Default country code {defaultCC}
                </span>
              ) : (
                <span className="text-[#B45309] font-medium">
                  {normalized.error || `No phone saved yet — enter a number (default ${defaultCC} applies automatically).`}
                </span>
              )}
              {draft.followUp?.due_at && (
                <span className="text-[#4A6650] tabular-nums">
                  Follow-up due {draft.followUp.due_at.slice(0, 10)}
                </span>
              )}
            </div>
          </div>

          {notice && (
            <div className="rounded-xl bg-[#375534] text-[#F5F9EF] px-3.5 py-2 text-xs font-semibold">
              {notice}
            </div>
          )}

          {viewMode === 'card' && draft.graphicalHtml ? (
            <div className="rounded-xl border border-[#C9D8C7] bg-[#F8FAF6] p-3 max-h-[320px] overflow-y-auto">
              <div dangerouslySetInnerHTML={{ __html: draft.graphicalHtml }} />
            </div>
          ) : (
            <div>
              <div className="flex items-center justify-between gap-2 mb-1">
                <label
                  htmlFor="wa-message-body"
                  className="block text-xs font-semibold text-[#4A6650]"
                >
                  Pre-Filled Message
                </label>
                <span className="text-[11px] text-[#4A6650] tabular-nums">
                  {message.length} chars · *bold* &amp; _italic_ ready for WhatsApp
                </span>
              </div>
              <textarea
                id="wa-message-body"
                rows={10}
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                className="w-full rounded-xl border border-[#C9D8C7] px-3.5 py-2.5 text-xs text-[#0F2A1D] font-mono leading-relaxed focus:outline-none focus:border-[#375534]"
              />
            </div>
          )}
        </div>

        {/* Footer Actions */}
        <div className="px-5 py-3.5 bg-[#F2F6EE] border-t border-[#C9D8C7] flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => void handleCopyText()}
              className="inline-flex items-center gap-1.5 min-h-[40px] rounded-xl border border-[#C9D8C7] bg-white px-3 py-2 text-xs font-semibold text-[#0F2A1D] hover:bg-[#E3EED4]/60 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {copiedText ? (
                <>
                  <Check className="w-3.5 h-3.5 text-[#375534]" />
                  Copied
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5" />
                  Copy Text
                </>
              )}
            </button>

            {isReportType && (
              <>
                <button
                  type="button"
                  onClick={() => void handleCopyCardImage()}
                  className="inline-flex items-center gap-1.5 min-h-[40px] rounded-xl border border-[#C9D8C7] bg-white px-3 py-2 text-xs font-semibold text-[#0F2A1D] hover:bg-[#E3EED4]/60 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  title="Copy PNG report card to clipboard for Ctrl+V paste in WhatsApp Web"
                >
                  {copiedCard ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-[#375534]" />
                      Card Copied
                    </>
                  ) : (
                    <>
                      <ImageIcon className="w-3.5 h-3.5" />
                      Copy PNG
                    </>
                  )}
                </button>
                <button
                  type="button"
                  onClick={handleSavePdf}
                  className="inline-flex items-center gap-1.5 min-h-[40px] rounded-xl border border-[#C9D8C7] bg-white px-3 py-2 text-xs font-semibold text-[#4A6650] hover:text-[#0F2A1D] hover:bg-[#E3EED4]/60 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  title="Open printable PDF report to save and attach in WhatsApp"
                >
                  <FileDown className="w-3.5 h-3.5" />
                  Save PDF
                </button>
                {supportsFileShare && (
                  <button
                    type="button"
                    onClick={() => void handleNativeShare()}
                    className="inline-flex items-center gap-1.5 min-h-[40px] rounded-xl border border-[#C9D8C7] bg-white px-3 py-2 text-xs font-semibold text-[#0F2A1D] hover:bg-[#E3EED4]/60 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <Share2 className="w-3.5 h-3.5" />
                    Share Card
                  </button>
                )}
              </>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <a
              href={waHref}
              target="_blank"
              rel="noopener noreferrer"
              aria-disabled={!normalized.isValid}
              onClick={handleLaunchTextOnly}
              className={`inline-flex items-center gap-1.5 min-h-[40px] rounded-xl px-4 py-2 text-xs font-bold transition-colors whitespace-nowrap shrink-0 ${
                !normalized.isValid
                  ? 'bg-[#C9D8C7] text-[#4A6650] cursor-not-allowed'
                  : isReportType
                  ? 'border border-[#375534] bg-white text-[#0F2A1D] hover:bg-[#E3EED4]/70'
                  : 'bg-[#15803D] text-white hover:bg-[#166534]'
              }`}
            >
              <ExternalLink className="w-3.5 h-3.5" />
              Open in WhatsApp
            </a>

            {isReportType && (
              <a
                href={waHref}
                target="_blank"
                rel="noopener noreferrer"
                aria-disabled={!normalized.isValid}
                onClick={handleDownloadAndLaunch}
                className={`inline-flex items-center gap-1.5 min-h-[40px] rounded-xl px-4 py-2 text-xs font-bold transition-colors whitespace-nowrap shrink-0 ${
                  !normalized.isValid
                    ? 'bg-[#C9D8C7] text-[#4A6650] cursor-not-allowed'
                    : 'bg-[#15803D] text-white hover:bg-[#166534]'
                }`}
              >
                <ImageDown className="w-3.5 h-3.5" />
                Download PNG &amp; Open WhatsApp
              </a>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
