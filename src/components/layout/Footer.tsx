import React from 'react';
import { BrandLogo } from '../common/BrandLogo';
import { TOOL_CATEGORIES } from '../../data/toolsCatalog';
import { siteConfig } from '../../config/siteConfig';
import { useApp } from '../../context/AppContext';
import { CategoryId } from '../../types/tools';

export function Footer() {
  const { closeTool, setActiveCategory } = useApp();

  const handleCategoryClick = (catId: CategoryId) => {
    closeTool();
    setActiveCategory(catId);
    setTimeout(() => {
      document.getElementById('tools-directory')?.scrollIntoView({ behavior: 'smooth' });
    }, 60);
  };

  const handleScrollTo = (id: string) => {
    closeTool();
    setTimeout(() => {
      document.getElementById(id)?.scrollIntoView({ behavior: 'smooth' });
    }, 60);
  };

  return (
    <footer className="border-t border-slate-200 bg-slate-950 text-slate-300 dark:border-slate-800">
      <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="grid gap-10 md:grid-cols-12">
          {/* Brand Column */}
          <div className="md:col-span-4">
            <div className="flex items-center gap-3">
              <BrandLogo size={36} />
              <div>
                <p className="font-display text-lg font-bold text-white">{siteConfig.brandName}</p>
                <p className="text-xs text-blue-300">{siteConfig.tagline}</p>
              </div>
            </div>
            <p className="mt-4 max-w-sm text-sm leading-relaxed text-slate-400">
              Created and owned by <span className="font-semibold text-white">{siteConfig.creatorName}</span>. All
              file conversions and utilities run locally in your browser so your personal files stay private.
            </p>
          </div>

          {/* Tool Categories */}
          <div className="md:col-span-5">
            <h3 className="text-sm font-semibold text-white">Tool Categories</h3>
            <div className="mt-4 grid grid-cols-2 gap-x-6 gap-y-2 text-sm">
              {TOOL_CATEGORIES.map((cat) => (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => handleCategoryClick(cat.id)}
                  className="text-left text-slate-400 transition-colors hover:text-white"
                >
                  {cat.name}
                </button>
              ))}
            </div>
          </div>

          {/* Quick Links */}
          <div className="md:col-span-3">
            <h3 className="text-sm font-semibold text-white">Platform</h3>
            <ul className="mt-4 space-y-2 text-sm">
              <li>
                <button
                  type="button"
                  onClick={() => handleScrollTo('tools-directory')}
                  className="text-slate-400 transition-colors hover:text-white"
                >
                  Browse All Tools
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => handleScrollTo('about')}
                  className="text-slate-400 transition-colors hover:text-white"
                >
                  About Saeed Shah
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => handleScrollTo('contact')}
                  className="text-slate-400 transition-colors hover:text-white"
                >
                  Contact
                </button>
              </li>
              <li>
                <a
                  href="/sitemap.xml"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-slate-400 transition-colors hover:text-white"
                >
                  XML Sitemap
                </a>
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-10 flex flex-col items-start justify-between gap-4 border-t border-slate-800 pt-6 text-xs text-slate-400 sm:flex-row sm:items-center">
          <p className="font-medium text-slate-200">{siteConfig.footerText}</p>
          <div className="flex flex-wrap items-center gap-3">
            <span>© {new Date().getFullYear()} {siteConfig.brandName}</span>
            <span aria-hidden="true">·</span>
            <span>Client-Side Privacy First</span>
          </div>
        </div>
      </div>
    </footer>
  );
}
