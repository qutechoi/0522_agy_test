/**
 * Farland Chronicle - Procedural Web Audio Synth Engine
 */

class SoundEngine {
    constructor() {
        this.ctx = null;
        this.bgmInterval = null;
        this.bgmSequence = 0;
        this.isMuted = true;
        this.mainVolume = null;
        
        // Beautiful fantasy chord progression in A minor
        // Am -> F -> G -> Em
        this.bgmChords = [
            ['A2', 'C3', 'E3', 'A3'],
            ['F2', 'A2', 'C3', 'F3'],
            ['G2', 'B2', 'D3', 'G3'],
            ['E2', 'G2', 'B2', 'E3']
        ];
        this.bgmMelody = [
            ['A4', 'C5', 'E5', 'B4', 'A4', 'E4', 'G4', 'E4'],
            ['F4', 'A4', 'C5', 'F5', 'E5', 'C5', 'D5', 'A4'],
            ['G4', 'B4', 'D5', 'G5', 'F5', 'D5', 'E5', 'B4'],
            ['E4', 'G4', 'B4', 'E5', 'D5', 'B4', 'C5', 'A4']
        ];
        
        this.frequencies = {
            'A2': 110.00, 'F2': 87.31, 'G2': 98.00, 'E2': 82.41,
            'C3': 130.81, 'E3': 164.81, 'A3': 220.00, 'F3': 174.61, 'G3': 196.00, 'B2': 123.47, 'D3': 146.83,
            'E4': 329.63, 'G4': 392.00, 'A4': 440.00, 'B4': 493.88, 'C5': 523.25, 'D5': 587.33, 'E5': 659.25, 'F5': 698.46, 'G5': 783.99,
            'C4': 261.63, 'G5': 783.99, 'C6': 1046.50, 'E6': 1318.51, 'G6': 1567.98
        };
    }

    init() {
        if (this.ctx) return;
        
        const AudioContextClass = window.AudioContext || window.webkitAudioContext;
        this.ctx = new AudioContextClass();
        
        // Main output volume node
        this.mainVolume = this.ctx.createGain();
        this.mainVolume.gain.setValueAtTime(0.18, this.ctx.currentTime); // Gentle default volume
        this.mainVolume.connect(this.ctx.destination);
    }

    toggleMute() {
        this.init();
        
        if (this.ctx.state === 'suspended') {
            this.ctx.resume();
        }

        this.isMuted = !this.isMuted;
        if (this.isMuted) {
            this.stopBGM();
        } else {
            this.startBGM();
        }
        return this.isMuted;
    }

    // Play BGM - Procedural Arpeggiator & Chord accompaniment
    startBGM() {
        if (this.isMuted) return;
        this.stopBGM();
        
        let step = 0;
        const tempo = 240; // Beat interval in ms
        
        this.bgmInterval = setInterval(() => {
            if (this.isMuted || !this.ctx) return;
            
            const chordIndex = Math.floor(step / 8) % 4;
            const melodyIndex = step % 8;
            
            // 1. Play Bass Note (on first beat of each chord group)
            if (melodyIndex === 0) {
                const chord = this.bgmChords[chordIndex];
                this.playSynthNote(this.frequencies[chord[0]], 'sawtooth', 1.2, 0.08); // Deep root bass
                this.playSynthNote(this.frequencies[chord[1]], 'triangle', 1.0, 0.05);
            }
            
            // 2. Play Arpeggiated Accompaniment
            if (melodyIndex % 2 === 0) {
                const chord = this.bgmChords[chordIndex];
                const arpeggioNote = chord[2 + (melodyIndex / 2) % 2];
                this.playSynthNote(this.frequencies[arpeggioNote], 'triangle', 0.4, 0.03);
            }

            // 3. Play Melody line
            const currentMelodyRow = this.bgmMelody[chordIndex];
            const melodyNoteName = currentMelodyRow[melodyIndex];
            const melodyFreq = this.frequencies[melodyNoteName];
            
            // Occassionally add soft delay or skip for rhythm variety
            if (Math.random() > 0.1) {
                this.playSynthNote(melodyFreq, 'sine', 0.22, 0.07, true);
            }

            step++;
        }, tempo);
    }

    stopBGM() {
        if (this.bgmInterval) {
            clearInterval(this.bgmInterval);
            this.bgmInterval = null;
        }
    }

    playSynthNote(freq, type, duration, volume, addEcho = false) {
        if (!this.ctx || this.isMuted) return;

        const osc = this.ctx.createOscillator();
        const gainNode = this.ctx.createGain();
        
        osc.type = type;
        osc.frequency.setValueAtTime(freq, this.ctx.currentTime);
        
        gainNode.gain.setValueAtTime(volume, this.ctx.currentTime);
        gainNode.gain.exponentialRampToValueAtTime(0.0001, this.ctx.currentTime + duration);
        
        osc.connect(gainNode);
        gainNode.connect(this.mainVolume);
        
        osc.start();
        osc.stop(this.ctx.currentTime + duration);

        if (addEcho) {
            // Simple synthesized delay
            const echoGain = this.ctx.createGain();
            echoGain.gain.setValueAtTime(volume * 0.4, this.ctx.currentTime + 0.15);
            echoGain.gain.exponentialRampToValueAtTime(0.0001, this.ctx.currentTime + 0.15 + duration * 0.8);
            
            const echoOsc = this.ctx.createOscillator();
            echoOsc.type = type;
            echoOsc.frequency.setValueAtTime(freq, this.ctx.currentTime + 0.15);
            
            echoOsc.connect(echoGain);
            echoGain.connect(this.mainVolume);
            
            echoOsc.start(this.ctx.currentTime + 0.15);
            echoOsc.stop(this.ctx.currentTime + 0.15 + duration);
        }
    }

    // ==========================================
    // SOUND EFFECTS SYNTHESIS
    // ==========================================

    playClick() {
        this.init();
        if (!this.ctx) return;
        this.playSynthNote(880, 'sine', 0.08, 0.15);
    }

    playHover() {
        this.init();
        if (!this.ctx) return;
        this.playSynthNote(440, 'sine', 0.04, 0.1);
    }

    // Sword slash effect: filtered rapid pitch down sweep
    playSlash() {
        this.init();
        if (!this.ctx || this.isMuted) return;

        const now = this.ctx.currentTime;
        const osc = this.ctx.createOscillator();
        const gainNode = this.ctx.createGain();

        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(1200, now);
        osc.frequency.exponentialRampToValueAtTime(100, now + 0.25);

        // Filter out extreme high ends for beefy impact
        const filter = this.ctx.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.setValueAtTime(1000, now);
        filter.frequency.exponentialRampToValueAtTime(300, now + 0.25);

        gainNode.gain.setValueAtTime(0.25, now);
        gainNode.gain.exponentialRampToValueAtTime(0.001, now + 0.28);

        osc.connect(filter);
        filter.connect(gainNode);
        gainNode.connect(this.mainVolume);

        osc.start();
        osc.stop(now + 0.3);
    }

    // Fireball magic: noise-like explosion with low-frequency rumble
    playFireball() {
        this.init();
        if (!this.ctx || this.isMuted) return;

        const now = this.ctx.currentTime;
        
        // Low oscillator sweep
        const osc = this.ctx.createOscillator();
        const oscGain = this.ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(300, now);
        osc.frequency.exponentialRampToValueAtTime(60, now + 0.4);
        
        oscGain.gain.setValueAtTime(0.35, now);
        oscGain.gain.exponentialRampToValueAtTime(0.001, now + 0.45);
        
        osc.connect(oscGain);
        oscGain.connect(this.mainVolume);
        osc.start();
        osc.stop(now + 0.5);

        // White noise crackle representing fire burning/explosion
        const bufferSize = this.ctx.sampleRate * 0.4; // 0.4 seconds
        const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
        const data = buffer.getChannelData(0);
        for (let i = 0; i < bufferSize; i++) {
            data[i] = Math.random() * 2 - 1;
        }

        const noiseNode = this.ctx.createBufferSource();
        noiseNode.buffer = buffer;

        const filter = this.ctx.createBiquadFilter();
        filter.type = 'bandpass';
        filter.frequency.setValueAtTime(400, now);
        filter.frequency.exponentialRampToValueAtTime(100, now + 0.4);

        const noiseGain = this.ctx.createGain();
        noiseGain.gain.setValueAtTime(0.2, now);
        noiseGain.gain.exponentialRampToValueAtTime(0.001, now + 0.4);

        noiseNode.connect(filter);
        filter.connect(noiseGain);
        noiseGain.connect(this.mainVolume);

        noiseNode.start();
        noiseNode.stop(now + 0.4);
    }

    // Healing Spell: Sparkling upward chimes
    playHeal() {
        this.init();
        if (!this.ctx || this.isMuted) return;

        const now = this.ctx.currentTime;
        const notes = [261.63, 329.63, 392.00, 523.25, 659.25, 783.99, 1046.50]; // Beautiful C Major upward arpeggio
        
        notes.forEach((freq, idx) => {
            const delay = idx * 0.08;
            const osc = this.ctx.createOscillator();
            const gain = this.ctx.createGain();

            osc.type = 'sine';
            osc.frequency.setValueAtTime(freq, now + delay);
            
            gain.gain.setValueAtTime(0.12, now + delay);
            gain.gain.exponentialRampToValueAtTime(0.0001, now + delay + 0.4);

            osc.connect(gain);
            gain.connect(this.mainVolume);

            osc.start(now + delay);
            osc.stop(now + delay + 0.45);
        });
    }

    // Level Up Chime: Heroic fanfare
    playLevelUp() {
        this.init();
        if (!this.ctx || this.isMuted) return;

        const now = this.ctx.currentTime;
        const fanfareNotes = [261.63, 392.00, 523.25, 659.25, 783.99, 1046.50, 1318.51]; // C major triad sweep
        
        fanfareNotes.forEach((freq, idx) => {
            const delay = idx * 0.06;
            const osc = this.ctx.createOscillator();
            const gain = this.ctx.createGain();

            osc.type = (idx === fanfareNotes.length - 1) ? 'triangle' : 'sine';
            osc.frequency.setValueAtTime(freq, now + delay);
            
            gain.gain.setValueAtTime(0.18, now + delay);
            gain.gain.exponentialRampToValueAtTime(0.001, now + delay + 0.35);

            osc.connect(gain);
            gain.connect(this.mainVolume);

            osc.start(now + delay);
            osc.stop(now + delay + 0.4);
        });
    }
}

// Global Single Instance export
const Sound = new SoundEngine();
