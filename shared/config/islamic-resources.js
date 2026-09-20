// Islamic API Resources — مرجع مصادر API الإسلامية المستخدمة في Drox
// Reference: https://github.com/Mohamed20a/Islamic-API
export const ISLAMIC_API_SOURCES = {
    quranText: {
        name: 'AlQuran Cloud',
        baseUrl: 'https://api.alquran.cloud/v1',
        endpoints: {
            surahs: '/surah',
            surahText: '/surah/{n}/quran-uthmani',
            ayah: '/ayah/{ref}/quran-uthmani',
            search: '/search/{query}/all/quran-uthmani',
        },
    },
    quranAudio: {
        name: 'Quran.com API',
        baseUrl: 'https://api.quran.com/api/v4',
        endpoints: {
            reciters: '/resources/recitations',
            chapterRecitations: '/chapter_recitations/{reciter_id}',
        },
    },
    tafsir: {
        name: 'QuranEnc',
        baseUrl: 'https://quranenc.com/api/v1',
        endpoints: {
            surahTafsir: '/translation/sura/arabic_moyassar/{surah}',
            ayahTafsir: '/translation/aya/arabic_moyassar/{surah}/{ayah}',
        },
    },
    prayerTimes: {
        name: 'Aladhan',
        baseUrl: 'https://api.aladhan.com/v1',
        endpoints: { byCoords: '/timings', byCity: '/timingsByCity' },
    },
    azkar: {
        name: 'Azkar API',
        url: 'https://raw.githubusercontent.com/nawafalqari/azkar-api/56df51279ab6eb86dc2f6202c7de26c8948331c1/azkar.json',
        altSource: 'https://www.hisnmuslim.com/api/ar/27.json',
    },
    hadith: {
        name: 'Hadith API',
        baseUrl: 'https://hadis-api-id.vercel.app',
        altSource: 'https://cdn.jsdelivr.net/gh/fawazahmed0/hadith-api@1/editions.json',
    },
    radio: {
        name: 'Quran Radio',
        url: 'https://data-rosy.vercel.app/radio.json',
    },
    location: {
        name: 'CountriesNow',
        baseUrl: 'https://countriesnow.space/api/v0.1',
        endpoints: {
            countriesWithFlags: '/countries/flag/images',
            states: '/countries/states',
            cities: '/countries/state/cities',
        },
        geocoding: { name: 'Nominatim', url: 'https://nominatim.openstreetmap.org/search' },
    },
    repository: 'https://github.com/Mohamed20a/Islamic-API',
};
