// main.js - Studio Event Controller, Glissando, Calibration, Bellows, Raga Demo & Web MIDI

document.addEventListener('DOMContentLoaded', async () => {
    ui.init();

    // Initialize Audio Engine & preload 39 notes + 3 drones
    ui.setStatus('Initializing Harmonium Engine...', 0);
    await audio.init();
    ui.startVisualizer();

    audio.onBellowsUpdate = (pressure, activeCount) => {
        ui.updateBellows(pressure, activeCount);
    };

    tabla.onBeat = (beatIdx) => {
        ui.highlightBeat(beatIdx);
    };

    ui.setStatus('Loading Audio...', 0.05);
    audio.onProgress = (pct) => {
        ui.setStatus(`Loading ${Math.round(pct * 100)}%`, pct);
    };
    await Promise.all([audio.loadSamples(), tabla.loadSamples()]);
    ui.setStatus('Engine Ready', 1);

    const ensureAudio = async () => {
        if (audio.ctx && audio.ctx.state === 'suspended') {
            await audio.ctx.resume();
        }
    };

    const handleNoteOn = async (note, velocity = 1.0) => {
        if (note < CONFIG.MIN_NOTE || note > CONFIG.MAX_NOTE) return;
        await ensureAudio();
        audio.playNote(note, velocity);
        ui.activateKey(note);
        recorder.recordNoteOn(note);
    };

    const handleNoteOff = (note) => {
        audio.stopNote(note);
        ui.deactivateKey(note);
        recorder.recordNoteOff(note);
    };

    // --- Header Controls (Sa, Scale Changer, Octave, Notation, Wood Theme) ---
    ui.saSelect.addEventListener('change', (e) => {
        ui.currentSa = parseInt(e.target.value, 10);
        audio.saMidi = ui.currentSa;
        if (ui.scaleMode === 'transpose') {
            audio.transposeSemitones = ui.currentSa - 48;
        }
        ui.updateLabels();
        ui.updateDisplayReadout();
        ui.updateCalibrationPill();
        audio.recalibrateActiveNotes();
    });

    ui.scaleModeSelect.addEventListener('change', (e) => {
        ui.scaleMode = e.target.value;
        audio.transposeSemitones = ui.scaleMode === 'transpose' ? (ui.currentSa - 48) : 0;
        ui.updateLabels();
        ui.updateDisplayReadout();
        ui.updateCalibrationPill();
        audio.recalibrateActiveNotes();
    });

    ui.octaveSelect.addEventListener('change', () => {
        ui.renderKeyboard();
    });

    ui.notationSelect.addEventListener('change', (e) => {
        ui.notationMode = e.target.value;
        ui.updateLabels();
        ui.updateDisplayReadout();
    });

    ui.themeSelect.addEventListener('change', (e) => {
        document.documentElement.setAttribute('data-theme', e.target.value);
    });

    // --- Calibration, Sound Bank & Tone EQ Modal ---
    const calModal = document.getElementById('calibration-modal');
    const calBankSelect = document.getElementById('cal-bank-select');
    const calA4Select = document.getElementById('cal-a4-select');
    const calTempSelect = document.getElementById('cal-temperament-select');
    const calFineSlider = document.getElementById('cal-finetune');
    const calFineVal = document.getElementById('cal-finetune-val');
    const calAttackSlider = document.getElementById('cal-attack');
    const calAttackVal = document.getElementById('cal-attack-val');
    const calReleaseSlider = document.getElementById('cal-release');
    const calReleaseVal = document.getElementById('cal-release-val');
    const calEqLowSlider = document.getElementById('cal-eq-low');
    const calEqLowVal = document.getElementById('cal-eq-low-val');
    const calEqMidSlider = document.getElementById('cal-eq-mid');
    const calEqMidVal = document.getElementById('cal-eq-mid-val');
    const calEqHighSlider = document.getElementById('cal-eq-high');
    const calEqHighVal = document.getElementById('cal-eq-high-val');

    document.getElementById('btn-open-calibration').addEventListener('click', () => {
        calModal.classList.remove('hidden');
    });
    document.getElementById('btn-close-calibration').addEventListener('click', () => {
        calModal.classList.add('hidden');
    });
    calModal.addEventListener('click', (e) => {
        if (e.target === calModal) calModal.classList.add('hidden');
    });

    calBankSelect.addEventListener('change', async (e) => {
        const bankId = e.target.value;
        ui.loadingBarWrap.classList.remove('hidden');
        await audio.setSoundBank(bankId, (msg, pct) => ui.setStatus(msg, pct));
        const readyNames = {
            multi_indian: 'Signature Ready',
            single_indian: 'Classic Ready',
            studio_39: 'Acoustic Ready'
        };
        ui.setStatus(readyNames[bankId] || 'Engine Ready', 1);
        ui.updateCalibrationPill();
    });

    calA4Select.addEventListener('change', (e) => {
        audio.calibrationMode = e.target.value;
        ui.updateCalibrationPill();
        ui.updateDisplayReadout();
        audio.recalibrateActiveNotes();
    });

    calTempSelect.addEventListener('change', (e) => {
        audio.temperament = e.target.value;
        ui.updateCalibrationPill();
        ui.updateDisplayReadout();
        audio.recalibrateActiveNotes();
    });

    calFineSlider.addEventListener('input', (e) => {
        audio.fineTuneCents = parseInt(e.target.value, 10);
        calFineVal.textContent = `${audio.fineTuneCents > 0 ? '+' : ''}${audio.fineTuneCents} cents`;
        ui.updateCalibrationPill();
        ui.updateDisplayReadout();
        audio.recalibrateActiveNotes();
    });

    document.getElementById('btn-reset-finetune').addEventListener('click', () => {
        calFineSlider.value = 0;
        audio.fineTuneCents = 0;
        calFineVal.textContent = '0 cents';
        ui.updateCalibrationPill();
        ui.updateDisplayReadout();
        audio.recalibrateActiveNotes();
    });

    calAttackSlider.addEventListener('input', (e) => {
        audio.attackMs = parseInt(e.target.value, 10);
        calAttackVal.textContent = `${audio.attackMs} ms`;
    });

    calReleaseSlider.addEventListener('input', (e) => {
        audio.releaseMs = parseInt(e.target.value, 10);
        calReleaseVal.textContent = `${audio.releaseMs} ms`;
    });

    const formatDb = (v) => `${v > 0 ? '+' : ''}${v} dB`;
    calEqLowSlider.addEventListener('input', (e) => {
        const v = parseFloat(e.target.value);
        audio.setEq('low', v);
        calEqLowVal.textContent = formatDb(v);
    });
    calEqMidSlider.addEventListener('input', (e) => {
        const v = parseFloat(e.target.value);
        audio.setEq('mid', v);
        calEqMidVal.textContent = formatDb(v);
    });
    calEqHighSlider.addEventListener('input', (e) => {
        const v = parseFloat(e.target.value);
        audio.setEq('high', v);
        calEqHighVal.textContent = formatDb(v);
    });

    document.getElementById('btn-reset-tone').addEventListener('click', () => {
        audio.attackMs = 2;
        audio.releaseMs = 40;
        calAttackSlider.value = 2;
        calReleaseSlider.value = 40;
        calAttackVal.textContent = '2 ms';
        calReleaseVal.textContent = '40 ms';

        audio.setEq('low', 1.0);
        audio.setEq('mid', 2.0);
        audio.setEq('high', 0.0);
        calEqLowSlider.value = 1;
        calEqMidSlider.value = 2;
        calEqHighSlider.value = 0;
        calEqLowVal.textContent = '+1 dB';
        calEqMidVal.textContent = '+2 dB';
        calEqHighVal.textContent = '0 dB';
    });

    // --- Brass Reed Stops & Sur Drone Knobs ---
    document.querySelectorAll('.brass-knob[data-stop]').forEach(btn => {
        btn.addEventListener('click', async () => {
            await ensureAudio();
            const stopKey = btn.dataset.stop;
            audio.stops[stopKey] = !audio.stops[stopKey];
            btn.classList.toggle('active', audio.stops[stopKey]);
            btn.setAttribute('aria-pressed', String(audio.stops[stopKey]));
        });
    });

    document.querySelectorAll('.drone-knob[data-drone]').forEach(btn => {
        btn.addEventListener('click', async () => {
            await ensureAudio();
            const droneKey = btn.dataset.drone;
            const active = audio.toggleHarmoniumDrone(droneKey);
            btn.classList.toggle('active', active);
            btn.setAttribute('aria-pressed', String(active));
        });
    });

    // --- Interactive Bellows Controls ---
    const btnBellowsAuto = document.getElementById('btn-bellows-auto');
    const btnBellowsManual = document.getElementById('btn-bellows-manual');
    const bellowsVisual = document.getElementById('bellows-visual');

    btnBellowsAuto.addEventListener('click', () => {
        audio.bellowsMode = 'auto';
        btnBellowsAuto.classList.add('active');
        btnBellowsAuto.setAttribute('aria-pressed', 'true');
        btnBellowsManual.classList.remove('active');
        btnBellowsManual.setAttribute('aria-pressed', 'false');
    });

    btnBellowsManual.addEventListener('click', () => {
        audio.bellowsMode = 'manual';
        audio.bellowsPressure = 0.75;
        btnBellowsManual.classList.add('active');
        btnBellowsManual.setAttribute('aria-pressed', 'true');
        btnBellowsAuto.classList.remove('active');
        btnBellowsAuto.setAttribute('aria-pressed', 'false');
    });

    let pumpingPointer = false;
    bellowsVisual.addEventListener('mousedown', async () => {
        await ensureAudio();
        pumpingPointer = true;
        audio.isPumping = true;
        audio.pumpBellowsImpulse(0.22);
    });
    bellowsVisual.addEventListener('mousemove', () => {
        if (pumpingPointer) audio.pumpBellowsImpulse(0.06);
    });
    document.addEventListener('mouseup', () => {
        if (pumpingPointer) {
            pumpingPointer = false;
            audio.isPumping = false;
        }
    });

    // --- Mouse & Touch Glissando on Keyboard ---
    let mouseDragging = false;
    let currentMouseNote = null;

    ui.keyboardEl.addEventListener('mousedown', (e) => {
        const keyEl = e.target.closest('.key');
        if (!keyEl) return;
        mouseDragging = true;
        const note = parseInt(keyEl.dataset.note, 10);
        currentMouseNote = note;
        handleNoteOn(note);
    });

    ui.keyboardEl.addEventListener('mouseover', (e) => {
        if (!mouseDragging) return;
        const keyEl = e.target.closest('.key');
        if (!keyEl) return;
        const note = parseInt(keyEl.dataset.note, 10);
        if (note !== currentMouseNote) {
            if (currentMouseNote !== null) handleNoteOff(currentMouseNote);
            currentMouseNote = note;
            handleNoteOn(note);
        }
    });

    document.addEventListener('mouseup', () => {
        if (mouseDragging) {
            mouseDragging = false;
            if (currentMouseNote !== null) {
                handleNoteOff(currentMouseNote);
                currentMouseNote = null;
            }
        }
    });

    const activeTouches = new Map(); // touchId -> midiNote
    const syncTouch = (touch) => {
        const target = document.elementFromPoint(touch.clientX, touch.clientY);
        const keyEl = target ? target.closest('.key') : null;
        const nextNote = keyEl ? parseInt(keyEl.dataset.note, 10) : null;
        const prevNote = activeTouches.get(touch.identifier);

        if (nextNote !== prevNote) {
            if (prevNote !== undefined && prevNote !== null) handleNoteOff(prevNote);
            if (nextNote !== null) {
                activeTouches.set(touch.identifier, nextNote);
                handleNoteOn(nextNote);
            } else {
                activeTouches.delete(touch.identifier);
            }
        }
    };

    ui.keyboardEl.addEventListener('touchstart', (e) => {
        e.preventDefault();
        for (const t of e.changedTouches) syncTouch(t);
    }, { passive: false });

    ui.keyboardEl.addEventListener('touchmove', (e) => {
        e.preventDefault();
        for (const t of e.changedTouches) syncTouch(t);
    }, { passive: false });

    const endTouches = (e) => {
        e.preventDefault();
        for (const t of e.changedTouches) {
            const prevNote = activeTouches.get(t.identifier);
            if (prevNote !== undefined && prevNote !== null) handleNoteOff(prevNote);
            activeTouches.delete(t.identifier);
        }
    };
    ui.keyboardEl.addEventListener('touchend', endTouches, { passive: false });
    ui.keyboardEl.addEventListener('touchcancel', endTouches, { passive: false });

    // --- Computer Keyboard Mapping (Stuck-Note Proof via Map) ---
    const activeKeyMap = new Map(); // normalizedKey -> midiNote

    document.addEventListener('keydown', (e) => {
        if (e.repeat) return;
        const tag = e.target.tagName;
        if (tag === 'SELECT' || tag === 'INPUT' || tag === 'TEXTAREA') return;

        if (e.code === 'Space') {
            e.preventDefault();
            ensureAudio();
            audio.isPumping = true;
            audio.pumpBellowsImpulse(0.2);
            return;
        }

        const normKey = normalizeKeyInput(e.key);
        if (activeKeyMap.has(normKey)) return;

        const octaveOffset = parseInt(ui.octaveSelect.value, 10);
        const note = getMidiFromKey(normKey, 48 + octaveOffset);
        if (note !== null && note >= CONFIG.MIN_NOTE && note <= CONFIG.MAX_NOTE) {
            if (normKey === '\'' || normKey === '/') e.preventDefault();
            activeKeyMap.set(normKey, note);
            handleNoteOn(note);
        }
    });

    document.addEventListener('keyup', (e) => {
        if (e.code === 'Space') {
            audio.isPumping = false;
            return;
        }
        const normKey = normalizeKeyInput(e.key);
        if (activeKeyMap.has(normKey)) {
            const note = activeKeyMap.get(normKey);
            activeKeyMap.delete(normKey);
            handleNoteOff(note);
        }
    });

    window.addEventListener('blur', () => {
        for (const note of activeKeyMap.values()) {
            handleNoteOff(note);
        }
        activeKeyMap.clear();
        audio.isPumping = false;
    });

    // --- Raga & Riyaz Explorer + Auto Aroha-Avroha Player ---
    let ragaPlayingTimer = null;
    const btnPlayRaga = document.getElementById('btn-play-raga');

    const stopRagaDemo = () => {
        if (ragaPlayingTimer) {
            clearTimeout(ragaPlayingTimer);
            ragaPlayingTimer = null;
        }
        btnPlayRaga.textContent = '▶ Play Aroha–Avroha';
    };

    ui.ragaSelect.addEventListener('change', (e) => {
        ui.currentRagaKey = e.target.value;
        ui.updateRagaDisplay();
        ui.updateLabels();
    });

    btnPlayRaga.addEventListener('click', async () => {
        if (ragaPlayingTimer) {
            stopRagaDemo();
            audio.stopAll();
            ui.clearAllKeys();
            return;
        }

        await ensureAudio();
        const raga = CONFIG.RAGAS[ui.currentRagaKey] || CONFIG.RAGAS.all;
        const displaySa = ui.scaleMode === 'transpose' ? 48 : ui.currentSa;
        const seq = [
            ...raga.aroha.map(iv => displaySa + iv),
            displaySa + 12,
            displaySa + 12,
            ...raga.avroha.map(iv => displaySa + iv)
        ];

        btnPlayRaga.textContent = '■ Stop Demo';
        let idx = 0;

        const stepNext = () => {
            if (idx > 0) handleNoteOff(seq[idx - 1]);
            if (idx >= seq.length) {
                ragaPlayingTimer = null;
                btnPlayRaga.textContent = '▶ Play Aroha–Avroha';
                return;
            }
            handleNoteOn(seq[idx], 0.92);
            idx++;
            ragaPlayingTimer = setTimeout(stepNext, 380);
        };
        stepNext();
    });

    // Quick Chord Pads
    document.querySelectorAll('.pad-btn[data-intervals]').forEach(pad => {
        let heldNotes = [];
        const startPad = async (e) => {
            e.preventDefault();
            await ensureAudio();
            const intervals = pad.dataset.intervals.split(',').map(Number);
            const displaySa = ui.scaleMode === 'transpose' ? 48 : ui.currentSa;
            heldNotes = intervals.map(iv => displaySa + iv).filter(n => n >= CONFIG.MIN_NOTE && n <= CONFIG.MAX_NOTE);
            pad.classList.add('active');
            heldNotes.forEach(n => handleNoteOn(n, 0.85));
        };
        const stopPad = () => {
            if (heldNotes.length === 0) return;
            pad.classList.remove('active');
            heldNotes.forEach(n => handleNoteOff(n));
            heldNotes = [];
        };
        pad.addEventListener('mousedown', startPad);
        pad.addEventListener('mouseup', stopPad);
        pad.addEventListener('mouseleave', stopPad);
        pad.addEventListener('touchstart', startPad, { passive: false });
        pad.addEventListener('touchend', stopPad, { passive: false });
    });

    // --- Tanpura & Tabla Controls ---
    const btnTanpura = document.getElementById('btn-tanpura');
    const tanpuraSecond = document.getElementById('tanpura-second');

    btnTanpura.addEventListener('click', async () => {
        await ensureAudio();
        const nextState = !audio.tanpuraActive;
        audio.setTanpura(nextState, tanpuraSecond.value);
        btnTanpura.textContent = nextState ? 'Tanpura: ON' : 'Tanpura: OFF';
        btnTanpura.classList.toggle('active-toggle', nextState);
        btnTanpura.setAttribute('aria-pressed', String(nextState));
    });

    tanpuraSecond.addEventListener('change', (e) => {
        if (audio.tanpuraActive) {
            audio.setTanpura(true, e.target.value);
        } else {
            audio.tanpuraSecond = Number(e.target.value);
        }
    });

    const bpmSlider = document.getElementById('bpm-slider');
    const bpmVal = document.getElementById('bpm-val');
    const btnTablaToggle = document.getElementById('btn-tabla-toggle');

    ui.taalSelect.addEventListener('change', (e) => {
        const key = e.target.value;
        tabla.setTaal(key);
        const defBpm = CONFIG.TAALS[key].defaultBpm;
        bpmSlider.value = defBpm;
        bpmVal.textContent = defBpm;
        tabla.setBpm(defBpm);
        ui.renderMatraGrid();
    });

    bpmSlider.addEventListener('input', (e) => {
        bpmVal.textContent = e.target.value;
        tabla.setBpm(e.target.value);
    });

    btnTablaToggle.addEventListener('click', async () => {
        await ensureAudio();
        if (tabla.isPlaying) {
            tabla.stop();
            btnTablaToggle.textContent = '▶ Start Tabla';
            btnTablaToggle.classList.remove('danger');
            btnTablaToggle.classList.add('primary');
        } else {
            tabla.start();
            btnTablaToggle.textContent = '■ Stop Tabla';
            btnTablaToggle.classList.remove('primary');
            btnTablaToggle.classList.add('danger');
        }
    });

    // --- Studio Mix Sliders ---
    const bindSlider = (id, valId, cb) => {
        const el = document.getElementById(id);
        const out = document.getElementById(valId);
        el.addEventListener('input', (e) => {
            const v = parseInt(e.target.value, 10);
            out.textContent = `${v}%`;
            cb(v / 100);
        });
    };

    bindSlider('vol-master', 'vol-master-val', (v) => audio.setMasterVolume(v));
    bindSlider('vol-reverb', 'vol-reverb-val', (v) => audio.setReverb(v));
    bindSlider('vol-tanpura', 'vol-tanpura-val', (v) => {
        audio.setTanpuraVolume(v);
    });
    bindSlider('vol-tabla', 'vol-tabla-val', (v) => tabla.setVolume(v));

    // --- Panic / Silence All + Escape Modal Close ---
    document.getElementById('btn-panic').addEventListener('click', () => {
        stopRagaDemo();
        audio.stopAll();
        ui.clearAllKeys();
    });

    document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape') {
            calModal.classList.add('hidden');
            micModal.classList.add('hidden');
        }
    });

    // --- Studio Recorder Controls ---
    const chkRecordTabla = document.getElementById('chk-record-tabla');
    const recordTablaHint = document.getElementById('record-tabla-hint');
    const btnRecordInst = document.getElementById('btn-record-instrument');
    const btnRecordMic = document.getElementById('btn-record-mic');
    const btnStopRecord = document.getElementById('btn-stop-record');
    const btnPlay = document.getElementById('btn-play');
    const btnStop = document.getElementById('btn-stop');
    const btnDownloadWav = document.getElementById('btn-download-wav');
    const micModal = document.getElementById('mic-permission-modal');

    chkRecordTabla.addEventListener('change', (e) => {
        const inc = e.target.checked;
        recorder.setIncludeTabla(inc);
        recordTablaHint.textContent = inc
            ? 'Tabla captured into .WAV mix'
            : 'Harmonium + Tanpura only (Tabla audible as guide)';
    });

    const startRecordingFlow = async (withMic) => {
        await ensureAudio();
        recorder.setIncludeTabla(chkRecordTabla.checked);
        btnRecordInst.classList.add('hidden');
        btnRecordMic.classList.add('hidden');
        btnStopRecord.classList.remove('hidden');
        btnPlay.disabled = true;
        btnDownloadWav.disabled = true;
        await recorder.startRecording(withMic);
    };

    btnRecordInst.addEventListener('click', () => startRecordingFlow(false));
    btnRecordMic.addEventListener('click', () => micModal.classList.remove('hidden'));
    document.getElementById('btn-allow-mic').addEventListener('click', () => {
        micModal.classList.add('hidden');
        startRecordingFlow(true);
    });
    document.getElementById('btn-cancel-mic').addEventListener('click', () => {
        micModal.classList.add('hidden');
    });

    btnStopRecord.addEventListener('click', () => {
        recorder.stopRecording();
        btnStopRecord.classList.add('hidden');
        btnRecordInst.classList.remove('hidden');
        btnRecordMic.classList.remove('hidden');
        btnPlay.disabled = recorder.events.length === 0;
        btnDownloadWav.disabled = !recorder.wavBlob;
    });

    btnPlay.addEventListener('click', async () => {
        await ensureAudio();
        btnPlay.disabled = true;
        btnStop.disabled = false;
        recorder.playRecording(null, () => {
            btnPlay.disabled = false;
            btnStop.disabled = true;
        });
    });

    btnStop.addEventListener('click', () => {
        recorder.stopPlayback();
        btnPlay.disabled = false;
        btnStop.disabled = true;
    });

    btnDownloadWav.addEventListener('click', () => recorder.downloadWav());

    // --- Web MIDI API Plug-and-Play ---
    const midiBadge = document.getElementById('midi-badge');
    const midiStatusText = document.getElementById('midi-status-text');
    let sustainPedalDown = false;
    const sustainedMidiNotes = new Set();
    const physicallyHeldMidi = new Set();

    const handleMidiMessage = (msg) => {
        const [status, data1, data2] = msg.data;
        const cmd = status & 0xf0;

        if (cmd === 0x90 && data2 > 0) {
            physicallyHeldMidi.add(data1);
            sustainedMidiNotes.delete(data1);
            handleNoteOn(data1, Math.max(0.2, data2 / 127));
        } else if (cmd === 0x80 || (cmd === 0x90 && data2 === 0)) {
            physicallyHeldMidi.delete(data1);
            if (sustainPedalDown) {
                sustainedMidiNotes.add(data1);
            } else {
                handleNoteOff(data1);
            }
        } else if (cmd === 0xb0 && data1 === 64) {
            sustainPedalDown = data2 >= 64;
            if (!sustainPedalDown) {
                for (const n of sustainedMidiNotes) {
                    if (!physicallyHeldMidi.has(n)) handleNoteOff(n);
                }
                sustainedMidiNotes.clear();
            }
        }
    };

    if (navigator.requestMIDIAccess) {
        navigator.requestMIDIAccess().then((midiAccess) => {
            const updateInputs = () => {
                const inputs = Array.from(midiAccess.inputs.values());
                if (inputs.length > 0) {
                    midiBadge.classList.add('connected');
                    midiStatusText.textContent = `MIDI: ${inputs[0].name.slice(0, 18)}`;
                    inputs.forEach(inp => { inp.onmidimessage = handleMidiMessage; });
                } else {
                    midiBadge.classList.remove('connected');
                    midiStatusText.textContent = 'MIDI Ready';
                }
            };
            updateInputs();
            midiAccess.onstatechange = updateInputs;
        }).catch(() => {
            midiStatusText.textContent = 'MIDI Unavailable';
        });
    }
});
