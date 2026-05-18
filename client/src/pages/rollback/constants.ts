export interface Translations {
  title: string;
  desc: string;
  createBackup: string;
  backupsLimit: string;
  restore: string;
  delete: string;
  confirmRestore: string;
  restoreDesc: string;
  channels: string;
  roles: string;
  categories: string;
  permissions: string;
  emojis: string;
  deleteAll: string;
  noBackups: string;
  backupSuccess: string;
  restoreSuccess: string;
  deleteSuccess: string;
  preview: string;
  structure: string;
  importExport: string;
  copyCode: string;
  importCode: string;
  codePlaceholder: string;
  importSuccess: string;
  invalidCode: string;
  howToUse: string;
  step1: string;
  step2: string;
  step3: string;
  step4: string;
}

const en: Translations = {
  title: "Server Backup & Rollback",
  desc: "Backup your server structure and restore it if anything goes wrong.",
  createBackup: "Create Backup",
  backupsLimit: "You can keep up to 3 backups. Delete one to create a new one.",
  restore: "Restore",
  delete: "Delete",
  confirmRestore: "Confirm Restore",
  restoreDesc: "Select what you want to restore from this backup.",
  channels: "Channels",
  roles: "Roles",
  categories: "Categories",
  permissions: "Permissions",
  emojis: "Emojis",
  deleteAll: "Delete all and restore from scratch",
  noBackups: "No backups found.",
  backupSuccess: "Backup created successfully.",
  restoreSuccess: "Server restored successfully.",
  deleteSuccess: "Backup deleted successfully.",
  preview: "Backup Preview",
  structure: "Server Structure",
  importExport: "Import / Export",
  copyCode: "Copy Backup Code",
  importCode: "Import using Code",
  codePlaceholder: "Paste backup code here...",
  importSuccess: "Backup imported successfully.",
  invalidCode: "Invalid backup code.",
  howToUse: "How to use",
  step1: "1. Create a backup of the source server.",
  step2: "2. Click 'Copy Backup Code' on the backup you want to share.",
  step3: "3. Go to the target server and click 'Import using Code'.",
  step4: "4. Paste the code and click Import, then use Restore to apply it.",
};

const ar: Translations = {
  title: "نسخ احتياطي واسترجاع",
  desc: "قم بأخذ نسخة احتياطية لهيكل السيرفر واسترجاعها في حال حدوث أي خطأ.",
  createBackup: "إنشاء نسخة احتياطية",
  backupsLimit: "يمكنك الاحتفاظ بـ 3 نسخ كحد أقصى. احذف نسخة لإنشاء واحدة جديدة.",
  restore: "استرجاع",
  delete: "حذف",
  confirmRestore: "تأكيد الاسترجاع",
  restoreDesc: "حدد الأشياء التي تريد استرجاعها من هذه النسخة.",
  channels: "القنوات",
  roles: "الرتب",
  categories: "الفئات",
  permissions: "الصلاحيات",
  emojis: "الايموجيات",
  deleteAll: "حذف كل شيء والبدء من جديد",
  noBackups: "لا توجد نسخ احتياطية.",
  backupSuccess: "تم إنشاء النسخة الاحتياطية بنجاح.",
  restoreSuccess: "تم استرجاع السيرفر بنجاح.",
  deleteSuccess: "تم حذف النسخة بنجاح.",
  preview: "معاينة النسخة",
  structure: "هيكل السيرفر",
  importExport: "استيراد / تصدير",
  copyCode: "نسخ رمز النسخة",
  importCode: "استيراد عبر الرمز",
  codePlaceholder: "الصدق رمز النسخة هنا...",
  importSuccess: "تم استيراد النسخة بنجاح.",
  invalidCode: "رمز النسخة غير صالح.",
  howToUse: "طريقة الاستخدام",
  step1: "1. قم بإنشاء نسخة احتياطية للسيرفر المصدر.",
  step2: "2. اضغط على 'نسخ رمز النسخة' للنسخة التي تريد مشاركتها.",
  step3: "3. اذهب إلى السيرفر الهدف واضغط على 'استيراد عبر الرمز'.",
  step4: "4. الصق الرمز واضغط استيراد، ثم استخدم زر 'استرجاع' لتطبيقها.",
};

export function getT(lang: string): Translations {
  return lang === "ar" ? ar : en;
}

export function getRoleColor(color: number) {
  if (!color) return "inherit";
  return `#${color.toString(16).padStart(6, "0")}`;
}

export interface RestoreOptions {
  channels: boolean;
  roles: boolean;
  categories: boolean;
  permissions: boolean;
  emojis: boolean;
  deleteAll: boolean;
}
