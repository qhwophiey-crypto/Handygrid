/**
 * Owner: Member 4
 * Purpose: Provider working hours and availability calendar management.
 */
import React,{ useState,useEffect } from 'react';

export default function AvailabilityCalendarPage() {
  const [workingDays, setWorkingDays] = useState([
    'Monday',
    'Tuesday',
    'Wednesday',
    'Thursday',
    'Friday'
  ]);
  const [startWorkingTime, setStartWorkingTime] = useState('08:00');
  const [endWorkingTime, setEndWorkingTime] = useState('17:00');
  useEffect(() => {
  const savedSchedule = localStorage.getItem('providerSchedule');

  if (savedSchedule) {
    const schedule = JSON.parse(savedSchedule);

    setWorkingDays(schedule.workingDays || []);
    setStartWorkingTime(schedule.startWorkingTime || '08:00');
    setEndWorkingTime(schedule.endWorkingTime || '17:00' );
    setUnavailableDates(schedule.unavailableDates || []);
    setUnavailablePeriods(schedule.unavailablePeriods || []);
  } 
}, []);
  const [unavailableDates, setUnavailableDates] = useState([]);
  const [unavailablePeriods, setUnavailablePeriods] = useState([]);
  const [selectedDate, setSelectedDate] = useState('');
  const [startTime, setStartTime] = useState('');
  const [endTime, setEndTime] = useState('');
   const days = [
    'Monday',
    'Tuesday',
    'Wednesday',
    'Thursday',
    'Friday',
    'Saturday',
    'Sunday'
  ];

  const handleDayChange = (day) => {
    setWorkingDays((previousDays) =>
      previousDays.includes(day)
        ? previousDays.filter((item) => item !== day)
        : [...previousDays, day]
    );
  };
    const handleAddUnavailablePeriod = () => {
  if (!selectedDate || !startTime || !endTime) {
    alert('Please select a date, start time and end time.');
    return;
  }

  if (startTime >= endTime) {
    alert('End time must be later than start time.');
    return;
  }

  const newPeriod = {
    date: selectedDate,
    startTime: startTime,
    endTime: endTime
  };

  setUnavailablePeriods([...unavailablePeriods, newPeriod]);

  setStartTime('');
  setEndTime('');
};

  const handleSaveSchedule = () => {
  const schedule = {
    workingDays,
    startWorkingTime,
    endWorkingTime,
    unavailableDates,
    unavailablePeriods
  };

  localStorage.setItem('providerSchedule', JSON.stringify(schedule));

  alert('Working schedule saved successfully!');
};

  return (
    <div className="container py-4">
      <h1 className="text-hg-navy">My Availability</h1>

      <p className="text-muted">
        Manage your working days, hours and unavailable periods.
      </p>

      <div className="card p-4 mt-4">
        <h4>Working Days</h4>
        <p className="text-muted">
          Select the days you are available to work.
        </p>

        {days.map((day) => (
          <div className="form-check mb-2" key={day}>
            <input
              className="form-check-input"
              type="checkbox"
              id={day}
              checked={workingDays.includes(day)}
              onChange={() => handleDayChange(day)}
            />

            <label className="form-check-label" htmlFor={day}>
              {day}
            </label>
          </div>
        ))}
      </div>
        
      <div className="card p-4 mt-4">
        <h4>Working Hours</h4>
        <p className="text-muted">
          Set your daily working hours.
        </p>

        <div className="row">
          <div className="col-md-6 mb-3">
            <label className="form-label">Start Time</label>
            <input
              type="time"
              className="form-control"
              value={startWorkingTime}
              onChange={(e) => setStartWorkingTime(e.target.value)}
            />
          </div>

          <div className="col-md-6 mb-3">
            <label className="form-label">End Time</label>
            <input
              type="time"
              className="form-control"
              value={endWorkingTime}
              onChange={(e) => setEndWorkingTime(e.target.value)}
            />
          </div>
        </div>

        <button
          type="button"
          onClick={handleSaveSchedule}
          className="btn btn-primary mt-3"
        >
          Save Schedule
        </button>
      </div>

      <div className="card p-4 mt-4">
        <h4>Unavailable Dates</h4>

        <p className="text-muted">
          Select dates when you are not available to accept bookings.
        </p>

        <div className="mb-3">
          <label className="form-label">Select Date</label>
          <input
            type="date"
            className="form-control"
              value={selectedDate}
              onChange={(e) => setSelectedDate(e.target.value)}
          />
        </div>

        <button type="button"
         className="btn btn-primary"
         onClick={() => {
          if (selectedDate && !unavailableDates.includes(selectedDate)) {
            setUnavailableDates([...unavailableDates, selectedDate]);
          }
        }}
        >
          Add Unavailable Date
        </button>

        <div className="mt-3">
          <h6>Blocked Dates</h6>

          {unavailableDates.length === 0 ? (
            <p className="text-muted">
              No unavailable dates added yet.
            </p>
          ) : (
            <ul className="list-group">
              {unavailableDates.map((date) => (
                <li className="list-group-item d-flex justify-content-between align-items-center" key={date}>
                  {date}
                  <button
                      type="button"
                      className="btn btn-sm btn-outline-danger"
                      onClick={() =>
                      setUnavailableDates(
                      unavailableDates.filter((item) => item !== date)
                      )
                      }
                   >
                   Remove
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>

      </div>
        <div className="card p-4 mt-4">
  <h4>Unavailable Time Periods</h4>

  <p className="text-muted">
    Select a date above, then choose the hours you will be unavailable.
  </p>

  <div className="row">
    <div className="col-md-6 mb-3">
      <label className="form-label">Start Time</label>
      <input
        type="time"
        className="form-control"
        value={startTime}
        onChange={(e) => setStartTime(e.target.value)}
      />
    </div>

    <div className="col-md-6 mb-3">
      <label className="form-label">End Time</label>
      <input
        type="time"
        className="form-control"
        value={endTime}
        onChange={(e) => setEndTime(e.target.value)}
       />
         </div>
       </div>

     <button
      type="button"
      className="btn btn-primary"
       onClick={handleAddUnavailablePeriod}
       >
    Add Unavailable Period
  </button>
       <div className="mt-3">
  <h6>Blocked Time Periods</h6>

  {unavailablePeriods.length === 0 ? (
    <p className="text-muted">
      No unavailable time periods added yet.
    </p>
        ) : (
         <ul className="list-group">
             {unavailablePeriods.map((period, index) => (
             <li
               className="list-group-item d-flex justify-content-between align-items-center"
               key={index}
              >
               <span>
                  {period.date} — {period.startTime} to {period.endTime}
               </span>
                <button
                  type="button"
                  className="btn btn-sm btn-outline-danger"
                  onClick={() =>
                    setUnavailablePeriods(
                      unavailablePeriods.filter((_, i) => i !== index)
                    )
                  }
                >
                  Remove
                </button>
              </li>
              ))}
          </ul>
             )}
        </div>
       </div>

    </div>

  
  );
}
