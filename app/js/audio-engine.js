// audio-engine.js - Calibrated Multi-Reed Harmonium & Acoustic Tanpura Engine

class AudioEngine {
    constructor() {
        this.ctx = null;
        this.banks = {
            multi_indian: { buffers: {}, measuredFreqs: {}, rawGainComp: {} },
            single_indian: { buffers: {}, measuredFreqs: {}, rawGainComp: {} },
            studio_39: { buffers: {}, measuredFreqs: {}, rawGainComp: {} }
        };
        this.soundBank = 'multi_indian'; // 'multi_indian' | 'single_indian' | 'studio_39'
        this.droneBuffers = {};          // droneKey ('cs'|'ds'|'gs') -> AudioBuffer
        this.tanpuraLoopBuffer = null;   // Real recorded acoustic tanpura loop (Pa-Sa)
        this.activeNodes = {};           // playedMidiNote -> { layers: [...], velocity }
        this.activeDrones = {};          // droneKey -> { source, gainNode }

        // Master audio nodes
        this.notesBus = null;
        this.bellowsFilter = null;
        this.bellowsGain = null;
        this.eqLow = null;
        this.eqMid = null;
        this.eqHigh = null;
        this.dryGain = null;
        this.convolver = null;
        this.wetGain = null;
        this.compressor = null;
        this.masterGain = null;
        this.outputBus = null;
        this.analyser = null;

        // Settings & Calibration
        this.calibrationMode = 'a440'; // 'a440' | 'a442' | 'a432' | 'original'
        this.temperament = 'equal';    // 'equal' | 'just'
        this.fineTuneCents = 0;        // -50 to +50
        this.transposeSemitones = 0;   // -12 to +12 (Scale Changer)
        this.saMidi = CONFIG.DEFAULT_SA;
        this.masterVolume = 0.85;
        this.reverbAmount = 0.06;

        // Response & 3-Band Tone EQ
        this.attackMs = 2;
        this.releaseMs = 40;
        this.eqLowDb = 1.0;
        this.eqMidDb = 2.0;
        this.eqHighDb = 0.0;

        // Multi-reed Stops
        this.stops = {
            bass: false,
            male: true,
            female: false,
            chorus: false,
            keyClick: false
        };

        // Bellows physics
        this.bellowsMode = 'auto'; // 'auto' | 'manual'
        this.bellowsPressure = 0.90;
        this.isPumping = false;
        this._bellowsTimer = null;
        this._bellowsPhase = 0;
        this.onBellowsUpdate = null;

        // Tanpura / Shruti Drone
        this.tanpuraActive = false;
        this.tanpuraSecond = 7; // 7 = Pa-Sa, 5 = Ma-Sa, 11 = Ni-Sa
        this.tanpuraVolume = 0.34;
        this._tanpuraState = null;

        this.onProgress = null;
        this.loadErrors = [];
        this.isLoaded = false;
    }

    async init(waitForResume = false) {
        if (!this.ctx) {
            this.ctx = new (window.AudioContext || window.webkitAudioContext)();

            this.notesBus = this.ctx.createGain();
            this.notesBus.gain.value = 1.0;

            this.bellowsFilter = this.ctx.createBiquadFilter();
            this.bellowsFilter.type = 'lowpass';
            this.bellowsFilter.frequency.value = 11500;
            this.bellowsFilter.Q.value = 0.65;

            this.bellowsGain = this.ctx.createGain();
            this.bellowsGain.gain.value = 0.94;

            // 3-Band Harmonium EQ (200Hz Body / 1000Hz Reed Presence / 3500Hz Air)
            this.eqLow = this.ctx.createBiquadFilter();
            this.eqLow.type = 'lowshelf';
            this.eqLow.frequency.value = 200;
            this.eqLow.gain.value = this.eqLowDb;

            this.eqMid = this.ctx.createBiquadFilter();
            this.eqMid.type = 'peaking';
            this.eqMid.frequency.value = 1000;
            this.eqMid.Q.value = 0.8;
            this.eqMid.gain.value = this.eqMidDb;

            this.eqHigh = this.ctx.createBiquadFilter();
            this.eqHigh.type = 'highshelf';
            this.eqHigh.frequency.value = 3500;
            this.eqHigh.gain.value = this.eqHighDb;

            // Dry / Subtle Studio Room Reverb
            this.dryGain = this.ctx.createGain();
            this.dryGain.gain.value = 1.0 - this.reverbAmount * 0.25;

            this.convolver = this.ctx.createConvolver();
            this.convolver.buffer = this._createRoomImpulse(1.05, 3.3);

            this.wetGain = this.ctx.createGain();
            this.wetGain.gain.value = this.reverbAmount * 0.7;

            this.compressor = this.ctx.createDynamicsCompressor();
            this.compressor.threshold.value = -9;
            this.compressor.knee.value = 12;
            this.compressor.ratio.value = 3.2;
            this.compressor.attack.value = 0.004;
            this.compressor.release.value = 0.1;

            this.masterGain = this.ctx.createGain();
            this.masterGain.gain.value = this.masterVolume;

            this.outputBus = this.ctx.createGain();
            this.outputBus.gain.value = 1.0;

            this.analyser = this.ctx.createAnalyser();
            this.analyser.fftSize = 2048;
            this.analyser.smoothingTimeConstant = 0.82;

            // Routing Graph
            this.notesBus.connect(this.bellowsFilter);
            this.bellowsFilter.connect(this.bellowsGain);
            this.bellowsGain.connect(this.eqLow);
            this.eqLow.connect(this.eqMid);
            this.eqMid.connect(this.eqHigh);

            this.eqHigh.connect(this.dryGain);
            this.eqHigh.connect(this.convolver);
            this.convolver.connect(this.wetGain);

            this.dryGain.connect(this.compressor);
            this.wetGain.connect(this.compressor);

            this.compressor.connect(this.masterGain);
            this.masterGain.connect(this.outputBus);
            this.outputBus.connect(this.analyser);
            this.analyser.connect(this.ctx.destination);

            this._startBellowsLoop();
        }

        if (waitForResume && this.ctx.state === 'suspended') {
            await this.ctx.resume();
        } else if (this.ctx.state === 'suspended') {
            this.ctx.resume().catch(() => {});
        }
    }

    _createRoomImpulse(duration = 1.05, decay = 3.3) {
        const sr = this.ctx.sampleRate;
        const length = Math.floor(sr * duration);
        const impulse = this.ctx.createBuffer(2, length, sr);
        for (let ch = 0; ch < 2; ch++) {
            const data = impulse.getChannelData(ch);
            let lp = 0;
            for (let i = 0; i < length; i++) {
                const env = Math.pow(1 - i / length, decay);
                const white = (Math.random() * 2 - 1) * env;
                lp = lp * 0.5 + white * 0.5;
                data[i] = lp * (i < sr * 0.008 ? i / (sr * 0.008) : 1.0);
            }
        }
        return impulse;
    }

    _findPositiveZeroCrossing(data, targetIdx, searchRadius = 250) {
        const minI = Math.max(1, targetIdx - searchRadius);
        const maxI = Math.min(data.length - 2, targetIdx + searchRadius);
        let bestIdx = targetIdx;
        let bestDist = Infinity;

        for (let i = minI; i <= maxI; i++) {
            if (data[i - 1] <= 0 && data[i] > 0) {
                const d = Math.abs(i - targetIdx);
                if (d < bestDist) {
                    bestDist = d;
                    bestIdx = i;
                }
            }
        }
        return bestIdx;
    }

    _measureFundamental(ch0, sr, expectedFreq) {
        if (!expectedFreq || expectedFreq < 40 || ch0.length < sr * 1.1) {
            return expectedFreq;
        }
        const startIdx = Math.min(Math.floor(0.9 * sr), Math.floor(ch0.length * 0.25));
        const winLen = Math.min(2048, ch0.length - startIdx - Math.ceil((sr / expectedFreq) * 1.2) - 4);
        if (winLen < 512) return expectedFreq;

        const expLag = sr / expectedFreq;
        const minLag = Math.max(10, Math.floor(expLag * 0.88));
        const maxLag = Math.min(ch0.length - startIdx - winLen - 2, Math.ceil(expLag * 1.12));
        if (maxLag <= minLag + 2) return expectedFreq;

        const ac = (lag) => {
            let sum = 0;
            for (let i = 0; i < winLen; i += 2) {
                sum += ch0[startIdx + i] * ch0[startIdx + i + lag];
            }
            return sum;
        };

        let bestLag = minLag;
        let bestVal = -Infinity;
        for (let lag = minLag; lag <= maxLag; lag++) {
            const val = ac(lag);
            if (val > bestVal) {
                bestVal = val;
                bestLag = lag;
            }
        }

        const y1 = ac(bestLag - 1);
        const y2 = bestVal;
        const y3 = ac(bestLag + 1);
        const denom = 2 * (y1 - 2 * y2 + y3);
        const fineLag = Math.abs(denom) > 1e-7 ? bestLag + (y1 - y3) / denom : bestLag;
        const estFreq = sr / fineLag;

        if (estFreq > expectedFreq * 0.85 && estFreq < expectedFreq * 1.15) {
            return estFreq;
        }
        return expectedFreq;
    }

    _prepareSeamlessBuffer(buffer, expectedFreq = null, isDrone = false, autoDetectFreq = false) {
        const sr = buffer.sampleRate;
        const channels = buffer.numberOfChannels;
        const origLen = buffer.length;
        const ch0 = buffer.getChannelData(0);

        let trimStart = 0;
        if (!isDrone) {
            const peakThreshold = 0.014;
            let firstHit = -1;
            const scanLimit = Math.min(origLen, Math.floor(sr * 0.4));
            for (let i = 0; i < scanLimit; i++) {
                if (Math.abs(ch0[i]) >= peakThreshold) {
                    firstHit = i;
                    break;
                }
            }
            if (firstHit > Math.floor(sr * 0.004)) {
                const backUp = Math.max(0, firstHit - Math.floor(sr * 0.002));
                trimStart = this._findPositiveZeroCrossing(ch0, backUp, Math.floor(sr * 0.004));
            }
        }

        const effectiveLen = origLen - trimStart;
        const detectedFreq = autoDetectFreq
            ? this._measureFundamental(ch0, sr, expectedFreq)
            : expectedFreq;

        const rmsStart = trimStart + Math.min(Math.floor(0.7 * sr), Math.floor(effectiveLen * 0.15));
        const rmsEnd = Math.min(origLen - Math.floor(0.4 * sr), trimStart + Math.floor(3.6 * sr));
        let sumSq = 0;
        let count = 0;
        for (let i = rmsStart; i < rmsEnd; i += 4) {
            sumSq += ch0[i] * ch0[i];
            count++;
        }
        const rms = count > 0 ? Math.sqrt(sumSq / count) : 0.12;

        if (effectiveLen < sr * 1.3) {
            return { buffer, loopStart: 0.1, loopEnd: buffer.duration - 0.05, rms, detectedFreq };
        }

        const attackSamples = trimStart + (isDrone ? Math.floor(0.45 * sr) : Math.floor(0.60 * sr));
        const tailMargin = isDrone ? Math.floor(0.8 * sr) : Math.floor(0.55 * sr);
        const maxSustainEnd = Math.min(origLen - tailMargin, trimStart + (isDrone ? Math.floor(14 * sr) : Math.floor(4.6 * sr)));

        const loopStartSample = this._findPositiveZeroCrossing(ch0, attackSamples, Math.floor(0.04 * sr));
        let loopEndSample = maxSustainEnd;

        if (detectedFreq && detectedFreq > 40) {
            const period = sr / detectedFreq;
            const rawSpan = maxSustainEnd - loopStartSample;
            const cycles = Math.max(10, Math.round(rawSpan / period));
            const alignedEnd = Math.round(loopStartSample + cycles * period);
            loopEndSample = this._findPositiveZeroCrossing(
                ch0,
                Math.min(alignedEnd, origLen - tailMargin),
                Math.max(10, Math.floor(period * 0.25))
            );
        } else {
            loopEndSample = this._findPositiveZeroCrossing(ch0, maxSustainEnd, Math.floor(0.05 * sr));
        }

        const crossfadeLen = isDrone
            ? Math.min(Math.floor(0.45 * sr), Math.floor((loopEndSample - loopStartSample) * 0.25))
            : Math.min(Math.floor(0.14 * sr), Math.floor((loopEndSample - loopStartSample) * 0.25));

        if (loopStartSample - trimStart <= crossfadeLen + 10 || loopEndSample <= loopStartSample + crossfadeLen * 2) {
            const outLen = Math.max(1, loopEndSample - trimStart);
            const fallbackBuf = this.ctx.createBuffer(channels, outLen, sr);
            for (let ch = 0; ch < channels; ch++) {
                fallbackBuf.getChannelData(ch).set(buffer.getChannelData(ch).subarray(trimStart, trimStart + outLen));
            }
            return {
                buffer: fallbackBuf,
                loopStart: (loopStartSample - trimStart) / sr,
                loopEnd: outLen / sr,
                rms,
                detectedFreq
            };
        }

        const outLen = loopEndSample - trimStart;
        const outBuf = this.ctx.createBuffer(channels, outLen, sr);
        const relLoopStart = loopStartSample - trimStart;
        const relSpliceStart = outLen - crossfadeLen;

        for (let ch = 0; ch < channels; ch++) {
            const src = buffer.getChannelData(ch);
            const dst = outBuf.getChannelData(ch);

            for (let i = 0; i < relSpliceStart; i++) {
                dst[i] = src[trimStart + i];
            }

            for (let k = 0; k < crossfadeLen; k++) {
                const t = k / crossfadeLen;
                const wOut = isDrone ? Math.cos(t * Math.PI * 0.5) : (1.0 - t);
                const wIn = isDrone ? Math.sin(t * Math.PI * 0.5) : t;
                dst[relSpliceStart + k] =
                    src[trimStart + relSpliceStart + k] * wOut +
                    src[trimStart + relLoopStart - crossfadeLen + k] * wIn;
            }
        }

        return {
            buffer: outBuf,
            loopStart: relLoopStart / sr,
            loopEnd: outLen / sr,
            rms,
            detectedFreq
        };
    }

    async loadSamples() {
        const total = Object.keys(CONFIG.INDIAN_SAMPLES).length
            + Object.keys(CONFIG.DRONE_SAMPLES).length
            + 1; // Tanpura loop
        let done = 0;
        const tick = () => {
            done++;
            if (this.onProgress) this.onProgress(Math.min(1, done / total));
        };

        await Promise.all([
            this._loadIndianBank(tick),
            this._loadDrones(tick),
            this._loadTanpuraLoop(tick)
        ]);
        this.isLoaded = Object.keys(this.banks.multi_indian.buffers).length > 0;
    }

    async _loadIndianBank(tick = null) {
        const entries = Object.entries(CONFIG.INDIAN_SAMPLES);
        await Promise.all(entries.map(async ([noteStr, url]) => {
            const noteNum = Number(noteStr);
            try {
                const res = await fetch(url);
                if (!res.ok) throw new Error(`HTTP ${res.status}`);
                const decoded = await this.ctx.decodeAudioData(await res.arrayBuffer());
                const expectedFreq = CONFIG.INDIAN_MEASURED_FREQS[noteNum] || (440 * Math.pow(2, (noteNum - 69) / 12));
                const prepared = this._prepareSeamlessBuffer(decoded, expectedFreq, false, true);

                this.banks.multi_indian.buffers[noteNum] = prepared;
                this.banks.multi_indian.measuredFreqs[noteNum] = prepared.detectedFreq || expectedFreq;
                const rawComp = 0.135 / Math.max(0.04, prepared.rms);
                this.banks.multi_indian.rawGainComp[noteNum] = Math.min(1.65, Math.max(0.75, rawComp));

                if (noteNum === CONFIG.SINGLE_INDIAN_ROOT) {
                    this.banks.single_indian.buffers[noteNum] = prepared;
                    this.banks.single_indian.measuredFreqs[noteNum] = prepared.detectedFreq || expectedFreq;
                    this.banks.single_indian.rawGainComp[noteNum] = 1.0;
                }
            } catch (err) {
                this.loadErrors.push({ note: noteNum, url, error: err.message });
                console.error(`Failed to load reed ${noteNum}:`, err);
            } finally {
                if (tick) tick();
            }
        }));
    }

    async _loadDrones(tick = null) {
        const entries = Object.entries(CONFIG.DRONE_SAMPLES);
        await Promise.all(entries.map(async ([key, info]) => {
            try {
                const res = await fetch(info.url);
                if (!res.ok) throw new Error(`HTTP ${res.status}`);
                const decoded = await this.ctx.decodeAudioData(await res.arrayBuffer());
                this.droneBuffers[key] = this._prepareSeamlessBuffer(decoded, null, true, false);
            } catch (err) {
                this.loadErrors.push({ drone: key, url: info.url, error: err.message });
            } finally {
                if (tick) tick();
            }
        }));
    }

    async _loadTanpuraLoop(tick = null) {
        if (!CONFIG.TANPURA_LOOP) {
            if (tick) tick();
            return;
        }
        try {
            const res = await fetch(CONFIG.TANPURA_LOOP.url);
            if (!res.ok) throw new Error(`HTTP ${res.status}`);
            this.tanpuraLoopBuffer = await this.ctx.decodeAudioData(await res.arrayBuffer());
        } catch (err) {
            console.warn('Acoustic tanpura loop unavailable, using Jawari synthesis fallback:', err.message);
        } finally {
            if (tick) tick();
        }
    }

    async _ensureStudio39Loaded(progressCb = null) {
        const bank = this.banks.studio_39;
        if (Object.keys(bank.buffers).length > 0) return;

        const entries = Object.entries(CONFIG.SAMPLES);
        let done = 0;
        await Promise.all(entries.map(async ([noteStr, url]) => {
            const noteNum = Number(noteStr);
            try {
                const res = await fetch(url);
                if (!res.ok) throw new Error(`HTTP ${res.status}`);
                const decoded = await this.ctx.decodeAudioData(await res.arrayBuffer());
                const measuredFreq = CONFIG.MEASURED_FREQS[noteNum];
                const prepared = this._prepareSeamlessBuffer(decoded, measuredFreq, false, false);

                bank.buffers[noteNum] = prepared;
                bank.measuredFreqs[noteNum] = measuredFreq;
                const rawComp = 0.125 / Math.max(0.035, prepared.rms);
                bank.rawGainComp[noteNum] = Math.min(2.15, Math.max(0.68, rawComp));
            } catch (err) {
                console.error(`Failed to load note ${noteNum}:`, err);
            } finally {
                done++;
                if (progressCb) progressCb(done / entries.length);
            }
        }));
    }

    async setSoundBank(bankId, onStatus = null) {
        if (!this.banks[bankId]) return;
        this.stopAll();
        if (bankId === 'studio_39' && Object.keys(this.banks.studio_39.buffers).length === 0) {
            if (onStatus) onStatus('Loading Soft Acoustic Bank...', 0.05);
            await this._ensureStudio39Loaded((p) => {
                if (onStatus) onStatus(`Preparing Reeds... ${Math.round(p * 100)}%`, p);
            });
        }
        this.soundBank = bankId;
    }

    _getActiveBank() {
        const b = this.banks[this.soundBank];
        if (b && Object.keys(b.buffers).length > 0) return b;
        return this.banks.multi_indian;
    }

    _getReferenceA4() {
        if (this.calibrationMode === 'a442') return 442.0;
        if (this.calibrationMode === 'a432') return 432.0;
        return 440.0;
    }

    _getTargetFrequency(midiNote) {
        const a4 = this._getReferenceA4();
        const fineRatio = Math.pow(2, this.fineTuneCents / 1200);

        if (this.temperament === 'just') {
            const effectiveSa = this.saMidi;
            const saFreq = a4 * Math.pow(2, (effectiveSa - 69) / 12);
            const diff = midiNote - effectiveSa;
            const octaveShift = Math.floor(diff / 12);
            let interval = diff % 12;
            if (interval < 0) interval += 12;
            const ratio = CONFIG.JUST_RATIOS[interval];
            return saFreq * Math.pow(2, octaveShift) * ratio * fineRatio;
        }

        return a4 * Math.pow(2, (midiNote - 69) / 12) * fineRatio;
    }

    _findBestSampleNote(targetMidi, bank) {
        const available = Object.keys(bank.buffers).map(Number);
        if (available.length === 0) return null;
        let best = available[0];
        let minDiff = Math.abs(targetMidi - best);
        for (let i = 1; i < available.length; i++) {
            const d = Math.abs(targetMidi - available[i]);
            if (d < minDiff) {
                best = available[i];
                minDiff = d;
            }
        }
        return best;
    }

    _computePlaybackRate(targetMidi, sampleNote, detuneCents = 0, bank = null) {
        const activeBank = bank || this._getActiveBank();
        const detuneRatio = Math.pow(2, detuneCents / 1200);

        if (this.calibrationMode === 'original' && this.temperament === 'equal') {
            const semitoneRatio = Math.pow(2, (targetMidi - sampleNote) / 12);
            const fineRatio = Math.pow(2, this.fineTuneCents / 1200);
            return semitoneRatio * fineRatio * detuneRatio;
        }

        const targetFreq = this._getTargetFrequency(targetMidi);
        const sampleFreq = activeBank.measuredFreqs[sampleNote] || (440.0 * Math.pow(2, (sampleNote - 69) / 12));
        return (targetFreq / sampleFreq) * detuneRatio;
    }

    _triggerKeyClick(gainAmount = 0.04) {
        if (!this.stops.keyClick || !this.ctx) return;
        const now = this.ctx.currentTime;
        const len = Math.floor(this.ctx.sampleRate * 0.012);
        const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
        const data = buf.getChannelData(0);
        for (let i = 0; i < len; i++) {
            data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (len * 0.25));
        }
        const src = this.ctx.createBufferSource();
        src.buffer = buf;

        const bp = this.ctx.createBiquadFilter();
        bp.type = 'bandpass';
        bp.frequency.value = 380;
        bp.Q.value = 1.2;

        const g = this.ctx.createGain();
        g.gain.setValueAtTime(gainAmount, now);
        g.gain.exponentialRampToValueAtTime(0.001, now + 0.012);

        src.connect(bp);
        bp.connect(g);
        g.connect(this.masterGain);
        src.start(now);
    }

    playNote(midiNote, velocity = 1.0) {
        if (!this.ctx) return;
        if (this.ctx.state === 'suspended') this.ctx.resume();

        this.stopNote(midiNote, true);

        const bank = this._getActiveBank();
        const soundingMidi = midiNote + this.transposeSemitones;
        const layersToPlay = [];

        if (this.stops.male) {
            layersToPlay.push({ targetMidi: soundingMidi, gain: 0.72, detuneCents: 0 });
        }
        if (this.stops.chorus) {
            layersToPlay.push({ targetMidi: soundingMidi, gain: 0.34, detuneCents: 4.5 });
        }
        if (this.stops.bass) {
            layersToPlay.push({ targetMidi: soundingMidi - 12, gain: 0.44, detuneCents: -1.2 });
        }
        if (this.stops.female) {
            layersToPlay.push({ targetMidi: soundingMidi + 12, gain: 0.36, detuneCents: 1.5 });
        }

        if (layersToPlay.length === 0) {
            layersToPlay.push({ targetMidi: soundingMidi, gain: 0.72, detuneCents: 0 });
        }

        const now = this.ctx.currentTime;
        const attackSec = Math.max(0.0005, this.attackMs / 1000);
        const createdLayers = [];

        for (const layer of layersToPlay) {
            const sampleNote = this._findBestSampleNote(layer.targetMidi, bank);
            const prep = sampleNote !== null ? bank.buffers[sampleNote] : null;
            if (!prep) continue;

            const source = this.ctx.createBufferSource();
            source.buffer = prep.buffer;
            source.loop = true;
            source.loopStart = prep.loopStart;
            source.loopEnd = prep.loopEnd;

            const rate = this._computePlaybackRate(layer.targetMidi, sampleNote, layer.detuneCents, bank);
            source.playbackRate.setValueAtTime(rate, now);

            const comp = bank.rawGainComp[sampleNote] || 1.0;
            const targetGain = layer.gain * comp * velocity;

            const gainNode = this.ctx.createGain();
            if (this.attackMs <= 1) {
                gainNode.gain.setValueAtTime(targetGain, now);
            } else {
                gainNode.gain.setValueAtTime(0.0001, now);
                gainNode.gain.linearRampToValueAtTime(targetGain, now + attackSec);
            }

            source.connect(gainNode);
            gainNode.connect(this.notesBus);
            source.start(now);

            createdLayers.push({
                source,
                gainNode,
                targetMidi: layer.targetMidi,
                sampleNote,
                detuneCents: layer.detuneCents
            });
        }

        if (createdLayers.length > 0) {
            this._triggerKeyClick(0.045 * velocity);
            this.activeNodes[midiNote] = { layers: createdLayers, velocity };
        }
    }

    stopNote(midiNote, fast = false) {
        const entry = this.activeNodes[midiNote];
        if (!entry || !this.ctx) return;

        const now = this.ctx.currentTime;
        const releaseSec = fast ? 0.018 : Math.max(0.012, this.releaseMs / 1000);

        for (const layer of entry.layers) {
            try {
                const g = layer.gainNode.gain;
                g.cancelScheduledValues(now);
                g.setValueAtTime(Math.max(0.0001, g.value), now);
                g.setTargetAtTime(0.0001, now, releaseSec / 4);
                const src = layer.source;
                const gn = layer.gainNode;
                src.onended = () => {
                    try {
                        src.disconnect();
                        gn.disconnect();
                    } catch (e) {}
                };
                src.stop(now + releaseSec + 0.05);
            } catch (e) {}
        }

        delete this.activeNodes[midiNote];
    }

    stopAll() {
        for (const note of Object.keys(this.activeNodes)) {
            this.stopNote(Number(note), true);
        }
    }

    recalibrateActiveNotes() {
        if (!this.ctx) return;
        const now = this.ctx.currentTime;
        const bank = this._getActiveBank();
        for (const entry of Object.values(this.activeNodes)) {
            for (const layer of entry.layers) {
                const rate = this._computePlaybackRate(layer.targetMidi, layer.sampleNote, layer.detuneCents, bank);
                layer.source.playbackRate.setTargetAtTime(rate, now, 0.02);
            }
        }
        if (this.tanpuraActive) {
            this._updateTanpuraPitch();
        }
    }

    setEq(band, dbValue) {
        const val = Math.max(-12, Math.min(12, Number(dbValue)));
        if (band === 'low') {
            this.eqLowDb = val;
            if (this.eqLow && this.ctx) this.eqLow.gain.setTargetAtTime(val, this.ctx.currentTime, 0.015);
        } else if (band === 'mid') {
            this.eqMidDb = val;
            if (this.eqMid && this.ctx) this.eqMid.gain.setTargetAtTime(val, this.ctx.currentTime, 0.015);
        } else if (band === 'high') {
            this.eqHighDb = val;
            if (this.eqHigh && this.ctx) this.eqHigh.gain.setTargetAtTime(val, this.ctx.currentTime, 0.015);
        }
    }

    // --- Recorded Harmonium Sur (Drone) Knobs ---
    toggleHarmoniumDrone(key) {
        if (!this.ctx) return false;
        if (this.ctx.state === 'suspended') this.ctx.resume();

        if (this.activeDrones[key]) {
            const { source, gainNode } = this.activeDrones[key];
            const now = this.ctx.currentTime;
            gainNode.gain.cancelScheduledValues(now);
            gainNode.gain.setValueAtTime(gainNode.gain.value, now);
            gainNode.gain.linearRampToValueAtTime(0.0001, now + 0.25);
            source.onended = () => {
                try { source.disconnect(); gainNode.disconnect(); } catch (e) {}
            };
            source.stop(now + 0.28);
            delete this.activeDrones[key];
            return false;
        }

        const prep = this.droneBuffers[key];
        if (!prep) return false;

        const now = this.ctx.currentTime;
        const src = this.ctx.createBufferSource();
        src.buffer = prep.buffer;
        src.loop = true;
        src.loopStart = prep.loopStart;
        src.loopEnd = prep.loopEnd;

        const g = this.ctx.createGain();
        g.gain.setValueAtTime(0.0001, now);
        g.gain.linearRampToValueAtTime(0.42, now + 0.35);

        src.connect(g);
        g.connect(this.bellowsFilter);
        src.start(now, prep.loopStart);
        this.activeDrones[key] = { source: src, gainNode: g };
        return true;
    }

    // --- Acoustic + Jawari Tanpura Engine ---
    _getTanpuraRate() {
        const targetSaFreq = this._getTargetFrequency(this.saMidi);
        const rootFreq = 440.0 * Math.pow(2, (CONFIG.TANPURA_LOOP.rootMidi - 69) / 12);
        return targetSaFreq / rootFreq;
    }

    setTanpura(enabled, secondInterval = this.tanpuraSecond) {
        const nextInterval = Number(secondInterval);
        const intervalChanged = nextInterval !== this.tanpuraSecond;
        this.tanpuraSecond = nextInterval;

        if (!this.ctx) return;
        if (this.ctx.state === 'suspended') this.ctx.resume();

        if (!enabled) {
            this.tanpuraActive = false;
            this._teardownTanpura();
            return;
        }

        if (this.tanpuraActive) {
            if (intervalChanged) {
                // Switch seamlessly between Acoustic Pa-Sa loop and Ma-Sa / Ni-Sa Jawari synthesis
                this._teardownTanpura();
                this._startTanpuraInternal();
            } else {
                this._updateTanpuraPitch();
            }
            return;
        }

        this.tanpuraActive = true;
        this._startTanpuraInternal();
    }

    _startTanpuraInternal() {
        const now = this.ctx.currentTime;
        const bus = this.ctx.createGain();
        bus.gain.setValueAtTime(0.0001, now);
        bus.gain.linearRampToValueAtTime(this.tanpuraVolume, now + 0.35);
        bus.connect(this.dryGain);
        bus.connect(this.convolver);

        // Use real acoustic CC0 recording for traditional Pa-Sa (7) tuning
        if (this.tanpuraSecond === 7 && this.tanpuraLoopBuffer) {
            const src = this.ctx.createBufferSource();
            src.buffer = this.tanpuraLoopBuffer;
            src.loop = true;
            src.playbackRate.setValueAtTime(this._getTanpuraRate(), now);

            // Subtle warm gourd shaping
            const bodyEq = this.ctx.createBiquadFilter();
            bodyEq.type = 'lowshelf';
            bodyEq.frequency.value = 180;
            bodyEq.gain.value = 1.5;

            src.connect(bodyEq);
            bodyEq.connect(bus);
            src.start(now);

            this._tanpuraState = { mode: 'loop', bus, src, bodyEq };
            return;
        }

        // Physical Jawari harmonic-cascade scheduler for Ma-Sa (5), Ni-Sa (11), or fallback
        const gourdFilter = this.ctx.createBiquadFilter();
        gourdFilter.type = 'lowpass';
        gourdFilter.frequency.value = 3400;
        gourdFilter.Q.value = 0.7;

        const warmth = this.ctx.createBiquadFilter();
        warmth.type = 'peaking';
        warmth.frequency.value = 260;
        warmth.Q.value = 1.1;
        warmth.gain.value = 2.5;

        gourdFilter.connect(warmth);
        warmth.connect(bus);

        const state = {
            mode: 'jawari',
            bus,
            gourdFilter,
            step: 0,
            nextPluckTime: now + 0.04,
            timerId: null
        };

        const scheduleJawari = () => {
            if (!this.tanpuraActive || this._tanpuraState !== state || !this.ctx) return;
            const lookahead = 0.18;
            while (state.nextPluckTime < this.ctx.currentTime + lookahead) {
                const effectiveSa = this.saMidi;
                // Cycle offsets mimic natural 4-string rhythm: String1 .. pause .. String2 -> String3 -> String4
                const stringSpecs = [
                    { midi: effectiveSa - 12 + this.tanpuraSecond, delay: 1.55, pan: -0.22, weight: 0.92 },
                    { midi: effectiveSa,                           delay: 0.95, pan: -0.06, weight: 0.95 },
                    { midi: effectiveSa,                           delay: 0.95, pan:  0.08, weight: 0.90, detune: 1.6 },
                    { midi: effectiveSa - 12,                      delay: 1.45, pan:  0.22, weight: 1.05 }
                ];
                const spec = stringSpecs[state.step % 4];
                this._pluckJawariString(spec.midi, spec.detune || 0, spec.pan, spec.weight, state.nextPluckTime, gourdFilter);
                state.nextPluckTime += spec.delay;
                state.step++;
            }
        };

        scheduleJawari();
        state.timerId = setInterval(scheduleJawari, 80);
        this._tanpuraState = state;
    }

    _teardownTanpura() {
        const st = this._tanpuraState;
        if (!st || !this.ctx) return;
        this._tanpuraState = null;

        if (st.timerId) clearInterval(st.timerId);
        const now = this.ctx.currentTime;
        try {
            st.bus.gain.cancelScheduledValues(now);
            st.bus.gain.setValueAtTime(Math.max(0.0001, st.bus.gain.value), now);
            st.bus.gain.linearRampToValueAtTime(0.0001, now + 0.25);
        } catch (e) {}

        setTimeout(() => {
            try {
                if (st.src) st.src.stop();
                st.bus.disconnect();
            } catch (e) {}
        }, 300);
    }

    _updateTanpuraPitch() {
        if (!this._tanpuraState || !this.ctx) return;
        if (this._tanpuraState.mode === 'loop' && this._tanpuraState.src) {
            this._tanpuraState.src.playbackRate.setTargetAtTime(this._getTanpuraRate(), this.ctx.currentTime, 0.04);
        }
        // Jawari scheduler computes frequency dynamically per plucked string
    }

    setTanpuraVolume(val) {
        this.tanpuraVolume = val;
        if (this._tanpuraState && this._tanpuraState.bus && this.ctx) {
            this._tanpuraState.bus.gain.setTargetAtTime(val, this.ctx.currentTime, 0.03);
        }
    }

    _pluckJawariString(midiNote, detuneCents, pan, weight, startTime, dest) {
        const baseFreq = this._getTargetFrequency(midiNote) * Math.pow(2, detuneCents / 1200);
        const duration = 4.8;
        const harmonics = 10;
        const B = 0.00012; // subtle string stiffness inharmonicity

        const merge = this.ctx.createGain();
        merge.gain.value = (0.28 * weight) / Math.sqrt(harmonics);

        if (this.ctx.createStereoPanner) {
            const panner = this.ctx.createStereoPanner();
            panner.pan.value = pan;
            merge.connect(panner);
            panner.connect(dest);
        } else {
            merge.connect(dest);
        }

        // Soft finger pluck transient
        const noiseLen = Math.floor(this.ctx.sampleRate * 0.025);
        const noiseBuf = this.ctx.createBuffer(1, noiseLen, this.ctx.sampleRate);
        const nd = noiseBuf.getChannelData(0);
        for (let i = 0; i < noiseLen; i++) {
            nd[i] = (Math.random() * 2 - 1) * Math.exp(-i / (noiseLen * 0.3));
        }
        const nSrc = this.ctx.createBufferSource();
        nSrc.buffer = noiseBuf;
        const nGain = this.ctx.createGain();
        nGain.gain.setValueAtTime(0.055 * weight, startTime);
        nSrc.connect(nGain);
        nGain.connect(merge);
        nSrc.start(startTime);

        // Sweeping Jawari harmonic cascade across partials
        for (let n = 1; n <= harmonics; n++) {
            const hFreq = n * baseFreq * Math.sqrt(1 + B * n * n);
            if (hFreq > this.ctx.sampleRate * 0.42) break;

            const osc = this.ctx.createOscillator();
            osc.type = 'sine';
            osc.frequency.setValueAtTime(hFreq, startTime);

            const hg = this.ctx.createGain();
            const baseAmp = 1.0 / Math.pow(n, 0.55);
            const bloomPeak = 0.35 + (n / harmonics) * 1.4; // upper harmonics bloom later on curved bridge

            hg.gain.setValueAtTime(0.0001, startTime);
            hg.gain.linearRampToValueAtTime(baseAmp * (n <= 3 ? 0.9 : 0.4), startTime + 0.09);
            hg.gain.linearRampToValueAtTime(baseAmp * (n > 2 ? 0.95 : 0.72), startTime + Math.min(2.2, bloomPeak));
            hg.gain.exponentialRampToValueAtTime(0.0002, startTime + duration);

            osc.connect(hg);
            hg.connect(merge);
            osc.start(startTime);
            osc.stop(startTime + duration + 0.05);
        }
    }

    // --- Bellows Loop ---
    _startBellowsLoop() {
        if (this._bellowsTimer) clearInterval(this._bellowsTimer);
        this._bellowsTimer = setInterval(() => {
            if (!this.ctx) return;
            const activeCount = Object.keys(this.activeNodes).length;

            if (this.bellowsMode === 'auto') {
                this._bellowsPhase += activeCount > 0 ? 0.08 : 0.03;
                const breathe = Math.sin(this._bellowsPhase) * (activeCount > 0 ? 0.04 : 0.012);
                this.bellowsPressure = Math.max(0.55, Math.min(1.0, 0.92 + breathe));
            } else {
                if (this.isPumping) {
                    this.bellowsPressure = Math.min(1.0, this.bellowsPressure + 0.055);
                } else {
                    const drain = 0.004 + activeCount * 0.008;
                    this.bellowsPressure = Math.max(0.0, this.bellowsPressure - drain);
                }
            }

            const now = this.ctx.currentTime;
            const targetGain = this.bellowsMode === 'auto'
                ? 0.94
                : Math.pow(this.bellowsPressure, 0.75);
            const targetCutoff = this.bellowsMode === 'auto'
                ? 11500
                : (950 + Math.pow(this.bellowsPressure, 0.8) * 10500);

            this.bellowsGain.gain.setTargetAtTime(targetGain, now, 0.04);
            this.bellowsFilter.frequency.setTargetAtTime(targetCutoff, now, 0.04);

            if (this.onBellowsUpdate) {
                this.onBellowsUpdate(this.bellowsPressure, activeCount);
            }
        }, 35);
    }

    pumpBellowsImpulse(amount = 0.28) {
        this.bellowsPressure = Math.min(1.0, this.bellowsPressure + amount);
    }

    setMasterVolume(val) {
        this.masterVolume = val;
        if (this.masterGain && this.ctx) {
            this.masterGain.gain.setTargetAtTime(val, this.ctx.currentTime, 0.02);
        }
    }

    setReverb(val) {
        this.reverbAmount = val;
        if (this.wetGain && this.dryGain && this.ctx) {
            this.wetGain.gain.setTargetAtTime(val * 0.7, this.ctx.currentTime, 0.03);
            this.dryGain.gain.setTargetAtTime(1.0 - val * 0.25, this.ctx.currentTime, 0.03);
        }
    }
}

const audio = new AudioEngine();
