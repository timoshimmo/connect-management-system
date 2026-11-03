import { createBrowserRouter, Navigate, Outlet, useSearchParams } from 'react-router-dom';
import { PublicLayout } from '@/components/layout';
import {
  DashboardPage,
  LoginPage,
  MSPublishingPage,
  ReadSitePage,
  ForgotPasswordPage,
  ResetPasswordPage,
  DrawingRegisterLoginPage,
  DrawingRegisterPage,
  CreateUserPage,
  ProfilePage,
  DocumentRegisterPage,
  DocumentLinkPage,
} from '@/pages';
import { useAppSelector } from '@/hooks';
import { FEATURES } from '@/config/features';
import { isSafeReturnTo } from '@/lib/returnTo';
import { DrawingRegisterSessionBootstrap } from '@/features/drawing-register-auth/DrawingRegisterSessionBootstrap';

function LoginRedirect() {
  const isAuthenticated = useAppSelector((state) => state.auth.isAuthenticated);
  const [searchParams] = useSearchParams();
  if (isAuthenticated) {
    // Honors a shared document link's ?returnTo= even if this login page
    // was reached while already signed in (e.g. a stale link opened in a
    // fresh tab) — see features/document-sharing's resolver and
    // LoginPage.tsx's own identical whitelist check.
    const returnToParam = searchParams.get('returnTo');
    const returnTo = isSafeReturnTo(returnToParam) ? returnToParam : '/ms-publishing';
    return <Navigate to={returnTo} replace />;
  }
  return <LoginPage />;
}

function DrawingRegisterLoginRedirect() {
  // Deliberately the separate drawingRegisterAuth slice — an active MS
  // Publishing session must not skip the Drawing Register's own login.
  const isAuthenticated = useAppSelector((state) => state.drawingRegisterAuth.isAuthenticated);
  const [searchParams] = useSearchParams();
  if (isAuthenticated) {
    const returnToParam = searchParams.get('returnTo');
    const returnTo = isSafeReturnTo(returnToParam) ? returnToParam : '/drawing-register';
    return <Navigate to={returnTo} replace />;
  }
  return <DrawingRegisterLoginPage />;
}

export const router = createBrowserRouter([
  {
    element: <PublicLayout />,
    children: [
      {
        path: '/',
        element: <DashboardPage />,
      },
      {
        path: '/login',
        element: <LoginRedirect />,
      },
      {
        path: '/forgot-password',
        element: <ForgotPasswordPage />,
      },
      {
        path: '/reset-password/:token',
        element: <ResetPasswordPage />,
      },
      {
        path: '/read-site',
        element: <ReadSitePage />,
      },
      {
        path: '/read-site/:department',
        element: <ReadSitePage />,
      },
      {
        path: '/document-register',
        element: <DocumentRegisterPage />,
      },
      {
        // The stable, shareable platform link for any document (see
        // features/document-sharing) — publicly reachable by design, since
        // it has to work for a Read Site visitor as well as a signed-in
        // user; the page itself resolves access and redirects (or shows an
        // unavailable state) rather than this route gating anything.
        path: '/documents/:id',
        element: <DocumentLinkPage />,
      },
    ],
  },
  {
    path: '/ms-publishing',
    element: <MSPublishingPage />,
  },
  {
    path: '/users/new',
    element: <CreateUserPage />,
  },
  {
    path: '/profile',
    element: <ProfilePage />,
  },
  // Both Drawing Register routes share this one wrapper so the session
  // bootstrap (silent drRefreshToken -> access token exchange, same idea as
  // features/auth/SessionBootstrap for MS Publishing) mounts once per visit
  // to this branch and persists across navigation between login and
  // content, rather than re-running on every transition between them.
  ...(FEATURES.drawingRegister
    ? [
        {
          element: (
            <DrawingRegisterSessionBootstrap>
              <Outlet />
            </DrawingRegisterSessionBootstrap>
          ),
          children: [
            {
              path: '/drawing-register/login',
              element: (
                <PublicLayout>
                  <DrawingRegisterLoginRedirect />
                </PublicLayout>
              ),
            },
            {
              path: '/drawing-register',
              element: <DrawingRegisterPage />,
            },
          ],
        },
      ]
    : []),
]);
