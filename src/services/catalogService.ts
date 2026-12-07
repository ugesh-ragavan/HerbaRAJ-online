import rawCatalog from '../data/catalog.json';
import {
  KNOWLEDGE_CATEGORIES,
  KNOWLEDGE_TOPICS,
  REFERENCE_DOCUMENTS,
} from '../data/knowledgeBase';
import type { CatalogProduct, KnowledgeTopic, ReferenceDocument } from '../types';

interface RawCatalogShape {
  categories?: string[];
  products?: CatalogProduct[];
}

const catalogData = rawCatalog as RawCatalogShape;

const PRODUCT_QUERY_ALIASES: Record<string, string[]> = {
  f1: ['formula 1'],
  f2: ['formula 2', 'multivitamin'],
  f3: ['formula 3', 'cell activator'],
  pdm: ['protein drink mix'],
  ppp: ['personalized protein powder'],
  h24: ['herbalife24'],
  cr7: ['cr7 drive'],
  nrg: ['n-r-g', 'guarana'],
  tea: ['herbal tea concentrate', 'afresh', 'green tea', 'n-r-g'],
  omega: ['herbalifeline', 'tri-shield', 'core complex'],
  collagen: ['collagen beauty booster', 'hn skin booster'],
  probiotic: ['simply probiotic'],
  fiber: ['active fiber complex', 'activated fibre', 'thermo-bond'],
  fibre: ['active fiber complex', 'activated fibre', 'thermo-bond'],
  sleep: ['sleep now', 'relax now'],
  stress: ['relax now'],
  eye: ['ocular defense'],
  vision: ['ocular defense'],
  joint: ['joint support'],
  kids: ['kids shake', 'dinoshake'],
  ayurveda: ['vritilife'],
  brahmi: ['vritilife brain'],
  triphala: ['vritilife triphala'],
  acne: ['clearify'],
  shampoo: ['herbal aloe bath'],
  cholesterol: ['beta heart', 'core complex', 'herbalifeline'],
};

export function getBundledProducts(): CatalogProduct[] {
  return (catalogData.products || []).map((p, idx) => ({
    ...p,
    id: p.id || `cat-${idx + 1}`,
    category: p.category || 'Core Nutrition',
    market: p.market || 'Global',
    short_description: p.short_description || '',
    detailed_description: p.detailed_description || '',
    source_url: p.source_url || '/assets/aistudio/Herbalife_Product_Catalog_c78c4565.pdf',
  }));
}

export function getAllProducts(customProducts: CatalogProduct[]): CatalogProduct[] {
  return [...customProducts, ...getBundledProducts()];
}

export function getCatalogCategories(allProducts: CatalogProduct[]): string[] {
  const seen = new Set<string>(['All']);
  for (const cat of catalogData.categories || []) {
    if (cat) seen.add(cat);
  }
  for (const p of allProducts) {
    if (p.category) seen.add(p.category);
  }
  return Array.from(seen);
}

export function searchProducts(
  allProducts: CatalogProduct[],
  query: string,
  category = 'All',
  marketFilter: 'All' | 'US' | 'India' = 'All'
): CatalogProduct[] {
  const q = query.trim().toLowerCase();
  const cat = category.trim();

  const byCategoryAndMarket = allProducts.filter((p) => {
    if (cat && cat !== 'All' && p.category !== cat) return false;
    if (marketFilter === 'US' && p.market === 'India') return false;
    if (marketFilter === 'India' && p.market === 'US') return false;
    return true;
  });

  if (!q) return byCategoryAndMarket;

  const rawTokens = q.split(/\s+/).filter(Boolean);
  const expandedTerms: string[] = [];
  for (const tok of rawTokens) {
    if (PRODUCT_QUERY_ALIASES[tok]) {
      expandedTerms.push(...PRODUCT_QUERY_ALIASES[tok]);
    }
  }

  const scored = byCategoryAndMarket
    .map((p) => {
      const nameLower = p.name.toLowerCase();
      const skuLower = (p.sku_variants || '').toLowerCase();
      const catLower = p.category.toLowerCase();
      const haystack = [
        p.name,
        p.category,
        p.market || '',
        p.sku_variants || '',
        p.short_description,
        p.detailed_description,
        p.ingredients || '',
        p.nutrition_highlights || '',
        p.usage_guidance || '',
        p.source_reference || '',
      ]
        .join(' ')
        .toLowerCase();

      let score = 0;
      if (nameLower === q) score += 100;
      else if (nameLower.includes(q)) score += 60;
      if (skuLower.includes(q)) score += 55;
      if (catLower.includes(q)) score += 25;

      const allRawMatch = rawTokens.every((word) => haystack.includes(word));
      if (allRawMatch) {
        score += 40;
      } else {
        // Check alias expansion matches
        for (const aliasPhrase of expandedTerms) {
          if (nameLower.includes(aliasPhrase)) score += 45;
          else if (haystack.includes(aliasPhrase)) score += 25;
        }
        // Partial token hits for multi-word natural language queries
        const matchedCount = rawTokens.filter((w) => w.length > 2 && haystack.includes(w)).length;
        if (matchedCount >= Math.max(1, Math.ceil(rawTokens.length * 0.6))) {
          score += matchedCount * 10;
        }
      }

      return { product: p, score };
    })
    .filter((item) => item.score > 0)
    .sort((a, b) => b.score - a.score);

  return scored.map((item) => item.product);
}

export function formatProductExplanation(
  product: CatalogProduct,
  style: 'coach' | 'customer'
): string {
  const ref =
    product.source_reference ||
    (product.page_number
      ? `Herbalife Product Catalog (#6240-US-45), page ${product.page_number}`
      : 'Verified Herbalife Knowledge Base');

  if (style === 'customer') {
    return [
      `${product.name} (${product.category}${product.market ? ` · ${product.market}` : ''})`,
      '',
      product.short_description || product.detailed_description,
      product.nutrition_highlights ? `Key Highlights: ${product.nutrition_highlights}` : '',
      product.preparation ? `How to enjoy: ${product.preparation}` : '',
      product.usage_guidance ? `Daily routine tip: ${product.usage_guidance}` : '',
      product.allergen_information ? `Label note: ${product.allergen_information}` : '',
      '',
      `Reference: ${ref}`,
      'Note: General nutrition product information only — not intended to diagnose, treat, cure, or prevent any disease. Always follow the official product label.',
    ]
      .filter((line, idx, arr) => line !== '' || (idx > 0 && arr[idx - 1] !== ''))
      .join('\n');
  }

  return [
    `[Grounded Reference: ${ref}]`,
    `${product.name}  |  Category: ${product.category}${product.market ? `  |  Market: ${product.market}` : ''}`,
    product.sku_variants ? `SKUs & Flavors/Formats: ${product.sku_variants}` : '',
    '',
    'Overview & Benefits:',
    product.detailed_description || product.short_description || 'Not specified in catalog.',
    '',
    product.nutrition_highlights ? `Nutrition / Key Figures: ${product.nutrition_highlights}` : '',
    product.ingredients ? `Key Ingredients: ${product.ingredients}` : '',
    product.preparation || product.usage_guidance
      ? `Preparation & Usage: ${[product.preparation, product.usage_guidance].filter(Boolean).join(' — ')}`
      : '',
    product.allergen_information ? `Warnings / Allergens / Compliance: ${product.allergen_information}` : '',
    product.storage_information ? `Storage: ${product.storage_information}` : '',
  ]
    .filter((line, idx, arr) => line !== '' || (idx > 0 && arr[idx - 1] !== ''))
    .join('\n');
}

export function getKnowledgeTopics(): KnowledgeTopic[] {
  return KNOWLEDGE_TOPICS;
}

export function getKnowledgeCategories(): string[] {
  return KNOWLEDGE_CATEGORIES;
}

export function getReferenceDocuments(): ReferenceDocument[] {
  return REFERENCE_DOCUMENTS;
}

export function searchKnowledgeBase(query: string, category = 'All'): KnowledgeTopic[] {
  const q = query.trim().toLowerCase();
  const cat = category.trim();

  const byCat = KNOWLEDGE_TOPICS.filter((t) => !cat || cat === 'All' || t.category === cat);
  if (!q) return byCat;

  const tokens = q.split(/\s+/).filter(Boolean);
  return byCat
    .map((topic) => {
      const titleLower = topic.title.toLowerCase();
      const tagsStr = topic.tags.join(' ').toLowerCase();
      const haystack = [
        topic.title,
        topic.category,
        topic.summary,
        topic.coach_guidance,
        topic.customer_explanation,
        ...(topic.key_figures || []),
        tagsStr,
        topic.source_reference,
      ]
        .join(' ')
        .toLowerCase();

      let score = 0;
      if (titleLower.includes(q)) score += 60;
      if (tagsStr.includes(q)) score += 50;
      const allMatch = tokens.every((w) => haystack.includes(w));
      if (allMatch) score += 40;
      else {
        const hits = tokens.filter((w) => w.length > 2 && haystack.includes(w)).length;
        if (hits > 0) score += hits * 12;
      }
      return { topic, score };
    })
    .filter((item) => item.score > 0)
    .sort((a, b) => b.score - a.score)
    .map((item) => item.topic);
}

export function formatKnowledgeExplanation(
  topic: KnowledgeTopic,
  style: 'coach' | 'customer'
): string {
  const body = style === 'customer' ? topic.customer_explanation : topic.coach_guidance;
  const figures =
    topic.key_figures && topic.key_figures.length > 0
      ? ['Key Coaching Numbers & Facts:', ...topic.key_figures.map((f) => `• ${f}`)].join('\n')
      : '';

  return [
    `[Grounded Reference: ${topic.source_reference}]`,
    `${topic.title}  |  Topic: ${topic.category}`,
    '',
    body,
    '',
    figures,
  ]
    .filter((line, idx, arr) => line !== '' || (idx > 0 && arr[idx - 1] !== ''))
    .join('\n');
}
