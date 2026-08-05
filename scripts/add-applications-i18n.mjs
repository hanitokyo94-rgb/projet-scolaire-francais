/**
 * One-shot: append the Applications buttons/workflow/messages keys to en/ar/fr.
 *
 * The locale files are FLAT snake_case and all three must stay at an identical
 * key count, so every entry here carries all three languages — a missing one
 * would silently fall back to the key name in the UI.
 *
 * Re-runnable: existing keys are left untouched rather than overwritten.
 */
import fs from "node:fs";

const ENTRIES = {
  // ── generic ───────────────────────────────────────────────────────────────
  send:      ["Send",       "إرسال",        "Envoyer"],
  preview:   ["Preview",    "معاينة",       "Aperçu"],
  message:   ["Message",    "رسالة",        "Message"],
  move_up:   ["Move up",    "تحريك لأعلى",  "Monter"],
  move_down: ["Move down",  "تحريك لأسفل",  "Descendre"],

  // ── panel: tabs & general ─────────────────────────────────────────────────
  app_tab_buttons:          ["Buttons", "الأزرار", "Boutons"],
  app_basics:               ["Basics", "الأساسيات", "Général"],
  app_basics_desc:          ["Name this panel and send it to your channel.", "سمِّ هذه اللوحة وأرسلها إلى قناتك.", "Nommez ce panneau et envoyez-le dans votre salon."],
  app_panel_name_placeholder: ["e.g. Staff applications", "مثال: تقديم الإدارة", "ex. Candidatures staff"],
  app_send_needs_channel:   ["Pick a channel first", "اختر قناة أولاً", "Choisissez d'abord un salon"],
  app_panel_message:        ["Panel message", "رسالة اللوحة", "Message du panneau"],
  app_panel_message_desc:   ["This is what members see in the channel, above the buttons.", "هذا ما يراه الأعضاء في القناة، فوق الأزرار.", "Ce que les membres voient dans le salon, au-dessus des boutons."],
  app_delete_panel:         ["Delete panel", "حذف اللوحة", "Supprimer le panneau"],
  app_delete_panel_desc:    ["This removes the panel and its buttons. Submissions are kept.", "سيؤدي هذا إلى حذف اللوحة وأزرارها. تُحفظ التقديمات.", "Supprime le panneau et ses boutons. Les candidatures sont conservées."],
  app_col_buttons:          ["Buttons", "الأزرار", "Boutons"],

  // ── panel: buttons tab ────────────────────────────────────────────────────
  app_buttons_desc:         ["Configure the buttons applicants click to apply.", "اضبط الأزرار التي يضغط عليها المتقدمون للتقديم.", "Configurez les boutons sur lesquels les candidats cliquent."],
  app_no_buttons_yet:       ["No buttons yet", "لا توجد أزرار بعد", "Aucun bouton"],
  app_add_button:           ["Add button", "إضافة زر", "Ajouter un bouton"],
  app_manage:               ["Manage", "إدارة", "Gérer"],
  app_untitled_button:      ["Untitled button", "زر بدون اسم", "Bouton sans titre"],
  app_questions_count:      ["{count} questions", "{count} أسئلة", "{count} questions"],
  app_button_limit_reached: ["Tier limit reached ({limit}) — upgrade for more buttons.", "تم بلوغ حد الخطة ({limit}) — قم بالترقية لإضافة المزيد من الأزرار.", "Limite du forfait atteinte ({limit}) — passez à un forfait supérieur."],
  app_delete_button_confirm: ["Delete this button? Its questions and settings are lost.", "حذف هذا الزر؟ سيتم فقدان أسئلته وإعداداته.", "Supprimer ce bouton ? Ses questions et réglages seront perdus."],

  // ── button: general ───────────────────────────────────────────────────────
  app_submission_flow:      ["Submission flow", "طريقة التقديم", "Flux de candidature"],
  app_submission_flow_desc: ["How this button looks and how applicants fill it in.", "كيف يبدو هذا الزر وكيف يملأه المتقدمون.", "Apparence du bouton et façon dont les candidats le remplissent."],
  app_button_label:         ["Button label", "نص الزر", "Libellé du bouton"],
  app_flow_type:            ["Flow type", "نوع التقديم", "Type de flux"],
  app_flow_dialog:          ["Dialog Button", "نافذة منبثقة", "Fenêtre de dialogue"],
  app_flow_dialog_hint:     ["Answers are collected in a Discord pop-up — up to 5 questions.", "تُجمع الإجابات في نافذة ديسكورد منبثقة — حتى 5 أسئلة.", "Les réponses sont collectées dans une fenêtre Discord — 5 questions maximum."],
  app_staff_review:         ["Staff review", "مراجعة الإدارة", "Examen par le staff"],
  app_staff_review_desc:    ["Where submissions land and who can decide on them.", "أين تصل التقديمات ومن يمكنه اتخاذ القرار بشأنها.", "Où arrivent les candidatures et qui peut les traiter."],
  app_add_thread:           ["Add thread to submission", "إضافة موضوع للتقديم", "Ajouter un fil à la candidature"],
  app_add_thread_hint:      ["Staff get a thread on each submission to discuss it privately.", "يحصل الطاقم على موضوع لكل تقديم لمناقشته بشكل خاص.", "Le staff obtient un fil par candidature pour en discuter."],
  app_limits_cooldowns:     ["Limits & cooldowns", "الحدود وفترات الانتظار", "Limites et délais"],
  app_limits_cooldowns_desc: ["Control how often the same member can apply.", "تحكم في عدد مرات تقديم العضو نفسه.", "Contrôlez la fréquence à laquelle un membre peut postuler."],
  app_cooldown:             ["Cooldown", "فترة الانتظار", "Délai d'attente"],
  app_cooldown_none:        ["No cooldown", "بدون انتظار", "Aucun délai"],
  app_cooldown_1h:          ["1 hour", "ساعة واحدة", "1 heure"],
  app_cooldown_1d:          ["1 day", "يوم واحد", "1 jour"],
  app_cooldown_7d:          ["7 days", "7 أيام", "7 jours"],
  app_cooldown_30d:         ["30 days", "30 يوماً", "30 jours"],
  app_max_pending:          ["One pending application", "طلب واحد قيد المراجعة", "Une candidature en attente"],
  app_max_pending_hint:     ["Members cannot apply again while a submission is still pending.", "لا يمكن للأعضاء التقديم مجدداً أثناء وجود طلب قيد المراجعة.", "Les membres ne peuvent pas repostuler tant qu'une candidature est en attente."],

  // ── button: questions ─────────────────────────────────────────────────────
  app_questions_of:         ["{count} of {max} (Dialog)", "{count} من {max} (نافذة)", "{count} sur {max} (Dialogue)"],

  // ── button: roles & eligibility ───────────────────────────────────────────
  app_eligibility:          ["Eligibility", "أهلية التقديم", "Éligibilité"],
  app_eligibility_desc:     ["Who is allowed to click this button.", "من يُسمح له بالضغط على هذا الزر.", "Qui peut cliquer sur ce bouton."],
  app_reapply_desc:         ["Decide whether a member can apply again after a decision.", "حدد ما إذا كان يمكن للعضو إعادة التقديم بعد صدور القرار.", "Choisissez si un membre peut repostuler après une décision."],
  app_blocked_users:        ["Blocked users", "الأعضاء المحظورون", "Membres bloqués"],
  app_blocked_users_hint:   ["Members staff blocked from this button. Clearing the list lets them apply again.", "أعضاء حظرتهم الإدارة من هذا الزر. مسح القائمة يسمح لهم بالتقديم مجدداً.", "Membres bloqués par le staff sur ce bouton. Vider la liste les autorise à nouveau."],
  app_clear_blocked:        ["Clear blocked list", "مسح قائمة الحظر", "Vider la liste"],

  // ── button: workflow ──────────────────────────────────────────────────────
  app_on_submit:            ["On submit", "عند التقديم", "À la soumission"],
  app_on_submit_desc:       ["Runs the moment a member submits their answers.", "تُنفَّذ لحظة إرسال العضو لإجاباته.", "Exécuté dès qu'un membre envoie ses réponses."],
  app_on_accept:            ["On accept", "عند القبول", "À l'acceptation"],
  app_on_accept_desc:       ["Runs when staff accept the application.", "تُنفَّذ عندما تقبل الإدارة الطلب.", "Exécuté lorsque le staff accepte la candidature."],
  app_on_deny:              ["On deny", "عند الرفض", "Au refus"],
  app_on_deny_desc:         ["Runs when staff deny the application.", "تُنفَّذ عندما ترفض الإدارة الطلب.", "Exécuté lorsque le staff refuse la candidature."],
  app_add_action:           ["Add action", "إضافة إجراء", "Ajouter une action"],
  app_no_actions_yet:       ["No actions yet — add one to automate this stage.", "لا توجد إجراءات بعد — أضف إجراءً لأتمتة هذه المرحلة.", "Aucune action — ajoutez-en une pour automatiser cette étape."],
  app_action_add_role:      ["Add role", "إضافة رتبة", "Ajouter un rôle"],
  app_action_remove_role:   ["Remove role", "إزالة رتبة", "Retirer un rôle"],
  app_action_send_dm:       ["Send DM", "إرسال رسالة خاصة", "Envoyer un MP"],
  app_action_log_channel:   ["Log to channel", "تسجيل في قناة", "Journaliser dans un salon"],
  app_action_block_reapply: ["Block re-apply", "منع إعادة التقديم", "Bloquer les nouvelles candidatures"],
  app_action_block_reapply_hint: ["The member cannot use this button again until staff unblock them.", "لن يتمكن العضو من استخدام هذا الزر مجدداً حتى ترفع الإدارة الحظر.", "Le membre ne pourra plus utiliser ce bouton tant que le staff ne l'aura pas débloqué."],
  app_action_dm_placeholder: ["Write the message to send…", "اكتب الرسالة المراد إرسالها…", "Écrivez le message à envoyer…"],

  // ── button: messages ──────────────────────────────────────────────────────
  app_dm_submitted:         ["Submitted DM", "رسالة الاستلام", "MP de confirmation"],
  app_dm_submitted_ph:      ["Thanks {user}, your application was received.", "شكراً {user}، تم استلام طلبك.", "Merci {user}, votre candidature a bien été reçue."],
  app_dm_accepted:          ["Acceptance DM", "رسالة القبول", "MP d'acceptation"],
  app_dm_accepted_ph:       ["Congratulations {user}, your application to {server} was accepted!", "مبروك {user}، تم قبول طلبك في {server}!", "Félicitations {user}, votre candidature à {server} a été acceptée !"],
  app_dm_denied:            ["Denial DM", "رسالة الرفض", "MP de refus"],
  app_dm_denied_ph:         ["Sorry {user}, your application was not accepted this time.", "عذراً {user}، لم يتم قبول طلبك هذه المرة.", "Désolé {user}, votre candidature n'a pas été retenue cette fois."],

  app_staff_voting:         ["Staff voting", "تصويت الإدارة", "Vote du staff"],
  app_staff_voting_desc:    ["Let reviewers vote instead of one person deciding alone.", "دع المراجعين يصوّتون بدلاً من أن يقرر شخص واحد بمفرده.", "Laissez les modérateurs voter au lieu d'une décision individuelle."],
  app_enable_voting:        ["Enable voting", "تفعيل التصويت", "Activer le vote"],
  app_enable_voting_hint:   ["Adds approve / reject buttons to every review message.", "يضيف زرَّي الموافقة والرفض إلى كل رسالة مراجعة.", "Ajoute des boutons approuver / refuser à chaque message d'examen."],
  app_required_votes:       ["Required votes", "عدد الأصوات المطلوبة", "Votes requis"],
  app_required_votes_hint:  ["Reaching this many votes on either side decides the application automatically.", "بلوغ هذا العدد من الأصوات في أي من الجهتين يحسم الطلب تلقائياً.", "Atteindre ce nombre de votes d'un côté décide automatiquement de la candidature."],
  app_voter_roles:          ["Voter roles", "رتب المصوّتين", "Rôles votants"],
  app_voter_roles_hint:     ["Only these roles can vote. Leave empty to use the reviewer roles.", "هذه الرتب فقط يمكنها التصويت. اتركها فارغة لاستخدام رتب المراجعين.", "Seuls ces rôles peuvent voter. Laissez vide pour utiliser les rôles des modérateurs."],

  app_auto_deny:            ["Auto-deny inactive submissions", "رفض التقديمات الراكدة تلقائياً", "Refus automatique des candidatures inactives"],
  app_auto_deny_desc:       ["Close submissions nobody decided on, so the queue stays clean.", "أغلق التقديمات التي لم يتخذ أحد قراراً بشأنها لإبقاء القائمة نظيفة.", "Clôturez les candidatures non traitées pour garder la file propre."],
  app_enable_auto_deny:     ["Enable auto-deny", "تفعيل الرفض التلقائي", "Activer le refus automatique"],
  app_enable_auto_deny_hint: ["Pending submissions are denied automatically once they get too old.", "تُرفض الطلبات قيد المراجعة تلقائياً بمجرد مرور وقت طويل عليها.", "Les candidatures en attente sont refusées automatiquement passé ce délai."],
  app_auto_deny_days:       ["Deny after (days)", "الرفض بعد (أيام)", "Refuser après (jours)"],

  app_overflow:             ["When embed exceeds safe length", "عند تجاوز الرسالة الحد الآمن", "Quand le message dépasse la limite"],
  app_overflow_desc:        ["Long answers do not fit in one Discord message — choose what happens.", "الإجابات الطويلة لا تتسع في رسالة ديسكورد واحدة — اختر ما يحدث.", "Les réponses longues ne tiennent pas dans un seul message — choisissez le comportement."],
  app_overflow_compact:     ["Compact + Dashboard link", "مختصر + رابط لوحة التحكم", "Compact + lien tableau de bord"],
  app_overflow_compact_desc: ["Post the questions only, with a link to read the full answers.", "انشر الأسئلة فقط مع رابط لقراءة الإجابات كاملة.", "Publie seulement les questions, avec un lien vers les réponses complètes."],
  app_overflow_truncate:    ["Truncate long answers", "اقتصاص الإجابات الطويلة", "Tronquer les réponses longues"],
  app_overflow_truncate_desc: ["Clip every answer so the whole submission still fits in one message.", "قص كل إجابة بحيث يتسع التقديم كاملاً في رسالة واحدة.", "Coupe chaque réponse pour que tout tienne dans un message."],
  app_overflow_split:       ["Split into multiple embeds", "التقسيم إلى عدة رسائل", "Diviser en plusieurs messages"],
  app_overflow_split_desc:  ["Keep every answer in full, spread across several messages.", "احتفظ بكل إجابة كاملة موزعة على عدة رسائل.", "Conserve chaque réponse en entier, réparties sur plusieurs messages."],
};

const LOCALES = ["en", "ar", "fr"];

for (let i = 0; i < LOCALES.length; i++) {
  const locale = LOCALES[i];
  const file = `client/src/locales/${locale}.json`;
  const json = JSON.parse(fs.readFileSync(file, "utf8"));
  let added = 0;

  for (const [key, values] of Object.entries(ENTRIES)) {
    if (key in json) continue;
    json[key] = values[i];
    added++;
  }

  fs.writeFileSync(file, `${JSON.stringify(json, null, 2)}\n`, "utf8");
  console.log(`${locale}: +${added} → ${Object.keys(json).length} keys`);
}
