// keyboard-mapping.js

const KEYBOARD_MAP = {
    // Extended Lower Mandra keys (C2 to E2)
    'z': -12, 'x': -11, 'c': -10, 'v': -9, 'b': -8,

    // web-harmonium.com exact core mapping (C3 = e = 0)
    's': -7, 'a': -6, '`': -5, '1': -4, 'q': -3, '2': -2, 'w': -1,
    'e': 0,  '4': 1,  'r': 2,  '5': 3,  't': 4,  'y': 5,  '7': 6,  'u': 7,
    '8': 8,  'i': 9,  '9': 10, 'o': 11, 'p': 12, '-': 13, '[': 14,
    '=': 15, ']': 16, '\\': 17, '\'': 18, ';': 19,

    // Extended Upper Taar keys (G#4 to D5)
    'n': 20, 'm': 21, ',': 22, '.': 23, '/': 24, 'l': 25, 'k': 26
};

// Alternate shifted symbol lookup (e.g. if Shift was held or layout sends ~ ! @ etc.)
const SHIFTED_KEY_EQUIV = {
    '~': '`', '!': '1', '@': '2', '$': '4', '%': '5', '&': '7', '*': '8', '(': '9',
    '_': '-', '{': '[', '+': '=', '}': ']', '|': '\\', '"': '\'', ':': ';',
    '<': ',', '>': '.', '?': '/'
};

function normalizeKeyInput(key) {
    if (!key) return '';
    const k = key.toLowerCase();
    return SHIFTED_KEY_EQUIV[k] || k;
}

function getMidiFromKey(key, baseOctave = 48) {
    const k = normalizeKeyInput(key);
    if (KEYBOARD_MAP[k] !== undefined) {
        return baseOctave + KEYBOARD_MAP[k];
    }
    return null;
}

function getKeyLabelForOffset(offset) {
    for (const [k, val] of Object.entries(KEYBOARD_MAP)) {
        if (val === offset) {
            return k.length === 1 && /[a-z]/.test(k) ? k.toUpperCase() : k;
        }
    }
    return '';
}
