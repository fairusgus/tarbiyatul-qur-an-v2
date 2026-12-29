import React from 'react';
import { Clock, X } from 'lucide-react';

interface TimePickerProps {
  value: string;
  onChange: (time: string) => void;
  onClear: () => void;
  placeholder?: string;
  disabled?: boolean;
}

export default function TimePicker({ value, onChange, onClear, placeholder = 'Pilih waktu', disabled }: TimePickerProps) {
  const [showTimeSelect, setShowTimeSelect] = useState(false);
  const [selectedHour, setSelectedHour] = useState(value ? parseInt(value.split(':')[0]) : 7);
  const [selectedMinute, setSelectedMinute] = useState(value ? parseInt(value.split(':')[1]) : 0);

  const hours = Array.from({ length: 24 }, (_, i) => i.toString().padStart(2, '0'));
  const minutes = ['00', '15', '30', '45'];

  function setTime(hour: number, minute: string) {
    const timeStr = `${hour.toString().padStart(2, '0')}:${minute}`;
    onChange(timeStr);
    setSelectedHour(hour);
    setSelectedMinute(parseInt(minute));
  }

  const formatTime = (hour: number, minute: string) => {
    return `${hour.toString().padStart(2, '0')}:${minute}`;
  };

  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => setShowTimeSelect(!showTimeSelect)}
        disabled={disabled}
        className="flex items-center gap-1.5 px-2.5 py-1.5 text-xs border border-slate-300 rounded hover:bg-slate-50 disabled:opacity-50"
      >
        <Clock className="w-3 h-3" />
        {value || placeholder}
      </button>

      {showTimeSelect && (
        <div className="absolute top-full left-0 bg-white border border-slate-200 rounded-lg shadow-lg z-50 p-2">
          <div className="flex items-center justify-between mb-2">
            <button onClick={onClear} className="p-1 text-slate-500 hover:text-red-500">
              <X className="w-4 h-4" />
            </button>
          </div>
          <div className="grid grid-cols-24 gap-0 max-h-48 overflow-y-auto">
            {hours.map(h => (
              <React.Fragment key={h}>
                {minutes.map(m => (
                  <button
                    key={`${h}-${m}`}
                    type="button"
                    onClick={() => setTime(parseInt(h), m)}
                    className={`p-1 text-xs text-center transition-colors ${
                      value === formatTime(parseInt(h), m)
                        ? 'bg-blue-500 text-white'
                        : 'hover:bg-slate-100'
                    }`}
                    title={formatTime(parseInt(h), m)}
                  >
                    {formatTime(parseInt(h), m).slice(0, 5)}
                  </button>
                ))}
              </React.Fragment>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

import { useState } from 'react';