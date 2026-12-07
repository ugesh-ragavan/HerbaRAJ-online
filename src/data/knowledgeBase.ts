import type { KnowledgeTopic, ReferenceDocument } from '../types';

export const REFERENCE_DOCUMENTS: ReferenceDocument[] = [
  {
    id: 'doc-us-catalog',
    title: 'Herbalife Nutrition Product Catalog',
    subtitle: 'Official US Product Guide (#6240-US-45 10/17) — Core Nutrition, Healthy Weight, Specialized, Herbalife24® & Skin Care',
    documentCode: '#6240-US-45',
    pages: 60,
    url: '/assets/aistudio/Herbalife_Product_Catalog_c78c4565.pdf',
    highlights: [
      'Global Nutrition Philosophy (40/30/30 macros, 25g fiber, hydration, 30 min exercise)',
      'Complete SKU & flavor index for Formula 1, Weight Programs, Digestive, Heart, Immune, Men/Women/Kids/Aging',
      'Herbalife24® NSF Certified for Sport® athletic nutrition & Herbalife SKIN® 7-Day Results',
      'Compliance disclaimers & 30-day customer refund policy',
    ],
  },
  {
    id: 'doc-fitness-manual',
    title: 'Herbalife Fitness Manual (1st Edition)',
    subtitle: 'David Heber, M.D., Ph.D. & Luigi Gratton, M.D., M.P.H. — Exercise Science, Body Composition & Coaching Nutrition',
    documentCode: '63186US',
    pages: 55,
    url: '/assets/aistudio/63186us_crp_fitnessman_col_fdfd36e6.pdf',
    highlights: [
      'ShapeWorks® 4 Pillars & Cellular Nutrition science',
      'Protein targets (~1g per lb lean body mass), RMR (~13.8 kcal/lb LBM), and satiety',
      'BIA body composition interpretation (including Week-1 diuresis coaching tip & obesity types)',
      'Exercise prescription, MHR zones, ACSM hydration guidelines, GI/GL tables & Seven Colors of Health',
    ],
  },
  {
    id: 'doc-india-range',
    title: 'Herbalife India Product Range Guide',
    subtitle: 'India-Market Product Lineup — Afresh, Shakemate, Dinoshake, Beta Heart, Hn Skin Booster & Vritilife Ayurveda',
    documentCode: 'INDIA-RANGE',
    pages: 8,
    url: '/assets/aistudio/flip-pdf-10609_e99435db.pdf',
    highlights: [
      'Afresh Energy Drink Mix, Shakemate Powder, Dinoshake & Beta Heart oat beta-glucan',
      'Vritilife Ayurvedic range: Brain Health (Brahmi), Immune Health & Triphala',
      'India formats for PPP (200g/400g), Active Fibre, Simply Probiotic, Herbal Control, Hn Skin Booster & H24 Hydrate',
    ],
  },
];

export const KNOWLEDGE_CATEGORIES: string[] = [
  'All',
  'Nutrition Philosophy',
  'Body Composition & BIA',
  'Protein & Satiety',
  'Exercise & Recovery',
  'Hydration & Electrolytes',
  'Carbs, Fiber & GI/GL',
  'Phytonutrients & Science',
  'Meal Plans & Recipes',
  'Coaching & Compliance',
];

export const KNOWLEDGE_TOPICS: KnowledgeTopic[] = [
  {
    id: 'kb-global-nutrition-philosophy',
    title: 'Herbalife Global Nutrition Philosophy (40/30/30)',
    category: 'Nutrition Philosophy',
    summary:
      'Balanced daily macronutrient distribution (40% carbohydrates, 30% protein, 30% healthy fats) paired with 25g fiber, 8×8 oz water, 30 minutes of daily exercise, and adequate rest.',
    coach_guidance:
      'Use the 40/30/30 framework as the daily coaching baseline: up to 30% of calories from lean protein (plant + lean animal sources), 40% from nutrient-dense low-GI carbohydrates (fruits, vegetables, whole grains, Formula 1), and up to 30% from healthy fats emphasizing Omega-3s while limiting saturated fats. Pair with 25g daily fiber, ~64 oz (8×8 oz) water, 30 minutes of daily movement, and restorative sleep.',
    customer_explanation:
      'Think of balanced daily nutrition as 40% wholesome carbs for steady energy, 30% lean protein to keep you full and protect muscle, and 30% healthy fats — supported by 25g of fiber, 8 glasses of water, 30 minutes of movement, and good sleep every day.',
    key_figures: [
      '40% Carbohydrates (focus on whole grains, colorful produce, Low-GI shakes)',
      '30% Protein (lean meats, soy, dairy, Formula 1 + PDM/PPP)',
      '30% Healthy Fats (emphasize Omega-3 fatty acids)',
      '25g Fiber/day | 8×8 oz Water/day | 30 min Exercise/day',
    ],
    source_reference: 'Herbalife Product Catalog (#6240-US-45), pages 4–5',
    source_url: '/assets/aistudio/Herbalife_Product_Catalog_c78c4565.pdf',
    page_number: 4,
    tags: ['40/30/30', 'macros', 'philosophy', 'fiber', 'hydration', 'exercise', 'rest'],
  },
  {
    id: 'kb-shapeworks-cellular-nutrition',
    title: 'Cellular Nutrition & The 4 ShapeWorks® Pillars',
    category: 'Nutrition Philosophy',
    summary:
      'Nourishing the body at the cellular level with optimal protein, micronutrients, and antioxidants across four coaching pillars: Lose Fat/Retain Muscle, Increase Energy, Protect Cells, and Get Fit & Stay Fit.',
    coach_guidance:
      'Cellular Nutrition ensures that every cell receives balanced macronutrients, vitamins, minerals, and phytonutrients (Core Trio: Formula 1 + Formula 2 + Formula 3 Cell Activator). Coach customers through the 4 ShapeWorks® Pillars: (1) Lose Fat & Retain Lean Muscle while controlling hunger; (2) Increase Daily Energy; (3) Protect Cells by Balancing Nutrition; (4) Get Fit & Stay Fit with consistent activity.',
    customer_explanation:
      'When your cells get balanced protein, vitamins, minerals, and plant nutrients every day, it becomes much easier to control hunger, protect your muscle while losing fat, and feel naturally energized.',
    key_figures: [
      'Pillar 1: Lose Fat & Retain Muscle (satiety + lean mass protection)',
      'Pillar 2: Increase Energy',
      'Pillar 3: Protect Cells by Balancing Nutrition',
      'Pillar 4: Get Fit & Stay Fit',
    ],
    source_reference: 'Herbalife Fitness Manual (63186US), page 10 | Product Catalog, pages 7–9',
    source_url: '/assets/aistudio/63186us_crp_fitnessman_col_fdfd36e6.pdf',
    page_number: 10,
    tags: ['cellular nutrition', 'shapeworks', 'pillars', 'formula 1', 'formula 2', 'formula 3'],
  },
  {
    id: 'kb-protein-science-rmr',
    title: 'Protein Targets, Satiety & Resting Metabolic Rate (RMR)',
    category: 'Protein & Satiety',
    summary:
      'Targeting ~1g protein per pound of lean body mass (~2.2g/kg LBM, ~29% of RMR) maximizes satiety, preserves lean muscle during weight loss, and supports an active metabolism.',
    coach_guidance:
      'Resting Metabolic Rate (RMR) averages ~13.8 kcal per pound of lean body mass per day (~30.4 kcal/kg LBM) and accounts for ~90% of total energy expenditure in sedentary adults. Recommend ~1g of protein per lb of lean body mass daily to control hunger and prevent muscle loss during a ~500 kcal/day deficit (~1 lb/week fat loss). Soy protein is the only complete plant protein containing all 9 essential amino acids.',
    customer_explanation:
      'Your lean muscle drives your daily calorie burn. Getting enough complete protein each day — from Formula 1 shakes, Personalized Protein Powder, or lean meals — keeps hunger away and protects your muscle while your body burns stored fat.',
    key_figures: [
      'Protein target: ~1g per lb of Lean Body Mass (~29% of RMR)',
      'RMR estimate: ~13.8 kcal/day per lb of Lean Body Mass',
      'Healthy deficit: ~500 kcal/day ≈ 1 lb/week fat loss',
      'Soy protein: complete plant protein with all 9 essential amino acids',
    ],
    source_reference: 'Herbalife Fitness Manual (63186US), pages 10, 26, 33, 38–41',
    source_url: '/assets/aistudio/63186us_crp_fitnessman_col_fdfd36e6.pdf',
    page_number: 38,
    tags: ['protein', 'rmr', 'bmr', 'lean body mass', 'satiety', 'soy protein', 'calorie deficit'],
  },
  {
    id: 'kb-bia-interpretation',
    title: 'Body Composition, Obesity Types & BIA Week-1 Diuresis Caution',
    category: 'Body Composition & BIA',
    summary:
      'Excess body fat thresholds (>20% men, >30% women), the three obesity phenotypes (sarcopenic, normal, hypermuscular), and why BIA readings can briefly fluctuate during Week 1 of calorie restriction.',
    coach_guidance:
      'Use body composition rather than BMI alone: excess body fat is typically >20% for men and >30% for women. Recognize 3 obesity types: (1) Sarcopenic Obesity (normal or slightly elevated BMI, >30% fat, low lean muscle); (2) Normal Obesity (proportionate excess fat and lean mass); (3) Hypermuscular Obesity (high muscle + high fat). CRITICAL BIA TIP (p. 36): During the first week of calorie restriction, glycogen depletion causes diuresis (water loss). Because BIA measures electrical conductance through body water, early water loss can make BIA temporarily display an apparent drop in lean body mass and a slight uptick in % body fat. Reassure customers and track multi-week trends under consistent hydration/timing conditions!',
    customer_explanation:
      'Body composition looks beyond scale weight to track fat versus lean muscle. During your very first week of eating cleaner, your body naturally releases extra water — which can briefly make smart-scale readings fluctuate. Stay consistent with hydration and protein, and we will celebrate your true multi-week fat-loss trend!',
    key_figures: [
      'Excess body fat thresholds: >20% (Men), >30% (Women)',
      '3 Types: Sarcopenic, Normal, and Hypermuscular Obesity',
      'Week-1 Diuresis Effect: Early water loss can briefly skew BIA lean mass down & fat % up — track trends over weeks',
    ],
    source_reference: 'Herbalife Fitness Manual (63186US), pages 33–36',
    source_url: '/assets/aistudio/63186us_crp_fitnessman_col_fdfd36e6.pdf',
    page_number: 36,
    tags: ['bia', 'body composition', 'body fat', 'diuresis', 'sarcopenic', 'water loss', 'smart scale', 'fluctuation'],
  },
  {
    id: 'kb-exercise-prescription-mhr',
    title: 'Exercise Prescription, Heart Rate Zones & Long-Term Maintenance',
    category: 'Exercise & Recovery',
    summary:
      '200+ minutes/week of physical activity drives long-term weight-loss maintenance; calculate Maximum Heart Rate (220 − age) and train at 60–90% MHR (~70% MHR fat-burning zone) with progressive strength training.',
    coach_guidance:
      'Long-term weight-loss maintenance strongly correlates with >200 minutes/week (~30 min/day) of physical activity. Maximum Heart Rate (MHR) = 220 − age. Target aerobic training zone is 60–90% MHR (with ~70% MHR ideal for sustainable aerobic fat utilization). Always include a 10-minute warm-up and 10-minute cool-down. For strength training, use progressive overload (8–10 RM moderate sets) with periodized heavy/moderate/light days to build lean mass and elevate RMR.',
    customer_explanation:
      'Aim for about 30 minutes of enjoyable movement most days (200+ minutes a week). Start with a 10-minute warm-up, exercise at a steady conversational pace (around 70% of your max heart rate), add light strength exercises 2–3 times a week, and finish with a 10-minute cool-down.',
    key_figures: [
      'Weight-loss maintenance benchmark: >200 min/week (~30 min/day)',
      'Maximum Heart Rate (MHR) = 220 − age',
      'Training zone: 60–90% MHR (~70% MHR optimal fat-burning zone)',
      '10-min warm-up + 10-min cool-down | 8–10 RM strength sets',
    ],
    source_reference: 'Herbalife Fitness Manual (63186US), pages 12–20',
    source_url: '/assets/aistudio/63186us_crp_fitnessman_col_fdfd36e6.pdf',
    page_number: 14,
    tags: ['exercise', 'heart rate', 'mhr', 'cardio', 'strength', 'fat burning', 'maintenance', 'mets'],
  },
  {
    id: 'kb-pre-post-workout-nutrition',
    title: 'Pre-Event Fueling & Post-Workout Recovery Nutrition',
    category: 'Exercise & Recovery',
    summary:
      'Time carbohydrates and protein around training: 1–4g carb/kg 1–4 hours pre-workout; for intense sessions >1 hour, replenish with 50–100g carbs + 10–20g protein within 15–30 minutes post-workout.',
    coach_guidance:
      'Pre-exercise: consume 1–4g carbohydrate/kg body weight 1–4 hours prior (e.g., a Formula 1 shake + fruit 2 hours before exercise). Post-exercise recovery depends on intensity: an average 30-minute fitness exerciser simply needs water plus 1 balanced Formula 1 shake; intense endurance or strength athletes training >1 hour benefit from 50–100g carbohydrates + 10–20g protein (e.g., Herbalife24® Rebuild Strength) within 15–30 minutes after training to replenish glycogen and initiate muscle repair.',
    customer_explanation:
      'Have a light carb-and-protein meal like a Formula 1 shake with fruit about 2 hours before your workout. After a standard 30-minute workout, hydrate well and enjoy a balanced Formula 1 shake; after tough 60+ minute gym or endurance sessions, refuel within 30 minutes with protein and carbs like Herbalife24 Rebuild Strength.',
    key_figures: [
      'Pre-exercise: 1–4g carbs/kg 1–4 hrs prior (F1 + fruit 2 hrs prior)',
      '30-min exerciser recovery: Water + 1 Formula 1 shake',
      'Intense >1 hr athlete recovery: 50–100g carbs + 10–20g protein within 15–30 min',
    ],
    source_reference: 'Herbalife Fitness Manual (63186US), pages 21, 28–31',
    source_url: '/assets/aistudio/63186us_crp_fitnessman_col_fdfd36e6.pdf',
    page_number: 28,
    tags: ['pre-workout', 'post-workout', 'recovery', 'glycogen', 'herbalife24', 'carbs', 'timing'],
  },
  {
    id: 'kb-acsm-hydration',
    title: 'ACSM Fluid & Electrolyte Hydration Guidelines',
    category: 'Hydration & Electrolytes',
    summary:
      'Dehydration of just 2% body weight impairs endurance performance; follow structured pre-, during-, and post-exercise fluid & electrolyte replacement while avoiding hyponatremia.',
    coach_guidance:
      'Coach ACSM fluid guidelines: drink ~500 mL (17 oz) 2–3 hours before exercise, ~10 oz (300 mL) 10–20 minutes before exercise, 6–12 oz every 20 minutes during activity, and 16 oz per pound of body weight lost post-exercise (125–150% of sweat loss). Even ≥2% dehydration reduces endurance and raises cardiovascular strain. During prolonged sweaty workouts (>60 min), include electrolytes (e.g., CR7 Drive, H3O®, or Herbalife24® Hydrate) to prevent hyponatremia from over-drinking plain water alone.',
    customer_explanation:
      'Start every workout well-hydrated (about 2 cups of water 2 hours before), take small sips every 20 minutes while moving, and replace fluids with electrolytes like CR7 Drive, H3O, or Herbalife24 Hydrate during longer or hot-weather workouts.',
    key_figures: [
      '2–3 hrs pre-exercise: ~500 mL (17 oz)',
      '10–20 min pre-exercise: ~10 oz (300 mL)',
      'During exercise: 6–12 oz every 20 minutes',
      'Post-exercise: 16 oz per lb lost (125–150% replacement) | ≥2% dehydration impairs performance',
    ],
    source_reference: 'Herbalife Fitness Manual (63186US), pages 30–32',
    source_url: '/assets/aistudio/63186us_crp_fitnessman_col_fdfd36e6.pdf',
    page_number: 31,
    tags: ['hydration', 'water', 'electrolytes', 'acsm', 'hyponatremia', 'dehydration', 'sweat'],
  },
  {
    id: 'kb-carbs-fiber-gi-gl',
    title: 'Carbohydrates, Daily Fiber & Glycemic Index / Glycemic Load (GI/GL)',
    category: 'Carbs, Fiber & GI/GL',
    summary:
      'Low-GI (<55) and Low-GL (<16) foods support steady energy and appetite control; aim for 25g (women) to 38g (men) of daily fiber versus the typical 10–15g modern intake.',
    coach_guidance:
      'Explain the difference between Glycemic Index (GI: speed of blood glucose rise, Low <55) and Glycemic Load (GL: accounts for serving carbohydrate amount, Low <16). Formula 1 shakes are laboratory-tested Low-GI foods. Most adults only eat 10–15g of fiber daily, far below the 25g/day (women) to 38g/day (men) target — help close the gap with colorful produce, legumes, whole grains, and Active Fiber Complex (5g per scoop).',
    customer_explanation:
      'Choosing slow-release (Low-GI) foods like Formula 1 shakes, berries, beans, and veggies keeps your energy steady without afternoon sugar crashes. Adding extra fiber — aiming for 25g+ per day — also keeps you fuller longer and supports smooth digestion.',
    key_figures: [
      'Low Glycemic Index (GI): <55 | Low Glycemic Load (GL): <16',
      'Daily Fiber Goal: 25g/day (Women) to 38g/day (Men)',
      'Average modern adult fiber intake: only 10–15g/day',
      'Formula 1 Shake: Laboratory-tested Low-GI food',
    ],
    source_reference: 'Herbalife Fitness Manual (63186US), pages 44–49 | Product Catalog, pages 5, 8, 26',
    source_url: '/assets/aistudio/63186us_crp_fitnessman_col_fdfd36e6.pdf',
    page_number: 44,
    tags: ['glycemic index', 'glycemic load', 'gi', 'gl', 'fiber', 'carbohydrates', 'blood sugar'],
  },
  {
    id: 'kb-seven-colors-health',
    title: 'The Seven Colors of Health (Dr. David Heber)',
    category: 'Phytonutrients & Science',
    summary:
      'Eat across all seven plant-pigment color families daily so diverse phytonutrients protect cells, vision, heart, liver, skin, and brain health.',
    coach_guidance:
      'Teach clients Dr. David Heber\'s Seven Colors of Health framework so their daily colorful meal delivers full-spectrum antioxidants: (1) Red — Lycopene (tomatoes, watermelon) for prostate & cellular health; (2) Green — Glucosinolates (broccoli, kale, cabbage) supporting liver detox enzymes; (3) White-Green — Allyl sulfides (garlic, onions, chives) for heart/vascular support; (4) Red-Purple — Polyphenols/anthocyanins (berries, red grapes, pomegranate) for brain & vascular health; (5) Yellow-Green — Lutein & zeaxanthin (spinach, corn, avocado) for macula & vision; (6) Orange-Yellow — Flavonoids (citrus, papaya, pineapple) for antioxidant & digestive support; (7) Orange — Alpha/beta-carotene (carrots, sweet potato, mango) for skin & UV antioxidant defense.',
    customer_explanation:
      'Make your daily main meal a rainbow! Every natural color in fruits and veggies brings a unique protective plant nutrient — red tomatoes, green broccoli, garlic & onions, purple berries, spinach, citrus, and orange carrots all protect different parts of your body.',
    key_figures: [
      'Red (Lycopene): Tomatoes, watermelon -> cellular & prostate support',
      'Green (Glucosinolates): Broccoli, kale -> liver detox enzyme support',
      'White-Green (Allyl sulfides): Garlic, onions -> cardiovascular support',
      'Red-Purple (Polyphenols): Berries, pomegranate -> brain & memory',
      'Yellow-Green (Lutein): Spinach, avocado -> eye macula/vision',
      'Orange-Yellow (Flavonoids): Citrus, papaya -> cellular antioxidants',
      'Orange (Carotenoids): Carrots, mango -> skin & UV antioxidant support',
    ],
    source_reference: 'Herbalife Fitness Manual (63186US), pages 50–52 | Product Catalog (Garden 7®), page 34',
    source_url: '/assets/aistudio/63186us_crp_fitnessman_col_fdfd36e6.pdf',
    page_number: 50,
    tags: ['seven colors', 'phytonutrients', 'david heber', 'antioxidants', 'vegetables', 'garden 7'],
  },
  {
    id: 'kb-scientific-leadership',
    title: 'Herbalife Scientific Leadership & Nutrition Advisory Board',
    category: 'Phytonutrients & Science',
    summary:
      'Backed by 100+ doctors, 250+ staff scientists, and 25+ Nutrition Advisory Board (NAB) experts worldwide including Nobel Laureate Dr. Lou Ignarro and Dr. David Heber.',
    coach_guidance:
      'Share Herbalife\'s scientific credibility accurately when customers ask how products are formulated: Herbalife\'s science team includes 100+ Ph.D.s/M.D.s, 250+ staff scientists, and 25+ global Nutrition Advisory Board members including Dr. David Heber (M.D., Ph.D., Chairman of the Herbalife Nutrition Institute), Dr. Lou Ignarro (Ph.D., Nobel Laureate in Medicine, Niteworks® & Heart Health), Dr. John Heiss (Ph.D., Sports & Fitness / Herbalife24®), Dr. Dana Ryan (Ph.D., Sports Performance), Dr. Rocío Medina (M.D.), Dr. Gary Small (M.D., Healthy Aging), Dr. Steve Henig (Ph.D.), Dr. John Agwunobi (M.D.), and Dr. Vasilios "Bill" Frankos (Ph.D., Product Science & Safety).',
    customer_explanation:
      'Herbalife formulas are developed and reviewed by more than 250 scientists and a global Nutrition Advisory Board of doctors and researchers — including Nobel Laureate Dr. Lou Ignarro and nutrition leader Dr. David Heber.',
    key_figures: [
      '100+ Doctors (M.D./Ph.D.) & 250+ Staff Scientists',
      '25+ Global Nutrition Advisory Board Experts',
      'Dr. Lou Ignarro (Nobel Laureate in Medicine) — Nitric Oxide & Heart Health',
      'Dr. David Heber, M.D., Ph.D. — Cellular Nutrition & Seven Colors of Health',
    ],
    source_reference: 'Herbalife Product Catalog (#6240-US-45), page 6',
    source_url: '/assets/aistudio/Herbalife_Product_Catalog_c78c4565.pdf',
    page_number: 6,
    tags: ['scientists', 'nab', 'advisory board', 'lou ignarro', 'david heber', 'john heiss', 'science'],
  },
  {
    id: 'kb-weight-plans-circuit-recipe',
    title: 'Daily Meal Plans, 5-Move Light-Weight Circuit & Apple Pie Shake Recipe',
    category: 'Meal Plans & Recipes',
    summary:
      'Structured Weight Loss (2 shakes), Everyday Nutrition (1 shake), and Weight Gain (3 shakes) templates, plus the catalog 3×/week exercise circuit and Apple Pie Shake recipe.',
    coach_guidance:
      'Meal Templates (p. 10): Weight Loss = 2 Formula 1 shakes + 2 protein snacks + 1 colorful meal. Everyday Nutrition = 1 shake + 2 snacks + 2 colorful meals. Weight Gain = 3 shakes alongside 3 balanced meals. Catalog 3×/week Light-Weight Circuit (p. 15): Bicycle Crunch (16/side), Forward Lunge (16/side), Squat (16), Lateral Side Raises (16), Bridge (16). Apple Pie Shake Recipe (p. 17): 2 scoops F1 French Vanilla + 2 scoops PDM Vanilla + 1 cup water + 1 cup frozen apple slices + dash cinnamon/nutmeg/cloves + ¼ tsp vanilla + ice (280 cal, 24g protein, 39g carbs, 4.5g fat).',
    customer_explanation:
      'For weight loss, enjoy 2 Formula 1 shakes, 2 protein snacks, and 1 colorful meal each day. Try our Apple Pie Shake (2 scoops Vanilla F1 + 2 scoops Vanilla PDM + water + frozen apple slices + cinnamon & ice — 280 calories, 24g protein!) and a simple 15-minute circuit of squats, lunges, bridges, side raises, and bicycle crunches 3 times a week.',
    key_figures: [
      'Weight Loss: 2 Shakes + 2 Snacks + 1 Colorful Meal',
      'Everyday Nutrition: 1 Shake + 2 Snacks + 2 Meals | Weight Gain: 3 Shakes + 3 Meals',
      '3×/wk Circuit: Bicycle Crunch (16/side), Lunge (16/side), Squat (16), Side Raise (16), Bridge (16)',
      'Apple Pie Shake: 280 cal | 24g protein | 39g carbs | 4.5g fat',
    ],
    source_reference: 'Herbalife Product Catalog (#6240-US-45), pages 10, 15, 17',
    source_url: '/assets/aistudio/Herbalife_Product_Catalog_c78c4565.pdf',
    page_number: 10,
    tags: ['meal plan', 'weight loss', 'weight gain', 'recipe', 'apple pie shake', 'workout', 'circuit'],
  },
  {
    id: 'kb-compliance-refund-policy',
    title: 'Herbalife Product Compliance Disclaimers & 30-Day Refund Policy',
    category: 'Coaching & Compliance',
    summary:
      'Mandatory non-medical disclaimers, realistic weight-loss expectations (~0.5–1 lb/week), and Herbalife\'s 30-day customer money-back satisfaction guarantee.',
    coach_guidance:
      'Always uphold Herbalife compliance standards in coaching conversations and written summaries: (1) Never claim any Herbalife product diagnoses, treats, cures, or prevents any disease; (2) Weight-management claims must reflect realistic healthy expectations ("People who use Herbalife® Formula 1 twice a day as part of a healthy lifestyle can generally expect to lose around half a pound to 1 pound per week"); (3) Herbalife provides a 30-day customer satisfaction refund/exchange policy on products purchased through an Independent Distributor (p. 32).',
    customer_explanation:
      'Herbalife products are designed to support healthy everyday nutrition and lifestyle habits — not to diagnose, treat, cure, or prevent medical conditions. When using Formula 1 twice daily as part of a healthy lifestyle, people can generally expect to lose around 0.5 to 1 lb per week, backed by Herbalife\'s 30-day customer satisfaction guarantee.',
    key_figures: [
      'Non-medical disclaimer: Not intended to diagnose, treat, cure, or prevent any disease',
      'Realistic weight-loss guidance: ~0.5 to 1 lb/week with 2 F1 shakes/day + healthy lifestyle',
      '30-Day Customer Refund Policy (Catalog p. 32)',
    ],
    source_reference: 'Herbalife Product Catalog (#6240-US-45), pages 5, 8, 11, 32',
    source_url: '/assets/aistudio/Herbalife_Product_Catalog_c78c4565.pdf',
    page_number: 32,
    tags: ['compliance', 'fda', 'disclaimer', 'refund', 'guarantee', 'weight loss claim', 'policy'],
  },
];
