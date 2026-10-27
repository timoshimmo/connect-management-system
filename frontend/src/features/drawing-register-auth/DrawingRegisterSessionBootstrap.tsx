import { ReactNode, useEffect, useState } from 'react';
import { drRefreshAccessToken } from '@/lib/drawingRegisterApiClient';
import { useAppDispatch } from '@/hooks';
import { drawingRegisterSessionEstablished, drawingRegisterSessionEnded } from '@/store/slices/drawingRegisterAuthSlice';

/**
 * Mirrors features/auth/SessionBootstrap.tsx exactly — same silent
 * refresh-cookie-to-access-token exchange, same "render nothing until
 * settled" gating so DrawingRegisterProtectedLayout never judges
 * "unauthenticated" off the default, not-yet-checked Redux state — but for
 * the Drawing Register's own separate session (drRefreshAccessToken,
 * drawingRegisterAuth slice).
 *
 * Deliberately NOT mounted at the app root the way SessionBootstrap is (see
 * App.tsx) — almost every visitor never touches the Drawing Register at
 * all (Read Site/Document Register/MS Publishing users), so attempting this
 * refresh unconditionally on every single page load would add a wasted
 * network round trip to pages that will never need it. Instead this wraps
 * only the /drawing-register* route branch (see router/index.tsx), as a
 * single shared ancestor of both the login and content routes — so it
 * mounts once per visit to that branch and persists across navigation
 * between them, rather than re-running (and re-rotating the refresh token)
 * on every transition between /drawing-register/login and /drawing-register.
 *
 * features/document-sharing's resolver (DocumentLinkPage.tsx) is
 * deliberately NOT routed through this component — it already does its own
 * on-demand equivalent of this exact refresh, only when a Drawing
 * Register-destined document link actually needs it, which stays correct
 * and unchanged (createApiClient's refreshAccessToken already de-dupes any
 * concurrent calls against the same in-flight promise, so the two never
 * race each other even if both happen to fire close together).
 */
export function DrawingRegisterSessionBootstrap({ children }: { children: ReactNode }) {
  const dispatch = useAppDispatch();
  const [checked, setChecked] = useState(false);

  useEffect(() => {
    drRefreshAccessToken()
      .then((ok) => dispatch(ok ? drawingRegisterSessionEstablished() : drawingRegisterSessionEnded()))
      .finally(() => setChecked(true));
  }, [dispatch]);

  if (!checked) return null;
  return <>{children}</>;
}
