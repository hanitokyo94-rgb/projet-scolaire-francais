import * as fs from "fs";

const enPath = "client/src/locales/en.json";
const arPath = "client/src/locales/ar.json";
const frPath = "client/src/locales/fr.json";

const en = JSON.parse(fs.readFileSync(enPath, "utf-8"));
const ar = JSON.parse(fs.readFileSync(arPath, "utf-8"));
const fr = JSON.parse(fs.readFileSync(frPath, "utf-8"));

en["every_msgs"] = "Every {limit} msgs";
ar["every_msgs"] = "كل {limit} رسائل";
fr["every_msgs"] = "Every {limit} msgs";

en["failed_to_apply"] = "Failed to apply: {errs} on Discord. Discord may rate-limit avatar changes every 10 minutes.";
ar["failed_to_apply"] = "فشل تطبيق: {errs} على Discord. Discord قد يحد من تغيير الصورة كل 10 دقائق.";
fr["failed_to_apply"] = "Failed to apply: {errs} on Discord. Discord may rate-limit avatar changes every 10 minutes.";

en["auto_delete_after"] = "Auto-delete after — {duration}s";
ar["auto_delete_after"] = "مدة البقاء قبل الحذف — {duration} ثانية";
fr["auto_delete_after"] = "Suppression après — {duration}s";

en["form_questions_count"] = "Form Questions ({count}/5)";
ar["form_questions_count"] = "أسئلة النموذج ({count}/5)";
fr["form_questions_count"] = "Form Questions ({count}/5)";

en["mins_ago"] = "{min}m ago";
ar["mins_ago"] = "منذ {min} د";
fr["mins_ago"] = "{min}m ago";

en["hours_ago"] = "{hr}h ago";
ar["hours_ago"] = "منذ {hr} س";
fr["hours_ago"] = "{hr}h ago";

en["days_ago"] = "{day}d ago";
ar["days_ago"] = "منذ {day} يوم";
fr["days_ago"] = "{day}d ago";

en["container_num"] = "Container #{num}";
ar["container_num"] = "كونتينر #{num}";
fr["container_num"] = "Container #{num}";

fs.writeFileSync(enPath, JSON.stringify(en, null, 2), "utf-8");
fs.writeFileSync(arPath, JSON.stringify(ar, null, 2), "utf-8");
fs.writeFileSync(frPath, JSON.stringify(fr, null, 2), "utf-8");

console.log("JSON updated!");
