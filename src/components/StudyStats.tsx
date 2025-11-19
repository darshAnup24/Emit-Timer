import { useState, useMemo } from 'react';
import { StudySession, Subject } from '../types';
import { BarChart2, Download, Clock, TrendingUp, Target } from 'lucide-react';
import { format, startOfWeek, endOfWeek, subDays, isAfter, startOfDay } from 'date-fns';

interface StudyStatsProps {
  sessions: StudySession[];
  subjects: Subject[];
}

export default function StudyStats({ sessions, subjects }: StudyStatsProps) {
  const [timeframe, setTimeframe] = useState<'week' | 'month' | 'all'>('week');

  const getFilteredSessions = () => {
    const now = new Date();
    switch (timeframe) {
      case 'week':
        return sessions.filter(session => {
          const sessionDate = new Date(session.date);
          return sessionDate >= startOfWeek(now) && sessionDate <= endOfWeek(now);
        });
      case 'month':
        return sessions.filter(session => {
          const sessionDate = new Date(session.date);
          return sessionDate.getMonth() === now.getMonth() &&
                 sessionDate.getFullYear() === now.getFullYear();
        });
      default:
        return sessions;
    }
  };

  const exportStats = () => {
    const filteredSessions = getFilteredSessions();
    const stats = subjects.map(subject => {
      const subjectSessions = filteredSessions.filter(s => s.subject === subject.name);
      const totalMinutes = subjectSessions.reduce((acc, s) => acc + s.durationMinutes, 0);
      return {
        subject: subject.name,
        totalHours: (totalMinutes / 60).toFixed(1),
        sessionsCount: subjectSessions.length
      };
    });

    const csv = [
      ['Subject', 'Total Hours', 'Number of Sessions'],
      ...stats.map(s => [s.subject, s.totalHours, s.sessionsCount])
    ].map(row => row.join(',')).join('\n');

    const blob = new Blob([csv], { type: 'text/csv' });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `study-stats-${timeframe}-${format(new Date(), 'yyyy-MM-dd')}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    window.URL.revokeObjectURL(url);
  };

  const filteredSessions = getFilteredSessions();
  const totalFilteredMinutes = filteredSessions.reduce((acc, s) => acc + s.durationMinutes, 0);
  
  const subjectStats = subjects.map(subject => {
    const subjectSessions = filteredSessions.filter(s => s.subject === subject.name);
    const totalMinutes = subjectSessions.reduce((acc, s) => acc + s.durationMinutes, 0);
    return {
      subject,
      totalHours: totalMinutes / 60,
      percentage: totalFilteredMinutes > 0 ? (totalMinutes / totalFilteredMinutes * 100) : 0
    };
  }).sort((a, b) => b.totalHours - a.totalHours);

  // Weekly analytics
  const weeklyStats = useMemo(() => {
    const now = new Date();
    const last7Days = subDays(now, 7);
    
    const recentSessions = sessions.filter(session => 
      isAfter(new Date(session.date), last7Days)
    );
    
    const totalMinutes = recentSessions.reduce(
      (acc, session) => acc + session.durationMinutes, 
      0
    );
    
    const averageMinutesPerDay = Math.round(totalMinutes / 7);
    
    const todayStr = format(startOfDay(now), 'yyyy-MM-dd');
    const todayMinutes = recentSessions
      .filter(session => format(new Date(session.date), 'yyyy-MM-dd') === todayStr)
      .reduce((acc, session) => acc + session.durationMinutes, 0);
    
    const todaySessions = recentSessions.filter(
      session => format(new Date(session.date), 'yyyy-MM-dd') === todayStr
    ).length;
    
    const chartData = Array.from({ length: 7 }, (_, i) => {
      const date = subDays(now, 6 - i);
      const dateStr = format(date, 'yyyy-MM-dd');
      const minutes = recentSessions
        .filter(session => format(new Date(session.date), 'yyyy-MM-dd') === dateStr)
        .reduce((acc, session) => acc + session.durationMinutes, 0);
      
      return {
        date: format(date, 'EEE'),
        fullDate: format(date, 'MMM d'),
        minutes,
      };
    });
    
    const maxMinutes = Math.max(...chartData.map(d => d.minutes), 1);
    
    return {
      totalMinutes,
      averageMinutesPerDay,
      todayMinutes,
      todaySessions,
      chartData,
      maxMinutes,
    };
  }, [sessions]);

  const formatTime = (minutes: number) => {
    const hours = Math.floor(minutes / 60);
    const mins = minutes % 60;
    if (hours === 0) return `${mins}m`;
    return `${hours}h ${mins}m`;
  };

  return (
    <div className="space-y-6">
      {/* Quick Stats Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white p-4 rounded-lg shadow-sm border border-gray-200">
          <div className="flex items-center gap-2 text-indigo-600 mb-2">
            <Clock size={18} />
          </div>
          <p className="text-2xl font-bold" style={{ color: '#37352F' }}>
            {formatTime(weeklyStats.todayMinutes)}
          </p>
          <p className="text-xs text-gray-500 mt-1">Today</p>
        </div>

        <div className="bg-white p-4 rounded-lg shadow-sm border border-gray-200">
          <div className="flex items-center gap-2 text-green-600 mb-2">
            <Target size={18} />
          </div>
          <p className="text-2xl font-bold" style={{ color: '#37352F' }}>
            {weeklyStats.todaySessions}
          </p>
          <p className="text-xs text-gray-500 mt-1">Sessions</p>
        </div>

        <div className="bg-white p-4 rounded-lg shadow-sm border border-gray-200">
          <div className="flex items-center gap-2 text-blue-600 mb-2">
            <TrendingUp size={18} />
          </div>
          <p className="text-2xl font-bold" style={{ color: '#37352F' }}>
            {formatTime(weeklyStats.averageMinutesPerDay)}
          </p>
          <p className="text-xs text-gray-500 mt-1">Daily Avg</p>
        </div>

        <div className="bg-white p-4 rounded-lg shadow-sm border border-gray-200">
          <div className="flex items-center gap-2 text-purple-600 mb-2">
            <BarChart2 size={18} />
          </div>
          <p className="text-2xl font-bold" style={{ color: '#37352F' }}>
            {formatTime(weeklyStats.totalMinutes)}
          </p>
          <p className="text-xs text-gray-500 mt-1">7 Days</p>
        </div>
      </div>

      {/* Weekly Chart */}
      <div className="bg-white p-6 rounded-lg shadow-sm border border-gray-200">
        <div className="flex items-center justify-between mb-6">
          <h3 className="text-lg font-semibold" style={{ color: '#37352F' }}>
            Weekly Progress
          </h3>
          <div className="text-sm text-gray-500">
            Last 7 days
          </div>
        </div>
        
        <div className="h-48 flex items-end justify-between gap-2">
          {weeklyStats.chartData.map((day, index) => {
            const heightPercent = (day.minutes / weeklyStats.maxMinutes) * 100;
            
            return (
              <div key={index} className="flex-1 flex flex-col items-center gap-2 group">
                <div className="relative w-full">
                  <div className="absolute bottom-full left-1/2 -translate-x-1/2 mb-2 opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none z-10">
                    <div className="bg-gray-800 text-white px-3 py-2 rounded-lg text-xs whitespace-nowrap shadow-lg">
                      <div className="font-medium">{day.fullDate}</div>
                      <div className="text-gray-300">{formatTime(day.minutes)}</div>
                    </div>
                  </div>
                  
                  <div 
                    className="w-full bg-gradient-to-t from-indigo-500 to-indigo-400 rounded-t-lg transition-all hover:from-indigo-600 hover:to-indigo-500 cursor-pointer"
                    style={{ 
                      height: `${Math.max(heightPercent, 8)}px`,
                      minHeight: day.minutes > 0 ? '12px' : '4px',
                    }}
                  />
                </div>
                
                <span className="text-xs text-gray-600 font-medium">
                  {day.date}
                </span>
              </div>
            );
          })}
        </div>

        {weeklyStats.totalMinutes > 0 && (
          <div className="mt-6 pt-6 border-t border-gray-200">
            <div className="flex items-center justify-between text-sm">
              <span className="text-gray-600">Weekly Goal Progress</span>
              <span className="font-semibold text-indigo-600">
                {Math.min(100, Math.round((weeklyStats.totalMinutes / (7 * 60)) * 100))}%
              </span>
            </div>
            <div className="mt-2 h-2 bg-gray-200 rounded-full overflow-hidden">
              <div 
                className="h-full bg-gradient-to-r from-indigo-500 to-indigo-600 rounded-full transition-all duration-500"
                style={{ width: `${Math.min(100, (weeklyStats.totalMinutes / (7 * 60)) * 100)}%` }}
              />
            </div>
            <p className="text-xs text-gray-500 mt-2">
              Goal: 7 hours per week
            </p>
          </div>
        )}
      </div>

      {/* Subject Breakdown */}
      <div className="bg-white p-6 rounded-xl shadow-sm border border-gray-200">
        <div className="flex items-center justify-between mb-6">
          <div className="flex items-center gap-2">
            <BarChart2 className="text-indigo-600" />
            <h3 className="font-semibold" style={{ color: '#37352F' }}>Subject Breakdown</h3>
          </div>
          <div className="flex items-center gap-4">
            <select
              value={timeframe}
              onChange={(e) => setTimeframe(e.target.value as 'week' | 'month' | 'all')}
              className="px-3 py-1 border rounded-lg text-sm"
            >
              <option value="week">This Week</option>
              <option value="month">This Month</option>
              <option value="all">All Time</option>
            </select>
            <button
              onClick={exportStats}
              className="flex items-center gap-2 px-3 py-1 text-sm text-indigo-600 hover:text-indigo-700"
            >
              <Download size={16} />
              Export
            </button>
          </div>
        </div>

        <div className="space-y-4">
          {subjectStats.length > 0 ? (
            subjectStats.map(({ subject, totalHours, percentage }) => (
              <div key={subject.id}>
                <div className="flex justify-between items-center mb-1">
                  <div className="flex items-center gap-2">
                    <div
                      className="w-3 h-3 rounded-full"
                      style={{ backgroundColor: subject.color }}
                    />
                    <span className="font-medium" style={{ color: '#37352F' }}>{subject.name}</span>
                  </div>
                  <span className="text-sm text-gray-500">
                    {totalHours.toFixed(1)}h ({percentage.toFixed(1)}%)
                  </span>
                </div>
                <div className="h-2 bg-gray-100 rounded-full overflow-hidden">
                  <div
                    className="h-full rounded-full transition-all duration-500"
                    style={{
                      width: `${percentage}%`,
                      backgroundColor: subject.color
                    }}
                  />
                </div>
              </div>
            ))
          ) : (
            <p className="text-center text-gray-500 py-4">No study sessions yet. Start studying to see your progress!</p>
          )}
        </div>
      </div>
    </div>
  );
}