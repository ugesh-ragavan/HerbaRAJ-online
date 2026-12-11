import React, { useMemo, useState } from 'react';
import { Check, Copy, ExternalLink, ImageDown, Mail, X } from 'lucide-react';
import type { BodyCompositionReading, CoachProfile, Customer } from '../types';
import {
  buildGmailComposeHref,
  buildMailtoHref,
  copyRichHtmlToClipboard,
  downloadReportAsPng,
} from '../services/reportService';
import type { WellnessCalculationResult } from '../services/progressService';

export interface VoiceEmailDraftPayload {
  customer: Customer;
  emailType: 'report' | 'certificate' | 'followup' | 'custom';
  to: string;
  subject: string;
  body: string;
  graphicalHtml?: string;
  latest?: BodyCompositionReading | null;
  previous?: BodyCompositionReading | null;
  wellness?: WellnessCalculationResult | null;
  coachNote?: string;
}

interface VoiceEmailDispatchModalProps {
  coach: CoachProfile;
  draft: VoiceEmailDraftPayload;
  onClose: () => void;
  onSaveCustomerEmail?: (customerId: string, email: string) => void;
}

export const VoiceEmailDispatchModal: React.FC<VoiceEmailDispatchModalProps> = ({
  coach,
  draft,
  onClose,
  onSaveCustomerEmail,
}) => {
  const [to, setTo] = useState(draft.to);
  const [subject, setSubject] = useState(draft.subject);
  const [body, setBody] = useState(draft.body);
  const [viewMode, setViewMode] = useState<'text' | 'html'>('text');
  const [copied, setCopied] = useState(false);
  const [emailSaved, setEmailSaved] = useState(false);
  const [notice, setNotice] = useState('');

  const hasGraphical = Boolean(draft.graphicalHtml);
  const isReportType = draft.emailType === 'report' || draft.emailType === 'certificate';
  const emailChanged = Boolean(
    onSaveCustomerEmail && to.trim() && to.trim() !== (draft.customer.email || '').trim()
  );

  const mailtoHref = useMemo(() => buildMailtoHref(to, subject, body), [to, subject, body]);
  const gmailHref = useMemo(() => buildGmailComposeHref(to, subject, body), [to, subject, body]);

  const handleCopy = async () => {
    if (viewMode === 'html' && draft.graphicalHtml) {
      const ok = await copyRichHtmlToClipboard(draft.graphicalHtml, body);
      setCopied(ok);
      if (ok) {
        setNotice('Graphical HTML copied! Paste (Ctrl+V / Cmd+V) into Gmail.');
        setTimeout(() => setCopied(false), 2400);
      }
      return;
    }
    try {
      await navigator.clipboard.writeText(`To: ${to}\nSubject: ${subject}\n\n${body}`);
      setCopied(true);
      setTimeout(() => setCopied(false), 2200);
    } catch {
      setCopied(false);
    }
  };

  const handleDownloadAndGmail = () => {
    if (!isReportType) return;
    const filename = downloadReportAsPng({
      coach,
      customer: draft.customer,
      latest: draft.latest || null,
      previous: draft.previous || null,
      wellness: draft.wellness || null,
      coachNote: draft.coachNote,
      reportType: draft.emailType === 'certificate' ? 'certificate' : 'summary',
    });
    setNotice(
      filename
        ? `Downloaded ${filename} and opened Gmail with To, Subject & Body pre-filled.`
        : 'Downloaded PNG and opened Gmail with To, Subject & Body pre-filled.'
    );
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-deep-forest/60 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label="Send Customer Email"
    >
      <div className="w-full max-w-2xl rounded-2xl bg-white border border-soft-border shadow-2xl overflow-hidden flex flex-col max-h-[92vh]">
        <div className="flex items-center justify-between gap-3 px-5 py-3.5 bg-deep-forest text-light-text">
          <div className="flex items-center gap-2 min-w-0">
            <Mail className="w-4 h-4 text-mist-sage shrink-0" />
            <div className="min-w-0">
              <h2 className="text-sm font-bold truncate">
                Ready to Email — {draft.customer.name}
              </h2>
              <p className="text-[11px] text-mist-sage truncate">
                Prepared automatically by Herba · Review and click Open Gmail to send
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded-lg text-mist-sage hover:text-white hover:bg-white/10 cursor-pointer"
            aria-label="Close email dialog"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-3.5 overflow-y-auto">
          {hasGraphical && (
            <div className="flex items-center gap-1.5 p-1 rounded-xl bg-inner-page border border-soft-border">
              <button
                type="button"
                onClick={() => setViewMode('text')}
                className={`flex-1 rounded-lg px-3 py-1.5 text-xs font-bold cursor-pointer ${
                  viewMode === 'text'
                    ? 'bg-rich-moss text-light-text'
                    : 'text-muted-text hover:text-deep-forest'
                }`}
              >
                Email Text (Auto-Loaded in Gmail)
              </button>
              <button
                type="button"
                onClick={() => setViewMode('html')}
                className={`flex-1 rounded-lg px-3 py-1.5 text-xs font-bold cursor-pointer ${
                  viewMode === 'html'
                    ? 'bg-rich-moss text-light-text'
                    : 'text-muted-text hover:text-deep-forest'
                }`}
              >
                Graphical Card Preview
              </button>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <div className="flex items-center justify-between gap-2 mb-1">
                <label className="block text-xs font-semibold text-muted-text">
                  Customer Email
                </label>
                {emailChanged && !emailSaved && (
                  <button
                    type="button"
                    onClick={() => {
                      onSaveCustomerEmail?.(draft.customer.id, to.trim());
                      setEmailSaved(true);
                      setNotice(`Saved ${to.trim()} to ${draft.customer.name}'s profile.`);
                    }}
                    className="text-[11px] font-bold text-rich-moss hover:underline cursor-pointer"
                  >
                    Save to profile
                  </button>
                )}
              </div>
              <input
                type="email"
                value={to}
                onChange={(e) => {
                  setTo(e.target.value);
                  setEmailSaved(false);
                }}
                placeholder="customer@example.com"
                className="w-full rounded-xl border border-soft-border px-3 py-2 text-xs text-deep-forest focus:outline-none focus:border-rich-moss"
              />
              {!to.trim() && (
                <p className="text-[11px] text-[#B45309] mt-1">
                  No email saved on profile yet — enter one above to pre-fill Gmail.
                </p>
              )}
            </div>
            <div>
              <label className="block text-xs font-semibold text-muted-text mb-1">Subject</label>
              <input
                type="text"
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                className="w-full rounded-xl border border-soft-border px-3 py-2 text-xs text-deep-forest focus:outline-none focus:border-rich-moss"
              />
            </div>
          </div>

          {notice && (
            <div className="rounded-xl bg-rich-moss text-light-text px-3.5 py-2 text-xs font-semibold">
              {notice}
            </div>
          )}

          {viewMode === 'html' && draft.graphicalHtml ? (
            <div className="rounded-xl border border-soft-border bg-inner-page p-3 max-h-[310px] overflow-y-auto">
              <div dangerouslySetInnerHTML={{ __html: draft.graphicalHtml }} />
            </div>
          ) : (
            <div>
              <label className="block text-xs font-semibold text-muted-text mb-1">
                Message Body
              </label>
              <textarea
                rows={10}
                value={body}
                onChange={(e) => setBody(e.target.value)}
                className="w-full rounded-xl border border-soft-border px-3 py-2 text-xs text-deep-forest font-mono leading-relaxed focus:outline-none focus:border-rich-moss"
              />
            </div>
          )}
        </div>

        <div className="px-5 py-3.5 bg-inner-page border-t border-soft-border flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => void handleCopy()}
              className="inline-flex items-center gap-1.5 rounded-xl border border-soft-border bg-white px-3 py-2 text-xs font-semibold text-deep-forest hover:bg-botanical-cream/60 cursor-pointer"
            >
              {copied ? (
                <>
                  <Check className="w-3.5 h-3.5 text-rich-moss" />
                  Copied
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5" />
                  {viewMode === 'html' ? 'Copy HTML' : 'Copy'}
                </>
              )}
            </button>
            <a
              href={mailtoHref}
              target="_top"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 rounded-xl border border-soft-border bg-white px-3 py-2 text-xs font-semibold text-muted-text hover:text-deep-forest"
            >
              Default Mail App
            </a>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <a
              href={gmailHref}
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => {
                if (emailChanged && !emailSaved) {
                  onSaveCustomerEmail?.(draft.customer.id, to.trim());
                  setEmailSaved(true);
                }
                setNotice('Loaded To, Subject & Body into Gmail — review and click Send in Gmail.');
              }}
              className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold whitespace-nowrap ${
                isReportType
                  ? 'border border-rich-moss bg-white text-deep-forest hover:bg-botanical-cream/70'
                  : 'bg-rich-moss text-light-text hover:bg-deep-forest'
              }`}
            >
              <ExternalLink className="w-3.5 h-3.5" />
              Load in Gmail
            </a>
            {isReportType && (
              <a
                href={gmailHref}
                target="_blank"
                rel="noopener noreferrer"
                onClick={handleDownloadAndGmail}
                className="inline-flex items-center gap-1.5 rounded-xl bg-rich-moss px-4 py-2 text-xs font-bold text-light-text hover:bg-deep-forest whitespace-nowrap"
              >
                <ImageDown className="w-3.5 h-3.5" />
                Download PNG &amp; Load Gmail
              </a>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
