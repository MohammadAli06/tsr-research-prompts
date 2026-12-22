// @ts-check
/** @typedef {'alvahy'|'kol'|'bakri'|'altafsir'|'fiqh'|'youtube'} SourceId */
/** @typedef {{id:SourceId,label:string,description:string,keywords:string[],routes:('search'|'verse'|'passage')[],collection?:SourceId}} Source */
/** @type {Source[]} */
export const sources = [
  {
    id: "kol",
    label: "King of Links",
    description:
      "Curated topical hadith, history and Shia–Sunni comparisons. Inclusion does not establish authenticity.",
    keywords: ["hadith", "narration", "history", "doubts"],
    routes: ["search", "passage"],
  },
  {
    id: "alvahy",
    label: "AlVahy",
    description: "Quran tafseer through Ahl al-Bayt narrations.",
    keywords: ["tafseer", "tafsir", "quran", "verse", "تفسير"],
    routes: ["search", "verse", "passage"],
  },
  {
    id: "bakri",
    label: "Bakri",
    description: "Classical hadith, history, seerah, theology and tafseer.",
    keywords: ["sunni", "shia", "comparative", "compare", "seerah", "سنة"],
    routes: ["search", "passage"],
  },
  {
    id: "altafsir",
    collection: "bakri",
    label: "AlTafsir",
    description: "Classical Quran commentaries.",
    keywords: ["commentary", "exegesis"],
    routes: ["search", "verse", "passage"],
  },
  {
    id: "fiqh",
    label: "Fiqh",
    description: "Jurisprudence, rulings and scholarly opinions.",
    keywords: [
      "fiqh",
      "ruling",
      "rulings",
      "halal",
      "haram",
      "permissible",
      "wajib",
      "حكم",
    ],
    routes: ["search", "passage"],
  },
  {
    id: "youtube",
    label: "TSR Lectures",
    description: "Timestamped lectures and Majlis transcripts.",
    keywords: ["lecture", "lectures", "majlis", "majalis", "youtube", "مجلس"],
    routes: ["search", "passage"],
  },
];
