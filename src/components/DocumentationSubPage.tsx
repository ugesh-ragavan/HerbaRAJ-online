import React from 'react';
import {
  ArrowLeft,
  BookOpen,
  Mic,
  Camera,
  FileText,
  ShieldCheck,
  Target,
} from 'lucide-react';

interface DocumentationSubPageProps {
  onBack: () => void;
}

export const DocumentationSubPage: React.FC<DocumentationSubPageProps> = ({ onBack }) => {
  return (
    <div className="h-full flex flex-col bg-inner-page text-deep-forest rounded-[18px] p-5 sm:p-6 overflow-y-auto space-y-5">
      {/* Sub-page Header with Back Navigation */}
      <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-soft-border">
        <div className="flex items-start sm:items-center gap-3">
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-1.5 rounded-xl border border-soft-border bg-white px-3 py-2 text-xs font-bold text-deep-forest hover:bg-botanical-cream cursor-pointer shrink-0"
          >
            <ArrowLeft className="w-3.5 h-3.5 text-rich-moss" />
            Back to Settings
          </button>
          <div>
            <div className="flex items-center gap-2">
              <BookOpen className="w-4 h-4 text-rich-moss" />
              <h1 className="text-lg sm:text-xl font-extrabold tracking-tight text-deep-forest">
                HerbaRAJ Documentation &amp; Quick-Start Guide
              </h1>
            </div>
            <p className="text-xs text-muted-text mt-0.5">
              <strong>HerbaRAJ</strong> aka <strong>Herba</strong> (<em>Real-time Assistance &amp; Journal</em>) &mdash; high-level handbook covering every workflow, voice command, metrics chart, report, and privacy control.
            </p>
          </div>
        </div>
        <span className="text-[11px] font-bold text-rich-moss bg-botanical-cream/80 border border-soft-border px-2.5 py-1 rounded-lg">
          Coach Handbook
        </span>
      </div>

      {/* 1. Workspace Overview */}
      <section className="rounded-2xl bg-white border border-soft-border p-5 space-y-3">
        <h2 className="text-sm font-extrabold text-deep-forest">
          1. Workspace Overview &amp; Navigation
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3 text-xs">
          <div className="rounded-xl bg-inner-page border border-soft-border p-3.5">
            <div className="font-bold text-deep-forest">Home (Herba Voice &amp; Chat)</div>
            <p className="text-muted-text mt-1 leading-relaxed">
              Your live AI wellness co-pilot. Talk naturally (English or Tamil), type commands, or attach smart-scale screenshots for instant Vision extraction.
            </p>
          </div>
          <div className="rounded-xl bg-inner-page border border-soft-border p-3.5">
            <div className="font-bold text-deep-forest">Customers Hub (Directory · Metrics · Insights)</div>
            <p className="text-muted-text mt-1 leading-relaxed">
              Manage client profiles, DOB, and Photo Studio in <strong>Directory</strong>; track 16 scale metrics, Overall Progress Graph &amp; macros in <strong>Metrics</strong>; review weekly KPIs &amp; Best Progress in <strong>Insights</strong>.
            </p>
          </div>
          <div className="rounded-xl bg-inner-page border border-soft-border p-3.5">
            <div className="font-bold text-deep-forest">Reports, Follow-ups &amp; Catalog</div>
            <p className="text-muted-text mt-1 leading-relaxed">
              Generate focused primary-metric reports &amp; certificates, manage scheduled check-ins, and search verified US/India Herbalife product catalogs &amp; Fitness Manual science.
            </p>
          </div>
        </div>
      </section>

      {/* 2. Autonomous Voice Commands */}
      <section className="rounded-2xl bg-white border border-soft-border p-5 space-y-3">
        <div className="flex items-center gap-2">
          <Mic className="w-4 h-4 text-rich-moss" />
          <h2 className="text-sm font-extrabold text-deep-forest">
            2. Hands-Free Voice &amp; Chat Automation
          </h2>
        </div>
        <p className="text-xs text-muted-text">
          Tap the microphone on Home (or type in the command bar) and tell Herba what to do. Herba executes tasks autonomously across your workspace:
        </p>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
          <div className="rounded-xl border border-soft-border bg-inner-page/40 p-3.5 space-y-1">
            <div className="font-bold text-rich-moss">Update Metrics &amp; 5-Second Spotlight</div>
            <p className="text-deep-forest font-medium">
              &ldquo;Update Ravi&apos;s weight to 70 kg, BMR 1850&rdquo; · &ldquo;Show Suganthi&apos;s metrics.&rdquo;
            </p>
            <p className="text-[11px] text-muted-text">
              Syncs profile and today&apos;s reading immediately and flashes a 5-second floating metrics window (hover or Pin to keep open).
            </p>
          </div>
          <div className="rounded-xl border border-soft-border bg-inner-page/40 p-3.5 space-y-1">
            <div className="font-bold text-rich-moss">WhatsApp Reminders &amp; Reports (Free)</div>
            <p className="text-deep-forest font-medium">
              &ldquo;WhatsApp Priya her progress report&rdquo; · &ldquo;Send Ravi a WhatsApp follow-up reminder.&rdquo;
            </p>
            <p className="text-[11px] text-muted-text">
              Formats WhatsApp text with automatic +91 (configurable) country code, PNG card download/copy, PDF export, and 1-tap pre-filled WhatsApp launch.
            </p>
          </div>
          <div className="rounded-xl border border-soft-border bg-inner-page/40 p-3.5 space-y-1">
            <div className="font-bold text-rich-moss">Gmail Reports, Certificates &amp; PDF/PNG</div>
            <p className="text-deep-forest font-medium">
              &ldquo;Load Ravi&apos;s report into Gmail&rdquo; · &ldquo;Show Suganthi&apos;s report&rdquo; · &ldquo;Export Ravi&apos;s report as PDF.&rdquo;
            </p>
            <p className="text-[11px] text-muted-text">
              Opens Reports, exports PDF/PNG, or pre-fills To, Subject, and Graphical Report Body straight into Gmail Compose.
            </p>
          </div>
          <div className="rounded-xl border border-soft-border bg-inner-page/40 p-3.5 space-y-1">
            <div className="font-bold text-rich-moss">Lecture Time, Follow-ups &amp; Self-Help</div>
            <p className="text-deep-forest font-medium">
              &ldquo;Lecture time on liver health&rdquo; · &ldquo;Remind me of follow-ups&rdquo; · &ldquo;What can HerbaRAJ do?&rdquo;
            </p>
            <p className="text-[11px] text-muted-text">
              Delivers 3–5 minute chaptered wellness/first-aid talks, manages check-ins, or guides you through any HerbaRAJ feature step by step.
            </p>
          </div>
        </div>
      </section>

      {/* 3. Photos, Metrics & Reports */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
        <section className="rounded-2xl bg-white border border-soft-border p-4 space-y-2">
          <div className="flex items-center gap-1.5 text-sm font-extrabold text-deep-forest">
            <Camera className="w-4 h-4 text-rich-moss" />
            3. Customer Photos Studio
          </div>
          <ul className="text-xs text-muted-text space-y-1.5 list-disc pl-4 leading-relaxed">
            <li>
              Open <strong>Customers → Photos</strong> on any client card (or click their avatar).
            </li>
            <li>
              Upload a <strong>Desktop / Profile Picture</strong>, a starting <strong>Body Before Picture</strong>, and date-stamped <strong>After Pictures</strong>.
            </li>
            <li>
              Compare transformation with <strong>Side-by-Side</strong> view or the interactive <strong>Split Slider</strong> across any logged date.
            </li>
          </ul>
        </section>

        <section className="rounded-2xl bg-white border border-soft-border p-4 space-y-2">
          <div className="flex items-center gap-1.5 text-sm font-extrabold text-deep-forest">
            <Target className="w-4 h-4 text-rich-moss" />
            4. Metrics &amp; Overall Progress
          </div>
          <ul className="text-xs text-muted-text space-y-1.5 list-disc pl-4 leading-relaxed">
            <li>
              <strong>Ideal Weight</strong> is automatically calculated as <strong>Height (cm) &minus; 100</strong>.
            </li>
            <li>
              The <strong>Overall Progress Graph</strong> plots progress % (Y-axis) across months like <strong>Oct/&apos;26</strong> (X-axis), adapting automatically for <strong>Weight Loss</strong> or <strong>Weight Gain</strong> goals.
            </li>
            <li>
              Import smart-scale screenshots or enter 16 body-composition metrics manually.
            </li>
          </ul>
        </section>

        <section className="rounded-2xl bg-white border border-soft-border p-4 space-y-2">
          <div className="flex items-center gap-1.5 text-sm font-extrabold text-deep-forest">
            <FileText className="w-4 h-4 text-rich-moss" />
            5. Focused Client Reports
          </div>
          <ul className="text-xs text-muted-text space-y-1.5 list-disc pl-4 leading-relaxed">
            <li>
              Every report leads with <strong>Primary Parameters</strong> on top: <strong>Age</strong>, <strong>DOB (optional)</strong>, <strong>Weight (kg)</strong>, <strong>BMR</strong>, and <strong>Updated Date</strong>.
            </li>
            <li>
              <strong>Other Body Parameters</strong>, optional Before vs. After photos, trend graphs, and calorie/macro targets appear cleanly below.
            </li>
            <li>
              Export as <strong>PDF</strong>, download as <strong>PNG</strong>, save snapshots to Cloud, or email via <strong>Gmail</strong>.
            </li>
          </ul>
        </section>
      </div>

      {/* 6. Privacy & Security */}
      <section className="rounded-2xl bg-botanical-cream/70 border border-sage-pine/50 p-4 sm:p-5 space-y-1.5">
        <div className="flex items-center gap-1.5 text-sm font-extrabold text-deep-forest">
          <ShieldCheck className="w-4 h-4 text-rich-moss" />
          6. Privacy Isolation, Customer Intro Mode &amp; Cloud Sync
        </div>
        <p className="text-xs text-deep-forest leading-relaxed">
          <strong>Strict Multi-Coach Isolation:</strong> Every coach account has its own private Firebase Firestore space (<code className="text-[11px] bg-white/80 px-1 rounded">/coaches/&#123;your-uid&#125;</code>). One coach can never see another coach&apos;s customers, photos, readings, or Herba AI memory. When sitting beside a new prospect, tap <strong>Introduce</strong> on Home to activate <strong>Customer Intro Mode</strong> — it locks all other customer records while Herba politely obtains consent and drafts the new client profile for your review.
        </p>
      </section>
    </div>
  );
};
