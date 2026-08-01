import * as fs from "fs";

const enPath = "client/src/locales/en.json";
const arPath = "client/src/locales/ar.json";
const frPath = "client/src/locales/fr.json";

const en = JSON.parse(fs.readFileSync(enPath, "utf-8"));
const ar = JSON.parse(fs.readFileSync(arPath, "utf-8"));
const fr = JSON.parse(fs.readFileSync(frPath, "utf-8"));

en["notifications_for"] = "{name} Notifications";
ar["notifications_for"] = "إشعارات {name}";
fr["notifications_for"] = "{name} Notifications";

en["track_channels"] = "Track {name} channels and receive notifications";
ar["track_channels"] = "تتبع قنوات {name} واستقبل الإشعارات";
fr["track_channels"] = "Track {name} channels and receive notifications";

fs.writeFileSync(enPath, JSON.stringify(en, null, 2), "utf-8");
fs.writeFileSync(arPath, JSON.stringify(ar, null, 2), "utf-8");
fs.writeFileSync(frPath, JSON.stringify(fr, null, 2), "utf-8");

console.log("JSON updated 2!");
