import React, { useMemo, useState } from 'react';
import {
  Search,
  Plus,
  Pin,
  PencilLine,
  Trash2,
  Eye,
  EyeOff,
  Loader2,
} from 'lucide-react';
import {
  isAdminRole,
  type Announcement,
  type AnnouncementCategory,
  type AnnouncementPriority,
  type AppRole,
} from '../../types/oms';
import { StatusText } from '../common/StatusText';
import { Modal } from '../common/Modal';
import { Select } from '../common/Select';
import { getSriLankaToday } from '../../utils/dateTime';

interface AnnouncementsModuleProps {
  role: AppRole;
  announcements: Announcement[];
  onSaveAnnouncement: (announcement: Announcement, isNew: boolean) => Promise<void>;
  onDeleteAnnouncement: (announcement: Announcement) => Promise<void>;
}

const CATEGORIES: Array<'All' | AnnouncementCategory> = [
  'All',
  'Executive',
  'HR & Benefits',
  'Operations',
  'Policy',
];

export const AnnouncementsModule: React.FC<AnnouncementsModuleProps> = ({
  role,
  announcements,
  onSaveAnnouncement,
  onDeleteAnnouncement,
}) => {
  const isAdmin = isAdminRole(role);
  const today = getSriLankaToday();

  const [categoryFilter, setCategoryFilter] = useState<'All' | AnnouncementCategory>('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [composeOpen, setComposeOpen] = useState(false);
  const [editing, setEditing] = useState<Announcement | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<Announcement | null>(null);
  const [saving, setSaving] = useState(false);

  // Form state
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<AnnouncementCategory>('Executive');
  const [priority, setPriority] = useState<AnnouncementPriority>('Important');
  const [audience, setAudience] = useState('All Staff');
  const [publishedDate, setPublishedDate] = useState(today);
  const [expiryDate, setExpiryDate] = useState('');
  const [published, setPublished] = useState(true);
  const [pinned, setPinned] = useState(false);
  const [body, setBody] = useState('');
  const [formError, setFormError] = useState('');

  const filteredAnnouncements = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return [...announcements]
      .filter((item) => {
        if (!isAdmin && !item.published) return false;
        if (!isAdmin && item.expiryDate && item.expiryDate < today) return false;
        const matchesCat = categoryFilter === 'All' || item.category === categoryFilter;
        const matchesSearch =
          q.length === 0 ||
          item.title.toLowerCase().includes(q) ||
          item.summary.toLowerCase().includes(q) ||
          item.body.toLowerCase().includes(q);
        return matchesCat && matchesSearch;
      })
      .sort((a, b) => Number(b.pinned) - Number(a.pinned) || b.publishedDate.localeCompare(a.publishedDate));
  }, [announcements, categoryFilter, searchQuery, isAdmin, today]);

  const openCreateModal = () => {
    setEditing(null);
    setTitle('');
    setCategory('Executive');
    setPriority('Important');
    setAudience('All Staff');
    setPublishedDate(today);
    setExpiryDate('');
    setPublished(true);
    setPinned(false);
    setBody('');
    setFormError('');
    setComposeOpen(true);
  };

  const openEditModal = (ann: Announcement) => {
    setEditing(ann);
    setTitle(ann.title);
    setCategory(ann.category);
    setPriority(ann.priority);
    setAudience(ann.audience);
    setPublishedDate(ann.publishedDate);
    setExpiryDate(ann.expiryDate ?? '');
    setPublished(ann.published);
    setPinned(ann.pinned);
    setBody(ann.body);
    setFormError('');
    setComposeOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');
    if (title.trim().length < 3 || body.trim().length < 5) {
      setFormError('Headline (min 3 chars) and message body (min 5 chars) are required.');
      return;
    }

    const payload: Announcement = editing
      ? {
          ...editing,
          title: title.trim(),
          category,
          priority,
          audience: audience.trim() || 'All Staff',
          publishedDate,
          expiryDate,
          published,
          pinned,
          summary: body.trim().slice(0, 140) + (body.trim().length > 140 ? '...' : ''),
          body: body.trim(),
        }
      : {
          id: `ANN-${Date.now().toString().slice(-6)}`,
          title: title.trim(),
          category,
          priority,
          authorUid: '',
          authorName: '',
          authorRole: 'Admin',
          publishedDate,
          expiryDate,
          audience: audience.trim() || 'All Staff',
          summary: body.trim().slice(0, 140) + (body.trim().length > 140 ? '...' : ''),
          body: body.trim(),
          pinned: pinned || priority === 'Urgent',
          published,
        };

    setSaving(true);
    try {
      await onSaveAnnouncement(payload, !editing);
      setComposeOpen(false);
    } finally {
      setSaving(false);
    }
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
            placeholder="Search office announcements..."
            aria-label="Search announcements"
            className="cb-input rounded-full pl-10 h-[38px]"
          />
        </div>

        <div className="flex flex-wrap items-center justify-between sm:justify-end gap-3">
          <div className="flex items-center gap-1 p-1 cb-well rounded-full overflow-x-auto">
            {CATEGORIES.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setCategoryFilter(cat)}
                className={`px-3.5 py-1.5 text-xs font-semibold rounded-full transition-colors whitespace-nowrap cursor-pointer ${
                  categoryFilter === cat
                    ? 'bg-[var(--cb-pill)] text-[var(--cb-on-pill)] shadow-xs'
                    : 'cb-muted hover:text-[var(--cb-text)]'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>

          {isAdmin && (
            <button type="button" onClick={openCreateModal} className="cb-btn cb-btn-ink cursor-pointer">
              <Plus className="h-4 w-4" aria-hidden="true" />
              <span>New Announcement</span>
            </button>
          )}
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
            <article key={item.id} className="cb-pane p-6 flex flex-col justify-between gap-4">
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-3 flex-wrap">
                  <div className="flex items-center gap-2 text-xs cb-faint">
                    <StatusText status={item.priority} />
                    <span>·</span>
                    <span>{item.category}</span>
                    <span>·</span>
                    <span className="tabular-nums">{item.publishedDate}</span>
                    {!item.published && isAdmin && (
                      <span
                        className="inline-flex items-center gap-1 text-[11px] font-semibold"
                        style={{ color: 'var(--cb-warn)' }}
                      >
                        · <EyeOff className="h-3 w-3" /> Draft
                      </span>
                    )}
                    {isAdmin && item.expiryDate && item.expiryDate < today && (
                      <span
                        className="inline-flex items-center gap-1 text-[11px] font-semibold"
                        style={{ color: 'var(--cb-down)' }}
                      >
                        · Expired
                      </span>
                    )}
                  </div>

                  {isAdmin && (
                    <div className="flex items-center gap-2.5">
                      <button
                        type="button"
                        onClick={() => onSaveAnnouncement({ ...item, published: !item.published }, false)}
                        aria-label={item.published ? 'Move to draft' : 'Publish announcement'}
                        className="inline-flex items-center gap-1 text-xs font-semibold cb-faint hover:text-[var(--cb-text)] cursor-pointer"
                      >
                        {item.published ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                        <span>{item.published ? 'Unpublish' : 'Publish'}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => onSaveAnnouncement({ ...item, pinned: !item.pinned }, false)}
                        aria-label={item.pinned ? 'Unpin announcement' : 'Pin announcement'}
                        className={`inline-flex items-center gap-1 text-xs font-semibold cursor-pointer ${
                          item.pinned ? 'text-[var(--cb-primary-ink)]' : 'cb-faint hover:text-[var(--cb-text)]'
                        }`}
                      >
                        <Pin className="h-3.5 w-3.5" />
                        <span>{item.pinned ? 'Pinned' : 'Pin'}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => openEditModal(item)}
                        aria-label="Edit announcement"
                        className="cb-faint hover:text-[var(--cb-text)] cursor-pointer"
                      >
                        <PencilLine className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDelete(item)}
                        aria-label="Delete announcement"
                        className="cb-faint hover:text-[var(--cb-down)] cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  )}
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
                <span>
                  {item.audience}
                  {item.expiryDate ? ` · Expires ${item.expiryDate}` : ''}
                </span>
              </div>
            </article>
          ))
        )}
      </div>

      {/* Create / Edit Modal (Admin only) */}
      {isAdmin && (
        <Modal
          open={composeOpen}
          onClose={() => setComposeOpen(false)}
          title={editing ? 'Edit Announcement' : 'Create Company Announcement'}
          subtitle="Draft notices stay hidden from employees until published."
        >
          <form onSubmit={handleSubmit} className="space-y-4">
            {formError && (
              <div
                className="p-3 rounded-[14px] text-xs font-medium"
                style={{ backgroundColor: 'var(--cb-down-soft)', color: 'var(--cb-down)' }}
              >
                {formError}
              </div>
            )}

            <div>
              <label className="block text-xs font-semibold cb-muted mb-1">Headline *</label>
              <input type="text" value={title} onChange={(e) => setTitle(e.target.value)} className="cb-input" required />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-xs font-semibold cb-muted mb-1">Category</label>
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
                <label className="block text-xs font-semibold cb-muted mb-1">Priority</label>
                <Select
                  value={priority}
                  onChange={(val) => setPriority(val)}
                  ariaLabel="Priority"
                  variant="field"
                  options={[
                    { value: 'Normal', label: 'Normal' },
                    { value: 'Important', label: 'Important' },
                    { value: 'Urgent', label: 'Urgent' },
                  ]}
                />
              </div>
              <div>
                <label className="block text-xs font-semibold cb-muted mb-1">Audience</label>
                <input type="text" value={audience} onChange={(e) => setAudience(e.target.value)} className="cb-input" />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold cb-muted mb-1">Publication Date</label>
                <input type="date" value={publishedDate} onChange={(e) => setPublishedDate(e.target.value)} className="cb-input tabular-nums" />
              </div>
              <div>
                <label className="block text-xs font-semibold cb-muted mb-1">Expiry Date (optional)</label>
                <input type="date" value={expiryDate} onChange={(e) => setExpiryDate(e.target.value)} className="cb-input tabular-nums" />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold cb-muted mb-1">Message Body *</label>
              <textarea
                rows={4}
                value={body}
                onChange={(e) => setBody(e.target.value)}
                className="cb-input !h-auto py-3"
                required
              />
            </div>

            <div className="flex flex-wrap items-center gap-6">
              <label className="inline-flex items-center gap-2 text-xs font-medium cb-muted cursor-pointer">
                <input
                  type="checkbox"
                  checked={published}
                  onChange={(e) => setPublished(e.target.checked)}
                  className="accent-[var(--cb-primary)]"
                />
                <span>Publish immediately (visible to employees)</span>
              </label>
              <label className="inline-flex items-center gap-2 text-xs font-medium cb-muted cursor-pointer">
                <input
                  type="checkbox"
                  checked={pinned}
                  onChange={(e) => setPinned(e.target.checked)}
                  className="accent-[var(--cb-primary)]"
                />
                <span>Pin to top</span>
              </label>
            </div>

            <div className="pt-4 border-t border-[var(--cb-line)] flex items-center justify-end gap-3">
              <button type="button" onClick={() => setComposeOpen(false)} className="cb-btn cursor-pointer">
                Cancel
              </button>
              <button type="submit" disabled={saving} className="cb-btn cb-btn-ink cursor-pointer disabled:opacity-60">
                {saving && <Loader2 className="h-4 w-4 animate-spin" />}
                <span>{editing ? 'Save Changes' : published ? 'Publish Notice' : 'Save Draft'}</span>
              </button>
            </div>
          </form>
        </Modal>
      )}

      {/* Delete Confirmation Modal */}
      {isAdmin && (
        <Modal
          open={confirmDelete !== null}
          onClose={() => setConfirmDelete(null)}
          title="Delete Announcement"
          maxWidthClass="max-w-md"
        >
          {confirmDelete && (
            <div className="space-y-4">
              <p className="text-sm cb-muted">
                Permanently remove <strong className="text-[var(--cb-text)]">{confirmDelete.title}</strong> from the announcements board?
              </p>
              <div className="flex items-center justify-end gap-2.5">
                <button type="button" onClick={() => setConfirmDelete(null)} className="cb-btn cb-btn-ghost cursor-pointer">
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={saving}
                  onClick={async () => {
                    setSaving(true);
                    try {
                      await onDeleteAnnouncement(confirmDelete);
                      setConfirmDelete(null);
                    } finally {
                      setSaving(false);
                    }
                  }}
                  className="cb-btn cursor-pointer"
                  style={{ backgroundColor: 'var(--cb-down-soft)', color: 'var(--cb-down)' }}
                >
                  {saving && <Loader2 className="h-4 w-4 animate-spin" />}
                  <span>Confirm Delete</span>
                </button>
              </div>
            </div>
          )}
        </Modal>
      )}
    </div>
  );
};
