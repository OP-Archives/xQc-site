import { YoutubeVod, CustomVod, Games } from '@op-archives/vod-components';
import { lazy, Suspense } from 'react';
import { BrowserRouter, Routes, Route, Outlet } from 'react-router-dom';
import Frontpage from './Frontpage';
import GamesPage from './games/Games';
import GamesLibrary from './games/GamesLibrary';
import Navbar from './navbar/navbar';
import ErrorBoundary from './utils/ErrorBoundary';
import Loading from './utils/Loading';
import NotFound from './utils/NotFound';
import Vods from './vods/Vods';
import '@op-archives/vod-components/index.css';

// The suggestions feature is its own chunk: it only loads when someone opens it.
const SuggestionsPage = lazy(() => import('./suggestions/SuggestionsPage'));
const SubmitPage = lazy(() => import('./suggestions/SubmitPage'));
const MyIdeasPage = lazy(() => import('./suggestions/MyIdeasPage'));
const ModerationPage = lazy(() => import('./suggestions/ModerationPage'));
const IdeaPage = lazy(() => import('./suggestions/IdeaPage'));

const channel = import.meta.env.VITE_CHANNEL;
const logo = '/loading.gif';
const origin = import.meta.env.VITE_DOMAIN || window.location.origin;
const archiveApiBase = import.meta.env.VITE_ARCHIVE_API_BASE;
const defaultDelay = Number(import.meta.env.VITE_DEFAULT_DELAY);
const twitchId = Number(import.meta.env.VITE_TWITCH_ID);
const cdnBase = import.meta.env.VITE_CDN;

function Layout() {
  return (
    <>
      <Navbar channel={channel} />
      <main className="relative mx-auto flex min-h-0 w-full flex-1 flex-col max-w-full">
        <Outlet />
      </main>
    </>
  );
}

function AppLayout() {
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route path="/" element={<Frontpage />} />
        <Route path="/vods" element={<Vods />} />
        <Route path="/games" element={<GamesPage />} />
        <Route path="/library" element={<GamesLibrary />} />
        <Route
          path="/suggestions"
          element={
            <Suspense fallback={<Loading />}>
              <SuggestionsPage />
            </Suspense>
          }
        />
        <Route
          path="/suggestions/new"
          element={
            <Suspense fallback={<Loading />}>
              <SubmitPage />
            </Suspense>
          }
        />
        <Route
          path="/suggestions/mine"
          element={
            <Suspense fallback={<Loading />}>
              <MyIdeasPage />
            </Suspense>
          }
        />
        <Route
          path="/suggestions/mod"
          element={
            <Suspense fallback={<Loading />}>
              <ModerationPage />
            </Suspense>
          }
        />
        <Route
          path="/suggestions/:id"
          element={
            <Suspense fallback={<Loading />}>
              <IdeaPage />
            </Suspense>
          }
        />
        <Route path="*" element={<NotFound channel={channel} />} />
      </Route>

      <Route
        path="/vods/:vodId"
        element={
          <YoutubeVod
            type="vod"
            logo={logo}
            origin={origin}
            channel={channel}
            archiveApiBase={archiveApiBase}
            defaultDelay={defaultDelay}
            twitchId={twitchId}
          />
        }
      />
      <Route
        path="/live/:vodId"
        element={
          <YoutubeVod
            type="live"
            logo={logo}
            origin={origin}
            channel={channel}
            archiveApiBase={archiveApiBase}
            defaultDelay={defaultDelay}
            twitchId={twitchId}
          />
        }
      />
      <Route
        path="/youtube/:vodId"
        element={
          <YoutubeVod
            logo={logo}
            origin={origin}
            channel={channel}
            archiveApiBase={archiveApiBase}
            defaultDelay={defaultDelay}
            twitchId={twitchId}
          />
        }
      />
      <Route
        path="/games/:vodId"
        element={
          <Games channel={channel} logo={logo} origin={origin} archiveApiBase={archiveApiBase} twitchId={twitchId} />
        }
      />
      <Route
        path="/manual/:vodId"
        element={
          <CustomVod type="manual" logo={logo} channel={channel} archiveApiBase={archiveApiBase} twitchId={twitchId} />
        }
      />
      <Route
        path="/cdn/:vodId"
        element={
          <CustomVod
            type="cdn"
            logo={logo}
            channel={channel}
            archiveApiBase={archiveApiBase}
            twitchId={twitchId}
            cdnBase={cdnBase}
          />
        }
      />
    </Routes>
  );
}

export default function App() {
  return (
    <div className="fixed inset-0 overflow-hidden flex flex-col bg-dark">
      <BrowserRouter>
        <ErrorBoundary channel={channel}>
          <div className="flex min-h-0 flex-1 flex-col">
            <AppLayout />
          </div>
        </ErrorBoundary>
      </BrowserRouter>
    </div>
  );
}
