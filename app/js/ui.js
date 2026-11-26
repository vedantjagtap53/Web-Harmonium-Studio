// ui.js - Harmonium Studio UI, Keyboard Renderer, Raga/Taal Displays & Visualizer

class UI {
    constructor() {
        this.keyboardEl = document.getElementById('keyboard');
        this.indianNoteEl = document.getElementById('current-indian-note');
        this.westernNoteEl = document.getElementById('current-western-note');
        this.freqReadoutEl = document.getElementById('current-freq-readout');
        this.chordReadoutEl = document.getElementById('chord-readout');
        this.statusMsgEl = document.getElementById('status-message');
        this.loadingBarWrap = document.getElementById('loading-bar-wrap');
        this.loadingBarFill = document.getElementById('loading-bar-fill');
        this.calibrationPillEl = document.getElementById('calibration-pill');

        this.saSelect = document.getElementById('sa-select');
        this.scaleModeSelect = document.getElementById('scale-mode-select');
        this.octaveSelect = document.getElementById('octave-select');
        this.notationSelect = document.getElementById('notation-select');
        this.themeSelect = document.getElementById('theme-select');
        this.ragaSelect = document.getElementById('raga-select');
        this.taalSelect = document.getElementById('taal-select');
        this.matraGridEl = document.getElementById('matra-grid');

        this.bellowsPleatsEl = document.getElementById('bellows-pleats');
        this.bellowsFillEl = document.getElementById('bellows-pressure-fill');

        this.keyElements = {}; // midiNote -> { el, indianLabel, westernLabel, qwertyLabel }
        this.activeKeys = new Set();
        this.currentSa = CONFIG.DEFAULT_SA;
        this.notationMode = 'sargam'; // 'sargam' | 'devanagari' | 'western'
        this.scaleMode = 'labels';    // 'labels' | 'transpose'
        this.currentRagaKey = 'all';

        this._vizRunning = false;
    }

    init() {
        this.currentSa = parseInt(this.saSelect.value, 10);
        this.populateRagas();
        this.populateTaals();
        this.renderKeyboard();
        this.updateRagaDisplay();
        this.renderMatraGrid();
        this.updateCalibrationPill();
    }

    setStatus(msg, progress = null) {
        if (this.statusMsgEl) this.statusMsgEl.textContent = msg;
        if (progress !== null && this.loadingBarFill && this.loadingBarWrap) {
            this.loadingBarFill.style.width = `${Math.round(progress * 100)}%`;
            if (progress >= 1) {
                setTimeout(() => this.loadingBarWrap.classList.add('hidden'), 400);
            }
        }
    }

    updateCalibrationPill() {
        if (!this.calibrationPillEl) return;
        const a4Map = {
            a440: '440Hz',
            a442: '442Hz',
            a432: '432Hz',
            original: 'Natural'
        };
        const bankLabel = audio.soundBank === 'single_indian'
            ? 'Classic'
            : (audio.soundBank === 'studio_39' ? 'Acoustic' : 'Signature');
        const temp = audio.temperament === 'just' ? '22-Shruti' : '12-TET';
        const fine = audio.fineTuneCents !== 0 ? ` ${audio.fineTuneCents > 0 ? '+' : ''}${audio.fineTuneCents}¢` : '';
        const saShort = CONFIG.WESTERN_NOTES[this.currentSa % 12];
        const trans = audio.transposeSemitones !== 0 ? ` • E=${saShort}` : ` • Sa=${saShort}`;
        this.calibrationPillEl.textContent = `${bankLabel} • ${a4Map[audio.calibrationMode]} • ${temp}${fine}${trans}`;
    }

    renderKeyboard() {
        this.keyboardEl.innerHTML = '';
        this.keyElements = {};

        const octaveOffset = parseInt(this.octaveSelect ? this.octaveSelect.value : 0, 10);
        const baseOctave = 48 + octaveOffset;
        let whiteCount = 0;

        for (let i = CONFIG.MIN_NOTE; i <= CONFIG.MAX_NOTE; i++) {
            const isBlack = [1, 3, 6, 8, 10].includes(i % 12);
            const keyEl = document.createElement('div');
            keyEl.className = `key ${isBlack ? 'black' : 'white'}`;
            keyEl.dataset.note = i;

            const ragaDot = document.createElement('span');
            ragaDot.className = 'raga-dot';
            keyEl.appendChild(ragaDot);

            const labelContainer = document.createElement('div');
            labelContainer.className = 'key-label';

            const indianLabel = document.createElement('span');
            indianLabel.className = 'indian';

            const westernLabel = document.createElement('span');
            westernLabel.className = 'western-sub';

            const qwertyLabel = document.createElement('span');
            qwertyLabel.className = 'qwerty';
            const qKey = getKeyLabelForOffset(i - baseOctave);
            if (qKey) qwertyLabel.textContent = qKey;

            labelContainer.appendChild(indianLabel);
            labelContainer.appendChild(westernLabel);
            if (qKey) labelContainer.appendChild(qwertyLabel);
            keyEl.appendChild(labelContainer);

            if (isBlack) {
                // Exact alignment matching .keyboard padding (6px) and zero-margin white keys
                keyEl.style.left = `calc(6px + ${whiteCount} * var(--white-key-width) - (var(--black-key-width) / 2))`;
            } else {
                whiteCount++;
            }

            this.keyboardEl.appendChild(keyEl);
            this.keyElements[i] = { el: keyEl, indianLabel, westernLabel };
        }

        this.updateLabels();
    }

    _getEffectiveSaForDisplay() {
        // In Mechanical Transpose mode, C3 (48) slot IS Sa on the keyboard
        return this.scaleMode === 'transpose' ? 48 : this.currentSa;
    }

    updateLabels() {
        const displaySa = this._getEffectiveSaForDisplay();
        const raga = CONFIG.RAGAS[this.currentRagaKey] || CONFIG.RAGAS.all;
        const allowed = new Set([...raga.aroha, ...raga.avroha]);
        const isChromatic = this.currentRagaKey === 'all';

        for (let i = CONFIG.MIN_NOTE; i <= CONFIG.MAX_NOTE; i++) {
            const ref = this.keyElements[i];
            if (!ref) continue;

            const soundingMidi = i + (this.scaleMode === 'transpose' ? audio.transposeSemitones : 0);
            const names = getNoteName(i, displaySa, this.notationMode === 'devanagari');
            const soundingNames = getNoteName(soundingMidi, this.currentSa, false);

            ref.el.classList.remove('is-sa', 'in-raga', 'is-vadi', 'raga-dimmed');
            ref.indianLabel.classList.remove('saptak-mandra', 'saptak-taar');

            if (this.notationMode === 'western') {
                ref.indianLabel.textContent = soundingNames.western;
                ref.westernLabel.textContent = names.indianPlain;
            } else {
                ref.indianLabel.textContent = names.indian;
                ref.westernLabel.textContent = soundingNames.western;
                if (names.saptak < 0) ref.indianLabel.classList.add('saptak-mandra');
                if (names.saptak > 0) ref.indianLabel.classList.add('saptak-taar');
            }

            if (names.interval === 0) {
                ref.el.classList.add('is-sa');
            }

            if (!isChromatic) {
                if (allowed.has(names.interval)) {
                    ref.el.classList.add('in-raga');
                    if (names.interval === raga.vadi || names.interval === raga.samvadi) {
                        ref.el.classList.add('is-vadi');
                    }
                } else {
                    ref.el.classList.add('raga-dimmed');
                }
            }
        }
    }

    activateKey(midiNote) {
        const ref = this.keyElements[midiNote];
        if (!ref) return;
        this.activeKeys.add(midiNote);
        ref.el.classList.add('active');
        this.updateDisplayReadout();
    }

    deactivateKey(midiNote) {
        const ref = this.keyElements[midiNote];
        if (ref) ref.el.classList.remove('active');
        this.activeKeys.delete(midiNote);
        this.updateDisplayReadout();
    }

    clearAllKeys() {
        for (const note of Array.from(this.activeKeys)) {
            this.deactivateKey(note);
        }
    }

    updateDisplayReadout() {
        if (this.activeKeys.size === 0) {
            this.indianNoteEl.textContent = '-';
            this.westernNoteEl.textContent = 'Ready';
            this.freqReadoutEl.textContent = '--- Hz';
            this.chordReadoutEl.textContent = 'Press keys, click, or drag across keyboard';
            return;
        }

        const sorted = Array.from(this.activeKeys).sort((a, b) => a - b);
        const primary = sorted[sorted.length - 1];
        const displaySa = this._getEffectiveSaForDisplay();
        const soundingMidi = primary + (this.scaleMode === 'transpose' ? audio.transposeSemitones : 0);

        const names = getNoteName(primary, displaySa, this.notationMode === 'devanagari');
        const soundingNames = getNoteName(soundingMidi, this.currentSa, false);
        const hz = audio._getTargetFrequency(soundingMidi);

        this.indianNoteEl.textContent = this.notationMode === 'western' ? soundingNames.western : names.indian;
        this.westernNoteEl.textContent = `${soundingNames.western} (${names.indianFull})`;
        this.freqReadoutEl.textContent = `${hz.toFixed(1)} Hz`;

        if (sorted.length === 1) {
            this.chordReadoutEl.textContent = `Active: ${names.indianPlain} • ${soundingNames.western}`;
        } else {
            const labelList = sorted.map(n => getNoteName(n, displaySa, false).indianPlain);
            const soundingList = sorted.map(n => n + (this.scaleMode === 'transpose' ? audio.transposeSemitones : 0));
            const chordName = this._detectChordName(soundingList);
            this.chordReadoutEl.textContent = chordName
                ? `${chordName} (${labelList.join(' - ')})`
                : `Notes: ${labelList.join(' - ')}`;
        }
    }

    _detectChordName(sortedMidi) {
        if (sortedMidi.length < 2) return '';
        const pcs = Array.from(new Set(sortedMidi.map(n => n % 12)));
        if (pcs.length === 2) {
            const iv = (pcs[1] - pcs[0] + 12) % 12;
            if (iv === 7 || iv === 5) return `${CONFIG.WESTERN_NOTES[pcs[0]]} Open Fifth (Sa–Pa)`;
            return '';
        }
        for (const root of pcs) {
            const rel = pcs.map(p => (p - root + 12) % 12).sort((a, b) => a - b);
            const key = rel.join(',');
            const rootName = CONFIG.WESTERN_NOTES[root];
            if (key === '0,4,7') return `${rootName} Major`;
            if (key === '0,3,7') return `${rootName} Minor`;
            if (key === '0,5,7') return `${rootName} Sus4`;
            if (key === '0,2,7') return `${rootName} Sus2`;
            if (key === '0,4,7,11') return `${rootName} Maj7`;
            if (key === '0,3,7,10') return `${rootName} Min7`;
            if (key === '0,4,7,10') return `${rootName} Dom7`;
        }
        return '';
    }

    updateBellows(pressure, activeCount) {
        if (this.bellowsFillEl) {
            this.bellowsFillEl.style.width = `${Math.round(pressure * 100)}%`;
        }
        if (this.bellowsPleatsEl) {
            const scaleX = 0.86 + pressure * 0.14;
            this.bellowsPleatsEl.style.transform = `scaleX(${scaleX.toFixed(3)})`;
            this.bellowsPleatsEl.style.opacity = activeCount > 0 ? '1' : '0.88';
        }
    }

    populateRagas() {
        if (!this.ragaSelect) return;
        this.ragaSelect.innerHTML = '';
        for (const [key, raga] of Object.entries(CONFIG.RAGAS)) {
            const opt = document.createElement('option');
            opt.value = key;
            opt.textContent = `${raga.name} (${raga.thaat})`;
            this.ragaSelect.appendChild(opt);
        }
    }

    updateRagaDisplay() {
        const raga = CONFIG.RAGAS[this.currentRagaKey] || CONFIG.RAGAS.all;
        document.getElementById('raga-thaat').textContent = raga.thaat;
        document.getElementById('raga-time').textContent = raga.time;
        document.getElementById('raga-vadi').textContent = `Vadi: ${CONFIG.INDIAN_NOTES[raga.vadi]} • Samvadi: ${CONFIG.INDIAN_NOTES[raga.samvadi]}`;
        document.getElementById('raga-mood').textContent = raga.mood;

        const fmtSeq = (arr) => arr.map(iv => CONFIG.INDIAN_NOTES[iv]).join(' ');
        document.getElementById('raga-aroha-text').textContent = `${fmtSeq(raga.aroha)} Sȧ`;
        document.getElementById('raga-avroha-text').textContent = `Sȧ ${fmtSeq(raga.avroha)}`;
    }

    populateTaals() {
        if (!this.taalSelect) return;
        this.taalSelect.innerHTML = '';
        for (const [key, taal] of Object.entries(CONFIG.TAALS)) {
            const opt = document.createElement('option');
            opt.value = key;
            opt.textContent = taal.name;
            this.taalSelect.appendChild(opt);
        }
    }

    renderMatraGrid() {
        if (!this.matraGridEl) return;
        const taal = CONFIG.TAALS[tabla.taalKey];
        this.matraGridEl.innerHTML = '';
        this.matraGridEl.style.gridTemplateColumns = `repeat(${taal.beats <= 8 ? taal.beats : 8}, 1fr)`;

        taal.bols.forEach((bol, idx) => {
            const cell = document.createElement('div');
            cell.className = 'matra-cell';
            if (idx === taal.sam) cell.classList.add('sam');
            if (taal.khali.includes(idx)) cell.classList.add('khali');
            cell.dataset.beat = idx;

            const marker = idx === taal.sam ? 'X' : (taal.khali.includes(idx) ? '0' : (idx + 1));
            cell.innerHTML = `<span class="num">${marker}</span><span class="bol">${bol}</span>`;
            this.matraGridEl.appendChild(cell);
        });
    }

    highlightBeat(beatIdx) {
        if (!this.matraGridEl) return;
        const cells = this.matraGridEl.querySelectorAll('.matra-cell');
        cells.forEach((c, idx) => {
            c.classList.toggle('active', idx === beatIdx);
        });
    }

    startVisualizer() {
        if (this._vizRunning) return;
        const canvas = document.getElementById('spectrum-canvas');
        if (!canvas || !audio.analyser) return;

        this._vizRunning = true;
        const ctx2d = canvas.getContext('2d');
        const freqData = new Uint8Array(audio.analyser.frequencyBinCount);
        const timeData = new Uint8Array(audio.analyser.fftSize);

        const draw = () => {
            requestAnimationFrame(draw);
            if (!audio.analyser) return;

            audio.analyser.getByteFrequencyData(freqData);
            audio.analyser.getByteTimeDomainData(timeData);

            const w = canvas.width;
            const h = canvas.height;
            ctx2d.clearRect(0, 0, w, h);

            // Harmonic bars (focus on 0 - 3.5kHz harmonium core range)
            const barCount = 48;
            const barW = w / barCount;
            for (let i = 0; i < barCount; i++) {
                const bin = Math.floor(i * 2.2) + 1;
                const val = freqData[bin] / 255.0;
                const barH = val * (h - 6);
                const grad = ctx2d.createLinearGradient(0, h - barH, 0, h);
                grad.addColorStop(0, '#f2cf7c');
                grad.addColorStop(1, '#8c6925');
                ctx2d.fillStyle = grad;
                ctx2d.fillRect(i * barW + 1, h - barH, barW - 2, barH);
            }

            // Crisp live oscilloscope trace overlay
            ctx2d.beginPath();
            ctx2d.strokeStyle = 'rgba(224, 79, 61, 0.75)';
            ctx2d.lineWidth = 1.5;
            const sliceW = w / timeData.length;
            for (let i = 0; i < timeData.length; i += 2) {
                const v = (timeData[i] - 128) / 128.0;
                const y = h * 0.5 + v * (h * 0.42);
                const x = i * sliceW;
                if (i === 0) ctx2d.moveTo(x, y);
                else ctx2d.lineTo(x, y);
            }
            ctx2d.stroke();
        };

        draw();
    }
}

const ui = new UI();
