import React, { useState, useMemo } from 'react';
import {
  Search,
  Star,
  Clock,
  ArrowRight,
  X,
  ShieldCheck,
  Zap,
  Lock,
  MessageCircle,
  Send,
  ExternalLink,
} from 'lucide-react';
import { TOOL_CATEGORIES, TOOLS_CATALOG, getCategoryById, getToolById } from '../../data/toolsCatalog';
import { useApp } from '../../context/AppContext';
import { ToolIcon } from '../common/ToolIcon';
import { BrandLogo } from '../common/BrandLogo';
import { siteConfig } from '../../config/siteConfig';
import { ToolDefinition } from '../../types/tools';

function ToolCard({ tool }: { tool: ToolDefinition }) {
  const { openTool, isFavorite, toggleFavorite } = useApp();
  const fav = isFavorite(tool.id);
  const category = getCategoryById(tool.category);

  return (
    <div className="group relative flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-5 transition-colors hover:border-blue-500 dark:border-slate-800 dark:bg-slate-900 dark:hover:border-blue-500">
      <div>
        <div className="mb-3.5 flex items-start justify-between gap-3">
          <button
            type="button"
            onClick={() => openTool(tool.id)}
            className="flex h-10 w-10 items-center justify-center rounded-lg bg-blue-600/10 text-blue-600 transition-colors group-hover:bg-blue-600 group-hover:text-white dark:bg-blue-500/15 dark:text-blue-400"
            aria-label={`Open ${tool.name}`}
          >
            <ToolIcon name={tool.iconName} className="h-5 w-5" />
          </button>

          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              toggleFavorite(tool.id);
            }}
            aria-label={fav ? `Remove ${tool.name} from favorites` : `Save ${tool.name} to favorites`}
            aria-pressed={fav}
            className="rounded-lg p-1.5 text-slate-400 transition-colors hover:bg-slate-100 hover:text-amber-500 dark:hover:bg-slate-800"
          >
            <Star className={`h-4 w-4 ${fav ? 'fill-amber-500 text-amber-500' : ''}`} />
          </button>
        </div>

        <button
          type="button"
          onClick={() => openTool(tool.id)}
          className="block w-full text-left"
        >
          <h3 className="font-display text-base font-bold text-slate-900 group-hover:text-blue-600 dark:text-slate-100 dark:group-hover:text-blue-400">
            {tool.name}
          </h3>
          <p className="mt-1.5 line-clamp-2 text-sm leading-relaxed text-slate-600 dark:text-slate-400">
            {tool.description}
          </p>
        </button>
      </div>

      <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3 text-xs text-slate-500 dark:border-slate-800 dark:text-slate-400">
        <span>{category?.shortName}</span>
        <button
          type="button"
          onClick={() => openTool(tool.id)}
          className="inline-flex items-center gap-1 font-semibold text-blue-600 hover:underline dark:text-blue-400"
        >
          Open
          <ArrowRight className="h-3.5 w-3.5" />
        </button>
      </div>
    </div>
  );
}

export function HomeDashboard() {
  const {
    activeCategory,
    setActiveCategory,
    openTool,
    favorites,
    recentTools,
    searchQuery,
    setSearchQuery,
    notify,
  } = useApp();

  const [highlightTab, setHighlightTab] = useState<'featured' | 'popular' | 'recent'>('featured');

  // Contact form state
  const [contactName, setContactName] = useState('');
  const [contactEmail, setContactEmail] = useState('');
  const [contactMsg, setContactMsg] = useState('');
  const [contactSubmitted, setContactSubmitted] = useState(false);

  const filteredTools = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return TOOLS_CATALOG.filter((tool) => {
      const catMatch = activeCategory === 'all' || tool.category === activeCategory;
      if (!catMatch) return false;
      if (!q) return true;
      return (
        tool.name.toLowerCase().includes(q) ||
        tool.description.toLowerCase().includes(q) ||
        tool.keywords.some((k) => k.toLowerCase().includes(q))
      );
    });
  }, [activeCategory, searchQuery]);

  const highlightTools = useMemo(() => {
    if (highlightTab === 'featured') return TOOLS_CATALOG.filter((t) => t.featured);
    if (highlightTab === 'popular') return TOOLS_CATALOG.filter((t) => t.popular);
    return TOOLS_CATALOG.filter((t) => t.recent);
  }, [highlightTab]);

  const favoriteToolItems = useMemo(
    () => favorites.map((id) => getToolById(id)).filter((t): t is ToolDefinition => Boolean(t)),
    [favorites]
  );

  const recentToolItems = useMemo(
    () => recentTools.map((id) => getToolById(id)).filter((t): t is ToolDefinition => Boolean(t)),
    [recentTools]
  );

  const handleContactSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!contactName.trim() || !contactEmail.trim() || !contactMsg.trim()) {
      notify('Please complete Name, Email, and Message fields.', 'error');
      return;
    }
    setContactSubmitted(true);
    notify('Message prepared! You can also send directly via Email or WhatsApp below.', 'success');
  };

  const whatsappContactHref = `https://wa.me/${siteConfig.whatsappNumber}?text=${encodeURIComponent(
    siteConfig.whatsappDefaultMessage
  )}`;
  const mailtoHref = `mailto:${siteConfig.contactEmail}?subject=${encodeURIComponent(
    `Saeed Shah Tools Inquiry from ${contactName || 'Visitor'}`
  )}&body=${encodeURIComponent(`${contactMsg}\n\nFrom: ${contactName} (${contactEmail})`)}`;

  return (
    <div>
      {/* Hero Section */}
      <section className="border-b border-slate-200 bg-gradient-to-br from-slate-950 via-slate-900 to-blue-900 text-white dark:border-slate-800">
        <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6 sm:py-20 lg:px-8">
          <div className="mx-auto max-w-3xl text-center">
            <p className="text-sm font-medium text-blue-200">
              {siteConfig.creatorName}
              <span className="mx-2 text-blue-400" aria-hidden="true">·</span>
              {siteConfig.tagline}
            </p>

            <h1 className="mt-3 font-display text-3xl font-extrabold tracking-tight text-balance sm:text-5xl">
              Welcome to Saeed Shah Tools
            </h1>

            <p className="mt-4 text-base leading-relaxed text-slate-300 sm:text-lg">
              Your all-in-one destination for QR codes, PDF tools, image editing, WhatsApp utilities, calculators and
              everyday digital solutions.
            </p>

            {/* Prominent Search Bar */}
            <div id="hero-search" className="relative mx-auto mt-8 max-w-2xl">
              <Search className="pointer-events-none absolute top-1/2 left-4 h-5 w-5 -translate-y-1/2 text-slate-400" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  if (e.target.value.trim()) {
                    setActiveCategory('all');
                  }
                }}
                placeholder="Search any tool... (e.g. Merge PDF, Wi-Fi QR, Urdu, Loan, Image Compressor)"
                aria-label="Search any tool"
                className="w-full rounded-xl border border-slate-700 bg-slate-900/90 py-4 pr-12 pl-12 text-sm text-white placeholder:text-slate-400 shadow-lg focus:border-blue-400 focus:outline-none focus:ring-2 focus:ring-blue-500/40 sm:text-base"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  aria-label="Clear search"
                  className="absolute top-1/2 right-3 -translate-y-1/2 rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white"
                >
                  <X className="h-4 w-4" />
                </button>
              )}
            </div>

            {/* Quiet Unboxed Capabilities Summary */}
            <div className="mt-6 flex flex-wrap items-center justify-center gap-x-5 gap-y-2 text-xs text-slate-300 sm:text-sm">
              <span className="inline-flex items-center gap-1.5">
                <Lock className="h-3.5 w-3.5 text-blue-400" />
                Private Browser Processing
              </span>
              <span aria-hidden="true" className="text-slate-600">·</span>
              <span className="inline-flex items-center gap-1.5">
                <Zap className="h-3.5 w-3.5 text-blue-400" />
                {TOOLS_CATALOG.length} Functional Tools
              </span>
              <span aria-hidden="true" className="text-slate-600">·</span>
              <span className="inline-flex items-center gap-1.5">
                <ShieldCheck className="h-3.5 w-3.5 text-blue-400" />
                8 Categories · Zero Ads
              </span>
            </div>
          </div>
        </div>
      </section>

      {/* Instant Search Results Banner when user searches */}
      {searchQuery.trim() && (
        <section className="border-b border-slate-200 bg-blue-50/50 py-10 dark:border-slate-800 dark:bg-slate-900/50">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <div className="mb-5 flex items-center justify-between">
              <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                Search Results for "{searchQuery}" ({filteredTools.length})
              </h2>
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="text-xs font-semibold text-blue-600 hover:underline dark:text-blue-400"
              >
                Clear search
              </button>
            </div>
            {filteredTools.length === 0 ? (
              <p className="rounded-xl border border-slate-200 bg-white p-6 text-sm text-slate-500 dark:border-slate-800 dark:bg-slate-900">
                No tools matched "{searchQuery}". Try keywords like "QR", "PDF", "Word", "WhatsApp", "Tax", or "Urdu".
              </p>
            ) : (
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                {filteredTools.map((tool) => (
                  <ToolCard key={tool.id} tool={tool} />
                ))}
              </div>
            )}
          </div>
        </section>
      )}

      {/* Favorites & Recently Used Quick Access */}
      {(favoriteToolItems.length > 0 || recentToolItems.length > 0) && !searchQuery.trim() && (
        <section id="favorites-section" className="mx-auto max-w-7xl px-4 pt-12 sm:px-6 lg:px-8">
          <div className="grid gap-8 lg:grid-cols-2">
            {favoriteToolItems.length > 0 && (
              <div>
                <div className="mb-3 flex items-center gap-2">
                  <Star className="h-4 w-4 fill-amber-500 text-amber-500" />
                  <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
                    Bookmarked Favorites
                  </h2>
                </div>
                <div className="grid gap-2.5 sm:grid-cols-2">
                  {favoriteToolItems.slice(0, 4).map((t) => (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => openTool(t.id)}
                      className="flex items-center gap-3 rounded-xl border border-slate-200 bg-white px-4 py-3 text-left transition-colors hover:border-blue-500 dark:border-slate-800 dark:bg-slate-900 dark:hover:border-blue-500"
                    >
                      <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-blue-600/10 text-blue-600 dark:bg-blue-500/15 dark:text-blue-400">
                        <ToolIcon name={t.iconName} className="h-4 w-4" />
                      </div>
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold text-slate-900 dark:text-slate-100">{t.name}</p>
                        <p className="truncate text-xs text-slate-500">{getCategoryById(t.category)?.shortName}</p>
                      </div>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {recentToolItems.length > 0 && (
              <div>
                <div className="mb-3 flex items-center gap-2">
                  <Clock className="h-4 w-4 text-blue-600 dark:text-blue-400" />
                  <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
                    Recently Used
                  </h2>
                </div>
                <div className="grid gap-2.5 sm:grid-cols-2">
                  {recentToolItems.slice(0, 4).map((t) => (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => openTool(t.id)}
                      className="flex items-center gap-3 rounded-xl border border-slate-200 bg-white px-4 py-3 text-left transition-colors hover:border-blue-500 dark:border-slate-800 dark:bg-slate-900 dark:hover:border-blue-500"
                    >
                      <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                        <ToolIcon name={t.iconName} className="h-4 w-4" />
                      </div>
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold text-slate-900 dark:text-slate-100">{t.name}</p>
                        <p className="truncate text-xs text-slate-500">{getCategoryById(t.category)?.shortName}</p>
                      </div>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        </section>
      )}

      {/* Featured / Popular / Recently Added Highlights */}
      {!searchQuery.trim() && (
        <section className="mx-auto max-w-7xl px-4 pt-12 sm:px-6 lg:px-8">
          <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
            <div>
              <h2 className="font-display text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
                Curated Tool Highlights
              </h2>
              <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
                Jump straight into our most-used everyday utilities.
              </p>
            </div>

            <div className="flex items-center gap-1 rounded-xl bg-slate-100 p-1 dark:bg-slate-800/80">
              {(
                [
                  { id: 'featured', label: 'Featured' },
                  { id: 'popular', label: 'Popular' },
                  { id: 'recent', label: 'Recently Added' },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setHighlightTab(tab.id)}
                  className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                    highlightTab === tab.id
                      ? 'bg-white text-blue-700 shadow-sm dark:bg-slate-900 dark:text-blue-400'
                      : 'text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {highlightTools.slice(0, 8).map((tool) => (
              <ToolCard key={tool.id} tool={tool} />
            ))}
          </div>
        </section>
      )}

      {/* All 8 Categories Overview */}
      <section id="categories-section" className="mx-auto max-w-7xl px-4 pt-14 sm:px-6 lg:px-8">
        <div className="mb-6">
          <h2 className="font-display text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            All Categories
          </h2>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Select a category to filter the complete suite of tools.
          </p>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {TOOL_CATEGORIES.map((cat) => {
            const count = TOOLS_CATALOG.filter((t) => t.category === cat.id).length;
            const selected = activeCategory === cat.id;
            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => {
                  setActiveCategory(cat.id);
                  document.getElementById('tools-directory')?.scrollIntoView({ behavior: 'smooth' });
                }}
                className={`flex flex-col justify-between rounded-xl border p-5 text-left transition-colors ${
                  selected
                    ? 'border-blue-600 bg-blue-50/70 dark:border-blue-500 dark:bg-blue-950/30'
                    : 'border-slate-200 bg-white hover:border-blue-500 dark:border-slate-800 dark:bg-slate-900 dark:hover:border-blue-500'
                }`}
              >
                <div>
                  <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-lg bg-gradient-to-br from-slate-900 to-blue-600 text-white">
                    <ToolIcon name={cat.iconName} className="h-5 w-5" />
                  </div>
                  <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">{cat.name}</h3>
                  <p className="mt-1 text-xs leading-relaxed text-slate-600 dark:text-slate-400">{cat.description}</p>
                </div>
                <p className="mt-4 font-mono text-xs font-semibold text-blue-600 dark:text-blue-400">
                  {count} tools →
                </p>
              </button>
            );
          })}
        </div>
      </section>

      {/* Complete Filterable Tool Directory */}
      <section id="tools-directory" className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
        <div className="mb-6 flex flex-col gap-4 border-b border-slate-200 pb-5 dark:border-slate-800">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="font-display text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
              {activeCategory === 'all'
                ? `Complete Tool Directory (${filteredTools.length})`
                : `${getCategoryById(activeCategory)?.name} (${filteredTools.length})`}
            </h2>
            {activeCategory !== 'all' && (
              <button
                type="button"
                onClick={() => setActiveCategory('all')}
                className="text-xs font-semibold text-blue-600 hover:underline dark:text-blue-400"
              >
                Show All Categories
              </button>
            )}
          </div>

          {/* Interactive Category Filter Buttons */}
          <div className="flex flex-wrap gap-1.5">
            <button
              type="button"
              onClick={() => setActiveCategory('all')}
              className={`rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                activeCategory === 'all'
                  ? 'border-blue-600 bg-blue-600 text-white'
                  : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300'
              }`}
            >
              All ({TOOLS_CATALOG.length})
            </button>
            {TOOL_CATEGORIES.map((cat) => (
              <button
                key={cat.id}
                type="button"
                onClick={() => setActiveCategory(cat.id)}
                className={`rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                  activeCategory === cat.id
                    ? 'border-blue-600 bg-blue-600 text-white'
                    : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300'
                }`}
              >
                {cat.shortName}
              </button>
            ))}
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {filteredTools.map((tool) => (
            <ToolCard key={tool.id} tool={tool} />
          ))}
        </div>
      </section>

      {/* About Saeed Shah Section */}
      <section
        id="about"
        className="border-t border-slate-200 bg-white py-16 dark:border-slate-800 dark:bg-slate-900/40"
      >
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="grid items-center gap-10 lg:grid-cols-12">
            <div className="lg:col-span-7">
              <p className="text-xs font-semibold text-blue-600 dark:text-blue-400">
                Creator & Vision · {siteConfig.tagline}
              </p>
              <h2 className="mt-2 font-display text-3xl font-bold tracking-tight text-slate-900 dark:text-white">
                About Saeed Shah
              </h2>
              <p className="mt-4 text-base leading-relaxed text-slate-600 dark:text-slate-300">
                Welcome to Saeed Shah Tools, a digital platform designed to make everyday tasks easier, faster and more
                convenient. This platform brings together useful online utilities, productivity tools, QR code solutions,
                document tools, calculators and much more — all in one place.
              </p>
              <p className="mt-4 text-base leading-relaxed text-slate-600 dark:text-slate-300">
                Created by <span className="font-semibold text-slate-900 dark:text-white">Saeed Shah</span> with the
                vision of providing simple, accessible and practical digital solutions for everyone.
              </p>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-slate-50 p-7 dark:border-slate-800 dark:bg-slate-900 lg:col-span-5">
              <div className="flex items-center gap-4">
                <BrandLogo size={52} />
                <div>
                  <p className="font-display text-lg font-bold text-slate-900 dark:text-white">
                    {siteConfig.creatorName}
                  </p>
                  <p className="text-sm text-slate-500 dark:text-slate-400">
                    Creator & Owner, {siteConfig.brandName}
                  </p>
                </div>
              </div>

              <div className="mt-6 space-y-3 border-t border-slate-200 pt-5 text-sm text-slate-600 dark:border-slate-800 dark:text-slate-300">
                <p className="flex items-center gap-2.5">
                  <ShieldCheck className="h-4 w-4 shrink-0 text-blue-600 dark:text-blue-400" />
                  Files are processed locally inside your browser
                </p>
                <p className="flex items-center gap-2.5">
                  <Lock className="h-4 w-4 shrink-0 text-blue-600 dark:text-blue-400" />
                  Personal documents are never stored on servers
                </p>
                <p className="flex items-center gap-2.5">
                  <Zap className="h-4 w-4 shrink-0 text-blue-600 dark:text-blue-400" />
                  Clean, distraction-free experience without clutter
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Contact Saeed Shah Section */}
      <section id="contact" className="border-t border-slate-200 py-16 dark:border-slate-800">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="grid gap-10 lg:grid-cols-12">
            <div className="lg:col-span-5">
              <p className="text-xs font-semibold text-blue-600 dark:text-blue-400">Get in Touch</p>
              <h2 className="mt-2 font-display text-3xl font-bold tracking-tight text-slate-900 dark:text-white">
                Contact {siteConfig.creatorName}
              </h2>
              <p className="mt-3 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                Have feedback, feature requests, or collaboration ideas for Saeed Shah Tools? Reach out directly using the
                contact form, email, or WhatsApp.
              </p>

              <div className="mt-6 space-y-4">
                <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
                  <p className="text-xs font-semibold text-slate-500">Creator & Direct Email</p>
                  <p className="mt-1 text-sm font-semibold text-slate-900 dark:text-white">{siteConfig.creatorName}</p>
                  <a
                    href={`mailto:${siteConfig.contactEmail}`}
                    className="text-sm text-blue-600 hover:underline dark:text-blue-400"
                  >
                    {siteConfig.contactEmail}
                  </a>
                </div>

                <a
                  href={whatsappContactHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 px-5 py-3 text-sm font-semibold text-white transition-colors hover:bg-emerald-700"
                >
                  <MessageCircle className="h-4 w-4" />
                  Contact on WhatsApp ({siteConfig.whatsappDisplay})
                </a>

                <div>
                  <p className="mb-2 text-xs font-semibold text-slate-500">Social Links (Configurable)</p>
                  <div className="flex flex-wrap gap-2">
                    {siteConfig.socialLinks.map((soc) => (
                      <a
                        key={soc.label}
                        href={soc.href}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:border-blue-500 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300"
                      >
                        {soc.label}
                        <ExternalLink className="h-3 w-3" />
                      </a>
                    ))}
                  </div>
                </div>
              </div>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-6 sm:p-8 dark:border-slate-800 dark:bg-slate-900 lg:col-span-7">
              <form onSubmit={handleContactSubmit} className="space-y-4">
                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <label className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                      Your Name
                    </label>
                    <input
                      type="text"
                      required
                      value={contactName}
                      onChange={(e) => setContactName(e.target.value)}
                      placeholder="Enter your name"
                      className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm dark:border-slate-700 dark:bg-slate-950"
                    />
                  </div>
                  <div>
                    <label className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                      Email Address
                    </label>
                    <input
                      type="email"
                      required
                      value={contactEmail}
                      onChange={(e) => setContactEmail(e.target.value)}
                      placeholder="you@example.com"
                      className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm dark:border-slate-700 dark:bg-slate-950"
                    />
                  </div>
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Message
                  </label>
                  <textarea
                    rows={5}
                    required
                    value={contactMsg}
                    onChange={(e) => setContactMsg(e.target.value)}
                    placeholder="Write your message for Saeed Shah..."
                    className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm dark:border-slate-700 dark:bg-slate-950"
                  />
                </div>

                <div className="flex flex-wrap items-center gap-3">
                  <button
                    type="submit"
                    className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-700"
                  >
                    <Send className="h-4 w-4" />
                    Send Message
                  </button>

                  {contactSubmitted && (
                    <a
                      href={mailtoHref}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-blue-200 bg-blue-50 px-4 py-2.5 text-xs font-semibold text-blue-700 hover:bg-blue-100 dark:border-blue-900 dark:bg-blue-950/40 dark:text-blue-300"
                    >
                      Open in Email App
                      <ExternalLink className="h-3.5 w-3.5" />
                    </a>
                  )}
                </div>
              </form>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
