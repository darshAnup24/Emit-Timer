import { useState, useEffect, useCallback } from 'react';
import { Play, Pause, RotateCcw, Settings, Volume2, VolumeX } from 'lucide-react';
import toast from 'react-hot-toast';

interface PomodoroTimerProps {
  onSessionComplete: (minutes: number) => void;
  onStart: () => void;
  onStop: () => void;
  isFullscreen?: boolean;
}

// Study technique presets
const studyTechniques = {
  pomodoro: { name: 'Pomodoro', work: 25, break: 5, longBreak: 15, sessions: 4 },
  shortSprint: { name: '15 Min Sprint', work: 15, break: 3, longBreak: 10, sessions: 6 },
  deepWork: { name: 'Deep Work (52-17)', work: 52, break: 17, longBreak: 30, sessions: 3 },
  oneHour: { name: '1 Hour Focus', work: 60, break: 10, longBreak: 20, sessions: 3 },
  ultraFocus: { name: '90 Min Ultra', work: 90, break: 20, longBreak: 30, sessions: 2 },
  custom: { name: 'Custom', work: 25, break: 5, longBreak: 15, sessions: 4 }
};

export default function PomodoroTimer({ onSessionComplete, onStart, onStop, isFullscreen = false }: PomodoroTimerProps) {
  const [isActive, setIsActive] = useState(false);
  const [isWorkPeriod, setIsWorkPeriod] = useState(true);
  const [showSettings, setShowSettings] = useState(false);
  const [selectedTechnique, setSelectedTechnique] = useState<keyof typeof studyTechniques>('pomodoro');
  const [dailySessionsGoal, setDailySessionsGoal] = useState(8);
  const [time, setTime] = useState(25 * 60); // 25 minutes in seconds
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [settings, setSettings] = useState({
    workMinutes: 25,
    breakMinutes: 5,
    longBreakMinutes: 15,
    sessionsUntilLongBreak: 4
  });
  const [completedSessions, setCompletedSessions] = useState(0);
  const [dailyCompletedSessions, setDailyCompletedSessions] = useState(0);

  // Request notification permission on component mount
  useEffect(() => {
    if ("Notification" in window) {
      Notification.requestPermission();
    }
  }, []);

  const playSound = async (soundName: string) => {
    if (!soundEnabled) return;
    
    const soundMap: Record<string, string> = {
      'timer-start': '/sounds/timer-start.mp3',
      'work-complete': 'https://assets.mixkit.co/active_storage/sfx/2568/2568-preview.mp3',
      'break-complete': 'https://assets.mixkit.co/active_storage/sfx/2869/2869-preview.mp3'
    };

    const volumeMap: Record<string, number> = {
      'timer-start': 0.5,
      'work-complete': 0.4,
      'break-complete': 0.45
    };

    const soundPath = soundMap[soundName];
    if (!soundPath) {
      console.warn(`Sound not found: ${soundName}`);
      return;
    }

    try {
      // Pre-load and check if audio can be played
      const audio = new Audio();
      
      // Add error handling for loading
      const loadPromise = new Promise((resolve, reject) => {
        audio.addEventListener('canplaythrough', resolve, { once: true });
        audio.addEventListener('error', (e) => reject(new Error(`Failed to load sound: ${e.message}`)), { once: true });
        audio.src = soundPath;
      });

      // Wait for audio to be loaded with timeout
      await Promise.race([
        loadPromise,
        new Promise((_, reject) => setTimeout(() => reject(new Error('Sound loading timeout')), 5000))
      ]);

      audio.volume = volumeMap[soundName] || 0.5;
      
      try {
        await audio.play();
      } catch (error) {
        throw new Error('Sound playback failed');
      }
    } catch (error) {
      console.warn(`Sound playback error (${soundName}):`, error);
      // Fallback to Web Audio API beep
      if (soundName !== 'timer-start') {
        await fallbackBeep(soundName === 'work-complete' ? 800 : 600);
      }
    }
  };

  const fallbackBeep = async (frequency: number): Promise<void> => {
    try {
      const AudioContext = window.AudioContext || (window as any).webkitAudioContext;
      if (!AudioContext) {
        throw new Error('Web Audio API not supported');
      }

      const audioContext = new AudioContext();
      const oscillator = audioContext.createOscillator();
      const gainNode = audioContext.createGain();
      
      oscillator.connect(gainNode);
      gainNode.connect(audioContext.destination);
      
      oscillator.type = 'sine';
      oscillator.frequency.value = frequency;
      gainNode.gain.value = 0.1;
      
      oscillator.start();
      gainNode.gain.exponentialRampToValueAtTime(0.00001, audioContext.currentTime + 0.5);
      
      // Clean up after sound plays
      return new Promise((resolve) => {
        setTimeout(() => {
          oscillator.stop();
          audioContext.close();
          resolve();
        }, 500);
      });
    } catch (error) {
      console.warn('Fallback beep failed:', error);
      // If all sound playback fails, just show a notification
      toast.success('Timer completed!');
    }
  };

  const showNotification = (title: string, body: string) => {
    try {
      if ("Notification" in window) {
        if (Notification.permission === "granted") {
          new Notification(title, {
            body,
            icon: '/favicon.ico',
            silent: true // We'll handle sound separately
          });
        } else if (Notification.permission !== "denied") {
          Notification.requestPermission().then(permission => {
            if (permission === "granted") {
              showNotification(title, body);
            }
          });
        }
      }
    } catch (error) {
      console.warn('Notification failed:', error);
      // Fallback to toast notification
      toast.success(`${title} - ${body}`);
    }
  };

  const handlePeriodComplete = useCallback(() => {
    if (isWorkPeriod) {
      const newCompletedSessions = completedSessions + 1;
      setCompletedSessions(newCompletedSessions);
      
      // Increment daily session count
      const newDailyCompleted = dailyCompletedSessions + 1;
      setDailyCompletedSessions(newDailyCompleted);
      
      onSessionComplete(settings.workMinutes);
      
      if (newCompletedSessions % settings.sessionsUntilLongBreak === 0) {
        setTime(settings.longBreakMinutes * 60);
        playSound('work-complete');
        showNotification('Time for a Long Break! 🎉', `Great job! You've completed ${settings.sessionsUntilLongBreak} work sessions.`);
        toast.success(
          <div>
            <p className="font-medium">Time for a long break!</p>
            <p className="text-sm">You've earned it! 🎉</p>
          </div>
        );
      } else {
        setTime(settings.breakMinutes * 60);
        playSound('work-complete');
        showNotification('Break Time! ☕', 'Well done! Take a short break.');
        toast.success(
          <div>
            <p className="font-medium">Great work!</p>
            <p className="text-sm">Time for a short break ☕</p>
          </div>
        );
      }
    } else {
      setTime(settings.workMinutes * 60);
      playSound('break-complete');
      showNotification('Back to Work! 💪', 'Break is over. Let\'s get back to it!');
      toast.success(
        <div>
          <p className="font-medium">Break is over</p>
          <p className="text-sm">Let's get back to work! 💪</p>
        </div>
      );
    }
    
    setIsWorkPeriod(!isWorkPeriod);
  }, [isWorkPeriod, completedSessions, dailyCompletedSessions, settings, onSessionComplete, soundEnabled]);

  const toggleTimer = () => {
    setIsActive(!isActive);
    if (!isActive) {
      playSound('timer-start');
      onStart();
    }
    // Don't call onStop() on pause - only on reset
  };

  const resetTimer = () => {
    setIsActive(false);
    setIsWorkPeriod(true);
    setTime(settings.workMinutes * 60);
    setCompletedSessions(0);
    onStop();
  };

  const handleTechniqueChange = (technique: keyof typeof studyTechniques) => {
    setSelectedTechnique(technique);
    const preset = studyTechniques[technique];
    setSettings({
      workMinutes: preset.work,
      breakMinutes: preset.break,
      longBreakMinutes: preset.longBreak,
      sessionsUntilLongBreak: preset.sessions
    });
    setTime(preset.work * 60);
    setIsActive(false);
    setIsWorkPeriod(true);
    localStorage.setItem('pomodoroTechnique', technique);
    toast.success(`Switched to ${preset.name} technique`);
  };

  const formatTime = (timeInSeconds: number) => {
    const minutes = Math.floor(timeInSeconds / 60);
    const seconds = timeInSeconds % 60;
    return `${minutes.toString().padStart(2, '0')}:${seconds.toString().padStart(2, '0')}`;
  };

  // Load and persist daily sessions with date checking
  useEffect(() => {
    const today = new Date().toDateString();
    const storedDate = localStorage.getItem('pomodoroDate');
    const storedSessions = localStorage.getItem('pomodoroCompletedSessions');
    const storedGoal = localStorage.getItem('pomodoroSessionsGoal');
    const storedTechnique = localStorage.getItem('pomodoroTechnique') as keyof typeof studyTechniques | null;

    // Load saved technique
    if (storedTechnique && studyTechniques[storedTechnique]) {
      const preset = studyTechniques[storedTechnique];
      setSelectedTechnique(storedTechnique);
      setSettings({
        workMinutes: preset.work,
        breakMinutes: preset.break,
        longBreakMinutes: preset.longBreak,
        sessionsUntilLongBreak: preset.sessions
      });
      setTime(preset.work * 60);
    }

    if (storedDate === today && storedSessions) {
      // Same day, load saved progress
      setDailyCompletedSessions(parseInt(storedSessions));
    } else {
      // New day, reset counter
      setDailyCompletedSessions(0);
      localStorage.setItem('pomodoroDate', today);
      localStorage.setItem('pomodoroCompletedSessions', '0');
    }

    // Load saved goal
    if (storedGoal) {
      setDailySessionsGoal(parseInt(storedGoal));
    }
  }, []);

  // Save daily sessions whenever they change
  useEffect(() => {
    localStorage.setItem('pomodoroCompletedSessions', dailyCompletedSessions.toString());
  }, [dailyCompletedSessions]);

  // Save daily goal whenever it changes
  useEffect(() => {
    localStorage.setItem('pomodoroSessionsGoal', dailySessionsGoal.toString());
  }, [dailySessionsGoal]);

  useEffect(() => {
    let interval: number | undefined;

    if (isActive) {
      interval = window.setInterval(() => {
        setTime((prevTime) => {
          if (prevTime <= 1) {
            handlePeriodComplete();
            return isWorkPeriod ? settings.breakMinutes * 60 : settings.workMinutes * 60;
          }
          return prevTime - 1;
        });
      }, 1000);
    }

    return () => {
      if (interval) {
        window.clearInterval(interval);
      }
    };
  }, [isActive, isWorkPeriod, settings, handlePeriodComplete]);

  return (
    <div className="p-6" style={{ backgroundColor: '#000000', color: '#FFFFFF', borderRadius: '1rem' }}>
      <div className="flex justify-between items-center mb-6">
        <h3 className="text-lg font-semibold text-white">
          {isWorkPeriod ? 'Work Time' : 'Break Time'}
        </h3>
        <div className="flex items-center gap-2">
          <button
            onClick={() => setSoundEnabled(!soundEnabled)}
            className="p-2 text-gray-300 hover:text-white rounded-lg hover:bg-gray-800"
            aria-label={soundEnabled ? 'Disable sound' : 'Enable sound'}
          >
            {soundEnabled ? <Volume2 size={20} /> : <VolumeX size={20} />}
          </button>
          <button
            onClick={() => setShowSettings(!showSettings)}
            className="p-2 text-gray-300 hover:text-white rounded-lg hover:bg-gray-800"
            aria-label={showSettings ? 'Hide settings' : 'Show settings'}
          >
            <Settings size={20} />
          </button>
        </div>
      </div>

      {showSettings ? (
        <div className="space-y-4 max-h-96 overflow-y-auto">
          {/* Study Technique Selector */}
          <div>
            <label htmlFor="technique" className="block text-sm font-medium text-gray-300 mb-2">
              Study Technique
            </label>
            <select
              id="technique"
              value={selectedTechnique}
              onChange={(e) => handleTechniqueChange(e.target.value as keyof typeof studyTechniques)}
              className="w-full px-3 py-2 border rounded-lg text-white"
              style={{ backgroundColor: '#1a1a1a', borderColor: '#333' }}
            >
              {Object.entries(studyTechniques).map(([key, technique]) => (
                <option key={key} value={key}>
                  {technique.name} ({technique.work}m work / {technique.break}m break)
                </option>
              ))}
            </select>
            <p className="text-xs text-gray-400 mt-1">
              Choose a proven study technique or create your own
            </p>
          </div>

          {/* Daily Sessions Goal */}
          <div>
            <label htmlFor="dailyGoal" className="block text-sm font-medium text-gray-300 mb-1">
              Daily Sessions Goal
            </label>
            <input
              id="dailyGoal"
              type="number"
              value={dailySessionsGoal}
              onChange={(e) => setDailySessionsGoal(Math.max(1, Math.min(20, parseInt(e.target.value) || 1)))}
              className="w-full px-3 py-2 border rounded-lg text-white"
              style={{ backgroundColor: '#1a1a1a', borderColor: '#333' }}
              min="1"
              max="20"
            />
            <p className="text-xs text-gray-400 mt-1">
              Set how many sessions you want to complete today
            </p>
          </div>

          {/* Custom Settings (only show for custom technique) */}
          {selectedTechnique === 'custom' && (
            <>
              <div>
                <label htmlFor="workMinutes" className="block text-sm font-medium text-gray-300 mb-1">
                  Work Duration (minutes)
                </label>
                <input
                  id="workMinutes"
                  type="number"
                  value={settings.workMinutes}
                  onChange={(e) => setSettings(prev => ({ 
                    ...prev, 
                    workMinutes: Math.max(1, Math.min(120, parseInt(e.target.value) || 1))
                  }))}
                  className="w-full px-3 py-2 border rounded-lg text-white"
                  style={{ backgroundColor: '#1a1a1a', borderColor: '#333' }}
                  min="1"
                  max="120"
                />
              </div>
              <div>
                <label htmlFor="breakMinutes" className="block text-sm font-medium text-gray-300 mb-1">
                  Break Duration (minutes)
                </label>
                <input
                  id="breakMinutes"
                  type="number"
                  value={settings.breakMinutes}
                  onChange={(e) => setSettings(prev => ({ 
                    ...prev, 
                    breakMinutes: Math.max(1, Math.min(30, parseInt(e.target.value) || 1))
                  }))}
                  className="w-full px-3 py-2 border rounded-lg text-white"
                  style={{ backgroundColor: '#1a1a1a', borderColor: '#333' }}
                  min="1"
                  max="30"
                />
              </div>
              <div>
                <label htmlFor="longBreakMinutes" className="block text-sm font-medium text-gray-300 mb-1">
                  Long Break Duration (minutes)
                </label>
                <input
                  id="longBreakMinutes"
                  type="number"
                  value={settings.longBreakMinutes}
                  onChange={(e) => setSettings(prev => ({ 
                    ...prev, 
                    longBreakMinutes: Math.max(1, Math.min(60, parseInt(e.target.value) || 1))
                  }))}
                  className="w-full px-3 py-2 border rounded-lg text-white"
                  style={{ backgroundColor: '#1a1a1a', borderColor: '#333' }}
                  min="1"
                  max="60"
                />
              </div>
              <div>
                <label htmlFor="sessionsUntilBreak" className="block text-sm font-medium text-gray-300 mb-1">
                  Sessions Until Long Break
                </label>
                <input
                  id="sessionsUntilBreak"
                  type="number"
                  value={settings.sessionsUntilLongBreak}
                  onChange={(e) => setSettings(prev => ({ 
                    ...prev, 
                    sessionsUntilLongBreak: Math.max(1, Math.min(10, parseInt(e.target.value) || 1))
                  }))}
                  className="w-full px-3 py-2 border rounded-lg text-white"
                  style={{ backgroundColor: '#1a1a1a', borderColor: '#333' }}
                  min="1"
                  max="10"
                />
              </div>
            </>
          )}

          <button
            onClick={() => {
              setShowSettings(false);
              if (selectedTechnique === 'custom') {
                resetTimer();
              }
            }}
            className="w-full px-4 py-2 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700"
          >
            Save Settings
          </button>
        </div>
      ) : (
        <>
          <div className="flex flex-col items-center justify-center" style={isFullscreen ? { minHeight: '80vh' } : {}}>
            <div className={isFullscreen ? "text-9xl md:text-[20rem] font-bold text-center mb-8 text-white leading-none" : "text-6xl md:text-7xl font-bold text-center mb-8 text-white"} role="timer" aria-label={`${formatTime(time)} remaining`}>
              {formatTime(time)}
            </div>
          
            <div className={isFullscreen ? "flex justify-center gap-8 mt-8" : "flex justify-center gap-4 mt-4"}>
              <button
                onClick={toggleTimer}
                className={`${isFullscreen ? 'p-8' : 'p-4'} rounded-full shadow-lg transition-all ${
                  isActive 
                    ? 'bg-red-500 text-white hover:bg-red-600 hover:shadow-xl' 
                    : 'bg-green-500 text-white hover:bg-green-600 hover:shadow-xl'
                }`}
                aria-label={isActive ? 'Pause timer' : 'Start timer'}
              >
                {isActive ? <Pause size={isFullscreen ? 48 : 28} /> : <Play size={isFullscreen ? 48 : 28} />}
              </button>
              <button
                onClick={resetTimer}
                className={`${isFullscreen ? 'p-8' : 'p-4'} rounded-full shadow-lg bg-gray-700 text-white hover:bg-gray-600 hover:shadow-xl transition-all`}
                aria-label="Reset timer"
              >
                <RotateCcw size={isFullscreen ? 48 : 28} />
              </button>
            </div>

            <div className={isFullscreen ? "mt-12 text-center space-y-3" : "mt-6 text-center space-y-2"}>
              <div className={isFullscreen ? "text-xl text-gray-400" : "text-sm text-gray-400"}>
                Session {completedSessions % settings.sessionsUntilLongBreak + 1} of {settings.sessionsUntilLongBreak}
              </div>
              <div className={isFullscreen ? "text-lg text-gray-500" : "text-xs text-gray-500"}>
                Daily Progress: {dailyCompletedSessions} / {dailySessionsGoal} sessions
              </div>
              {dailyCompletedSessions >= dailySessionsGoal && (
                <div className={isFullscreen ? "text-lg text-green-400 font-medium" : "text-xs text-green-400 font-medium"}>
                  🎉 Daily goal achieved!
                </div>
              )}
            </div>
          </div>
        </>
      )}
    </div>
  );
}