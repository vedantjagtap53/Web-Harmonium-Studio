// recording.js - Lossless WAV Studio Recorder + Key Event Replay

class Recorder {
    constructor() {
        this.isRecording = false;
        this.isPlaying = false;
        this.events = [];
        this.startTime = 0;
        this.activeNotes = {};

        this.timerInterval = null;
        this.uiStatus = document.getElementById('recording-status');
        this.uiTime = document.getElementById('recording-time');

        // PCM Capture for lossless WAV export
        this.leftChunks = [];
        this.rightChunks = [];
        this.totalSamples = 0;
        this.scriptNode = null;
        this.recMixGain = null;
        this.tablaRecTap = null;
        this.includeTabla = true;
        this.micStream = null;
        this.micSource = null;
        this.wavBlob = null;
    }

    setIncludeTabla(enabled) {
        this.includeTabla = Boolean(enabled);
        if (this.tablaRecTap && audio.ctx) {
            this.tablaRecTap.gain.setTargetAtTime(this.includeTabla ? 1.0 : 0.0, audio.ctx.currentTime, 0.015);
        }
    }

    async startRecording(withMic = false) {
        if (!audio.ctx) return;
        if (audio.ctx.state === 'suspended') await audio.ctx.resume();

        this.events = [];
        this.activeNotes = {};
        this.leftChunks = [];
        this.rightChunks = [];
        this.totalSamples = 0;
        this.wavBlob = null;
        this.startTime = audio.ctx.currentTime;
        this.isRecording = true;

        this.recMixGain = audio.ctx.createGain();
        this.recMixGain.gain.value = 1.0;
        audio.masterGain.connect(this.recMixGain);

        // Optional Tabla stem into recording bus (speaker playback remains unaffected)
        if (typeof tabla !== 'undefined' && tabla._ensureBus) {
            tabla._ensureBus();
            if (tabla.recordSend) {
                this.tablaRecTap = audio.ctx.createGain();
                this.tablaRecTap.gain.value = this.includeTabla ? 1.0 : 0.0;
                tabla.recordSend.connect(this.tablaRecTap);
                this.tablaRecTap.connect(this.recMixGain);
            }
        }

        if (withMic) {
            try {
                this.micStream = await navigator.mediaDevices.getUserMedia({ audio: true });
                this.micSource = audio.ctx.createMediaStreamSource(this.micStream);
                // Mix mic into recording stream only (not speakers) to avoid feedback
                this.micSource.connect(this.recMixGain);
            } catch (err) {
                console.error('Microphone access denied:', err);
                alert('Microphone access denied or unavailable. Recording instrument audio only.');
            }
        }

        // Capture PCM stereo stream directly from Web Audio
        this.scriptNode = audio.ctx.createScriptProcessor(4096, 2, 2);
        const silentOut = audio.ctx.createGain();
        silentOut.gain.value = 0;

        this.scriptNode.onaudioprocess = (e) => {
            if (!this.isRecording) return;
            const inL = e.inputBuffer.getChannelData(0);
            const inR = e.inputBuffer.numberOfChannels > 1 ? e.inputBuffer.getChannelData(1) : inL;
            this.leftChunks.push(new Float32Array(inL));
            this.rightChunks.push(new Float32Array(inR));
            this.totalSamples += inL.length;
        };

        this.recMixGain.connect(this.scriptNode);
        this.scriptNode.connect(silentOut);
        silentOut.connect(audio.ctx.destination);
        this._silentOut = silentOut;

        this.uiStatus.classList.remove('hidden');
        let seconds = 0;
        this.uiTime.textContent = '00:00';
        this.timerInterval = setInterval(() => {
            seconds++;
            const m = String(Math.floor(seconds / 60)).padStart(2, '0');
            const s = String(seconds % 60).padStart(2, '0');
            this.uiTime.textContent = `${m}:${s}`;
        }, 1000);
    }

    stopRecording() {
        if (!this.isRecording) return;
        this.isRecording = false;
        clearInterval(this.timerInterval);
        this.uiStatus.classList.add('hidden');

        const now = audio.ctx.currentTime - this.startTime;
        for (const note of Object.keys(this.activeNotes)) {
            this.events.push({ note: parseInt(note, 10), action: 'stop', time: now });
        }
        this.activeNotes = {};

        try {
            if (this.scriptNode) {
                this.scriptNode.disconnect();
                this.scriptNode.onaudioprocess = null;
                this.scriptNode = null;
            }
            if (this._silentOut) {
                this._silentOut.disconnect();
                this._silentOut = null;
            }
            if (this.recMixGain) {
                audio.masterGain.disconnect(this.recMixGain);
                if (this.tablaRecTap) {
                    if (typeof tabla !== 'undefined' && tabla.recordSend) {
                        tabla.recordSend.disconnect(this.tablaRecTap);
                    }
                    this.tablaRecTap.disconnect();
                    this.tablaRecTap = null;
                }
                if (this.micSource) {
                    this.micSource.disconnect(this.recMixGain);
                    this.micSource = null;
                }
                this.recMixGain.disconnect();
                this.recMixGain = null;
            }
            if (this.micStream) {
                this.micStream.getTracks().forEach(t => t.stop());
                this.micStream = null;
            }
        } catch (e) {
            console.warn('Recorder cleanup warning:', e);
        }

        if (this.totalSamples > 0) {
            this.wavBlob = this._encodeWav(this.leftChunks, this.rightChunks, this.totalSamples, audio.ctx.sampleRate);
        }
    }

    _encodeWav(leftChunks, rightChunks, totalSamples, sampleRate) {
        const buffer = new ArrayBuffer(44 + totalSamples * 4);
        const view = new DataView(buffer);

        const writeStr = (offset, str) => {
            for (let i = 0; i < str.length; i++) {
                view.setUint8(offset + i, str.charCodeAt(i));
            }
        };

        writeStr(0, 'RIFF');
        view.setUint32(4, 36 + totalSamples * 4, true);
        writeStr(8, 'WAVE');
        writeStr(12, 'fmt ');
        view.setUint32(16, 16, true);
        view.setUint16(20, 1, true); // PCM
        view.setUint16(22, 2, true); // Stereo
        view.setUint32(24, sampleRate, true);
        view.setUint32(28, sampleRate * 4, true);
        view.setUint16(32, 4, true);
        view.setUint16(34, 16, true);
        writeStr(36, 'data');
        view.setUint32(40, totalSamples * 4, true);

        let offset = 44;
        for (let c = 0; c < leftChunks.length; c++) {
            const L = leftChunks[c];
            const R = rightChunks[c];
            for (let i = 0; i < L.length; i++) {
                const sl = Math.max(-1, Math.min(1, L[i]));
                const sr = Math.max(-1, Math.min(1, R[i]));
                view.setInt16(offset, sl < 0 ? sl * 0x8000 : sl * 0x7FFF, true);
                view.setInt16(offset + 2, sr < 0 ? sr * 0x8000 : sr * 0x7FFF, true);
                offset += 4;
            }
        }

        return new Blob([buffer], { type: 'audio/wav' });
    }

    recordNoteOn(midiNote) {
        if (!this.isRecording || !audio.ctx) return;
        const now = audio.ctx.currentTime - this.startTime;
        this.events.push({ note: midiNote, action: 'start', time: now });
        this.activeNotes[midiNote] = true;
    }

    recordNoteOff(midiNote) {
        if (!this.isRecording || !audio.ctx || !this.activeNotes[midiNote]) return;
        const now = audio.ctx.currentTime - this.startTime;
        this.events.push({ note: midiNote, action: 'stop', time: now });
        delete this.activeNotes[midiNote];
    }

    async playRecording(onProgress, onComplete) {
        if (this.events.length === 0 || this.isPlaying) return;
        this.isPlaying = true;
        audio.stopAll();
        ui.clearAllKeys();

        const duration = this.events[this.events.length - 1]?.time || 0;
        const pStartTime = audio.ctx.currentTime;
        let index = 0;

        const checkQueue = () => {
            if (!this.isPlaying) return;
            const now = audio.ctx.currentTime - pStartTime;
            if (onProgress && duration > 0) onProgress(Math.min(1, now / duration));

            while (index < this.events.length && this.events[index].time <= now) {
                const ev = this.events[index];
                if (ev.action === 'start') {
                    audio.playNote(ev.note);
                    ui.activateKey(ev.note);
                } else {
                    audio.stopNote(ev.note);
                    ui.deactivateKey(ev.note);
                }
                index++;
            }

            if (index < this.events.length) {
                requestAnimationFrame(checkQueue);
            } else {
                this.isPlaying = false;
                if (onComplete) onComplete();
            }
        };

        requestAnimationFrame(checkQueue);
    }

    stopPlayback() {
        this.isPlaying = false;
        audio.stopAll();
        ui.clearAllKeys();
    }

    downloadWav() {
        if (!this.wavBlob) return;
        const url = URL.createObjectURL(this.wavBlob);
        const a = document.createElement('a');
        a.style.display = 'none';
        a.href = url;
        a.download = `webharmoniumstudio_${new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-')}.wav`;
        document.body.appendChild(a);
        a.click();
        setTimeout(() => {
            document.body.removeChild(a);
            URL.revokeObjectURL(url);
        }, 200);
    }
}

const recorder = new Recorder();
