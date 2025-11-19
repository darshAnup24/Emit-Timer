import { useState, useEffect } from 'react';
import { BellRing, Focus, X, Moon, Sun, Maximize, Minimize } from 'lucide-react';
import toast from 'react-hot-toast';

interface FocusModeProps {
  isStudyActive: boolean;
  onFocusModeChange?: (isActive: boolean, isDark: boolean, isFullscreen: boolean) => void;
}

export default function FocusMode({ isStudyActive, onFocusModeChange }: FocusModeProps) {
  const [isFocusMode, setIsFocusMode] = useState(false);
  const [showNotification, setShowNotification] = useState(false);
  const [isDarkMode, setIsDarkMode] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);

  useEffect(() => {
    if (isFocusMode && isStudyActive) {
      // Request notification permission
      if ('Notification' in window) {
        Notification.requestPermission();
      }

      // Set up focus mode reminder
      const interval = setInterval(() => {
        if ('Notification' in window && Notification.permission === 'granted') {
          new Notification('Focus Mode Active', {
            body: 'Stay focused on your studies!',
            icon: '/favicon.ico'
          });
        }
        setShowNotification(true);
      }, 10 * 60 * 1000); // Every 10 minutes

      return () => clearInterval(interval);
    }
  }, [isFocusMode, isStudyActive]);



  // Handle fullscreen changes
  useEffect(() => {
    const handleFullscreenChange = () => {
      setIsFullscreen(!!document.fullscreenElement);
    };

    document.addEventListener('fullscreenchange', handleFullscreenChange);
    return () => document.removeEventListener('fullscreenchange', handleFullscreenChange);
  }, []);

  // Notify parent component when focus mode state changes
  useEffect(() => {
    onFocusModeChange?.(isFocusMode, isDarkMode, isFullscreen);
  }, [isFocusMode, isDarkMode, isFullscreen, onFocusModeChange]);

  const toggleFocusMode = () => {
    const newFocusMode = !isFocusMode;
    setIsFocusMode(newFocusMode);
    if (newFocusMode) {
      toast.success('Focus mode activated');
    } else {
      // Exit fullscreen and reset when focus mode is disabled
      if (document.fullscreenElement) {
        document.exitFullscreen().catch(console.error);
      }
      setIsDarkMode(false);
    }
  };

  const toggleDarkMode = () => {
    const newDarkMode = !isDarkMode;
    setIsDarkMode(newDarkMode);
    toast.success(newDarkMode ? 'Dark mode activated' : 'Light mode activated');
  };

  const toggleFullscreen = async () => {
    try {
      if (!document.fullscreenElement) {
        await document.documentElement.requestFullscreen();
        toast.success('Fullscreen mode activated');
      } else {
        await document.exitFullscreen();
        toast.success('Fullscreen mode deactivated');
      }
    } catch (error) {
      toast.error('Fullscreen not supported');
    }
  };



  return (
    <div className={`relative ${isFocusMode && isDarkMode ? 'dark' : ''}`}>
      <div className="flex items-center gap-2">
        <button
          onClick={toggleFocusMode}
          className={`flex items-center gap-2 px-4 py-2 rounded-lg transition-colors ${
            isFocusMode
              ? 'bg-indigo-600 text-white'
              : 'bg-gray-100 text-gray-700 hover:bg-gray-200 dark:bg-gray-700 dark:text-gray-200'
          }`}
        >
          <Focus size={20} />
          Focus Mode
        </button>

        {isFocusMode && (
          <>
            <button
              onClick={toggleDarkMode}
              className="flex items-center gap-2 px-3 py-2 rounded-lg bg-gray-100 text-gray-700 hover:bg-gray-200 dark:bg-gray-700 dark:text-gray-200 transition-colors"
              title={isDarkMode ? 'Switch to light mode' : 'Switch to dark mode'}
            >
              {isDarkMode ? <Sun size={20} /> : <Moon size={20} />}
            </button>

            <button
              onClick={toggleFullscreen}
              className="flex items-center gap-2 px-3 py-2 rounded-lg bg-gray-100 text-gray-700 hover:bg-gray-200 dark:bg-gray-700 dark:text-gray-200 transition-colors"
              title={isFullscreen ? 'Exit fullscreen' : 'Enter fullscreen'}
            >
              {isFullscreen ? <Minimize size={20} /> : <Maximize size={20} />}
            </button>
          </>
        )}
      </div>

      {showNotification && (
        <div className={`fixed bottom-4 right-4 max-w-sm rounded-lg shadow-lg border p-4 animate-slide-up ${
          isDarkMode 
            ? 'bg-gray-800 border-gray-700 text-white' 
            : 'bg-white border-gray-200'
        }`}>
          <div className="flex items-start gap-3">
            <BellRing className="text-indigo-600" />
            <div className="flex-1">
              <h4 className="font-medium">Stay Focused!</h4>
              <p className={`text-sm ${isDarkMode ? 'text-gray-300' : 'text-gray-500'}`}>
                Remember to maintain your concentration and avoid distractions.
              </p>
            </div>
            <button
              onClick={() => setShowNotification(false)}
              className={`${isDarkMode ? 'text-gray-400 hover:text-gray-200' : 'text-gray-400 hover:text-gray-600'}`}
            >
              <X size={20} />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}