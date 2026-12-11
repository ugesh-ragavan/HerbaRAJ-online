import React, { useEffect, useMemo, useState } from 'react';
import { Check, Copy, ExternalLink, FileDown, ImageDown, Mail, Save, Trash2, X } from 'lucide-react';
import type {
  BodyCompositionReading,
  CoachProfile,
  Customer,
  CustomerPhoto,
  SavedReport,
} from '../types';
import {
  ACTIVITY_FACTORS,
  GOAL_MULTIPLIERS,
  calculateWellnessMetrics,
} from '../services/progressService';
import {
  buildGmailComposeHref,
  buildGraphicalEmailHtml,
  buildMailtoHref,
  buildReportEmailDraft,
  buildReportHtml,
  copyReportPngToClipboard,
  copyRichHtmlToClipboard,
  downloadReportAsPng,
  printReportAsPdf,
} from '../services/reportService';
import { TrendChartSvg } from '../components/TrendChartSvg';

interface ReportsPageProps {
  coach: CoachProfile;
  customers: Customer[];
  readings: BodyCompositionReading[];
  customerPhotos: CustomerPhoto[];
  savedReports: SavedReport[];
  selectedCustomerId: string;
  onSelectCustomer: (id: string) => void;
  onSaveReport: (report: Omit<SavedReport, 'id'>) => void;
  onDeleteReport: (id: string) => void;
  voiceOverride?: {
    reportType?: 'summary' | 'certificate';
    coachNote?: string;
    nonce: number;
  } | null;
}

export const ReportsPage: React.FC<ReportsPageProps> = ({
  coach,
  customers,
  readings,
  customerPhotos,
  savedReports,
  selectedCustomerId,
  onSelectCustomer,
  onSaveReport,
  onDeleteReport,
  voiceOverride = null,
}) => {
  const [reportType, setReportType] = useState<'summary' | 'certificate'>('summary');
  const [activityLevel, setActivityLevel] = useState('moderately_active');
  const [goalType, setGoalType] = useState('gentle_fat_loss');
  const [proteinFactor, setProteinFactor] = useState(1.6);
  const [coachNote, setCoachNote] = useState('');
  const [includePhotos, setIncludePhotos] = useState(true);
  const [viewingSavedId, setViewingSavedId] = useState<string | null>(null);
  const [emailModalOpen, setEmailModalOpen] = useState(false);
  const [emailFormat, setEmailFormat] = useState<'text' | 'html'>('text');
  const [emailTo, setEmailTo] = useState('');
  const [emailSubject, setEmailSubject] = useState('');
  const [emailBody, setEmailBody] = useState('');
  const [copiedDraft, setCopiedDraft] = useState(false);
  const [attachmentNotice, setAttachmentNotice] = useState('');

  const customer = useMemo(
    () => customers.find((c) => c.id === selectedCustomerId) || customers[0] || null,
    [customers, selectedCustomerId]
  );

  const custReadings = useMemo(() => {
    if (!customer) return [];
    return readings
      .filter((r) => r.customer_id === customer.id)
      .sort((a, b) => b.measured_at.localeCompare(a.measured_at));
  }, [customer, readings]);

  const [selectedReadingId, setSelectedReadingId] = useState<string>('');
  const activeReadingIdx = useMemo(() => {
    if (!selectedReadingId) return 0;
    const idx = custReadings.findIndex((r) => r.id === selectedReadingId);
    return idx >= 0 ? idx : 0;
  }, [custReadings, selectedReadingId]);

  const latest = custReadings[activeReadingIdx] || null;
  const previous = custReadings[activeReadingIdx + 1] || null;

  const wellness = useMemo(() => {
    if (!customer) return null;
    return calculateWellnessMetrics({
      weight_kg: latest?.body_weight_kg ?? customer.current_weight_kg ?? null,
      height_cm: customer.height_cm ?? null,
      age: customer.age ?? null,
      gender: customer.gender,
      supplied_bmi: latest?.bmi ?? null,
      supplied_bmr_kcal: latest?.bmr_kcal ?? null,
      activity_level: activityLevel,
      goal_type: goalType,
      protein_factor: proteinFactor,
      fat_percent: 0.3,
    });
  }, [customer, latest, activityLevel, goalType, proteinFactor]);

  useEffect(() => {
    if (!voiceOverride) return;
    if (voiceOverride.reportType) setReportType(voiceOverride.reportType);
    if (voiceOverride.coachNote !== undefined) setCoachNote(voiceOverride.coachNote);
    setViewingSavedId(null);
  }, [voiceOverride]);

  const beforePhoto = useMemo(() => {
    if (!customer) return null;
    return (
      customerPhotos.find((p) => p.customer_id === customer.id && p.photo_type === 'before') ||
      null
    );
  }, [customer, customerPhotos]);

  const latestAfterPhoto = useMemo(() => {
    if (!customer) return null;
    return (
      customerPhotos
        .filter((p) => p.customer_id === customer.id && p.photo_type === 'after')
        .sort(
          (a, b) =>
            b.captured_date.localeCompare(a.captured_date) ||
            b.created_at.localeCompare(a.created_at)
        )[0] || null
    );
  }, [customer, customerPhotos]);

  const liveHtml = useMemo(() => {
    if (!customer) return '';
    return buildReportHtml({
      coach,
      customer,
      latest,
      previous,
      readingsHistory: custReadings,
      wellness,
      coachNote,
      reportType,
      beforePhoto: includePhotos ? beforePhoto : null,
      afterPhoto: includePhotos ? latestAfterPhoto : null,
    });
  }, [
    coach,
    customer,
    latest,
    previous,
    custReadings,
    wellness,
    coachNote,
    reportType,
    includePhotos,
    beforePhoto,
    latestAfterPhoto,
  ]);

  const viewingSaved = savedReports.find((r) => r.id === viewingSavedId) || null;
  const displayedHtml = viewingSaved ? viewingSaved.html : liveHtml;

  const chrono = useMemo(() => [...custReadings].reverse(), [custReadings]);
  const weightPts = chrono
    .filter((r) => typeof r.body_weight_kg === 'number')
    .map((r) => ({ date: r.measured_at, value: r.body_weight_kg as number }));
  const fatPts = chrono
    .filter((r) => typeof r.body_fat_percent === 'number')
    .map((r) => ({ date: r.measured_at, value: r.body_fat_percent as number }));

  const handleSave = () => {
    if (!customer) return;
    const title = `${customer.name} — ${
      reportType === 'certificate' ? 'Best Progress Certificate' : 'Body Composition Summary'
    }`;
    onSaveReport({
      customer_id: customer.id,
      customer_name: customer.name,
      report_type: reportType,
      title,
      created_at: new Date().toISOString(),
      html: liveHtml,
      coach_note: coachNote,
    });
    setViewingSavedId(null);
  };

  const graphicalEmailHtml = useMemo(() => {
    if (!customer) return '';
    return buildGraphicalEmailHtml({
      coach,
      customer,
      latest,
      previous,
      readingsHistory: custReadings,
      wellness,
      coachNote,
      reportType,
    });
  }, [coach, customer, latest, previous, custReadings, wellness, coachNote, reportType]);

  const handleOpenEmailModal = () => {
    if (!customer) return;
    const draft = buildReportEmailDraft({
      coach,
      customer,
      latest,
      previous,
      wellness,
      coachNote,
      reportType,
    });
    setEmailTo(draft.to);
    setEmailSubject(draft.subject);
    setEmailBody(draft.body);
    setEmailFormat('text');
    setCopiedDraft(false);
    setAttachmentNotice('');
    setEmailModalOpen(true);
  };

  const handleCopyGraphicalImage = async () => {
    if (!customer) return;
    const copied = await copyReportPngToClipboard({
      coach,
      customer,
      latest,
      previous,
      wellness,
      coachNote,
      reportType,
    });
    if (copied) {
      setAttachmentNotice('Graphical report image copied! Press Ctrl+V (or Cmd+V) in Gmail to insert the image.');
      return;
    }
    const filename = downloadReportAsPng({
      coach,
      customer,
      latest,
      previous,
      wellness,
      coachNote,
      reportType,
    });
    setAttachmentNotice(
      filename
        ? `Saved ${filename} — drag & drop it into your Gmail compose window to attach.`
        : 'Downloaded PNG report — attach it in your Gmail compose window.'
    );
  };

  const handleDownloadPngForEmail = () => {
    if (!customer) return;
    const filename = downloadReportAsPng({
      coach,
      customer,
      latest,
      previous,
      wellness,
      coachNote,
      reportType,
    });
    setAttachmentNotice(
      filename
        ? `Downloaded ${filename} and opened Gmail with To, Subject & Body pre-filled. Drag & drop the PNG from Downloads into Gmail to attach.`
        : 'Downloaded PNG report and opened Gmail with To, Subject & Body pre-filled.'
    );
  };

  const handleCopyEmailDraft = async () => {
    if (emailFormat === 'html') {
      const ok = await copyRichHtmlToClipboard(graphicalEmailHtml, emailBody);
      setCopiedDraft(ok);
      if (ok) {
        setAttachmentNotice('Graphical HTML copied! Paste (Ctrl+V / Cmd+V) inside Gmail.');
        setTimeout(() => setCopiedDraft(false), 2600);
      }
      return;
    }
    const fullText = `To: ${emailTo || '(customer email)'}\nSubject: ${emailSubject}\n\n${emailBody}`;
    try {
      await navigator.clipboard.writeText(fullText);
      setCopiedDraft(true);
      setTimeout(() => setCopiedDraft(false), 2200);
    } catch {
      setCopiedDraft(false);
    }
  };

  const mailtoHref = useMemo(
    () => buildMailtoHref(emailTo, emailSubject, emailBody),
    [emailTo, emailSubject, emailBody]
  );

  // ALWAYS include emailBody so To, Subject, and Body are pre-loaded in Gmail
  const gmailComposeHref = useMemo(
    () => buildGmailComposeHref(emailTo, emailSubject, emailBody),
    [emailTo, emailSubject, emailBody]
  );

  return (
    <div className="h-full flex flex-col bg-inner-page text-deep-forest rounded-[18px] p-5 sm:p-6 overflow-y-auto space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-extrabold tracking-tight text-deep-forest">
          Reports & Wellness Summary
        </h1>

        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label="Report customer"
            value={customer?.id || ''}
            onChange={(e) => {
              onSelectCustomer(e.target.value);
              setSelectedReadingId('');
              setViewingSavedId(null);
            }}
            className="rounded-xl border border-soft-border bg-white px-3 py-2 text-xs font-semibold text-deep-forest"
          >
            {customers.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>

          <select
            aria-label="Report reading date"
            value={latest?.id || ''}
            onChange={(e) => {
              setSelectedReadingId(e.target.value);
              setViewingSavedId(null);
            }}
            className="rounded-xl border border-soft-border bg-white px-3 py-2 text-xs font-semibold text-deep-forest"
          >
            {custReadings.length === 0 ? (
              <option value="">Baseline profile</option>
            ) : (
              custReadings.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.measured_at.slice(0, 10)} ({r.source_type})
                </option>
              ))
            )}
          </select>

          <select
            aria-label="Report type"
            value={reportType}
            onChange={(e) => {
              setReportType(e.target.value as 'summary' | 'certificate');
              setViewingSavedId(null);
            }}
            className="rounded-xl border border-soft-border bg-white px-3 py-2 text-xs font-semibold text-deep-forest"
          >
            <option value="summary">Body Composition Summary</option>
            <option value="certificate">Best Progress Certificate</option>
          </select>

          <button
            type="button"
            disabled={!customer}
            onClick={() =>
              customer &&
              printReportAsPdf(
                viewingSaved?.title || `${customer.name} Wellness Report`,
                displayedHtml
              )
            }
            className="inline-flex items-center gap-1.5 rounded-xl bg-rich-moss px-3.5 py-2 text-xs font-bold text-light-text hover:bg-deep-forest disabled:opacity-40 whitespace-nowrap cursor-pointer"
          >
            <FileDown className="w-3.5 h-3.5" />
            Export PDF
          </button>

          <button
            type="button"
            disabled={!customer}
            onClick={() =>
              customer &&
              downloadReportAsPng({
                coach,
                customer,
                latest,
                previous,
                wellness,
                coachNote,
                reportType,
              })
            }
            className="inline-flex items-center gap-1.5 rounded-xl border border-soft-border bg-white px-3.5 py-2 text-xs font-semibold text-deep-forest hover:bg-botanical-cream/50 disabled:opacity-40 whitespace-nowrap cursor-pointer"
          >
            <ImageDown className="w-3.5 h-3.5" />
            Download PNG
          </button>

          <button
            type="button"
            disabled={!customer}
            onClick={handleOpenEmailModal}
            className="inline-flex items-center gap-1.5 rounded-xl border border-rich-moss bg-botanical-cream px-3.5 py-2 text-xs font-bold text-deep-forest hover:bg-botanical-cream/80 disabled:opacity-40 whitespace-nowrap cursor-pointer"
          >
            <Mail className="w-3.5 h-3.5" />
            Email Report
          </button>

          <button
            type="button"
            disabled={!customer}
            onClick={handleSave}
            className="inline-flex items-center gap-1.5 rounded-xl herba-gradient-btn px-3.5 py-2 text-xs font-extrabold text-deep-forest hover:opacity-95 disabled:opacity-40 whitespace-nowrap cursor-pointer"
          >
            <Save className="w-3.5 h-3.5" />
            Save Report
          </button>
        </div>
      </div>

      {/* Assumptions & Coach Note Controls */}
      <div className="rounded-2xl bg-white border border-soft-border p-3.5 flex flex-wrap items-center gap-3">
        <div className="flex items-center gap-1.5">
          <span className="text-xs font-semibold text-muted-text">Activity:</span>
          <select
            value={activityLevel}
            onChange={(e) => {
              setActivityLevel(e.target.value);
              setViewingSavedId(null);
            }}
            className="rounded-lg border border-soft-border bg-inner-page/50 px-2.5 py-1.5 text-xs font-semibold text-deep-forest"
          >
            {Object.entries(ACTIVITY_FACTORS).map(([k, v]) => (
              <option key={k} value={k}>
                {v.label.split('(')[0].trim()}
              </option>
            ))}
          </select>
        </div>
        <div className="flex items-center gap-1.5">
          <span className="text-xs font-semibold text-muted-text">Goal:</span>
          <select
            value={goalType}
            onChange={(e) => {
              setGoalType(e.target.value);
              setViewingSavedId(null);
            }}
            className="rounded-lg border border-soft-border bg-inner-page/50 px-2.5 py-1.5 text-xs font-semibold text-deep-forest"
          >
            {Object.entries(GOAL_MULTIPLIERS).map(([k, v]) => (
              <option key={k} value={k}>
                {v.label.split('(')[0].trim()}
              </option>
            ))}
          </select>
        </div>
        <div className="flex items-center gap-1.5">
          <span className="text-xs font-semibold text-muted-text">Protein g/kg:</span>
          <input
            type="number"
            min={0.8}
            max={2.4}
            step={0.1}
            value={proteinFactor}
            onChange={(e) => {
              setProteinFactor(Number(e.target.value));
              setViewingSavedId(null);
            }}
            className="w-16 rounded-lg border border-soft-border bg-inner-page/50 px-2 py-1.5 text-xs font-semibold tabular-nums text-deep-forest"
          />
        </div>
        <input
          value={coachNote}
          onChange={(e) => {
            setCoachNote(e.target.value);
            setViewingSavedId(null);
          }}
          placeholder="Optional coach note to include in report..."
          className="flex-1 min-w-[200px] rounded-lg border border-soft-border bg-white px-3 py-1.5 text-xs text-deep-forest focus:outline-none focus:border-rich-moss"
        />
        {beforePhoto && latestAfterPhoto && (
          <label className="inline-flex items-center gap-1.5 text-xs font-semibold text-deep-forest cursor-pointer whitespace-nowrap">
            <input
              type="checkbox"
              checked={includePhotos}
              onChange={(e) => {
                setIncludePhotos(e.target.checked);
                setViewingSavedId(null);
              }}
              className="accent-rich-moss"
            />
            Include Before/After photos
          </label>
        )}
      </div>

      {/* Live Trend Charts */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        <TrendChartSvg title="Weight Trend" unit="kg" points={weightPts} stroke="#6B9071" />
        <TrendChartSvg title="Body Fat Trend" unit="%" points={fatPts} stroke="#375534" />
      </div>

      {/* Rendered HTML Report Sheet */}
      {customer ? (
        <div className="rounded-2xl bg-white border border-soft-border p-4 sm:p-5">
          {viewingSaved && (
            <div className="mb-3 flex items-center justify-between rounded-xl bg-botanical-cream/70 px-3.5 py-2 text-xs font-semibold text-deep-forest">
              <span>Viewing saved report: {viewingSaved.title}</span>
              <button
                type="button"
                onClick={() => setViewingSavedId(null)}
                className="underline cursor-pointer"
              >
                Back to live preview
              </button>
            </div>
          )}
          <div dangerouslySetInnerHTML={{ __html: displayedHtml }} />
        </div>
      ) : (
        <div className="rounded-2xl bg-white border border-soft-border p-8 text-center text-sm text-muted-text">
          Add a customer to preview and export wellness reports.
        </div>
      )}

      {/* Saved Reports List */}
      <section className="rounded-2xl bg-white border border-soft-border p-4">
        <h2 className="text-sm font-bold text-deep-forest mb-2.5">
          Saved Reports & Certificates ({savedReports.length})
        </h2>
        {savedReports.length === 0 ? (
          <p className="text-xs text-muted-text">
            No saved reports yet. Click <strong>Save Report</strong> above to store a snapshot locally.
          </p>
        ) : (
          <div className="divide-y divide-inner-page">
            {savedReports.map((rep) => (
              <div
                key={rep.id}
                className="py-2.5 flex items-center justify-between gap-3"
              >
                <button
                  type="button"
                  onClick={() => setViewingSavedId(rep.id)}
                  className="text-left flex-1 min-w-0 hover:text-rich-moss cursor-pointer"
                >
                  <div className="text-xs font-bold text-deep-forest truncate">{rep.title}</div>
                  <div className="text-[11px] text-muted-text tabular-nums">
                    Saved {rep.created_at.slice(0, 10)} · {rep.report_type === 'certificate' ? 'Certificate' : 'Summary'}
                  </div>
                </button>
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => printReportAsPdf(rep.title, rep.html)}
                    className="px-2.5 py-1 rounded-lg border border-soft-border text-[11px] font-semibold text-deep-forest hover:bg-inner-page cursor-pointer"
                  >
                    Print PDF
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      if (viewingSavedId === rep.id) setViewingSavedId(null);
                      onDeleteReport(rep.id);
                    }}
                    className="p-1.5 rounded-lg text-muted-text hover:bg-attn-coral/15 hover:text-attn-coral cursor-pointer"
                    aria-label="Delete saved report"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Email Report Modal (Gmail Auto-Fill + Graphical PNG/PDF Attachment) */}
      {emailModalOpen && customer && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-deep-forest/55 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-label="Email Wellness Report"
        >
          <div className="w-full max-w-2xl rounded-2xl bg-white border border-soft-border shadow-2xl overflow-hidden flex flex-col max-h-[92vh]">
            <div className="flex items-center justify-between gap-3 px-5 py-3.5 bg-deep-forest text-light-text">
              <div className="flex items-center gap-2 min-w-0">
                <Mail className="w-4 h-4 text-mist-sage shrink-0" />
                <h2 className="text-sm font-bold truncate">
                  Email Report via Gmail — {customer.name}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setEmailModalOpen(false)}
                className="p-1 rounded-lg text-mist-sage hover:text-white hover:bg-white/10 cursor-pointer"
                aria-label="Close email dialog"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-3.5 overflow-y-auto">
              {/* View Toggle */}
              <div className="flex items-center gap-1.5 p-1 rounded-xl bg-inner-page border border-soft-border">
                <button
                  type="button"
                  onClick={() => setEmailFormat('text')}
                  className={`flex-1 rounded-lg px-3 py-1.5 text-xs font-bold transition-colors cursor-pointer ${
                    emailFormat === 'text'
                      ? 'bg-rich-moss text-light-text'
                      : 'text-muted-text hover:text-deep-forest'
                  }`}
                >
                  Gmail Message Body (Auto-Loaded)
                </button>
                <button
                  type="button"
                  onClick={() => setEmailFormat('html')}
                  className={`flex-1 rounded-lg px-3 py-1.5 text-xs font-bold transition-colors cursor-pointer ${
                    emailFormat === 'html'
                      ? 'bg-rich-moss text-light-text'
                      : 'text-muted-text hover:text-deep-forest'
                  }`}
                >
                  Graphical Card Preview
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-muted-text mb-1">
                    Customer Email ID
                  </label>
                  <input
                    type="email"
                    value={emailTo}
                    onChange={(e) => setEmailTo(e.target.value)}
                    placeholder="customer@example.com"
                    className="w-full rounded-xl border border-soft-border px-3 py-2 text-xs text-deep-forest focus:outline-none focus:border-rich-moss"
                  />
                  {!emailTo.trim() && (
                    <p className="text-[11px] text-[#B45309] mt-1">
                      Enter the customer&apos;s email address above.
                    </p>
                  )}
                </div>

                <div>
                  <label className="block text-xs font-semibold text-muted-text mb-1">
                    Subject
                  </label>
                  <input
                    type="text"
                    value={emailSubject}
                    onChange={(e) => setEmailSubject(e.target.value)}
                    className="w-full rounded-xl border border-soft-border px-3 py-2 text-xs text-deep-forest focus:outline-none focus:border-rich-moss"
                  />
                </div>
              </div>

              {attachmentNotice && (
                <div className="rounded-xl bg-rich-moss text-light-text px-3.5 py-2.5 text-xs font-semibold leading-relaxed">
                  {attachmentNotice}
                </div>
              )}

              {/* Quick Graphical Attachment Tools */}
              <div className="rounded-xl bg-botanical-cream/70 border border-soft-border p-3 flex flex-wrap items-center justify-between gap-2">
                <div className="text-[11.5px] text-deep-forest leading-snug">
                  <strong>Attach Graphical Report:</strong> Gmail links pre-fill To, Subject &amp; Body text automatically. Download the PNG or PDF below to attach (or copy the graphical image and press Ctrl+V in Gmail).
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => void handleCopyGraphicalImage()}
                    className="inline-flex items-center gap-1 rounded-lg bg-white border border-soft-border px-2.5 py-1.5 text-[11px] font-bold text-deep-forest hover:bg-inner-page cursor-pointer"
                  >
                    <ImageDown className="w-3.5 h-3.5 text-rich-moss" />
                    Copy Graphical PNG
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      printReportAsPdf(
                        viewingSaved?.title || `${customer.name} Wellness Report`,
                        displayedHtml
                      );
                      setAttachmentNotice(
                        'Save as PDF in the print dialog, then attach the PDF file to your Gmail draft.'
                      );
                    }}
                    className="inline-flex items-center gap-1 rounded-lg bg-white border border-soft-border px-2.5 py-1.5 text-[11px] font-bold text-deep-forest hover:bg-inner-page cursor-pointer"
                  >
                    <FileDown className="w-3.5 h-3.5 text-rich-moss" />
                    Save PDF to Attach
                  </button>
                </div>
              </div>

              {emailFormat === 'html' ? (
                <div className="rounded-xl border border-soft-border bg-inner-page p-3 max-h-[300px] overflow-y-auto">
                  <div dangerouslySetInnerHTML={{ __html: graphicalEmailHtml }} />
                </div>
              ) : (
                <div className="space-y-1.5">
                  <label className="block text-xs font-semibold text-muted-text">
                    Email Body (loads directly into Gmail Compose)
                  </label>
                  <textarea
                    rows={9}
                    value={emailBody}
                    onChange={(e) => setEmailBody(e.target.value)}
                    className="w-full rounded-xl border border-soft-border px-3 py-2 text-xs text-deep-forest font-mono leading-relaxed focus:outline-none focus:border-rich-moss"
                  />
                </div>
              )}
            </div>

            <div className="px-5 py-3.5 bg-inner-page border-t border-soft-border flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={handleCopyEmailDraft}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-soft-border bg-white px-3 py-2 text-xs font-semibold text-deep-forest hover:bg-botanical-cream/60 cursor-pointer"
                >
                  {copiedDraft ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-rich-moss" />
                      Copied
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" />
                      {emailFormat === 'html' ? 'Copy HTML' : 'Copy Body'}
                    </>
                  )}
                </button>

                <a
                  href={mailtoHref}
                  target="_top"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 rounded-xl border border-soft-border bg-white px-3 py-2 text-xs font-semibold text-muted-text hover:text-deep-forest whitespace-nowrap"
                >
                  Default Mail App
                </a>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <a
                  href={gmailComposeHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-xl border border-rich-moss bg-white px-3.5 py-2 text-xs font-bold text-deep-forest hover:bg-botanical-cream/70 whitespace-nowrap"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  Open Gmail
                </a>
                <a
                  href={gmailComposeHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={handleDownloadPngForEmail}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-rich-moss px-4 py-2 text-xs font-bold text-light-text hover:bg-deep-forest whitespace-nowrap"
                >
                  <ImageDown className="w-3.5 h-3.5" />
                  Download PNG &amp; Open Gmail
                </a>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
