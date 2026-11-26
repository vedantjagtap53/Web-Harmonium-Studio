// config.js - Harmonium Configuration, Calibration Data, Ragas & Taals

const CONFIG = {
    // Full 39-key Harmonium range (C2 to D5)
    MIN_NOTE: 36,
    MAX_NOTE: 74,
    DEFAULT_SA: 48, // C3 (Safed 1)

    // Bank 1 (Default): Classic Indian Harmonium (ISC License - rtalwar26/midi-harmonium, 48kHz)
    // Mapped to their true recorded concert pitches (Kali-1 / C# instrument)
    INDIAN_SAMPLES: {
        44: 'assets/samples_indian/100_Pa_B_harmonium1_1.mp3',
        46: 'assets/samples_indian/100_Dha_B_harmonium1_1.mp3',
        48: 'assets/samples_indian/100_Ni_B_harmonium1_1.mp3',
        49: 'assets/samples_indian/100_Sa_B_harmonium1_1.mp3',
        51: 'assets/samples_indian/100_Re_M_harmonium1_1.mp3',
        53: 'assets/samples_indian/100_Ga_M_harmonium1_1.mp3',
        54: 'assets/samples_indian/100_Ma_M_harmonium1_1.mp3',
        56: 'assets/samples_indian/100_Pa_M_harmonium1_1.mp3',
        58: 'assets/samples_indian/100_Dha_M_harmonium1_1.mp3',
        60: 'assets/samples_indian/100_Ni_M_harmonium1_1.mp3',
        61: 'assets/samples_indian/100_Sa_H_harmonium1_1.mp3',
        63: 'assets/samples_indian/100_Re_H_harmonium1_1.mp3',
        65: 'assets/samples_indian/100_Ga_H_harmonium1_1.mp3',
        66: 'assets/samples_indian/100_Ma_H_harmonium1_1.mp3'
    },

    // Measured fundamentals (verified at load time in AudioEngine as well)
    INDIAN_MEASURED_FREQS: {
        44: 103.46, 46: 116.24, 48: 130.80, 49: 138.47,
        51: 155.12, 53: 174.57, 54: 184.73, 56: 207.31,
        58: 232.71, 60: 261.92, 61: 276.87, 63: 310.89,
        65: 349.21, 66: 370.36
    },

    SINGLE_INDIAN_ROOT: 63,

    // Bank 2: 39 Real Recorded Samples (CC0 Public Domain - donyaquick Yale/Euterpea Studio)
    SAMPLES: {
        36: 'assets/samples_hq/note_36.ogg',
        37: 'assets/samples_hq/note_37.ogg',
        38: 'assets/samples_hq/note_38.ogg',
        39: 'assets/samples_hq/note_39.ogg',
        40: 'assets/samples_hq/note_40.ogg',
        41: 'assets/samples_hq/note_41.ogg',
        42: 'assets/samples_hq/note_42.ogg',
        43: 'assets/samples_hq/note_43.ogg',
        44: 'assets/samples_hq/note_44.ogg',
        45: 'assets/samples_hq/note_45.ogg',
        46: 'assets/samples_hq/note_46.ogg',
        47: 'assets/samples_hq/note_47.ogg',
        48: 'assets/samples_hq/note_48.ogg',
        49: 'assets/samples_hq/note_49.ogg',
        50: 'assets/samples_hq/note_50.ogg',
        51: 'assets/samples_hq/note_51.ogg',
        52: 'assets/samples_hq/note_52.ogg',
        53: 'assets/samples_hq/note_53.ogg',
        54: 'assets/samples_hq/note_54.ogg',
        55: 'assets/samples_hq/note_55.ogg',
        56: 'assets/samples_hq/note_56.ogg',
        57: 'assets/samples_hq/note_57.ogg',
        58: 'assets/samples_hq/note_58.ogg',
        59: 'assets/samples_hq/note_59.ogg',
        60: 'assets/samples_hq/note_60.ogg',
        61: 'assets/samples_hq/note_61.ogg',
        62: 'assets/samples_hq/note_62.ogg',
        63: 'assets/samples_hq/note_63.ogg',
        64: 'assets/samples_hq/note_64.ogg',
        65: 'assets/samples_hq/note_65.ogg',
        66: 'assets/samples_hq/note_66.ogg',
        67: 'assets/samples_hq/note_67.ogg',
        68: 'assets/samples_hq/note_68.ogg',
        69: 'assets/samples_hq/note_69.ogg',
        70: 'assets/samples_hq/note_70.ogg',
        71: 'assets/samples_hq/note_71.ogg',
        72: 'assets/samples_hq/note_72.ogg',
        73: 'assets/samples_hq/note_73.ogg',
        74: 'assets/samples_hq/note_74.ogg'
    },

    // Measured fundamental frequencies (Hz) of each recorded reed for accurate per-reed calibration
    MEASURED_FREQS: {
        36: 65.427,  37: 69.385,  38: 73.707,  39: 78.043,  40: 82.706,  41: 87.707,
        42: 92.816,  43: 98.344,  44: 104.169, 45: 110.556, 46: 117.012, 47: 124.087,
        48: 131.217, 49: 138.901, 50: 147.449, 51: 155.906, 52: 165.576, 53: 175.232,
        54: 186.785, 55: 196.760, 56: 208.344, 57: 221.223, 58: 234.050, 59: 248.262,
        60: 262.792, 61: 278.272, 62: 295.089, 63: 312.532, 64: 331.522, 65: 350.508,
        66: 370.664, 67: 393.609, 68: 417.225, 69: 442.567, 70: 468.501, 71: 496.721,
        72: 526.561, 73: 556.995, 74: 590.857
    },

    // Real recorded harmonium drone reeds (Sur stops)
    DRONE_SAMPLES: {
        cs: { url: 'assets/samples_hq/drone_1.ogg', label: 'C# (Kali 1)', freq: 138.9 },
        ds: { url: 'assets/samples_hq/drone_2.ogg', label: 'D# (Kali 2)', freq: 155.9 },
        gs: { url: 'assets/samples_hq/drone_3.ogg', label: 'G# (Kali 4)', freq: 208.3 }
    },

    // Real recorded acoustic Tabla strokes (MIT - oormicreations/naad)
    TABLA_SAMPLES: {
        dha:  'assets/samples_tabla/dha.wav',
        dhin: 'assets/samples_tabla/dhin.wav',
        ge:   'assets/samples_tabla/ge.wav',
        ke:   'assets/samples_tabla/ke.wav',
        na:   'assets/samples_tabla/na.wav',
        ta:   'assets/samples_tabla/ta.wav',
        ti:   'assets/samples_tabla/ti.wav',
        tin:  'assets/samples_tabla/tin.wav',
        tun:  'assets/samples_tabla/tun.wav'
    },

    // Real recorded acoustic Tanpura loop (CC0 - Pa Sa Sa low-Sa tuned to C#3 / MIDI 49)
    TANPURA_LOOP: {
        url: 'assets/samples_tanpura/tanpura_cs3.flac',
        rootMidi: 49
    },

    WESTERN_NOTES: ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'],
    SCALE_NAMES: [
        'C (Safed 1)', 'C# (Kali 1)', 'D (Safed 2)', 'D# (Kali 2)',
        'E (Safed 3)', 'F (Safed 4)', 'F# (Kali 3)', 'G (Safed 5)',
        'G# (Kali 4)', 'A (Safed 6)', 'A# (Kali 5)', 'B (Safed 7)'
    ],

    INDIAN_NOTES: ['Sa', 're', 'Re', 'ga', 'Ga', 'Ma', "Ma'", 'Pa', 'dha', 'Dha', 'ni', 'Ni'],
    INDIAN_NOTES_FULL: [
        'Sa (Shadja)', 'Komal Re', 'Shuddha Re', 'Komal Ga', 'Shuddha Ga', 'Shuddha Ma',
        'Tivra Ma', 'Pa (Pancham)', 'Komal Dha', 'Shuddha Dha', 'Komal Ni', 'Shuddha Ni'
    ],
    DEVANAGARI_NOTES: ['सा', 'रे॒', 'रे', 'ग॒', 'ग', 'म', 'म॑', 'प', 'ध॒', 'ध', 'नि॒', 'नि'],

    // Indian Just Intonation (22-Shruti pure ratios relative to Sa) in cents deviation from 12-TET
    JUST_RATIOS: [
        1 / 1,     // Sa
        16 / 15,   // Komal Re (111.73 cents)
        9 / 8,     // Shuddha Re (203.91 cents)
        6 / 5,     // Komal Ga (315.64 cents)
        5 / 4,     // Shuddha Ga (386.31 cents)
        4 / 3,     // Shuddha Ma (498.04 cents)
        45 / 32,   // Tivra Ma (590.22 cents)
        3 / 2,     // Pa (701.96 cents)
        8 / 5,     // Komal Dha (813.69 cents)
        5 / 3,     // Shuddha Dha (884.36 cents)
        9 / 5,     // Komal Ni (1017.60 cents)
        15 / 8     // Shuddha Ni (1088.27 cents)
    ],

    // Popular Thaats & Ragas for Riyaz & highlighting
    RAGAS: {
        all: {
            name: 'Chromatic (All 12 Swaras)',
            thaat: 'Free Play',
            aroha: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11],
            avroha: [11, 10, 9, 8, 7, 6, 5, 4, 3, 2, 1, 0],
            vadi: 0,
            samvadi: 7,
            time: 'Anytime',
            mood: 'All 12 shuddha, komal & tivra notes active.'
        },
        bilawal: {
            name: 'Bilawal (Shuddha Scale)',
            thaat: 'Bilawal Thaat',
            aroha: [0, 2, 4, 5, 7, 9, 11],
            avroha: [11, 9, 7, 5, 4, 2, 0],
            vadi: 9,
            samvadi: 4,
            time: 'Morning (6–9 AM)',
            mood: 'Bright, serene, foundational Major scale.'
        },
        yaman: {
            name: 'Raag Yaman (Kalyan)',
            thaat: 'Kalyan Thaat',
            aroha: [0, 2, 4, 6, 7, 9, 11],
            avroha: [11, 9, 7, 6, 4, 2, 0],
            vadi: 4,
            samvadi: 11,
            time: 'Evening (6–9 PM)',
            mood: 'Peaceful, devotional, iconic Tivra Ma (Ma\').'
        },
        bhairav: {
            name: 'Raag Bhairav',
            thaat: 'Bhairav Thaat',
            aroha: [0, 1, 4, 5, 7, 8, 11],
            avroha: [11, 8, 7, 5, 4, 1, 0],
            vadi: 8,
            samvadi: 1,
            time: 'Early Morning',
            mood: 'Majestic, meditative, Komal Re & Komal Dha.'
        },
        bhairavi: {
            name: 'Raag Bhairavi',
            thaat: 'Bhairavi Thaat',
            aroha: [0, 1, 3, 5, 7, 8, 10],
            avroha: [10, 8, 7, 5, 3, 1, 0],
            vadi: 5,
            samvadi: 0,
            time: 'Morning / Concert Finale',
            mood: 'Deeply emotional, all Komal swaras (re, ga, dha, ni).'
        },
        kafi: {
            name: 'Raag Kafi',
            thaat: 'Kafi Thaat',
            aroha: [0, 2, 3, 5, 7, 9, 10],
            avroha: [10, 9, 7, 5, 3, 2, 0],
            vadi: 7,
            samvadi: 0,
            time: 'Late Evening',
            mood: 'Folk & devotional richness, Komal Ga & Komal Ni.'
        },
        khamaj: {
            name: 'Raag Khamaj',
            thaat: 'Khamaj Thaat',
            aroha: [0, 2, 4, 5, 7, 9, 11],
            avroha: [10, 9, 7, 5, 4, 2, 0],
            vadi: 4,
            samvadi: 11,
            time: 'Night (9 PM–12 AM)',
            mood: 'Romantic, light-classical Thumri & Bhajan favorite.'
        },
        asavari: {
            name: 'Raag Asavari',
            thaat: 'Asavari Thaat',
            aroha: [0, 2, 5, 7, 8],
            avroha: [10, 8, 7, 5, 3, 2, 0],
            vadi: 8,
            samvadi: 3,
            time: 'Late Morning',
            mood: 'Poignant, soulful, Komal Ga, Dha & Ni.'
        },
        todi: {
            name: 'Raag Miyan ki Todi',
            thaat: 'Todi Thaat',
            aroha: [0, 1, 3, 6, 7, 8, 11],
            avroha: [11, 8, 7, 6, 3, 1, 0],
            vadi: 8,
            samvadi: 3,
            time: 'Late Morning',
            mood: 'Intense pathos; Komal re, ga, dha with Tivra Ma\'.'
        },
        bhupali: {
            name: 'Raag Bhupali',
            thaat: 'Kalyan Thaat',
            aroha: [0, 2, 4, 7, 9],
            avroha: [9, 7, 4, 2, 0],
            vadi: 4,
            samvadi: 9,
            time: 'Evening (6–9 PM)',
            mood: 'Uplifting pentatonic (Sa Re Ga Pa Dha).'
        },
        shivaranjani: {
            name: 'Raag Shivaranjani',
            thaat: 'Kafi Thaat',
            aroha: [0, 2, 3, 7, 9],
            avroha: [9, 7, 3, 2, 0],
            vadi: 7,
            samvadi: 0,
            time: 'Midnight',
            mood: 'Hauntingly melodic pentatonic with Komal Ga.'
        },
        malkauns: {
            name: 'Raag Malkauns',
            thaat: 'Bhairavi Thaat',
            aroha: [0, 3, 5, 8, 10],
            avroha: [10, 8, 5, 3, 0],
            vadi: 5,
            samvadi: 0,
            time: 'Late Night',
            mood: 'Profound, hypnotic pentatonic (no Re, no Pa).'
        },
        darbari: {
            name: 'Raag Darbari Kanada',
            thaat: 'Asavari Thaat',
            aroha: [0, 2, 3, 5, 7, 8, 10],
            avroha: [10, 8, 7, 5, 3, 2, 0],
            vadi: 2,
            samvadi: 7,
            time: 'Midnight',
            mood: 'Regal, grave, deep nocturnal classical raga.'
        }
    },

    // Classical Tabla Taal Presets
    TAALS: {
        teentaal: {
            name: 'Teentaal (16 Beats)',
            beats: 16,
            divisions: [4, 4, 4, 4],
            defaultBpm: 110,
            sam: 0,
            khali: [8],
            tali: [0, 4, 12],
            bols: ['Dha', 'Dhin', 'Dhin', 'Dha', 'Dha', 'Dhin', 'Dhin', 'Dha', 'Dha', 'Tin', 'Tin', 'Ta', 'Ta', 'Dhin', 'Dhin', 'Dha']
        },
        keherwa: {
            name: 'Keherwa (8 Beats)',
            beats: 8,
            divisions: [4, 4],
            defaultBpm: 115,
            sam: 0,
            khali: [4],
            tali: [0],
            bols: ['Dha', 'Ge', 'Na', 'Ti', 'Na', 'Ke', 'Dhin', 'Na']
        },
        dadra: {
            name: 'Dadra (6 Beats)',
            beats: 6,
            divisions: [3, 3],
            defaultBpm: 105,
            sam: 0,
            khali: [3],
            tali: [0],
            bols: ['Dha', 'Dhin', 'Na', 'Dha', 'Tin', 'Na']
        },
        rupak: {
            name: 'Rupak (7 Beats)',
            beats: 7,
            divisions: [3, 2, 2],
            defaultBpm: 95,
            sam: 0,
            khali: [0],
            tali: [3, 5],
            bols: ['Tin', 'Tin', 'Na', 'Dhin', 'Na', 'Dhin', 'Na']
        },
        jhaptal: {
            name: 'Jhaptal (10 Beats)',
            beats: 10,
            divisions: [2, 3, 2, 3],
            defaultBpm: 100,
            sam: 0,
            khali: [5],
            tali: [0, 2, 7],
            bols: ['Dhi', 'Na', 'Dhi', 'Dhi', 'Na', 'Ti', 'Na', 'Dhi', 'Dhi', 'Na']
        },
        ektaal: {
            name: 'Ektaal (12 Beats)',
            beats: 12,
            divisions: [2, 2, 2, 2, 2, 2],
            defaultBpm: 90,
            sam: 0,
            khali: [4, 8],
            tali: [0, 6, 10],
            bols: ['Dhin', 'Dhin', 'Dha', 'Ke', 'Tun', 'Na', 'Ke', 'Ta', 'Dha', 'Ke', 'Dhin', 'Na']
        }
    }
};

function getNoteName(midiNote, saNote = CONFIG.DEFAULT_SA, useDevanagari = false) {
    const octaveNum = Math.floor(midiNote / 12) - 1;
    const westernName = CONFIG.WESTERN_NOTES[((midiNote % 12) + 12) % 12] + octaveNum;
    const westernShort = CONFIG.WESTERN_NOTES[((midiNote % 12) + 12) % 12];

    const diff = midiNote - saNote;
    let interval = diff % 12;
    if (interval < 0) interval += 12;

    const saptakOffset = Math.floor((midiNote - saNote) / 12);
    const baseIndian = useDevanagari ? CONFIG.DEVANAGARI_NOTES[interval] : CONFIG.INDIAN_NOTES[interval];

    let dotPrefix = '';
    let dotSuffix = '';
    if (saptakOffset < 0) {
        dotPrefix = '̣'; // Mandra indicator handled cleanly via helper class or text
    }

    return {
        western: westernName,
        westernShort,
        indian: baseIndian,
        indianPlain: CONFIG.INDIAN_NOTES[interval],
        indianDevanagari: CONFIG.DEVANAGARI_NOTES[interval],
        indianFull: CONFIG.INDIAN_NOTES_FULL[interval],
        interval,
        saptak: saptakOffset // -1 = Mandra, 0 = Madhya, +1 = Taar
    };
}
