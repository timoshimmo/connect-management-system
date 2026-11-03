import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { AlertTriangle, FileQuestion, Loader2, Lock } from 'lucide-react';
import { useAppDispatch } from '@/hooks';
import { drawingRegisterSessionEstablished } from '@/store/slices/drawingRegisterAuthSlice';
import { drRefreshAccessToken } from '@/lib/drawingRegisterApiClient';
import { resolveDocumentLink, type DocumentLinkResolution } from '@/features/document-sharing';

type ViewState = 'checking' | 'forbidden' | 'not_found' | 'error';

/**
 * The target of every shareable `/documents/:id` link (see
 * features/document-sharing). Never renders a document itself — it only
 * decides where the browser should actually go, then hands off to that
 * page's own already-existing, already-authorized view, via the same
 * `?doc=<id>` deep-link convention MSPublishingPage.tsx and
 * DocumentRegisterPage.tsx already use. A link that can't be resolved stays
 * right here with an explanation, never a silent redirect to the homepage.
 *
 * MS Publishing's session is already settled by the time this mounts —
 * SessionBootstrap (mounted around the whole router in App.tsx) has always
 * finished its own silent refresh first. The Drawing Register has no such
 * bootstrap, so a session there is refreshed here, on demand, only when a
 * Drawing-Register-gated link actually needs it.
 */
export function DocumentLinkPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const dispatch = useAppDispatch();
  const [view, setView] = useState<ViewState>('checking');
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (!id) {
      setView('not_found');
      return;
    }
    let cancelled = false;

    function goTo(result: Extract<DocumentLinkResolution, { status: 'ok' }>) {
      if (result.target === 'drawing-register') {
        navigate(`/drawing-register?doc=${id}`, { replace: true });
      } else if (result.target === 'ms-publishing') {
        navigate(`/ms-publishing?doc=${id}`, { replace: true });
      } else if (result.destination === 'Document Register') {
        navigate(`/document-register?doc=${id}`, { replace: true });
      } else {
        navigate(`/read-site?doc=${id}`, { replace: true });
      }
    }

    async function run() {
      setView('checking');
      const result = await resolveDocumentLink(id as string);
      if (cancelled) return;

      if (result.status === 'ok') {
        goTo(result);
        return;
      }
      if (result.status === 'not_found') {
        setView('not_found');
        return;
      }
      if (result.status === 'error') {
        setView('error');
        return;
      }
      if (result.status === 'forbidden') {
        setView('forbidden');
        return;
      }

      // auth_required
      if (result.system === 'drawing-register') {
        const refreshed = await drRefreshAccessToken();
        if (cancelled) return;
        if (refreshed) {
          dispatch(drawingRegisterSessionEstablished());
          const retry = await resolveDocumentLink(id as string);
          if (cancelled) return;
          if (retry.status === 'ok') {
            goTo(retry);
            return;
          }
        }
        navigate(`/drawing-register/login?returnTo=${encodeURIComponent(`/documents/${id}`)}`, { replace: true });
        return;
      }

      // 'ms-publishing' — SessionBootstrap already attempted this silently
      // before this page could even mount, so a second attempt here would
      // just repeat the same negative result. Go straight to login.
      navigate(`/login?returnTo=${encodeURIComponent(`/documents/${id}`)}`, { replace: true });
    }

    run();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id, attempt]);

  if (view === 'checking') {
    return (
      <div className="flex min-h-[calc(100vh-73px)] flex-col items-center justify-center gap-3 px-4 text-center">
        <Loader2 className="h-6 w-6 animate-spin text-brand-700" />
        <p className="text-sm text-gray-500">Opening document…</p>
      </div>
    );
  }

  const content: Record<Exclude<ViewState, 'checking'>, { icon: typeof FileQuestion; title: string; body: string }> = {
    not_found: {
      icon: FileQuestion,
      title: 'Document not found',
      body: "This link doesn't match any document in the STAC Management System. It may have been removed, or the link may be incorrect.",
    },
    forbidden: {
      icon: Lock,
      title: "You don't have access to this document",
      body: 'This document is only available to specific users. If you believe you should have access, contact your Document Controller.',
    },
    error: {
      icon: AlertTriangle,
      title: 'Something went wrong',
      body: "This document link couldn't be checked right now. Please try again.",
    },
  };

  const { icon: Icon, title, body } = content[view];

  return (
    <div className="flex min-h-[calc(100vh-73px)] flex-col items-center justify-center gap-4 px-4 text-center">
      <span className="flex h-12 w-12 items-center justify-center rounded-full bg-gray-100 text-gray-400">
        <Icon className="h-6 w-6" aria-hidden="true" />
      </span>
      <div className="max-w-sm">
        <h1 className="text-base font-bold text-gray-900">{title}</h1>
        <p className="mt-1.5 text-sm text-gray-500">{body}</p>
      </div>
      <div className="flex gap-2.5">
        {view === 'error' && (
          <button
            type="button"
            onClick={() => setAttempt((a) => a + 1)}
            className="rounded-lg bg-brand-700 px-4 py-2 text-sm font-medium text-white hover:bg-brand-800"
          >
            Try again
          </button>
        )}
        <button
          type="button"
          onClick={() => navigate('/')}
          className="rounded-lg border border-gray-300 px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50"
        >
          Go to Dashboard
        </button>
      </div>
    </div>
  );
}
