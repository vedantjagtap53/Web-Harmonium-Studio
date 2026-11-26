// tabla-engine.js - Acoustic Multi-Sample Tabla & Taal Engine

class TablaEngine {
    constructor() {
        this.isPlaying = false;
        this.taalKey = 'teentaal';
        this.bpm = 110;
        this.volume = 0.55;
        this.currentBeat = 0;
        this.nextNoteTime = 0;
        this.timerId = null;
        this.bus = null;
        this.recordSend = null;
        this.bodyFilter = null;
        this.onBeat = null;

        this.buffers = {}; // bolKey -> { buffer, normGain }
        this.isLoaded = false;
    }

    _ensureBus() {
        if (!audio.ctx) return null;
        if (!this.bus) {
            this.bodyFilter = audio.ctx.createBiquadFilter();
            this.bodyFilter.type = 'lowshelf';
            this.bodyFilter.frequency.value = 140;
            this.bodyFilter.gain.value = 1.5;

            this.bus = audio.ctx.createGain();
            this.bus.gain.value = this.volume;

            this.recordSend = audio.ctx.createGain();
            this.recordSend.gain.value = 1.0;

            this.bodyFilter.connect(this.bus);
            // Always send Tabla to live speaker bus cleanly, and separately to recordSend stem
            this.bus.connect(audio.outputBus || audio.masterGain);
            this.bus.connect(this.recordSend);
        }
        return this.bodyFilter;
    }

    _trimAndNormalize(buffer) {
        const sr = buffer.sampleRate;
        const ch0 = buffer.getChannelData(0);
        const len = buffer.length;

        // Trim dead leading air (<1ms onset) for tight rhythmic lock
        let startIdx = 0;
        for (let i = 0; i < Math.min(len, Math.floor(sr * 0.15)); i++) {
            if (Math.abs(ch0[i]) >= 0.012) {
                startIdx = Math.max(0, i - Math.floor(sr * 0.001));
                break;
            }
        }

        let peak = 0;
        for (let i = startIdx; i < len; i++) {
            const v = Math.abs(ch0[i]);
            if (v > peak) peak = v;
        }

        const outLen = Math.max(1, len - startIdx);
        const trimmed = audio.ctx.createBuffer(buffer.numberOfChannels, outLen, sr);
        for (let ch = 0; ch < buffer.numberOfChannels; ch++) {
            trimmed.getChannelData(ch).set(buffer.getChannelData(ch).subarray(startIdx, len));
        }

        const normGain = peak > 0.05 ? Math.min(1.8, 0.72 / peak) : 1.0;
        return { buffer: trimmed, normGain };
    }

    async loadSamples() {
        if (!audio.ctx || !CONFIG.TABLA_SAMPLES) return;
        const entries = Object.entries(CONFIG.TABLA_SAMPLES);
        await Promise.all(entries.map(async ([bol, url]) => {
            try {
                const res = await fetch(url);
                if (!res.ok) throw new Error(`HTTP ${res.status}`);
                const decoded = await audio.ctx.decodeAudioData(await res.arrayBuffer());
                this.buffers[bol] = this._trimAndNormalize(decoded);
            } catch (err) {
                console.warn(`Tabla sample fallback for ${bol}:`, err.message);
            }
        }));
        this.isLoaded = Object.keys(this.buffers).length > 0;
    }

    setVolume(val) {
        this.volume = val;
        if (this.bus && audio.ctx) {
            this.bus.gain.setTargetAtTime(val, audio.ctx.currentTime, 0.02);
        }
    }

    setTaal(key) {
        if (!CONFIG.TAALS[key]) return;
        this.taalKey = key;
        this.currentBeat = 0;
    }

    setBpm(bpm) {
        this.bpm = Math.max(40, Math.min(240, Number(bpm)));
    }

    start() {
        if (!audio.ctx) return;
        if (audio.ctx.state === 'suspended') audio.ctx.resume();
        this._ensureBus();
        if (this.isPlaying) return;

        this.isPlaying = true;
        this.currentBeat = 0;
        this.nextNoteTime = audio.ctx.currentTime + 0.05;
        this.timerId = setInterval(() => this._scheduler(), 25);
    }

    stop() {
        this.isPlaying = false;
        if (this.timerId) {
            clearInterval(this.timerId);
            this.timerId = null;
        }
        if (this.onBeat) this.onBeat(-1);
    }

    _scheduler() {
        if (!this.isPlaying || !audio.ctx) return;
        const lookahead = 0.12;
        while (this.nextNoteTime < audio.ctx.currentTime + lookahead) {
            const taal = CONFIG.TAALS[this.taalKey];
            const beatIdx = this.currentBeat % taal.beats;
            const bol = taal.bols[beatIdx];
            const isSam = beatIdx === taal.sam;
            const isKhali = taal.khali.includes(beatIdx);
            const isTali = taal.tali.includes(beatIdx);

            this._triggerBol(bol, this.nextNoteTime, isSam, isTali, isKhali);

            const uiBeat = beatIdx;
            const delayMs = Math.max(0, (this.nextNoteTime - audio.ctx.currentTime) * 1000);
            setTimeout(() => {
                if (this.isPlaying && this.onBeat) this.onBeat(uiBeat);
            }, delayMs);

            this.nextNoteTime += 60.0 / this.bpm;
            this.currentBeat = (this.currentBeat + 1) % taal.beats;
        }
    }

    _mapBolSample(bol) {
        const b = bol.toLowerCase();
        if (b === 'dhi') return 'dhin';
        if (this.buffers[b]) return b;
        if (b === 'din') return 'dhin';
        if (b === 'te') return 'ti';
        if (b === 'ka') return 'ke';
        return 'na';
    }

    _triggerBol(bol, time, isSam, isTali, isKhali) {
        const target = this._ensureBus();
        if (!target) return;

        const key = this._mapBolSample(bol);
        const sample = this.buffers[key];

        // Humanized dynamic velocity: Sam prominent, Tali balanced, subtle organic variance
        const accent = isSam ? 1.18 : (isTali ? 1.04 : (isKhali ? 0.92 : 0.96));
        const human = 0.96 + Math.random() * 0.08;

        if (sample) {
            const src = audio.ctx.createBufferSource();
            src.buffer = sample.buffer;
            // Subtle natural pitch-tie variance for acoustic feel
            src.playbackRate.setValueAtTime(0.992 + Math.random() * 0.016, time);

            const g = audio.ctx.createGain();
            g.gain.setValueAtTime(sample.normGain * accent * human, time);

            src.connect(g);
            g.connect(target);
            src.start(time);
            src.onended = () => {
                try { src.disconnect(); g.disconnect(); } catch (e) {}
            };
            return;
        }

        // Synthesized safety fallback if sample hasn't decoded
        this._triggerSynthFallback(bol.toLowerCase(), time, accent);
    }

    _triggerSynthFallback(b, time, amp) {
        const ctx = audio.ctx;
        const target = this._ensureBus();
        if (b === 'dha' || b === 'dhin' || b === 'dhi' || b === 'ge') {
            const osc = ctx.createOscillator();
            const g = ctx.createGain();
            osc.type = 'sine';
            osc.frequency.setValueAtTime(92, time);
            osc.frequency.exponentialRampToValueAtTime(118, time + 0.045);
            osc.frequency.exponentialRampToValueAtTime(68, time + 0.28);
            g.gain.setValueAtTime(0.001, time);
            g.gain.linearRampToValueAtTime(0.5 * amp, time + 0.008);
            g.gain.exponentialRampToValueAtTime(0.001, time + 0.34);
            osc.connect(g);
            g.connect(target);
            osc.start(time);
            osc.stop(time + 0.36);
        } else {
            const osc = ctx.createOscillator();
            const g = ctx.createGain();
            osc.type = 'triangle';
            osc.frequency.setValueAtTime(280, time);
            g.gain.setValueAtTime(0.001, time);
            g.gain.linearRampToValueAtTime(0.35 * amp, time + 0.004);
            g.gain.exponentialRampToValueAtTime(0.001, time + 0.22);
            osc.connect(g);
            g.connect(target);
            osc.start(time);
            osc.stop(time + 0.24);
        }
    }
}

const tabla = new TablaEngine();
