export interface AppHelpTopic {
  id: string;
  title: string;
  category: string;
  summary: string;
  howToUse: string[];
  voiceExamples: string[];
  whereToFind: string;
  tips?: string;
  keywords: string[];
}

export const HERBARAJ_HELP_TOPICS: AppHelpTopic[] = [
  {
    id: 'overview',
    title: 'Everything HerbaRAJ (Herba) Can Do',
    category: 'Overview',
    summary:
      'HerbaRAJ (Herba: Real-time Assistance & Journal) is a hands-free voice and chat wellness coaching co-pilot and private client journal with 6 workspace sections: Home, Customers (Directory, Metrics, Insights), Reports, Follow-ups, Products/Catalog, and Settings.',
    howToUse: [
      'Home: Talk live or type commands to Herba, launch Lecture Time, scan smart-scale screenshots, and tap scrollable Quick Actions.',
      'Customers: Manage client profiles, Before/After Photo Studio, 16 body-composition metrics, Overall Progress Graph, macro calculator, and weekly Coaching Insights.',
      'Reports: Create primary-metric wellness reports and Best Progress Recognition certificates with PDF, PNG, WhatsApp, and Gmail sharing.',
      'Follow-ups: Track due, overdue, and upcoming client check-ins with 1-tap completion and WhatsApp/Gmail reminders.',
      'Products: Search verified US (#6240-US-45) and India Herbalife catalogs, Fitness Manual science, and custom coach products.',
      'Settings: Configure Gemini Live voice persona, English/Tamil language, Avatar style, WhatsApp default country code (+91), Cloud Memory, JSON backup/restore, and PWA install.',
    ],
    voiceExamples: [
      'Give me today’s coaching briefing',
      'Update Priya’s weight to 64.5 kg',
      'WhatsApp Ravi his progress report',
      'Lecture time on liver health',
    ],
    whereToFind: 'Left sidebar (desktop) or bottom navigation bar (mobile): Home, Customers, Reports, Follow-ups, Products, Settings.',
    tips: 'You can ask Herba to perform almost any action hands-free—updating metrics, opening pages, sending WhatsApp or Gmail drafts, or changing settings.',
    keywords: [
      'help',
      'features',
      'options',
      'what can you do',
      'capabilities',
      'guide',
      'overview',
      'how to use',
      'menu',
      'navigation',
      'sections',
      'herbaraj',
      'herba',
      'all features',
      'support',
    ],
  },
  {
    id: 'voice_controls',
    title: 'Live Voice, Mute Mic, Mute Voice Reply & Barge-In',
    category: 'Voice & Audio',
    summary:
      'Herba runs real-time cloud voice conversations in English and conversational Tamil with instant interruption (barge-in), separate mic and speaker controls, and animated avatar expressions.',
    howToUse: [
      'Tap Start Voice on Home to start a live hands-free session; tap End Voice to disconnect.',
      'Mute Mic: Closes Herba’s ears (headphone indicator) so he stops listening to your microphone while staying connected.',
      'Voice Reply On/Off: Turns Herba’s spoken audio replies off (shows an X over his mouth) so he still responds quietly in text.',
      'Interrupt / Stop Speaking: Tap the hand/stop control or simply speak over Herba during Live Voice to cut in immediately.',
      'Reconnect Voice: Tap the refresh icon next to voice controls if your connection ever pauses.',
      'Quick-Action Strip: Scroll horizontally with your mouse wheel, swipe on mobile, or click the < and > buttons.',
    ],
    voiceExamples: [
      'Switch to Tamil',
      'Mute your voice replies',
      'Change your voice to Arun',
      'Switch to Coach Mode',
    ],
    whereToFind: 'Home page voice toolbar beneath Herba’s avatar, plus Settings → Conversation Engine & Voice.',
    tips: 'Mute Mic stops Herba from hearing you; Voice Reply Off silences Herba’s speech while keeping text replies active.',
    keywords: [
      'voice',
      'mic',
      'mute',
      'unmute',
      'ears',
      'mouth',
      'speaker',
      'audio',
      'live',
      'barge',
      'interrupt',
      'reconnect',
      'tamil',
      'english',
      'language',
      'persona',
      'zephyr',
      'kore',
      'quick action',
      'scroll',
    ],
  },
  {
    id: 'customers_directory',
    title: 'Managing Customers & Active Client Context',
    category: 'Customers',
    summary:
      'Add, edit, search, and manage private customer profiles with goals, contact details, DOB (auto-calculates age), status, check-in feelings, and notes—all synced to Firebase.',
    howToUse: [
      'Go to Customers → Directory or simply tell Herba to add or update any client.',
      'Click any customer’s name to make them the Active Customer so you can say "her", "him", or "active customer" in follow-up voice commands.',
      'Herba supports fuzzy name matching for voice recognition (even slight spelling differences).',
      'Deleting a customer always requires pressing the explicit Confirm Delete card on screen—Herba never deletes without your tap.',
    ],
    voiceExamples: [
      'Add a new customer Meena, age 32, weight 68 kg, goal weight loss',
      'Edit Ravi’s goal to muscle gain and status active',
      'Update her phone number to 9876543210',
      'List all customers who need support',
    ],
    whereToFind: 'Customers → Directory tab, or hands-free via Herba voice/chat.',
    keywords: [
      'customer',
      'client',
      'add customer',
      'edit customer',
      'delete customer',
      'profile',
      'directory',
      'dob',
      'age',
      'phone',
      'email',
      'goal',
      'notes',
      'feeling',
      'status',
      'active customer',
      'pronoun',
    ],
  },
  {
    id: 'metrics_scanner_spotlight',
    title: 'Body Metrics, Scale Screenshot Scanner, Ideal Progress & 5-Second Spotlight',
    category: 'Metrics & Analytics',
    summary:
      'Track 16 smart-scale metrics, extract numbers automatically from smart-scale screenshots with Gemini Vision, view Ideal Weight progress graphs, and see instant 5-second floating metric confirmations.',
    howToUse: [
      'Voice Update: Tell Herba any combination of metrics (weight, BMR, BMI, body fat %, visceral fat, muscle rate, water %, metabolic age, etc.)—Herba updates both the profile and today’s reading immediately and flashes a 5-second Floating Spotlight.',
      'Floating Spotlight (5 seconds): Hover over it or click Pin to keep it open; use its quick buttons to Edit Metrics, open Full View, or jump to Gmail.',
      'Scale Screenshot Scanner: Click the paperclip icon on Home (or Import Screenshot in Metrics) to upload a smart-scale screenshot; Herba extracts the numbers into a review dialog so you can confirm and save.',
      'Ideal Weight & Overall Progress Graph: Ideal Weight is calculated as Height (cm) − 100. The graph tracks progress % across months and adapts automatically for Weight Loss or Weight Gain goals.',
      'Macro & Calorie Calculator: Transparent Mifflin-St Jeor BMR, TDEE, and daily Protein/Carb/Fat targets with safe guardrails.',
    ],
    voiceExamples: [
      'Show Priya’s metrics',
      'Update Ravi’s weight to 70 kg and body fat to 21%',
      'Compare Suganthi’s progress',
      'Calculate macros for Priya with gentle fat loss',
    ],
    whereToFind: 'Customers → Metrics tab, Home attachment icon (Vision scanner), or voice command for the 5-second Floating Spotlight.',
    keywords: [
      'metric',
      'weight',
      'bmi',
      'bmr',
      'body fat',
      'visceral',
      'muscle',
      'water',
      'scale',
      'screenshot',
      'scan',
      'vision',
      'image',
      'photo upload',
      'ideal weight',
      'progress',
      'graph',
      'chart',
      'macro',
      'calorie',
      'tdee',
      'spotlight',
      'floating',
      '5 sec',
      'reading',
    ],
  },
  {
    id: 'whatsapp_sharing',
    title: 'WhatsApp Reminders & Customer Report Sharing (Free)',
    category: 'WhatsApp',
    summary:
      'Draft and send personalized WhatsApp follow-up reminders, wellness progress reports, recognition certificates, and custom check-in messages directly from your own WhatsApp account for free.',
    howToUse: [
      'Ask Herba by voice or text to WhatsApp any customer their report, certificate, or follow-up reminder (or tap the WhatsApp report quick action on Home).',
      'Herba formats a WhatsApp-ready message (with *bold* headings and deltas, in English or Tamil) and normalizes the phone number using your Default Country Code (+91 by default).',
      'If a customer’s phone is missing or changed, type it right inside the WhatsApp window and click Save to profile to update Firebase immediately.',
      'For reports and certificates, click Download PNG & Open WhatsApp to save the visual card and launch the pre-filled chat, Copy PNG to paste directly into WhatsApp Web (Ctrl+V), Save PDF for full multi-page reports, or Share Card on mobile.',
    ],
    voiceExamples: [
      'WhatsApp Priya her latest progress report',
      'Send Ravi a WhatsApp follow-up reminder',
      'WhatsApp Suganthi her Best Progress certificate in Tamil',
      'Message Meena on WhatsApp to drink 3 liters of water today',
    ],
    whereToFind: 'Voice/chat command to Herba, Home Quick Action ("WhatsApp report"), and Settings → WhatsApp Default Country Code (+91).',
    tips: 'Works 100% free via pre-filled wa.me links from your own WhatsApp Web or mobile app—no Meta Business API charges or approvals needed.',
    keywords: [
      'whatsapp',
      'whats app',
      'wa',
      'message',
      'sms',
      'text customer',
      'reminder',
      'send report',
      'country code',
      '+91',
      'phone',
      'png',
      'pdf',
      'share',
    ],
  },
  {
    id: 'gmail_email_sharing',
    title: 'Gmail & Email Reports and Follow-Ups',
    category: 'Email & Gmail',
    summary:
      'Auto-draft polished plain-text and graphical HTML customer reports, certificates, or follow-up emails and load them directly into Gmail Compose so you can review and send manually.',
    howToUse: [
      'Tell Herba to email a customer their report, certificate, or follow-up reminder (or tap Load email in Gmail on Home).',
      'Review or edit To, Subject, and Body—if the customer email is blank, type it and click Save to profile.',
      'Switch to Graphical Card Preview to copy rich formatted HTML, or click Load in Gmail / Download PNG & Load Gmail to open Gmail with everything pre-filled.',
    ],
    voiceExamples: [
      'Load Priya’s progress report into Gmail',
      'Email Ravi a follow-up reminder about hydration',
      'Send Suganthi her recognition certificate by email',
    ],
    whereToFind: 'Voice/chat command, Home Quick Action ("Load email in Gmail"), or Reports page.',
    keywords: [
      'email',
      'gmail',
      'mail',
      'send email',
      'load gmail',
      'compose',
      'html email',
    ],
  },
  {
    id: 'reports_certificates',
    title: 'Focused Client Reports & Best Progress Certificates',
    category: 'Reports',
    summary:
      'Generate crisp client-ready Body Composition Summaries and Best Progress Recognition Certificates with Primary Parameters highlighted at the top, trend charts, optional before/after photos, and PDF/PNG/Cloud export.',
    howToUse: [
      'Open Reports (or ask Herba to show a customer’s report or certificate).',
      'Every summary leads with Primary Parameters (Age, optional DOB, Weight, BMR, Updated Date), followed by Other Body Parameters, trends, and macro guidance.',
      'Add a personal Coach Note, toggle Before/After photos if desired, then Export PDF, Download PNG, Save Snapshot to Cloud, or share via Gmail/WhatsApp.',
    ],
    voiceExamples: [
      'Show Ravi’s report',
      'Open Best Progress certificate for Priya',
      'Export Suganthi’s report as PDF',
      'Download Ravi’s report as PNG',
    ],
    whereToFind: 'Reports tab in navigation, or voice command to Herba.',
    keywords: [
      'report',
      'certificate',
      'recognition',
      'best progress',
      'pdf',
      'png',
      'export',
      'print',
      'summary',
      'snapshot',
    ],
  },
  {
    id: 'followups_reminders',
    title: 'Follow-Up Scheduling & Daily Reminders',
    category: 'Follow-ups',
    summary:
      'Keep every client check-in on track with due-today, overdue, and upcoming follow-up tracking, 5-second floating reminder lists, and 1-tap completion.',
    howToUse: [
      'Ask Herba "Remind me of my follow-ups" or "Who is overdue?" to pop up a 5-second floating reminder window with 1-tap Mark Done and Email buttons.',
      'Schedule a new follow-up by voice (defaults to 3 days ahead if no date is specified) or from the Follow-ups page.',
      'Mark follow-ups complete by voice ("Mark Ravi’s follow-up done") or in the Follow-ups list.',
    ],
    voiceExamples: [
      'Remind me of my pending follow-ups',
      'Who is due for follow-up today?',
      'Schedule a follow-up for Priya next Monday for weigh-in',
      'Mark Ravi’s follow-up done',
    ],
    whereToFind: 'Follow-ups tab in navigation, Home Quick Action ("Follow-up reminders"), or voice command.',
    keywords: [
      'follow-up',
      'followup',
      'follow up',
      'reminder',
      'schedule',
      'overdue',
      'due today',
      'check-in',
      'checkin',
      'complete',
      'mark done',
      'briefing',
    ],
  },
  {
    id: 'photo_studio',
    title: 'Before & After Customer Photo Studio',
    category: 'Photos',
    summary:
      'Store private Profile, Before, and date-stamped After transformation photos per customer and compare progress using Side-by-Side or interactive Split Slider views.',
    howToUse: [
      'Open Customers → Directory and click Photos (or click the customer avatar), or ask Herba "Open [name]’s photos".',
      'Upload a Profile Picture, a starting Body Before photo, and multiple dated After photos (automatically compressed for fast cloud storage).',
      'Compare any Before and After date using Side-by-Side view or drag the Split Slider.',
    ],
    voiceExamples: [
      'Open Priya’s photos',
      'Show Ravi’s transformation photos',
    ],
    whereToFind: 'Customers → Directory → Photos button on any customer card, or voice command.',
    keywords: [
      'photo',
      'photos',
      'picture',
      'before',
      'after',
      'transformation',
      'slider',
      'side by side',
      'studio',
      'avatar photo',
    ],
  },
  {
    id: 'lecture_time',
    title: 'Lecture Time (3–5 Minute Guided Health & First-Aid Talks)',
    category: 'Learning & Coaching',
    summary:
      'Delivers structured 3-to-5 minute spoken lectures in clear 45–60 second chapters on any health, wellness, human body, organ, physique, first-aid, nutrition, or lifestyle topic—optimized for free-tier API limits.',
    howToUse: [
      'Say "Lecture time on [topic]" (for example, "Lecture time on heart health" or "Lecture time first aid for burns") or tap the Lecture time quick action on Home.',
      'Herba generates the full chaptered script in one lightweight call and narrates each chapter smoothly while showing key takeaways on screen.',
      'Use the Lecture Controls card to Pause/Resume, jump to Previous/Next chapter, or Stop anytime.',
      'Up to 12 recent lectures are cached locally so replaying the same topic uses zero extra generation tokens.',
    ],
    voiceExamples: [
      'Lecture time on how the liver works',
      'Lecture time on sleep and cortisol recovery for 5 minutes',
      'Lecture time first aid for heat stroke',
    ],
    whereToFind: 'Home voice/chat ("Lecture time [topic]") or the first Quick Action button on Home.',
    keywords: [
      'lecture',
      'lecture time',
      'speech',
      'talk',
      'explain topic',
      'first aid',
      'organ',
      'anatomy',
      'chapter',
      '3 minute',
      '5 minute',
      'cache',
    ],
  },
  {
    id: 'products_knowledge_web',
    title: 'Herbalife Product Catalog, Fitness Manual & Health Web Search',
    category: 'Products & Science',
    summary:
      'Access verified US (#6240-US-45) and India Herbalife product details, add custom coach products, search the Herbalife Fitness Manual & Global Nutrition Philosophy with page citations, and fall back to health-only live web search when needed.',
    howToUse: [
      'Open the Products tab to browse/filter US & India items (Formula 1, Afresh, Shakemate, Dinoshake, Beta Heart, Vritilife, etc.), view reference documents, or add your own Custom Products.',
      'Ask Herba to explain any product for a coach or customer—Herba checks local verified catalogs first and cites the document & page number.',
      'If a regional SKU or newer nutrition/fitness question isn’t in the local docs, Herba searches the live web strictly for health, fitness, nutrition, and Herbalife topics.',
    ],
    voiceExamples: [
      'Explain Formula 1 Nutritional Shake Mix for a customer',
      'What is the protein target in the Herbalife Fitness Manual?',
      'Search Herbalife Niteworks ingredients',
      'Open the product catalog',
    ],
    whereToFind: 'Products tab in navigation, or ask Herba directly.',
    keywords: [
      'product',
      'catalog',
      'herbalife',
      'formula 1',
      'afresh',
      'shakemate',
      'india',
      'us catalog',
      'fitness manual',
      'nutrition philosophy',
      'knowledge',
      'web search',
      'custom product',
      'citation',
    ],
  },
  {
    id: 'customer_intro_privacy',
    title: 'Customer Introduction Mode & Multi-Coach Privacy Firewall',
    category: 'Privacy & Onboarding',
    summary:
      'Safely sit beside a brand-new prospect while Herba warmly welcomes them, requests verbal/text consent first, collects their goal and details, and strictly hides every other customer record.',
    howToUse: [
      'Tap Introduce on Home (or say "Start Customer Introduction Mode").',
      'All other client names, counts, dashboards, and coach notes are locked and inaccessible.',
      'Herba asks one warm question at a time, confirms consent first, and auto-fills a draft profile.',
      'When ready, tap Review & Save Profile (or say "End intro mode") to inspect and save the new customer, then return to Coach Mode.',
      'Every coach account is isolated in its own private Firebase space so no coach can ever see another coach’s data.',
    ],
    voiceExamples: [
      'Start customer introduction mode',
      'End customer introduction mode and open review modal',
    ],
    whereToFind: 'Home header/panel "Introduce" button or voice command.',
    keywords: [
      'intro',
      'introduction',
      'introduce',
      'onboarding',
      'new prospect',
      'privacy',
      'firewall',
      'consent',
      'security',
      'isolation',
      'lock',
    ],
  },
  {
    id: 'settings_memory_backup_pwa',
    title: 'Settings, Cloud Memory, Avatars, Backups & PWA App Install',
    category: 'Settings & Account',
    summary:
      'Customize Herba’s voice persona, English/Tamil language, animated avatar, WhatsApp country code, persistent Firebase Cloud Memory, JSON backups, and install HerbaRAJ as a standalone app.',
    howToUse: [
      'Voice & Language: Choose from 8 voice personas (Female: Selvi, Suba, Sree, Kavya · Male: Arun, Akhil, Bala, Karthik) with EN/தமிழ்/Tanglish preview buttons, plus English, Tamil, or Tanglish reply language modes.',
      'Avatar Styles: Switch between Minimal Boy, Handsome Boy, Cute Robot, and Holo Blob.',
      'WhatsApp Default Country Code: Defaults to India (+91); pick any preset or type a custom +code.',
      'Persistent Cloud Memory: Tell Herba "Remember that..." or edit Coaching Style Notes & Remembered Facts in Settings so Herba recalls your preferences across sessions.',
      'Backups & Diagnostics: Export full JSON backup, restore a backup, run Test Connection to verify Gemini Live & Chat health, switch accounts, sign out, or open the Coach Handbook.',
      'Install App (PWA): Click Install App in Settings to install HerbaRAJ onto your phone or desktop home screen.',
    ],
    voiceExamples: [
      'Remember that I prefer recommending India catalog products',
      'Change avatar to cute robot',
      'Switch speech language to Tamil',
      'Open settings',
    ],
    whereToFind: 'Settings tab in navigation.',
    keywords: [
      'setting',
      'settings',
      'memory',
      'remember',
      'avatar',
      'robot',
      'blob',
      'handsome',
      'minimal',
      'backup',
      'restore',
      'json',
      'export backup',
      'pwa',
      'install',
      'account',
      'sign out',
      'switch account',
      'test connection',
      'handbook',
      'documentation',
      'coach mode',
      'assistant mode',
    ],
  },
  {
    id: 'troubleshooting',
    title: 'Troubleshooting & Quick Fixes',
    category: 'Troubleshooting',
    summary:
      'Fast fixes for microphone permissions, voice reconnects, missing customer contact details, Tamil/English switching, and checking engine health.',
    howToUse: [
      'Mic not hearing you: Check that Mute Mic isn’t turned on (headphones icon closed), verify browser microphone permission is Allowed, and tap Reconnect Voice.',
      'No spoken audio from Herba: Check that Voice Reply is turned ON (no X over Herba’s mouth) and your device volume isn’t muted.',
      'Missing email or phone when sending reports: Herba still opens the Gmail or WhatsApp dialog—just type the contact once and click Save to profile.',
      'Engine or API error: Open Settings → Test Connection to confirm Gemini Chat & Live Voice status; retry after a few seconds if Gemini free tier is briefly busy.',
    ],
    voiceExamples: [
      'Open settings so I can test the connection',
      'Unmute your voice replies',
    ],
    whereToFind: 'Home voice controls and Settings → Gemini Engine & Usage Details.',
    keywords: [
      'troubleshoot',
      'not working',
      'issue',
      'problem',
      'fix',
      'error',
      'cant hear',
      'no sound',
      'mic not working',
      'offline',
      'slow',
      'quota',
      'free tier',
    ],
  },
];

export function searchAppHelp(query: string): {
  mode: 'overview' | 'matched';
  topics: AppHelpTopic[];
  allCapabilitiesList: string[];
} {
  const allCapabilitiesList = HERBARAJ_HELP_TOPICS.filter((t) => t.id !== 'overview').map(
    (t) => `${t.title}: ${t.summary}`
  );

  const q = String(query || '').trim().toLowerCase();
  if (
    !q ||
    /^(?:all|everything|overview|help|features|options|what can (?:you|herba|herbaraj) do|capabilities|guide|menu)$/.test(
      q
    )
  ) {
    return {
      mode: 'overview',
      topics: [HERBARAJ_HELP_TOPICS[0]],
      allCapabilitiesList,
    };
  }

  const tokens = q
    .replace(/[^a-z0-9+\s-]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length >= 2);

  const scored = HERBARAJ_HELP_TOPICS.map((topic) => {
    let score = 0;
    const titleLower = topic.title.toLowerCase();
    const summaryLower = topic.summary.toLowerCase();
    const catLower = topic.category.toLowerCase();

    for (const kw of topic.keywords) {
      if (q.includes(kw)) {
        score += kw.includes(' ') ? 8 : 5;
      }
    }
    for (const t of tokens) {
      if (titleLower.includes(t)) score += 4;
      if (catLower.includes(t)) score += 3;
      if (summaryLower.includes(t)) score += 2;
      if (topic.keywords.some((kw) => kw.includes(t))) score += 2;
    }
    return { topic, score };
  })
    .filter((x) => x.score > 0)
    .sort((a, b) => b.score - a.score);

  if (scored.length === 0) {
    return {
      mode: 'overview',
      topics: [HERBARAJ_HELP_TOPICS[0]],
      allCapabilitiesList,
    };
  }

  return {
    mode: 'matched',
    topics: scored.slice(0, 3).map((s) => s.topic),
    allCapabilitiesList,
  };
}
