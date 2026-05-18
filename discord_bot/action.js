/**
 * FLYT — Universal Action Engine (Shim)
 * 
 * هذا الملف يُعيد تصدير جميع الدوال من الملفات المعيارية.
 * تم نقله من 4096 سطر إلى 24 سطر.
 * 
 * للإطالة: تم نقل كل الإجراءات إلى actions/complete-actions.js
 * وسيتم نقلها تدريجياً إلى actions/*.actions.js
 */

const {
    buildActions,
    getMusicQueue,
    welcomeConfigs,
    autoRoleConfigs,
    initTimers,
    initGiveaways,
    handleGiveawayReaction
} = require('./actions/complete-actions');

module.exports = {
    buildActions,
    getMusicQueue,
    welcomeConfigs,
    autoRoleConfigs,
    initTimers,
    initGiveaways,
    handleGiveawayReaction,
};
