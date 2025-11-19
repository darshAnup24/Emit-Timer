import { StudyStreak } from '../types';
import { Flame, Award, Calendar } from 'lucide-react';
import { formatDistanceToNow } from 'date-fns';

interface StudyStreakProps {
  streak: StudyStreak;
}

export default function StudyStreakComponent({ streak }: StudyStreakProps) {
  return (
    <div className="bg-white p-6 rounded-xl shadow-sm border border-gray-200">
      <div className="flex items-center gap-2 mb-6">
        <Flame className="text-indigo-600" size={24} />
        <h3 className="text-xl font-semibold" style={{ color: '#37352F' }}>Study Streak</h3>
      </div>
      
      <div className="grid grid-cols-2 gap-6">
        <div>
          <div className="flex items-center gap-2 mb-2">
            <Calendar size={16} className="text-gray-500" />
            <div className="text-sm text-gray-500">Current Streak</div>
          </div>
          <div className="text-4xl font-bold text-indigo-600">{streak.currentStreak} days</div>
        </div>
        
        <div>
          <div className="flex items-center gap-2 mb-2">
            <Award size={16} className="text-gray-500" />
            <div className="text-sm text-gray-500">Best Streak</div>
          </div>
          <div className="text-4xl font-bold text-indigo-600">{streak.bestStreak} days</div>
        </div>
      </div>

      <div className="mt-6 pt-4 border-t border-gray-200">
        <div className="text-sm text-gray-500">
          Last studied {formatDistanceToNow(new Date(streak.lastStudyDate))} ago
        </div>
      </div>
    </div>
  );
}