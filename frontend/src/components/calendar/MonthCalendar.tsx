import { useCallback, useEffect, useMemo, useState } from "react";
import type { KeyboardEvent } from "react";
import { CalendarGrid } from "@/components/calendar/CalendarGrid";
import { SelectedDatePanel } from "@/components/calendar/SelectedDatePanel";
import { TodayHighlightsBar } from "@/components/calendar/TodayHighlightsBar";
import { EventDetailsModal } from "@/components/events/EventDetailsModal";
import { EventForm } from "@/components/events/EventForm";
import { EventModalDialog } from "@/components/events/EventModalDialog";
import { NoteDetailModal } from "@/components/notes/NoteDetailModal";
import { NoteEditorModal } from "@/components/notes/NoteEditorModal";
import { PhotoFullscreenViewer } from "@/components/photos/PhotoFullscreenViewer";
import { useCalendarEngine, useEvents, useFestivals, useNotes, usePhotosByDateRange } from "@/hooks";
import { useCalendarStore } from "@/store";
import type { EventFormValues, EventItem, NoteItem, PhotoAttachmentItem } from "@/types";
import { addDays, dateKey } from "@/utils/calendar";

export function MonthCalendar() {
  const { month, weekdayLabels, direction, setVisibleMonth } = useCalendarEngine();
  const requestedDate = useCalendarStore((state) => state.requestedDate);
  const setRequestedDate = useCalendarStore((state) => state.setRequestedDate);
  const [selectedDate, setSelectedDate] = useState<Date | null>(null);
  const [isDetailsOpen, setDetailsOpen] = useState(false);

  // Consume external date navigation requests (e.g. from Global Search or Push Notification clicks)
  useEffect(() => {
    if (requestedDate) {
      setSelectedDate(requestedDate);
      setDetailsOpen(true);
      setRequestedDate(null);
    }
  }, [requestedDate, setRequestedDate]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const params = new URLSearchParams(window.location.search);
    const dateParam = params.get("date");
    if (dateParam && /^\d{4}-\d{2}-\d{2}$/.test(dateParam)) {
      const [y, m, d] = dateParam.split("-").map(Number);
      const target = new Date(y, m - 1, d, 12, 0, 0);
      setVisibleMonth(target);
      setSelectedDate(target);
      setDetailsOpen(true);
      window.history.replaceState({}, "", window.location.pathname);
    }
  }, [setVisibleMonth]);

  // Event Modals state
  const [isCreateEventOpen, setIsCreateEventOpen] = useState(false);
  const [editingEvent, setEditingEvent] = useState<EventItem | null>(null);
  const [viewingEvent, setViewingEvent] = useState<EventItem | null>(null);

  // Note Modals state
  const [isCreateNoteOpen, setIsCreateNoteOpen] = useState(false);
  const [editingNote, setEditingNote] = useState<NoteItem | null>(null);
  const [viewingNote, setViewingNote] = useState<NoteItem | null>(null);

  // Fullscreen Photo Viewer state
  const [photoViewerState, setPhotoViewerState] = useState<{
    photos: PhotoAttachmentItem[];
    index: number;
  } | null>(null);

  // Calculate visible date range for month
  const startDateStr = useMemo(
    () => (month.days[0] ? month.days[0].date.toISOString() : undefined),
    [month.days]
  );
  const endDateStr = useMemo(
    () =>
      month.days[month.days.length - 1]
        ? month.days[month.days.length - 1].date.toISOString()
        : undefined,
    [month.days]
  );

  const { events, createEvent, updateEvent, deleteEvent } = useEvents(
    startDateStr,
    endDateStr
  );

  const { notes, createNote, updateNote, deleteNote } = useNotes(
    startDateStr,
    endDateStr
  );

  const { photosByDate } = usePhotosByDateRange(
    startDateStr,
    endDateStr
  );

  const visibleStartKey = month.days[0]?.dateKey;
  const visibleEndKey = month.days[month.days.length - 1]?.dateKey;
  const { festivalsByDate } = useFestivals({
    dateStart: visibleStartKey,
    dateEnd: visibleEndKey,
  });

  // Group events by YYYY-MM-DD
  const eventsByDate = useMemo(() => {
    const map: Record<string, EventItem[]> = {};
    for (const evt of events) {
      const key = dateKey(new Date(evt.startAt));
      if (!map[key]) map[key] = [];
      map[key].push(evt);
    }
    return map;
  }, [events]);

  // Group notes by YYYY-MM-DD
  const notesByDate = useMemo(() => {
    const map: Record<string, NoteItem[]> = {};
    for (const note of notes) {
      const key = dateKey(new Date(note.date));
      if (!map[key]) map[key] = [];
      map[key].push(note);
    }
    return map;
  }, [notes]);

  const selectedDateEvents = useMemo(() => {
    if (!selectedDate) return [];
    return eventsByDate[dateKey(selectedDate)] || [];
  }, [eventsByDate, selectedDate]);

  const selectedDateNotes = useMemo(() => {
    if (!selectedDate) return [];
    return notesByDate[dateKey(selectedDate)] || [];
  }, [notesByDate, selectedDate]);

  const selectedDateFestivals = useMemo(() => {
    if (!selectedDate) return [];
    return festivalsByDate[dateKey(selectedDate)] || [];
  }, [festivalsByDate, selectedDate]);

  const selectedDatePhotos = useMemo(() => {
    if (!selectedDate) return [];
    return photosByDate[dateKey(selectedDate)] || [];
  }, [photosByDate, selectedDate]);

  const selectDate = useCallback(
    (date: Date) => {
      setSelectedDate(date);
      setDetailsOpen(true);
      if (date.getMonth() !== month.month || date.getFullYear() !== month.year) {
        setVisibleMonth(date);
      }
    },
    [month.month, month.year, setVisibleMonth]
  );

  const moveSelection = useCallback(
    (days: number) => {
      const baseDate = selectedDate ?? new Date(month.year, month.month, 1);
      const nextDate = addDays(baseDate, days);
      setSelectedDate(nextDate);
      if (nextDate.getMonth() !== month.month || nextDate.getFullYear() !== month.year) {
        setVisibleMonth(nextDate);
      }
    },
    [month.month, month.year, selectedDate, setVisibleMonth]
  );

  const handleKeyDown = useCallback(
    (event: KeyboardEvent<HTMLDivElement>) => {
      const keyActions: Record<string, number> = {
        ArrowLeft: -1,
        ArrowRight: 1,
        ArrowUp: -7,
        ArrowDown: 7,
      };

      if (event.key in keyActions) {
        event.preventDefault();
        moveSelection(keyActions[event.key]);
        return;
      }

      if (event.key === "Enter" && selectedDate) {
        event.preventDefault();
        setDetailsOpen(true);
      }

      if (event.key === "Escape") {
        event.preventDefault();
        setDetailsOpen(false);
        setSelectedDate(null);
      }
    },
    [moveSelection, selectedDate]
  );

  async function handleCreateEventSubmit(values: EventFormValues) {
    await createEvent(values);
    setIsCreateEventOpen(false);
  }

  async function handleEditEventSubmit(values: EventFormValues) {
    if (!editingEvent) return;
    await updateEvent(editingEvent.id, values);
    setEditingEvent(null);
  }

  async function handleCreateNoteSave(values: { title?: string; emoji?: string; content: string; date: string }) {
    return createNote(values);
  }

  async function handleEditNoteSave(values: { title?: string; emoji?: string; content: string; date: string }) {
    if (!editingNote) return;
    return updateNote(editingNote.id, values);
  }

  return (
    <div className="flex h-[calc(100dvh-12.25rem)] min-h-[26rem] min-w-0 gap-4 md:h-[calc(100dvh-10.25rem)] lg:h-[calc(100dvh-6.75rem)] lg:gap-5">
      <div className="flex min-h-0 min-w-0 flex-1 flex-col">
        <div className="shrink-0">
          <TodayHighlightsBar
            events={events}
            notes={notes}
            festivalsByDate={festivalsByDate}
            photosByDate={photosByDate}
            onJumpToDate={selectDate}
            onEventClick={(evt) => setViewingEvent(evt)}
            onNoteClick={(note) => setViewingNote(note)}
            onPhotoClick={(photos, index = 0) => setPhotoViewerState({ photos, index })}
          />
        </div>
        <CalendarGrid
          month={month}
          weekdayLabels={weekdayLabels}
          direction={direction}
          selectedDate={selectedDate}
          eventsByDate={eventsByDate}
          notesByDate={notesByDate}
          festivalsByDate={festivalsByDate}
          photosByDate={photosByDate}
          onSelectDate={selectDate}
          onEventClick={(evt) => setViewingEvent(evt)}
          onPhotoClick={(photos) => setPhotoViewerState({ photos, index: 0 })}
          onKeyDown={handleKeyDown}
        />
      </div>

      <SelectedDatePanel
        selectedDate={selectedDate}
        events={selectedDateEvents}
        notes={selectedDateNotes}
        festivals={selectedDateFestivals}
        photos={selectedDatePhotos}
        isOpen={isDetailsOpen}
        onClose={() => setDetailsOpen(false)}
        onAddEvent={() => setIsCreateEventOpen(true)}
        onAddNote={() => setIsCreateNoteOpen(true)}
        onEventClick={(evt) => setViewingEvent(evt)}
        onNoteClick={(note) => setViewingNote(note)}
        onPhotoClick={(photos, index = 0) => setPhotoViewerState({ photos, index })}
        onJumpToDate={selectDate}
      />

      {/* Create Event Modal */}
      <EventModalDialog
        open={isCreateEventOpen}
        title="Create New Event"
        onClose={() => setIsCreateEventOpen(false)}
      >
        <EventForm
          initialDate={selectedDate}
          onSubmit={handleCreateEventSubmit}
          onCancel={() => setIsCreateEventOpen(false)}
          submitLabel="Create Event"
        />
      </EventModalDialog>

      {/* Edit Event Modal */}
      <EventModalDialog
        open={editingEvent !== null}
        title="Edit Event"
        onClose={() => setEditingEvent(null)}
      >
        {editingEvent && (
          <EventForm
            eventId={editingEvent.id}
            initialValues={{
              calendarId: editingEvent.calendarId,
              title: editingEvent.title,
              description: editingEvent.description,
              emoji: editingEvent.emoji,
              highlightColor: editingEvent.highlightColor,
              highlightStyle: editingEvent.highlightStyle,
              startAt: editingEvent.startAt,
              endAt: editingEvent.endAt,
              isAllDay: editingEvent.isAllDay,
              location: editingEvent.location,
              priority: editingEvent.priority,
              recurrenceRule: editingEvent.recurrenceRule || "none",
              recurrenceEnd: editingEvent.recurrenceEnd,
            }}
            onSubmit={handleEditEventSubmit}
            onCancel={() => setEditingEvent(null)}
            submitLabel="Save Changes"
          />
        )}
      </EventModalDialog>

      {/* View Event Details Modal */}
      <EventDetailsModal
        event={viewingEvent}
        onClose={() => setViewingEvent(null)}
        onEdit={(evt) => {
          setViewingEvent(null);
          setEditingEvent(evt);
        }}
        onDelete={async (id) => {
          await deleteEvent(id);
          setViewingEvent(null);
        }}
      />

      {/* Create Note Modal */}
      <NoteEditorModal
        open={isCreateNoteOpen}
        initialDate={selectedDate}
        onSave={handleCreateNoteSave}
        onClose={() => setIsCreateNoteOpen(false)}
      />

      {/* Edit Note Modal */}
      <NoteEditorModal
        open={editingNote !== null}
        note={editingNote}
        onSave={handleEditNoteSave}
        onClose={() => setEditingNote(null)}
      />

      {/* View Note Detail Modal */}
      <NoteDetailModal
        note={viewingNote}
        onClose={() => setViewingNote(null)}
        onEdit={(note) => {
          setViewingNote(null);
          setEditingNote(note);
        }}
        onDelete={async (id) => {
          await deleteNote(id);
          setViewingNote(null);
        }}
      />

      {/* Fullscreen Photo Viewer */}
      <PhotoFullscreenViewer
        photos={photoViewerState?.photos ?? []}
        initialIndex={photoViewerState?.index ?? 0}
        open={photoViewerState !== null}
        onClose={() => setPhotoViewerState(null)}
        onOpenNote={(noteId) => {
          const found = notes.find((n) => n.id === noteId);
          if (found) setViewingNote(found);
        }}
      />
    </div>
  );
}
