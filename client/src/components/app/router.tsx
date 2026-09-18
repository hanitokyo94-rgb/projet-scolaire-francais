import React, { Suspense } from "react";
import { Switch, Route, Redirect, useParams } from "wouter";
import {
  ProtectedRoute,
  GuildProtectedRoute,
  WelcomeSettingsRedirect,
} from "../app/guild-access-guard"; // Need to adjust imports
import PageLoadingFallback from "./page-loading-fallback"; // Need to create
import { lazy } from "react";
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
const CustomizeMsgPage = lazy(() => import("@/pages/CustomizeMsg"));
const ApplicationsPage = lazy(() => import("@/pages/Applications"));
const SuggestionsSettingsPage = lazy(() => import("@/pages/SuggestionsSettings"));
const GiveawaysPage = lazy(() => import("@/pages/Giveaways"));
const ColorRolesPage = lazy(() => import("@/pages/ColorRoles"));
const StreakPage = lazy(() => import("@/pages/Streak"));
const CommandsPage = lazy(() => import("@/pages/Commands"));
const CommandManagePage = lazy(() => import("@/pages/Commands/manage"));
const ImageLibraryPage = lazy(() => import("@/pages/ImageLibrary"));
const YouTubeNotification = lazy(() => import("@/pages/notifications/youtube"));
const TikTokNotification = lazy(() => import("@/pages/notifications/tiktok"));
const TwitchNotification = lazy(() => import("@/pages/notifications/twitch"));
const KickNotification = lazy(() => import("@/pages/notifications/kick"));
const XNotification = lazy(() => import("@/pages/notifications/x"));
const InstagramNotification = lazy(() => import("@/pages/notifications/instagram"));
const FacebookNotification = lazy(() => import("@/pages/notifications/facebook"));
const ThreadsNotification = lazy(() => import("@/pages/notifications/threads"));
const RedditNotification = lazy(() => import("@/pages/notifications/reddit"));
const SpotifyNotification = lazy(() => import("@/pages/notifications/spotify"));
const SoundCloudNotification = lazy(() => import("@/pages/notifications/soundcloud"));
const TelegramNotification = lazy(() => import("@/pages/notifications/telegram"));
const RumbleNotification = lazy(() => import("@/pages/notifications/rumble"));
const VimeoNotification = lazy(() => import("@/pages/notifications/vimeo"));
const GitHubNotification = lazy(() => import("@/pages/notifications/github"));
const SteamNotification = lazy(() => import("@/pages/notifications/steam"));
const BilibiliNotification = lazy(() => import("@/pages/notifications/bilibili"));
const VKNotification = lazy(() => import("@/pages/notifications/vk"));
const BlueskyNotification = lazy(() => import("@/pages/notifications/bluesky"));
const PodcastsNotification = lazy(() => import("@/pages/notifications/podcasts"));
const RobloxNotification = lazy(() => import("@/pages/notifications/roblox"));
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
export function AppRouter() {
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
        <Route path="/dashboard/:guildId/customize-msg">
          {" "}
          <GuildProtectedRoute component={CustomizeMsgPage} />{" "}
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
        <Route path="/dashboard/:guildId/youtube">
          {" "}
          <GuildProtectedRoute component={YouTubeNotification} />{" "}
        </Route>{" "}
        <Route path="/dashboard/:guildId/tiktok">
          {" "}
          <GuildProtectedRoute component={TikTokNotification} />{" "}
        </Route>{" "}
        <Route path="/dashboard/:guildId/twitch">
          {" "}
          <GuildProtectedRoute component={TwitchNotification} />{" "}
        </Route>{" "}
        <Route path="/dashboard/:guildId/kick">
          {" "}
          <GuildProtectedRoute component={KickNotification} />{" "}
        </Route>{" "}
        <Route path="/dashboard/:guildId/x">
          {" "}
          <GuildProtectedRoute component={XNotification} />{" "}
        </Route>{" "}
        <Route path="/dashboard/:guildId/instagram">
          {" "}
          <GuildProtectedRoute component={InstagramNotification} />{" "}
        </Route>{" "}
        <Route path="/dashboard/:guildId/facebook">
          {" "}
          <GuildProtectedRoute component={FacebookNotification} />{" "}
        </Route>{" "}
        <Route path="/dashboard/:guildId/threads">
          {" "}
          <GuildProtectedRoute component={ThreadsNotification} />{" "}
        </Route>{" "}
        <Route path="/dashboard/:guildId/reddit">
          {" "}
          <GuildProtectedRoute component={RedditNotification} />{" "}
        </Route>{" "}
        <Route path="/dashboard/:guildId/spotify">
          {" "}
          <GuildProtectedRoute component={SpotifyNotification} />{" "}
        </Route>{" "}
        <Route path="/dashboard/:guildId/soundcloud">
          {" "}
          <GuildProtectedRoute component={SoundCloudNotification} />{" "}
        </Route>{" "}
        <Route path="/dashboard/:guildId/telegram">
          {" "}
          <GuildProtectedRoute component={TelegramNotification} />{" "}
        </Route>{" "}
        <Route path="/dashboard/:guildId/rumble">
          {" "}
          <GuildProtectedRoute component={RumbleNotification} />{" "}
        </Route>{" "}
        <Route path="/dashboard/:guildId/vimeo">
          {" "}
          <GuildProtectedRoute component={VimeoNotification} />{" "}
        </Route>{" "}
        <Route path="/dashboard/:guildId/github">
          {" "}
          <GuildProtectedRoute component={GitHubNotification} />{" "}
        </Route>{" "}
        <Route path="/dashboard/:guildId/steam">
          {" "}
          <GuildProtectedRoute component={SteamNotification} />{" "}
        </Route>{" "}
        <Route path="/dashboard/:guildId/bilibili">
          {" "}
          <GuildProtectedRoute component={BilibiliNotification} />{" "}
        </Route>{" "}
        <Route path="/dashboard/:guildId/vk">
          {" "}
          <GuildProtectedRoute component={VKNotification} />{" "}
        </Route>{" "}
        <Route path="/dashboard/:guildId/bluesky">
          {" "}
          <GuildProtectedRoute component={BlueskyNotification} />{" "}
        </Route>{" "}
        <Route path="/dashboard/:guildId/podcasts">
          {" "}
          <GuildProtectedRoute component={PodcastsNotification} />{" "}
        </Route>{" "}
        <Route path="/dashboard/:guildId/roblox">
          {" "}
          <GuildProtectedRoute component={RobloxNotification} />{" "}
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
        <Route path="/dashboard/:guildId/streak">
          {" "}
          <GuildProtectedRoute component={StreakPage} />{" "}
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
