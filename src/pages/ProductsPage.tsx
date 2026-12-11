import React, { useMemo, useState } from 'react';
import {
  Search,
  Plus,
  Pencil,
  MessageSquare,
  BookOpen,
  FileText,
  Package,
  Download,
  ExternalLink,
} from 'lucide-react';
import type { CatalogProduct, KnowledgeTopic } from '../types';
import {
  formatKnowledgeExplanation,
  formatProductExplanation,
  getAllProducts,
  getCatalogCategories,
  getKnowledgeCategories,
  getKnowledgeTopics,
  getReferenceDocuments,
  searchKnowledgeBase,
  searchProducts,
} from '../services/catalogService';

interface ProductsPageProps {
  customProducts: CatalogProduct[];
  onAddProduct: () => void;
  onEditProduct: (product: CatalogProduct) => void;
  onAskHerbaAboutProduct: (product: CatalogProduct, viewStyle: 'coach' | 'customer') => void;
  onAskHerbaAboutTopic?: (topic: KnowledgeTopic, viewStyle: 'coach' | 'customer') => void;
}

type ActiveTab = 'catalog' | 'knowledge' | 'documents';

export const ProductsPage: React.FC<ProductsPageProps> = ({
  customProducts,
  onAddProduct,
  onEditProduct,
  onAskHerbaAboutProduct,
  onAskHerbaAboutTopic,
}) => {
  const allProducts = useMemo(() => getAllProducts(customProducts), [customProducts]);
  const categories = useMemo(() => getCatalogCategories(allProducts), [allProducts]);
  const allTopics = useMemo(() => getKnowledgeTopics(), []);
  const kbCategories = useMemo(() => getKnowledgeCategories(), []);
  const referenceDocs = useMemo(() => getReferenceDocuments(), []);

  const [activeTab, setActiveTab] = useState<ActiveTab>('catalog');
  const [query, setQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('All');
  const [marketFilter, setMarketFilter] = useState<'All' | 'US' | 'India'>('All');
  const [viewStyle, setViewStyle] = useState<'coach' | 'customer'>('coach');
  const [selectedProductId, setSelectedProductId] = useState<string>(allProducts[0]?.id || '');

  const [kbQuery, setKbQuery] = useState('');
  const [selectedKbCategory, setSelectedKbCategory] = useState('All');
  const [selectedTopicId, setSelectedTopicId] = useState<string>(allTopics[0]?.id || '');

  const [selectedDocId, setSelectedDocId] = useState<string>(referenceDocs[0]?.id || '');

  const filteredProducts = useMemo(
    () => searchProducts(allProducts, query, selectedCategory, marketFilter),
    [allProducts, query, selectedCategory, marketFilter]
  );

  const selectedProduct = useMemo(
    () => filteredProducts.find((p) => p.id === selectedProductId) || filteredProducts[0] || null,
    [filteredProducts, selectedProductId]
  );

  const formattedProductText = useMemo(
    () => (selectedProduct ? formatProductExplanation(selectedProduct, viewStyle) : ''),
    [selectedProduct, viewStyle]
  );

  const filteredTopics = useMemo(
    () => searchKnowledgeBase(kbQuery, selectedKbCategory),
    [kbQuery, selectedKbCategory]
  );

  const selectedTopic = useMemo(
    () => filteredTopics.find((t) => t.id === selectedTopicId) || filteredTopics[0] || null,
    [filteredTopics, selectedTopicId]
  );

  const formattedTopicText = useMemo(
    () => (selectedTopic ? formatKnowledgeExplanation(selectedTopic, viewStyle) : ''),
    [selectedTopic, viewStyle]
  );

  const selectedDoc = useMemo(
    () => referenceDocs.find((d) => d.id === selectedDocId) || referenceDocs[0],
    [referenceDocs, selectedDocId]
  );

  const openDocumentInViewer = (url?: string) => {
    if (url) {
      const matched = referenceDocs.find((d) => d.url === url);
      if (matched) setSelectedDocId(matched.id);
    }
    setActiveTab('documents');
  };

  return (
    <div className="h-full flex flex-col bg-inner-page text-deep-forest rounded-[18px] p-5 sm:p-6 overflow-hidden">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 mb-4 shrink-0">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-deep-forest">
            Herbalife Product & Science Hub
          </h1>
          <p className="text-xs text-muted-text mt-0.5">
            Grounded in the Official US Catalog ({allProducts.length} products), India Market Range &amp; Herbalife Fitness Manual
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Segmented Tab Switch */}
          <div className="inline-flex items-center rounded-xl bg-white border border-soft-border p-1">
            <button
              type="button"
              onClick={() => setActiveTab('catalog')}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold transition-colors cursor-pointer ${
                activeTab === 'catalog'
                  ? 'bg-rich-moss text-light-text'
                  : 'text-muted-text hover:text-deep-forest'
              }`}
            >
              <Package className="w-3.5 h-3.5" />
              Products ({allProducts.length})
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('knowledge')}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold transition-colors cursor-pointer ${
                activeTab === 'knowledge'
                  ? 'bg-rich-moss text-light-text'
                  : 'text-muted-text hover:text-deep-forest'
              }`}
            >
              <BookOpen className="w-3.5 h-3.5" />
              Fitness Manual ({allTopics.length})
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('documents')}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold transition-colors cursor-pointer ${
                activeTab === 'documents'
                  ? 'bg-rich-moss text-light-text'
                  : 'text-muted-text hover:text-deep-forest'
              }`}
            >
              <FileText className="w-3.5 h-3.5" />
              Source PDFs ({referenceDocs.length})
            </button>
          </div>

          {activeTab === 'catalog' && (
            <>
              <button
                type="button"
                onClick={onAddProduct}
                className="inline-flex items-center gap-1.5 rounded-xl bg-sage-pine px-3.5 py-2 text-xs font-bold text-light-text hover:bg-rich-moss transition-colors whitespace-nowrap cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                Add Product
              </button>
              <button
                type="button"
                disabled={!selectedProduct}
                onClick={() => selectedProduct && onEditProduct(selectedProduct)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-soft-border bg-white px-3 py-2 text-xs font-semibold text-deep-forest hover:bg-botanical-cream/50 disabled:opacity-40 whitespace-nowrap cursor-pointer"
              >
                <Pencil className="w-3.5 h-3.5" />
                Edit
              </button>
            </>
          )}
        </div>
      </div>

      {/* TAB 1: PRODUCT CATALOG */}
      {activeTab === 'catalog' && (
        <>
          <div className="flex flex-wrap items-center gap-3 mb-3 shrink-0">
            <div className="relative flex-1 min-w-[220px]">
              <Search className="w-4 h-4 text-muted-text absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search by product, SKU (#3106), ingredient, or goal (e.g., Formula 1, Afresh, Vritilife, CR7, Collagen)..."
                className="w-full rounded-xl border border-soft-border bg-white pl-10 pr-4 py-2.5 text-sm text-deep-forest placeholder:text-muted-text/65 focus:outline-none focus:border-rich-moss"
              />
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <span className="text-xs font-semibold text-muted-text">Market:</span>
              <select
                aria-label="Catalog market filter"
                value={marketFilter}
                onChange={(e) => setMarketFilter(e.target.value as 'All' | 'US' | 'India')}
                className="rounded-xl border border-soft-border bg-white px-3 py-2 text-xs font-semibold text-deep-forest"
              >
                <option value="All">All Markets</option>
                <option value="US">US + Global</option>
                <option value="India">India + Global</option>
              </select>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <span className="text-xs font-semibold text-muted-text">View:</span>
              <select
                aria-label="Product explanation style"
                value={viewStyle}
                onChange={(e) => setViewStyle(e.target.value as 'coach' | 'customer')}
                className="rounded-xl border border-soft-border bg-white px-3 py-2 text-xs font-semibold text-deep-forest"
              >
                <option value="coach">Coach View</option>
                <option value="customer">Customer View</option>
              </select>
            </div>
          </div>

          {/* Category Filter Tabs */}
          <div className="flex items-center gap-1.5 overflow-x-auto pb-2 mb-3 shrink-0">
            {categories.map((cat) => {
              const active = selectedCategory === cat;
              return (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setSelectedCategory(cat)}
                  className={`rounded-full px-3.5 py-1.5 text-xs font-semibold border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    active
                      ? 'bg-sage-pine border-sage-pine text-white'
                      : 'bg-white border-soft-border text-deep-forest hover:bg-botanical-cream/50'
                  }`}
                >
                  {cat}
                </button>
              );
            })}
          </div>

          {/* Split Master-Detail Panel */}
          <div className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-12 gap-4">
            <div className="lg:col-span-5 rounded-2xl bg-white border border-soft-border p-2.5 overflow-y-auto space-y-1.5">
              {filteredProducts.length === 0 ? (
                <div className="p-6 text-center text-xs text-muted-text">
                  No catalog products matched &ldquo;{query}&rdquo;.
                </div>
              ) : (
                filteredProducts.map((p) => {
                  const isSelected = selectedProduct?.id === p.id;
                  const pageSuffix = p.page_number ? `p.${p.page_number}` : 'KB';
                  return (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => setSelectedProductId(p.id)}
                      className={`w-full text-left rounded-xl px-3.5 py-2.5 border transition-colors cursor-pointer ${
                        isSelected
                          ? 'bg-botanical-cream/80 border-sage-pine text-deep-forest'
                          : 'bg-transparent border-transparent hover:bg-inner-page'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="text-sm font-bold text-deep-forest leading-snug">{p.name}</div>
                        {p.market && (
                          <span className="shrink-0 rounded-md bg-inner-page border border-soft-border px-1.5 py-0.5 text-[10px] font-bold text-rich-moss">
                            {p.market}
                          </span>
                        )}
                      </div>
                      <div className="text-xs text-muted-text mt-0.5">
                        {p.category} · {pageSuffix}
                      </div>
                    </button>
                  );
                })
              )}
            </div>

            <div className="lg:col-span-7 rounded-2xl bg-white border border-soft-border p-5 flex flex-col min-h-0">
              {selectedProduct ? (
                <>
                  <div className="flex flex-wrap items-center justify-between gap-2 pb-4 border-b border-inner-page shrink-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setViewStyle('coach')}
                        className={`rounded-xl px-3.5 py-2 text-xs font-semibold border transition-colors cursor-pointer ${
                          viewStyle === 'coach'
                            ? 'bg-botanical-cream border-sage-pine text-deep-forest'
                            : 'bg-white border-soft-border text-muted-text hover:text-deep-forest'
                        }`}
                      >
                        Explain to Coach
                      </button>
                      <button
                        type="button"
                        onClick={() => setViewStyle('customer')}
                        className={`rounded-xl px-3.5 py-2 text-xs font-semibold border transition-colors cursor-pointer ${
                          viewStyle === 'customer'
                            ? 'bg-botanical-cream border-sage-pine text-deep-forest'
                            : 'bg-white border-soft-border text-muted-text hover:text-deep-forest'
                        }`}
                      >
                        Explain to Customer
                      </button>
                      <button
                        type="button"
                        onClick={() => onAskHerbaAboutProduct(selectedProduct, viewStyle)}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-rich-moss px-4 py-2 text-xs font-bold text-light-text hover:bg-deep-forest transition-colors cursor-pointer"
                      >
                        <MessageSquare className="w-3.5 h-3.5" />
                        Ask Herba
                      </button>
                    </div>
                    <button
                      type="button"
                      onClick={() => openDocumentInViewer(selectedProduct.source_url)}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-soft-border bg-inner-page px-3 py-2 text-xs font-semibold text-rich-moss hover:bg-botanical-cream transition-colors cursor-pointer"
                    >
                      <FileText className="w-3.5 h-3.5" />
                      View Source PDF
                    </button>
                  </div>

                  <div className="flex-1 overflow-y-auto pt-4">
                    <pre className="whitespace-pre-wrap font-sans text-sm leading-relaxed text-deep-forest">
                      {formattedProductText}
                    </pre>
                  </div>
                </>
              ) : (
                <div className="m-auto text-sm text-muted-text">
                  Select a verified product from the catalog to inspect its grounded details and page citation.
                </div>
              )}
            </div>
          </div>
        </>
      )}

      {/* TAB 2: FITNESS MANUAL & COACHING SCIENCE KNOWLEDGE BASE */}
      {activeTab === 'knowledge' && (
        <>
          <div className="flex flex-wrap items-center gap-3 mb-3 shrink-0">
            <div className="relative flex-1 min-w-[220px]">
              <Search className="w-4 h-4 text-muted-text absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                value={kbQuery}
                onChange={(e) => setKbQuery(e.target.value)}
                placeholder="Search Fitness Manual & Nutrition Science (e.g., BIA diuresis, protein, 40/30/30, GI/GL, hydration, Seven Colors)..."
                className="w-full rounded-xl border border-soft-border bg-white pl-10 pr-4 py-2.5 text-sm text-deep-forest placeholder:text-muted-text/65 focus:outline-none focus:border-rich-moss"
              />
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <span className="text-xs font-semibold text-muted-text">View:</span>
              <select
                aria-label="Knowledge explanation style"
                value={viewStyle}
                onChange={(e) => setViewStyle(e.target.value as 'coach' | 'customer')}
                className="rounded-xl border border-soft-border bg-white px-3 py-2 text-xs font-semibold text-deep-forest"
              >
                <option value="coach">Coach Science View</option>
                <option value="customer">Customer Friendly View</option>
              </select>
            </div>
          </div>

          <div className="flex items-center gap-1.5 overflow-x-auto pb-2 mb-3 shrink-0">
            {kbCategories.map((cat) => {
              const active = selectedKbCategory === cat;
              return (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setSelectedKbCategory(cat)}
                  className={`rounded-full px-3.5 py-1.5 text-xs font-semibold border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    active
                      ? 'bg-sage-pine border-sage-pine text-white'
                      : 'bg-white border-soft-border text-deep-forest hover:bg-botanical-cream/50'
                  }`}
                >
                  {cat}
                </button>
              );
            })}
          </div>

          <div className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-12 gap-4">
            <div className="lg:col-span-5 rounded-2xl bg-white border border-soft-border p-2.5 overflow-y-auto space-y-1.5">
              {filteredTopics.length === 0 ? (
                <div className="p-6 text-center text-xs text-muted-text">
                  No coaching science topics matched &ldquo;{kbQuery}&rdquo;.
                </div>
              ) : (
                filteredTopics.map((t) => {
                  const isSelected = selectedTopic?.id === t.id;
                  return (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => setSelectedTopicId(t.id)}
                      className={`w-full text-left rounded-xl px-3.5 py-2.5 border transition-colors cursor-pointer ${
                        isSelected
                          ? 'bg-botanical-cream/80 border-sage-pine text-deep-forest'
                          : 'bg-transparent border-transparent hover:bg-inner-page'
                      }`}
                    >
                      <div className="text-sm font-bold text-deep-forest leading-snug">{t.title}</div>
                      <div className="text-xs text-muted-text mt-0.5">
                        {t.category} {t.page_number ? `· p.${t.page_number}` : ''}
                      </div>
                    </button>
                  );
                })
              )}
            </div>

            <div className="lg:col-span-7 rounded-2xl bg-white border border-soft-border p-5 flex flex-col min-h-0">
              {selectedTopic ? (
                <>
                  <div className="flex flex-wrap items-center justify-between gap-2 pb-4 border-b border-inner-page shrink-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setViewStyle('coach')}
                        className={`rounded-xl px-3.5 py-2 text-xs font-semibold border transition-colors cursor-pointer ${
                          viewStyle === 'coach'
                            ? 'bg-botanical-cream border-sage-pine text-deep-forest'
                            : 'bg-white border-soft-border text-muted-text hover:text-deep-forest'
                        }`}
                      >
                        Coach View
                      </button>
                      <button
                        type="button"
                        onClick={() => setViewStyle('customer')}
                        className={`rounded-xl px-3.5 py-2 text-xs font-semibold border transition-colors cursor-pointer ${
                          viewStyle === 'customer'
                            ? 'bg-botanical-cream border-sage-pine text-deep-forest'
                            : 'bg-white border-soft-border text-muted-text hover:text-deep-forest'
                        }`}
                      >
                        Customer View
                      </button>
                      {onAskHerbaAboutTopic && (
                        <button
                          type="button"
                          onClick={() => onAskHerbaAboutTopic(selectedTopic, viewStyle)}
                          className="inline-flex items-center gap-1.5 rounded-xl bg-rich-moss px-4 py-2 text-xs font-bold text-light-text hover:bg-deep-forest transition-colors cursor-pointer"
                        >
                          <MessageSquare className="w-3.5 h-3.5" />
                          Ask Herba
                        </button>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() => openDocumentInViewer(selectedTopic.source_url)}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-soft-border bg-inner-page px-3 py-2 text-xs font-semibold text-rich-moss hover:bg-botanical-cream transition-colors cursor-pointer"
                    >
                      <FileText className="w-3.5 h-3.5" />
                      Open Manual PDF
                    </button>
                  </div>

                  <div className="flex-1 overflow-y-auto pt-4">
                    <pre className="whitespace-pre-wrap font-sans text-sm leading-relaxed text-deep-forest">
                      {formattedTopicText}
                    </pre>
                  </div>
                </>
              ) : (
                <div className="m-auto text-sm text-muted-text">
                  Select a Fitness Manual topic to view its grounded coaching science and citation.
                </div>
              )}
            </div>
          </div>
        </>
      )}

      {/* TAB 3: SOURCE REFERENCE PDF ARTIFACTS */}
      {activeTab === 'documents' && (
        <div className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-12 gap-4">
          <div className="lg:col-span-4 rounded-2xl bg-white border border-soft-border p-3 overflow-y-auto space-y-2.5">
            {referenceDocs.map((doc) => {
              const isSelected = selectedDoc?.id === doc.id;
              return (
                <div
                  key={doc.id}
                  onClick={() => setSelectedDocId(doc.id)}
                  className={`rounded-xl p-3.5 border transition-colors cursor-pointer ${
                    isSelected
                      ? 'bg-botanical-cream/80 border-sage-pine'
                      : 'bg-inner-page border-soft-border/60 hover:bg-inner-page'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="text-sm font-bold text-deep-forest leading-snug">{doc.title}</div>
                    <span className="shrink-0 rounded-md bg-white border border-soft-border px-1.5 py-0.5 text-[10px] font-bold text-rich-moss">
                      {doc.pages} pp
                    </span>
                  </div>
                  <p className="text-xs text-muted-text mt-1 leading-relaxed">{doc.subtitle}</p>
                  <ul className="mt-2.5 space-y-1 text-[11px] text-deep-forest/85">
                    {doc.highlights.map((h, i) => (
                      <li key={i} className="flex items-start gap-1.5">
                        <span className="text-rich-moss font-bold">•</span>
                        <span>{h}</span>
                      </li>
                    ))}
                  </ul>
                  <div className="flex items-center gap-2 mt-3 pt-2.5 border-t border-soft-border/50">
                    <a
                      href={doc.url}
                      download
                      onClick={(e) => e.stopPropagation()}
                      className="inline-flex items-center gap-1 rounded-lg bg-rich-moss px-2.5 py-1.5 text-[11px] font-bold text-light-text hover:bg-deep-forest"
                    >
                      <Download className="w-3 h-3" />
                      Download PDF
                    </a>
                    <a
                      href={doc.url}
                      target="_blank"
                      rel="noreferrer"
                      onClick={(e) => e.stopPropagation()}
                      className="inline-flex items-center gap-1 rounded-lg border border-soft-border bg-white px-2.5 py-1.5 text-[11px] font-semibold text-deep-forest hover:bg-botanical-cream/50"
                    >
                      <ExternalLink className="w-3 h-3" />
                      Open Tab
                    </a>
                  </div>
                </div>
              );
            })}
          </div>

          <div className="lg:col-span-8 rounded-2xl bg-white border border-soft-border overflow-hidden flex flex-col min-h-0">
            {selectedDoc && (
              <>
                <div className="flex items-center justify-between gap-2 px-4 py-2.5 bg-inner-page border-b border-soft-border shrink-0">
                  <div className="truncate">
                    <span className="text-xs font-extrabold text-deep-forest">{selectedDoc.title}</span>
                    <span className="text-[11px] text-muted-text ml-2">
                      ({selectedDoc.documentCode} · {selectedDoc.pages} pages)
                    </span>
                  </div>
                  <a
                    href={selectedDoc.url}
                    download
                    className="inline-flex items-center gap-1 rounded-lg bg-rich-moss px-3 py-1.5 text-[11px] font-bold text-light-text hover:bg-deep-forest shrink-0"
                  >
                    <Download className="w-3 h-3" />
                    Download
                  </a>
                </div>
                <iframe
                  key={selectedDoc.url}
                  src={selectedDoc.url}
                  title={selectedDoc.title}
                  className="w-full flex-1 border-0 bg-inner-page"
                />
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
