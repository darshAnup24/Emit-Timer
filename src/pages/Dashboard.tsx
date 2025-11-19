import { useState, useEffect } from 'react';
import { StudySession, StudyStreak, Subject } from '../types';
import PomodoroTimer from '../components/PomodoroTimer';
import StudyStreakComponent from '../components/StudyStreak';
import StudyStats from '../components/StudyStats';
import LoadingSpinner from '../components/LoadingSpinner';
import { GraduationCap } from 'lucide-react';
import { getFromStorage, setToStorage } from '../utils/storage';


export default function Dashboard() {
  const [isLoading, setIsLoading] = useState(true);
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [studyTime, setStudyTime] = useState<StudySession[]>([]);
  const [isStudyActive, setIsStudyActive] = useState(false);
  const [selectedSubject, setSelectedSubject] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [isFullscreen, setIsFullscreen] = useState(false);

  const [streak, setStreak] = useState<StudyStreak>({
    currentStreak: 0,
    bestStreak: 0,
    lastStudyDate: new Date().toISOString()
  });

  useEffect(() => {
    async function loadData() {
      try {
        const [loadedSubjects, loadedStudyTime, loadedStreak] = await Promise.all([
          getFromStorage<Subject[]>('subjects', []),
          getFromStorage<StudySession[]>('studyTime', []),
          getFromStorage<StudyStreak>('streak', {
            currentStreak: 0,
            bestStreak: 0,
            lastStudyDate: new Date().toISOString()
          })
        ]);

        setSubjects(loadedSubjects || []);
        setStudyTime(loadedStudyTime || []);
        setStreak(loadedStreak);
      } catch (error) {
        console.error('Error loading initial data:', error);
        setError('Failed to load data. Please try refreshing the page.');
      } finally {
        setIsLoading(false);
      }
    }
    loadData();
  }, []);

  // Reload subjects when component is focused (user returns to dashboard)
  useEffect(() => {
    const handleFocus = async () => {
      try {
        const loadedSubjects = await getFromStorage<Subject[]>('subjects', []);
        setSubjects(loadedSubjects || []);
      } catch (error) {
        console.error('Error reloading subjects:', error);
      }
    };

    window.addEventListener('focus', handleFocus);
    return () => window.removeEventListener('focus', handleFocus);
  }, []);

  useEffect(() => {
    if (!isLoading) {
      setToStorage('studyTime', studyTime).catch(console.error);
    }
  }, [studyTime, isLoading]);

  useEffect(() => {
    if (!isLoading) {
      setToStorage('streak', streak).catch(console.error);
    }
  }, [streak, isLoading]);

  useEffect(() => {
    if (!isLoading) {
      setToStorage('subjects', subjects).catch(console.error);
    }
  }, [subjects, isLoading]);

  // Listen for fullscreen changes
  useEffect(() => {
    const handleFullscreenChange = () => {
      setIsFullscreen(!!document.fullscreenElement);
      // Exit study mode when fullscreen is exited
      if (!document.fullscreenElement && isStudyActive) {
        setIsStudyActive(false);
      }
    };

    document.addEventListener('fullscreenchange', handleFullscreenChange);
    return () => document.removeEventListener('fullscreenchange', handleFullscreenChange);
  }, [isStudyActive]);

  const handleStudySessionComplete = (minutes: number) => {
    if (minutes <= 0) {
      console.error('Invalid study session duration');
      return;
    }

    try {
      const newSession: StudySession = {
        id: crypto.randomUUID(),
        date: new Date().toISOString(),
        durationMinutes: minutes,
        subject: selectedSubject || 'General',
      };
      setStudyTime(prev => [...prev, newSession]);
      
      // Update streak
      const today = new Date();
      today.setHours(0, 0, 0, 0);
      
      const lastStudy = new Date(streak.lastStudyDate);
      lastStudy.setHours(0, 0, 0, 0);
      
      const timeDiff = Math.floor((today.getTime() - lastStudy.getTime()) / (1000 * 60 * 60 * 24));
      
      if (timeDiff === 0) {
        // Same day - update last study date but don't change streak count
        setStreak(prev => ({
          ...prev,
          lastStudyDate: new Date().toISOString()
        }));
      } else if (timeDiff === 1) {
        // Next day - increment streak
        setStreak(prev => ({
          currentStreak: prev.currentStreak + 1,
          bestStreak: Math.max(prev.bestStreak, prev.currentStreak + 1),
          lastStudyDate: new Date().toISOString()
        }));
      } else {
        // Streak broken - reset to 1
        setStreak({
          currentStreak: 1,
          bestStreak: Math.max(streak.bestStreak, 1),
          lastStudyDate: new Date().toISOString()
        });
      }
    } catch (error) {
      console.error('Failed to handle study session completion:', error);
    } finally {
      setIsStudyActive(false);
      setSelectedSubject('');
    }
  };

  if (isLoading) {
    return <LoadingSpinner />;
  }

  if (error) {
    return (
      <div className="text-center py-12">
        <p className="text-red-600">{error}</p>
      </div>
    );
  }

  const handleTimerStart = async () => {
    setIsStudyActive(true);
    // Automatically enter fullscreen when timer starts
    if (!document.fullscreenElement) {
      try {
        await document.documentElement.requestFullscreen();
        setIsFullscreen(true);
      } catch (error) {
        console.error('Failed to enter fullscreen:', error);
      }
    }
  };

  // Fullscreen timer overlay when study is active
  if (isFullscreen && isStudyActive) {
    return (
      <div className="fixed inset-0 z-50 flex items-center justify-center" style={{ backgroundColor: '#000000' }}>
        <div className="w-full max-w-3xl px-6">
          {selectedSubject && (
            <div className="text-center mb-8">
              <p className="text-xl font-medium text-gray-300">
                Studying: <span className="text-indigo-400 font-semibold">{selectedSubject}</span>
              </p>
            </div>
          )}
          <PomodoroTimer 
            onSessionComplete={handleStudySessionComplete}
            onStart={handleTimerStart}
            onStop={() => setIsStudyActive(false)}
            isFullscreen={true}
          />
        </div>
      </div>
    );
  }

  return (
    <div>
      <div className="flex justify-between items-center mb-8">
        <div className="flex items-center gap-3">
          <GraduationCap className="text-indigo-600" size={28} />
          <h1 className="text-2xl font-bold" style={{ color: '#37352F' }}>Dashboard</h1>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 mb-8">
        <div className="lg:col-span-2 space-y-6">
          <StudyStreakComponent
            streak={streak}
          />
          
          {/* Analytics Section */}
          <StudyStats
            sessions={studyTime}
            subjects={subjects}
          />
        </div>
        <div className="space-y-4">
          <div className="bg-white p-6 rounded-xl shadow-sm border border-gray-200">
            <select
              value={selectedSubject}
              onChange={(e) => setSelectedSubject(e.target.value)}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 mb-4"
              style={{ color: '#37352F' }}
              aria-label="Select study subject"
            >
              <option value="">General Study</option>
              {subjects?.map(subject => (
                <option key={subject.id} value={subject.name}>
                  {subject.name}
                </option>
              ))}
            </select>
            <PomodoroTimer 
              onSessionComplete={handleStudySessionComplete}
              onStart={handleTimerStart}
              onStop={() => setIsStudyActive(false)}
              isFullscreen={false}
            />
          </div>
        </div>
      </div>
    </div>
  );
}