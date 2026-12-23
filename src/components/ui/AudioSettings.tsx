import React, { useState, useRef, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Volume2,
  VolumeX,
  Music,
  Volume1,
  Settings,
  X,
  Play,
  Save,
  Check
} from 'lucide-react';
import { useSoundSystem, SoundConfig } from '../../hooks/useSoundSystem';

interface AudioSettingsProps {
  isOpen: boolean;
  onClose: () => void;
  compact?: boolean;
  isMuted?: boolean;
  toggleMute?: () => void;
  // Optional: pass parent's sound system to keep config in sync
  soundConfig?: SoundConfig;
  onUpdateConfig?: (config: Partial<SoundConfig>) => void;
  onPlaySFX?: (soundType: string) => void;
  onPlayBackgroundMP3?: (src: string) => void;
  onStopBackgroundMP3?: () => void;
}

export const AudioSettings: React.FC<AudioSettingsProps> = ({
  isOpen,
  onClose,
  compact = false,
  isMuted = false,
  toggleMute,
  soundConfig,
  onUpdateConfig,
  onPlaySFX,
  onPlayBackgroundMP3,
  onStopBackgroundMP3,
}) => {
  const fallback = useSoundSystem();
  // Use parent's sound system if provided, otherwise fall back to own instance
  const config = soundConfig ?? fallback.config;
  const updateConfig = onUpdateConfig ?? fallback.updateConfig;
  const playSFX = onPlaySFX ?? fallback.playSFX;
  const playBackgroundMP3 = onPlayBackgroundMP3 ?? fallback.playBackgroundMP3;
  const stopBackgroundMP3 = onStopBackgroundMP3 ?? fallback.stopBackgroundMP3;
  const [testingSound, setTestingSound] = useState<string | null>(null);
  const [showSaved, setShowSaved] = useState(false);
  const timersRef = useRef<ReturnType<typeof setTimeout>[]>([]);

  useEffect(() => {
    const timers = timersRef.current;
    return () => {
      timers.forEach(clearTimeout);
    };
  }, []);

  const scheduledTimeout = (fn: () => void, ms: number) => {
    const id = setTimeout(fn, ms);
    timersRef.current.push(id);
    return id;
  };

  const handleVolumeChange = (key: keyof SoundConfig, value: number) => {
    updateConfig({ [key]: value });
  };

  const handleSaveSettings = () => {
    setShowSaved(true);
    playSFX('score');
    scheduledTimeout(() => setShowSaved(false), 2000);
  };

  const handleToggle = (key: keyof SoundConfig) => {
    updateConfig({ [key]: !config[key] });
  };

  const testSound = (soundType: string) => {
    setTestingSound(soundType);
    playSFX(soundType);
    scheduledTimeout(() => setTestingSound(null), 300);
  };

  const testMusic = () => {
    if (config.music) {
      playBackgroundMP3('/matrixarcaderetrobeat.mp3');
      scheduledTimeout(() => stopBackgroundMP3(), 3000);
    }
  };

  if (compact) {
    return (
      <div className="flex items-center gap-2">
        <button
          onClick={() => handleToggle('sfx')}
          className={`p-2 rounded transition-colors ${
            config.sfx
              ? 'bg-green-900 text-green-400 hover:bg-green-800'
              : 'bg-gray-700 text-gray-400 hover:bg-gray-600'
          }`}
          aria-label={config.sfx ? 'Disable sound effects' : 'Enable sound effects'}
          aria-pressed={config.sfx as boolean}
        >
          {config.sfx ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
        </button>

        <button
          onClick={() => handleToggle('music')}
          className={`p-2 rounded transition-colors ${
            config.music
              ? 'bg-green-900 text-green-400 hover:bg-green-800'
              : 'bg-gray-700 text-gray-400 hover:bg-gray-600'
          }`}
          aria-label={config.music ? 'Disable music' : 'Enable music'}
          aria-pressed={config.music as boolean}
        >
          <Music className={`w-4 h-4 ${config.music ? 'text-green-400' : 'text-gray-400'}`} />
        </button>
      </div>
    );
  }

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 bg-black/90 z-50 flex items-center justify-center p-4"
          onClick={onClose}
        >
          <motion.div
            initial={{ scale: 0.8, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            exit={{ scale: 0.8, opacity: 0 }}
            className="kit-dialog skin-panel-dialog p-3 max-w-md w-full max-h-full overflow-y-auto font-mono"
            onClick={(e) => e.stopPropagation()}
            role="dialog"
            aria-modal="true"
            aria-labelledby="audio-settings-title"
          >
            <div className="kit-dialog__title">
              <Settings aria-hidden="true" />
              <h2 id="audio-settings-title">AUDIO SETTINGS</h2>
            </div>
            <button
              onClick={onClose}
              className="kit-dialog__close"
              aria-label="Close audio settings"
            >
              <X aria-hidden="true" />
            </button>

            {/* Master Mute Toggle - Prominent at Top */}
            {toggleMute && (
              <div className="mb-6">
                <button
                  onClick={toggleMute}
                  className={`skin-button-secondary w-full ${isMuted ? 'text-[color:var(--matrix-error)]' : ''}`}
                  title="Toggle Master Mute (V)"
                >
                  {isMuted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
                  <span>{isMuted ? 'SOUND MUTED' : 'SOUND ON'}</span>
                </button>
                <div className="text-center text-xs text-gray-400 mt-2">
                  Press V to quickly toggle mute
                </div>
              </div>
            )}

            {/* Master Volume */}
            <div className="mb-6">
              <div className="flex items-center justify-between mb-2">
                <label htmlFor="master-volume" className="text-green-400 flex items-center gap-2">
                  <Volume1 className="w-4 h-4" />
                  MASTER VOLUME
                </label>
                <span className="text-white">{Math.round(config.masterVolume * 100)}%</span>
              </div>
              <input
                id="master-volume"
                type="range"
                min="0"
                max="1"
                step="0.05"
                value={config.masterVolume}
                onChange={(e) => handleVolumeChange('masterVolume', Number(e.target.value))}
                className="w-full h-2 bg-gray-700 rounded-lg appearance-none cursor-pointer slider"
              />
            </div>

            {/* Music Settings */}
            <div className="mb-6">
              <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                <label htmlFor="music-volume" className="text-green-400 flex items-center gap-2">
                  <Music className="w-4 h-4" />
                  BACKGROUND MUSIC
                </label>
                <div className="flex items-center gap-2">
                  <button
                    onClick={testMusic}
                    className="skin-button-secondary"
                    aria-label="Test music"
                  >
                    <Play className="w-3 h-3" />
                  </button>
                  <button
                    onClick={() => handleToggle('music')}
                    className={`skin-button-secondary ${config.music ? '' : 'opacity-60'}`}
                    aria-label={config.music ? 'Disable music' : 'Enable music'}
                    aria-pressed={config.music as boolean}
                  >
                    {config.music ? 'ON' : 'OFF'}
                  </button>
                </div>
              </div>
              <input
                id="music-volume"
                type="range"
                min="0"
                max="1"
                step="0.05"
                value={config.musicVolume}
                onChange={(e) => handleVolumeChange('musicVolume', Number(e.target.value))}
                disabled={!config.music}
                className="w-full h-2 bg-gray-700 rounded-lg appearance-none cursor-pointer slider"
              />
              <div className="text-right text-xs text-gray-400 mt-1">
                {Math.round(config.musicVolume * 100)}%
              </div>
            </div>

            {/* SFX Settings */}
            <div className="mb-6">
              <div className="flex items-center justify-between mb-2">
                <label htmlFor="sfx-volume" className="text-green-400 flex items-center gap-2">
                  <Volume2 className="w-4 h-4" />
                  SOUND EFFECTS
                </label>
                <button
                  onClick={() => handleToggle('sfx')}
                  className={`skin-button-secondary ${config.sfx ? '' : 'opacity-60'}`}
                  aria-label={config.sfx ? 'Disable sound effects' : 'Enable sound effects'}
                  aria-pressed={config.sfx as boolean}
                >
                  {config.sfx ? 'ON' : 'OFF'}
                </button>
              </div>
              <input
                id="sfx-volume"
                type="range"
                min="0"
                max="1"
                step="0.05"
                value={config.sfxVolume}
                onChange={(e) => handleVolumeChange('sfxVolume', Number(e.target.value))}
                disabled={!config.sfx}
                className="w-full h-2 bg-gray-700 rounded-lg appearance-none cursor-pointer slider"
              />
              <div className="text-right text-xs text-gray-400 mt-1">
                {Math.round(config.sfxVolume * 100)}%
              </div>
            </div>

            {/* Sound Test Grid */}
            <div className="mb-6">
              <h3 className="text-green-400 text-sm mb-3">SOUND TEST</h3>
              <div className="grid grid-cols-2 gap-2">
                {['jump', 'hit', 'score', 'powerup', 'levelUp', 'combo'].map((sound) => (
                  <button
                    key={sound}
                    onClick={() => testSound(sound)}
                    disabled={!config.sfx || testingSound === sound}
                    className="skin-button-secondary w-full"
                  >
                    {testingSound === sound ? 'PLAYING...' : sound.toUpperCase()}
                  </button>
                ))}
              </div>
            </div>

            {/* Save Settings Button */}
            <div className="mb-6">
              <button
                onClick={handleSaveSettings}
                className="skin-button-primary w-full"
              >
                <AnimatePresence mode="wait">
                  {showSaved ? (
                    <motion.div
                      key="saved"
                      initial={{ scale: 0, rotate: -180 }}
                      animate={{ scale: 1, rotate: 0 }}
                      exit={{ scale: 0, rotate: 180 }}
                      className="flex items-center gap-2"
                    >
                      <Check className="w-5 h-5" />
                      <span>SETTINGS SAVED!</span>
                    </motion.div>
                  ) : (
                    <motion.div
                      key="save"
                      initial={{ scale: 0 }}
                      animate={{ scale: 1 }}
                      exit={{ scale: 0 }}
                      className="flex items-center gap-2"
                    >
                      <Save className="w-5 h-5" />
                      <span>SAVE SETTINGS</span>
                    </motion.div>
                  )}
                </AnimatePresence>
              </button>
              <div className="text-center text-xs text-gray-400 mt-2">
                Settings auto-save, but you can save manually for peace of mind
              </div>
            </div>

            {/* Matrix-themed divider */}
            <div className="flex items-center gap-2 mb-4">
              <div className="flex-1 h-px bg-green-500/30"></div>
              <span className="text-green-500 text-xs">MATRIX AUDIO v2.0</span>
              <div className="flex-1 h-px bg-green-500/30"></div>
            </div>

            {/* Info Text */}
            <div className="text-xs text-gray-400 text-center">
              Advanced Web Audio API synthesis<br />
              No external audio files required
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};

export default AudioSettings;