import React, { useMemo, useState } from 'react';
import { Search, Plus, Pin } from 'lucide-react';
import type {
  Announcement,
  AnnouncementCategory,
  AnnouncementPriority,
} from '../../types/oms';
import { StatusText } from '../common/StatusText';
import { Modal } from '../common/Modal';
import { Select } from '../common/Select';

interface AnnouncementsModuleProps {
  announcements: Announcement[];
  onPublishAnnouncement: (announcement: Announcement) => void;
  onTogglePin: (id: string) => void;
}

const CATEGORIES: Array<'All' | AnnouncementCategory> = [
  'All',
  'Executive',
  'HR & Benefits',
  'Operations',
  'Policy',
];

export const AnnouncementsModule: React.FC<AnnouncementsModuleProps> = ({
  announcements,
  onPublishAnnouncement,
  onTogglePin,
}) => {
  const [categoryFilter, setCategoryFilter] = useState<'All' | AnnouncementCategory>('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [composeOpen, setComposeOpen] = useState(false);

  // Form state
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<AnnouncementCategory>('Executive');
  const [priority, setPriority] = useState<AnnouncementPriority>('Important');
  const [audience, setAudience] = useState('All Staff');
  const [body, setBody] = useState('');
  const [formError, setFormError] = useState('');

  const filteredAnnouncements = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return [...announcements]
      .filter((item) => {
        const matchesCat = categoryFilter === 'All' || item.category === categoryFilter;
        const matchesSearch =
          q.length === 0 ||
          item.title.toLowerCase().includes(q) ||
          item.summary.toLowerCase().includes(q) ||
          item.body.toLowerCase().includes(q);
        return matchesCat && matchesSearch;
      })
      .sort((a, b) => Number(b.pinned) - Number(a.pinned));
  }, [announcements, categoryFilter, searchQuery]);

  const handlePublish = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !body.trim()) {
      setFormError('Title and announcement message are required.');
      return;
    }

    const newAnnouncement: Announcement = {
      id: `ANN-${105 + announcements.length}`,
      title: title.trim(),
      category,
      priority,
      authorName: 'Vikram Menon',
      authorRole: 'Managing Director',
      publishedDate: '2027-01-01',
      audience: audience.trim() || 'All Staff',
      summary: body.trim().slice(0, 110) + (body.trim().length > 110 ? '...' : ''),
      body: body.trim(),
      pinned: priority === 'Urgent',
      isDemoRecord: true,
    };

    onPublishAnnouncement(newAnnouncement);
    setTitle('');
    setBody('');
    setFormError('');
    setComposeOpen(false);
  };

  return (
    <div className="space-y-5">
      {/* Toolbar */}
      <div className="cb-pane p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="relative flex-1 max-w-md">
          <Search className="h-4 w-4 cb-faint absolute left-3.5 top-1/2 -translate-y-1/2" aria-hidden="true" />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search bulletins and policy updates..."
            aria-label="Search announcements"
            className="cb-input pl-10"
          />
        </div>

        <div className="flex flex-wrap items-center justify-between sm:justify-end gap-3">
          <div className="flex items-center gap-1 p-1 cb-well rounded-full overflow-x-auto">
            {CATEGORIES.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setCategoryFilter(cat)}
                className={`px-3.5 py-1.5 text-xs font-semibold rounded-full transition-colors whitespace-nowrap ${
                  categoryFilter === cat
                    ? 'bg-[var(--cb-pill)] text-[var(--cb-on-pill)] shadow-xs'
                    : 'cb-muted hover:text-[var(--cb-text)]'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => setComposeOpen(true)}
            className="cb-btn cb-btn-ink"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            <span>New Announcement</span>
          </button>
        </div>
      </div>

      {/* Bulletins List */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {filteredAnnouncements.length === 0 ? (
          <div className="lg:col-span-2 cb-pane p-12 text-center text-sm cb-faint">
            No announcements match the selected category or search query.
          </div>
        ) : (
          filteredAnnouncements.map((item) => (
            <article
              key={item.id}
              className="cb-pane p-6 flex flex-col justify-between gap-4"
            >
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2 text-xs cb-faint">
                    <StatusText status={item.priority} />
                    <span aria-hidden="true">·</span>
                    <span>{item.category}</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono tabular-nums">{item.publishedDate}</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => onTogglePin(item.id)}
                    aria-label={item.pinned ? 'Unpin announcement' : 'Pin announcement'}
                    className={`inline-flex items-center gap-1 text-xs font-semibold transition-colors ${
                      item.pinned
                        ? 'text-[var(--cb-primary-ink)]'
                        : 'cb-faint hover:text-[var(--cb-text)]'
                    }`}
                  >
                    <Pin className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>{item.pinned ? 'Pinned' : 'Pin'}</span>
                  </button>
                </div>

                <h3 className="text-base font-display font-bold text-[var(--cb-text)] leading-snug">
                  {item.title}
                </h3>

                <p className="text-sm cb-muted leading-relaxed">{item.body}</p>
              </div>

              <div className="pt-4 border-t border-[var(--cb-line)] flex flex-wrap items-center justify-between gap-2 text-xs cb-faint">
                <span>
                  Posted by <strong className="font-display font-bold text-[var(--cb-text)]">{item.authorName}</strong> ({item.authorRole})
                </span>
                <span>Audience: {item.audience}</span>
              </div>
            </article>
          ))
        )}
      </div>

      {/* Compose Announcement Modal */}
      <Modal
        open={composeOpen}
        onClose={() => setComposeOpen(false)}
        title="Publish Company Announcement"
        subtitle="Publishes immediately to the company bulletin board."
      >
        <form onSubmit={handlePublish} className="space-y-4">
          {formError && (
            <div
              className="p-3 rounded-[14px] text-xs font-medium"
              style={{ backgroundColor: 'var(--cb-down-soft)', color: 'var(--cb-down)' }}
            >
              {formError}
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold cb-muted mb-1">
              Headline *
            </label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Q1 Client Summit Schedule"
              className="cb-input"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-semibold cb-muted mb-1">
                Category
              </label>
              <Select
                value={category}
                onChange={(val) => setCategory(val)}
                ariaLabel="Category"
                variant="field"
                options={[
                  { value: 'Executive', label: 'Executive' },
                  { value: 'HR & Benefits', label: 'HR & Benefits' },
                  { value: 'Operations', label: 'Operations' },
                  { value: 'Policy', label: 'Policy' },
                ]}
              />
            </div>
            <div>
              <label className="block text-xs font-semibold cb-muted mb-1">
                Priority
              </label>
              <Select
                value={priority}
                onChange={(val) => setPriority(val)}
                ariaLabel="Priority"
                variant="field"
                options={[
                  { value: 'General', label: 'General' },
                  { value: 'Important', label: 'Important' },
                  { value: 'Urgent', label: 'Urgent' },
                ]}
              />
            </div>
            <div>
              <label className="block text-xs font-semibold cb-muted mb-1">
                Audience
              </label>
              <input
                type="text"
                value={audience}
                onChange={(e) => setAudience(e.target.value)}
                className="cb-input"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold cb-muted mb-1">
              Message Body *
            </label>
            <textarea
              rows={4}
              value={body}
              onChange={(e) => setBody(e.target.value)}
              placeholder="Write the official notice for staff..."
              className="cb-input !h-auto py-3"
            />
          </div>

          <div className="pt-4 border-t border-[var(--cb-line)] flex items-center justify-end gap-3">
            <button
              type="button"
              onClick={() => setComposeOpen(false)}
              className="cb-btn"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="cb-btn cb-btn-ink"
            >
              Publish Notice
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
