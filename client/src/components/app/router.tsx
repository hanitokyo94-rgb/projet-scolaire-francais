import React, { Suspense } from "react";
import { Switch, Route, Redirect, useParams } from "wouter";
import {
  ProtectedRoute,
  GuildProtectedRoute,
  WelcomeSettingsRedirect,
} from "../app/guild-access-guard"; // Need to adjust imports
import PageLoadingFallback from "./page-loading-fallback"; // Need to create
import { lazy } from "react";
import { isAuthenticated } from "@/lib/auth";
import { IS_DEMO, DEMO_LOGIN_REDIRECT } from "@/lib/demo";
const DashboardPage = lazy(() => import("@/pages/Dashboard"));
const UsagePage = lazy(() => import("@/pages/Usage"));
const ServerSetupPage = lazy(() => import("@/pages/server-setup"));
const ProtectionPage = lazy(() => import("@/pages/Protection"));
const WelcomePage = lazy(() => import("@/pages/Welcome"));
const LogsPage = lazy(() => import("@/pages/Logs"));
const ServerLogsPage = lazy(() => import("@/pages/ServerLogs"));
const RollbackServerPage = lazy(() => import("@/pages/rollback"));
const TicketSettingsPage = lazy(() => import("@/pages/tickets"));
const TempVoicePage = lazy(() => import("@/pages/tempvoice"));
const SchedulerPage = lazy(() => import("@/pages/scheduler"));
const ServerlevelPage = lazy(() => import("@/pages/Serverlevel"));
const AutoRolePage = lazy(() => import("@/pages/autorole"));
const BotProfilePage = lazy(() => import("@/pages/botprofile"));
const CharacterAIPage = lazy(() => import("@/pages/character-ai"));
const AdanPage = lazy(() => import("@/pages/Adan"));
const AdkarPage = lazy(() => import("@/pages/Adkar"));
const QuranPage = lazy(() => import("@/pages/Quran"));
const CustomActionsPage = lazy(() => import("@/pages/custom-actions"));
const AutoSystemsPage = lazy(() => import("@/pages/AutoSystems"));
const ApplicationsPage = lazy(() => import("@/pages/Applications"));
const SuggestionsSettingsPage = lazy(() => import("@/pages/SuggestionsSettings"));
const StarboardPage = lazy(() => import("@/pages/Starboard"));
const GiveawaysPage = lazy(() => import("@/pages/Giveaways"));
const ColorRolesPage = lazy(() => import("@/pages/ColorRoles"));
const ProfileCustomizationPage = lazy(() => import("@/pages/ProfileCustomization"));
const StreakPage = lazy(() => import("@/pages/Streak"));
const InviteTrackerPage = lazy(() => import("@/pages/InviteTracker"));
const CommandsPage = lazy(() => import("@/pages/Commands"));
const CommandManagePage = lazy(() => import("@/pages/Commands/manage"));
const ImageLibraryPage = lazy(() => import("@/pages/ImageLibrary"));
// Notifications: only platforms with a verified live API/feed path are exposed.
// (youtube/tiktok/twitch re-enabled with API-key search — see notification.routes)
const KickNotification = lazy(() => import("@/pages/notifications/kick"));
const TelegramNotification = lazy(() => import("@/pages/notifications/telegram"));
const SteamNotification = lazy(() => import("@/pages/notifications/steam"));
const BlueskyNotification = lazy(() => import("@/pages/notifications/bluesky"));
const PodcastsNotification = lazy(() => import("@/pages/notifications/podcasts"));
const YouTubeNotification = lazy(() => import("@/pages/notifications/youtube"));
const TwitchNotification = lazy(() => import("@/pages/notifications/twitch"));
const TikTokNotification = lazy(() => import("@/pages/notifications/tiktok"));
const LoginPage = lazy(() => import("@/pages/Login"));
const PricingPage = lazy(() => import("@/pages/Pricing"));
const BlogPage = lazy(() => import("@/pages/Blog"));
const BlogPostPage = lazy(() => import("@/pages/Blog/PostPage"));
const DocsPage = lazy(() => import("@/pages/Docs"));
const AuthCallback = lazy(() => import("@/pages/AuthCallback"));
const NotFound = lazy(() => import("@/pages/not-found"));
const AdminPanelPage = lazy(() => import("@/pages/AdminPanel"));
const UserAgentPage = lazy(() => import("@/pages/Agent"));
const PermissionsPage = lazy(() => import("@/pages/Permissions"));
const SandboxPage = lazy(() => import("@/pages/_sandbox"));
// old /dashboard/:guildId/settings URL → renamed section /suggestion (Task 60)
function SettingsRedirect() {
  const { guildId } = useParams<{ guildId: string }>();
  return <Redirect to={`/dashboard/${guildId}/suggestion?tab=settings`} replace />;
}
// /dashboard/:guildId/profile-customization (old guild-scoped URL) → the
// personal page. Profile Customization is per-user, NOT server management.
function ProfileCustomizationGuildRedirect() {
  return <Redirect to="/profile-customization" replace />;
}
/* Full production router — kept intact for VITE_DEMO_MODE=0 builds. */
function ProductionRouter() {
  return (
    <Suspense fallback={<PageLoadingFallback />}>
      {" "}
      <Switch>
        {" "}
        <Route path="/" component={LoginPage} />{" "}
        <Route path="/home" component={LoginPage} />{" "}
        {/* Session-expiry / 401 interceptor redirects here — previously this
            route was missing, so expired sessions landed on "404 Not Found". */}
        <Route path="/login" component={LoginPage} />{" "}
        <Route path="/pricing" component={PricingPage} />{" "}
        <Route path="/blog" component={BlogPage} />{" "}
        <Route path="/blog/:slug" component={BlogPostPage} />{" "}
        <Route path="/docs">
          {" "}
          <DocsPage />{" "}
        </Route>{" "}
        <Route path="/docs/:docId">
          {" "}
          <DocsPage />{" "}
        </Route>{" "}
        <Route path="/api/auth/discord/callback" component={AuthCallback} />{" "}
        <Route path="/dashboard">
          {" "}
          <ProtectedRoute component={DashboardPage} />{" "}
        </Route>{" "}
        <Route path="/dashboard/:guildId/overview">
          {" "}
          <GuildProtectedRoute component={DashboardPage} />{" "}
        </Route>{" "}
        <Route path="/dashboard/:guildId/logs">
          {" "}
          <GuildProtectedRoute component={LogsPage} />{" "}
        </Route>{" "}
        <Route path="/dashboard/:guildId/usage">
          {" "}
          <GuildProtectedRoute component={UsagePage} />{" "}
        </Route>{" "}
        <Route path="/dashboard/:guildId/server-setup">
          {" "}
          <GuildProtectedRoute component={ServerSetupPage} />
        </Route>{" "}
        <Route path="/dashboard/:guildId/serversetup">
          {" "}
          <GuildProtectedRoute component={ServerSetupPage} />
        </Route>{" "}
        <Route path="/dashboard/:guildId/protection">
          {" "}
          <GuildProtectedRoute component={ProtectionPage} />{" "}
        </Route>{" "}
        <Route path="/dashboard/:guildId/server-logs">
          {" "}
          <GuildProtectedRoute component={ServerLogsPage} />{" "}
        </Route>{" "}
        <Route path="/dashboard/:guildId/welcome">
          {" "}
          <GuildProtectedRoute component={WelcomePage} />{" "}
        </Route>{" "}
        <Route path="/dashboard/:guildId/welcome-settings">
          {" "}
          <WelcomeSettingsRedirect />{" "}
        </Route>{" "}
        <Route path="/dashboard/:guildId/rollback">
          {" "}
          <GuildProtectedRoute component={RollbackServerPage} />{" "}
        </Route>{" "}
        <Route path="/dashboard/:guildId/tickets">
          {" "}
          <GuildProtectedRoute component={TicketSettingsPage} />{" "}
        </Route>{" "}
        <Route path="/dashboard/:guildId/tempvoice">
          {" "}
          <GuildProtectedRoute component={TempVoicePage} />{" "}
        </Route>{" "}
        <Route path="/dashboard/:guildId/scheduler">
          {" "}
          <GuildProtectedRoute component={SchedulerPage} />{" "}
        </Route>{" "}
        <Route path="/dashboard/:guildId/levels">
          {" "}
          <GuildProtectedRoute component={ServerlevelPage} />{" "}
        </Route>{" "}
        <Route path="/dashboard/:guildId/autorole">
          {" "}
          <GuildProtectedRoute component={AutoRolePage} />{" "}
        </Route>{" "}
        <Route path="/dashboard/:guildId/custom-actions">
          {" "}
          <GuildProtectedRoute component={CustomActionsPage} />{" "}
        </Route>{" "}
        <Route path="/dashboard/:guildId/auto-systems">
          {" "}
          <GuildProtectedRoute component={AutoSystemsPage} />{" "}
        </Route>{" "}
        <Route path="/dashboard/:guildId/botprofile">
          {" "}
          <GuildProtectedRoute component={BotProfilePage} />{" "}
        </Route>{" "}
        <Route path="/dashboard/:guildId/characterai">
          {" "}
          <GuildProtectedRoute component={CharacterAIPage} />{" "}
        </Route>{" "}
        <Route path="/dashboard/:guildId/adan">
          {" "}
          <GuildProtectedRoute component={AdanPage} />{" "}
        </Route>{" "}
        <Route path="/dashboard/:guildId/adkar">
          {" "}
          <GuildProtectedRoute component={AdkarPage} />{" "}
        </Route>{" "}
        <Route path="/dashboard/:guildId/quran">
          {" "}
          <GuildProtectedRoute component={QuranPage} />{" "}
        </Route>{" "}
        <Route path="/dashboard/:guildId/kick">
          {" "}
          <GuildProtectedRoute component={KickNotification} />{" "}
        </Route>{" "}
        <Route path="/dashboard/:guildId/youtube">
          {" "}
          <GuildProtectedRoute component={YouTubeNotification} />{" "}
        </Route>{" "}
        <Route path="/dashboard/:guildId/twitch">
          {" "}
          <GuildProtectedRoute component={TwitchNotification} />{" "}
        </Route>{" "}
        <Route path="/dashboard/:guildId/tiktok">
          {" "}
          <GuildProtectedRoute component={TikTokNotification} />{" "}
        </Route>{" "}
        <Route path="/dashboard/:guildId/telegram">
          {" "}
          <GuildProtectedRoute component={TelegramNotification} />{" "}
        </Route>{" "}
        <Route path="/dashboard/:guildId/steam">
          {" "}
          <GuildProtectedRoute component={SteamNotification} />{" "}
        </Route>{" "}
        <Route path="/dashboard/:guildId/bluesky">
          {" "}
          <GuildProtectedRoute component={BlueskyNotification} />{" "}
        </Route>{" "}
        <Route path="/dashboard/:guildId/podcasts">
          {" "}
          <GuildProtectedRoute component={PodcastsNotification} />{" "}
        </Route>{" "}
        <Route path="/dashboard/:guildId/permissions">
          {" "}
          <GuildProtectedRoute component={PermissionsPage} />{" "}
        </Route>{" "}
        <Route path="/dashboard/:guildId/applications">
          {" "}
          <GuildProtectedRoute component={ApplicationsPage} />{" "}
        </Route>{" "}
        <Route path="/dashboard/:guildId/image-library">
          {" "}
          <GuildProtectedRoute component={ImageLibraryPage} />{" "}
        </Route>{" "}
        <Route path="/dashboard/:guildId/suggestion">
          {" "}
          <GuildProtectedRoute component={SuggestionsSettingsPage} />{" "}
        </Route>{" "}
        <Route path="/dashboard/:guildId/starboard">
          {" "}
          <GuildProtectedRoute component={StarboardPage} />{" "}
        </Route>{" "}
        <Route path="/dashboard/:guildId/giveaways">
          {" "}
          <GuildProtectedRoute component={GiveawaysPage} />{" "}
        </Route>{" "}
        {/* old /settings URL → renamed to /suggestion (Task 60) */}
        <Route path="/dashboard/:guildId/settings">
          {" "}
          <SettingsRedirect />{" "}
        </Route>{" "}
        <Route path="/dashboard/:guildId/colors">
          {" "}
          <GuildProtectedRoute component={ColorRolesPage} />{" "}
        </Route>{" "}
        <Route path="/dashboard/:guildId/profile-customization">
          {" "}
          <ProfileCustomizationGuildRedirect />{" "}
        </Route>{" "}
        <Route path="/profile-customization">
          {" "}
          <ProtectedRoute component={ProfileCustomizationPage} />{" "}
        </Route>{" "}
        <Route path="/dashboard/:guildId/streak">
          {" "}
          <GuildProtectedRoute component={StreakPage} />{" "}
        </Route>{" "}
        <Route path="/dashboard/:guildId/invites">
          {" "}
          <GuildProtectedRoute component={InviteTrackerPage} />{" "}
        </Route>{" "}
        <Route path="/dashboard/:guildId/commands/:cmdId">
          {" "}
          <GuildProtectedRoute component={CommandManagePage} />{" "}
        </Route>{" "}
        <Route path="/dashboard/:guildId/commands">
          {" "}
          <GuildProtectedRoute component={CommandsPage} />{" "}
        </Route>{" "}
        <Route path="/usage">
          {" "}
          <ProtectedRoute component={UsagePage} />{" "}
        </Route>{" "}
        <Route path="/dashboard/membership">
          {" "}
          <ProtectedRoute component={DashboardPage} />{" "}
        </Route>{" "}
        <Route path="/membership">
          {" "}
          <ProtectedRoute component={DashboardPage} />{" "}
        </Route>{" "}
        <Route path="/dashboard/settings">
          {" "}
          <ProtectedRoute component={DashboardPage} />{" "}
        </Route>{" "}
        <Route path="/notifications">
          {" "}
          <ProtectedRoute component={DashboardPage} />{" "}
        </Route>{" "}
        <Route path="/settings">
          {" "}
          <ProtectedRoute component={DashboardPage} />{" "}
        </Route>{" "}
        <Route path="/server-setup">
          {" "}
          <ProtectedRoute component={ServerSetupPage} />{" "}
        </Route>{" "}
        <Route path="/admin">
          {" "}
          <ProtectedRoute component={AdminPanelPage} />{" "}
        </Route>{" "}
        <Route path="/agent">
          {" "}
          <ProtectedRoute component={UserAgentPage} />{" "}
        </Route>{" "}
        <Route path="/_sandbox" component={SandboxPage} />{" "}
        <Route component={NotFound} />{" "}
      </Switch>{" "}
    </Suspense>
  );
}

/* ── DEMO ROUTER (the default build) ──────────────────────────────────────
   The demo narrows the whole app to TWO screens:
     · /            → the classic lily/orbit landing (demo login, one click)
     · /agent       → the agent chat — the ONLY page shown after login
   Every other URL bounces: logged in → /agent, logged out → /. Build with
   VITE_DEMO_MODE=0 to restore the full production router above. */
function DemoGate() {
  return <Redirect to={isAuthenticated() ? DEMO_LOGIN_REDIRECT : "/"} replace />;
}

export function AppRouter() {
  if (!IS_DEMO) return <ProductionRouter />;
  return (
    <Suspense fallback={<PageLoadingFallback />}>
      <Switch>
        <Route path="/" component={LoginPage} />
        <Route path="/home" component={LoginPage} />
        <Route path="/login" component={LoginPage} />
        <Route path="/api/auth/discord/callback" component={AuthCallback} />
        <Route path="/agent">
          {" "}
          <ProtectedRoute component={UserAgentPage} />{" "}
        </Route>
        <Route component={DemoGate} />
      </Switch>
    </Suspense>
  );
}
