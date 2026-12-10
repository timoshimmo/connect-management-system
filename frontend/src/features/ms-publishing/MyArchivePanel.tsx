import { useMemo, useState } from 'react';
import { Search } from 'lucide-react';
import type { ApiDocument } from '@/lib/apiTypes';
import { DocumentsTable } from './DocumentsTable';
import { ActionButton } from './ActionButton';
import { titleColumn, departmentColumn, dateColumn } from './columns';

const inputClasses =
  'rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-brand-700 focus:outline-none focus:ring-2 focus:ring-brand-700/30';

interface MyArchivePanelProps {
  documents: ApiDocument[];
  onView: (doc: ApiDocument) => void;
  onRestore: (doc: ApiDocument) => void;
}

/**
 * An author's own deleted-drafts archive — fully separate from the
 * Controller's "Archive" view (ArchivedDocumentsPanel), which only ever
 * lists Published documents a Controller archived. Scoped to the current
 * author's own documents already, by the caller's filter (see
 * MSPublishingPage's `view === 'myArchive'` branch) — no department/type
 * filters here since there's only ever one author's drafts to search.
 */
export function MyArchivePanel({ documents, onView, onRestore }: MyArchivePanelProps) {
  const [search, setSearch] = useState('');

  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase();
    if (!term) return documents;
    return documents.filter((doc) => doc.title.toLowerCase().includes(term) || doc.docId.toLowerCase().includes(term));
  }, [documents, search]);

  return (
    <DocumentsTable
      title="My Archive"
      documents={filtered}
      columns={[titleColumn, departmentColumn, dateColumn('archivedAt', 'Deleted On')]}
      onTitleClick={onView}
      headerAction={
        <div className="relative">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-gray-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search title or Doc ID..."
            className={`${inputClasses} w-48 pl-8`}
          />
        </div>
      }
      renderActions={(doc) => (
        <>
          <ActionButton onClick={() => onView(doc)}>View</ActionButton>
          <ActionButton variant="primary" onClick={() => onRestore(doc)}>
            Restore
          </ActionButton>
        </>
      )}
      emptyTitle="No deleted drafts"
      emptyDescription="Drafts you delete will appear here and can be restored at any time."
    />
  );
}
