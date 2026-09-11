// Extract official simple-icons path data from react-icons/si by rendering
// each icon to static markup and pulling the `d` attributes.
import { renderToStaticMarkup } from "react-dom/server";
import {
  SiYoutube, SiTiktok, SiTwitch, SiKick,
  SiX, SiInstagram, SiFacebook, SiThreads, SiReddit, SiSpotify,
  SiSoundcloud, SiTelegram, SiRumble, SiVimeo, SiGithub, SiSteam,
  SiBilibili, SiVk,
} from "react-icons/si";

const wanted = {
  youtube: SiYoutube,
  tiktok: SiTiktok,
  twitch: SiTwitch,
  kick: SiKick,
  x: SiX,
  instagram: SiInstagram,
  facebook: SiFacebook,
  threads: SiThreads,
  reddit: SiReddit,
  spotify: SiSpotify,
  soundcloud: SiSoundcloud,
  telegram: SiTelegram,
  rumble: SiRumble,
  vimeo: SiVimeo,
  github: SiGithub,
  steam: SiSteam,
  bilibili: SiBilibili,
  vk: SiVk,
};

for (const [key, Icon] of Object.entries(wanted)) {
  const html = renderToStaticMarkup(Icon({ size: "24" }));
  const paths = [...html.matchAll(/ d="([^"]+)"/g)].map((m) => m[1]);
  console.log(`### ${key} (${paths.length} path${paths.length > 1 ? "s" : ""})`);
  paths.forEach((d, i) => console.log(`PATH${i}: ${d}`));
}
