/**
 * Calendar Integration
 * 
 * This module provides functions for integrating with calendar services
 * (Google Calendar, Outlook, etc.) to manage ship dates, deadlines, and events.
 * 
 * Environment variables:
 * - CALENDAR_PROVIDER: 'google' | 'outlook' | 'ical'
 * - GOOGLE_CALENDAR_CLIENT_ID: Google OAuth client ID
 * - GOOGLE_CALENDAR_CLIENT_SECRET: Google OAuth client secret
 * - GOOGLE_CALENDAR_REFRESH_TOKEN: Google OAuth refresh token
 * - CALENDAR_ID: Calendar ID to use (optional)
 */

interface CalendarEvent {
  title: string;
  description?: string;
  startDate: Date;
  endDate?: Date;
  location?: string;
  attendees?: string[];
  reminders?: Array<{
    method: 'email' | 'popup';
    minutes: number;
  }>;
  metadata?: Record<string, any>;
}

interface CalendarEventResponse {
  eventId: string;
  calendarId: string;
  htmlLink?: string;
  iCalUID?: string;
}

/**
 * Create a calendar event
 */
export async function createCalendarEvent(
  event: CalendarEvent
): Promise<CalendarEventResponse> {
  try {
    const provider = process.env.CALENDAR_PROVIDER || 'google';

    if (provider === 'google') {
      return await createGoogleCalendarEvent(event);
    } else if (provider === 'outlook') {
      return await createOutlookCalendarEvent(event);
    } else {
      // Fallback: Generate iCal file
      return await createICalEvent(event);
    }
  } catch (error) {
    console.error('Error creating calendar event:', error);
    throw error;
  }
}

/**
 * Create Google Calendar event
 */
async function createGoogleCalendarEvent(
  event: CalendarEvent
): Promise<CalendarEventResponse> {
  const clientId = process.env.GOOGLE_CALENDAR_CLIENT_ID;
  const clientSecret = process.env.GOOGLE_CALENDAR_CLIENT_SECRET;
  const refreshToken = process.env.GOOGLE_CALENDAR_REFRESH_TOKEN;
  const calendarId = process.env.CALENDAR_ID || 'primary';

  if (!clientId || !clientSecret || !refreshToken) {
    console.log('Google Calendar: Mock event creation (no credentials configured)');
    return {
      eventId: `event-${Date.now()}`,
      calendarId,
      htmlLink: `https://calendar.google.com/event?eid=${Date.now()}`,
    };
  }

  // Get access token
  const tokenResponse = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/x-www-form-urlencoded',
    },
    body: new URLSearchParams({
      client_id: clientId,
      client_secret: clientSecret,
      refresh_token: refreshToken,
      grant_type: 'refresh_token',
    }),
  });

  if (!tokenResponse.ok) {
    throw new Error('Failed to get Google Calendar access token');
  }

  const tokenData = await tokenResponse.json();
  const accessToken = tokenData.access_token;

  // Create event
  const eventResponse = await fetch(
    `https://www.googleapis.com/calendar/v3/calendars/${calendarId}/events`,
    {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        summary: event.title,
        description: event.description,
        start: {
          dateTime: event.startDate.toISOString(),
          timeZone: 'UTC',
        },
        end: {
          dateTime: event.endDate
            ? event.endDate.toISOString()
            : new Date(event.startDate.getTime() + 60 * 60 * 1000).toISOString(), // 1 hour default
          timeZone: 'UTC',
        },
        location: event.location,
        attendees: event.attendees?.map((email) => ({ email })),
        reminders: {
          useDefault: false,
          overrides: event.reminders?.map((r) => ({
            method: r.method === 'email' ? 'email' : 'popup',
            minutes: r.minutes,
          })),
        },
        extendedProperties: {
          private: event.metadata || {},
        },
      }),
    }
  );

  if (!eventResponse.ok) {
    const errorData = await eventResponse.json().catch(() => ({}));
    throw new Error(`Google Calendar error: ${errorData.error?.message || eventResponse.statusText}`);
  }

  const eventData = await eventResponse.json();
  return {
    eventId: eventData.id,
    calendarId: eventData.organizer?.email || calendarId,
    htmlLink: eventData.htmlLink,
    iCalUID: eventData.iCalUID,
  };
}

/**
 * Create Outlook Calendar event
 */
async function createOutlookCalendarEvent(
  event: CalendarEvent
): Promise<CalendarEventResponse> {
  // Similar implementation for Outlook/Microsoft Graph API
  console.log('Outlook Calendar: Not yet implemented');
  return {
    eventId: `outlook-event-${Date.now()}`,
    calendarId: 'outlook',
  };
}

/**
 * Create iCal event (fallback)
 */
async function createICalEvent(
  event: CalendarEvent
): Promise<CalendarEventResponse> {
  // Generate iCal format string
  const iCalContent = generateICalContent(event);
  
  // In a real implementation, this might be saved to a file or returned as a download
  console.log('iCal event generated:', iCalContent);
  
  return {
    eventId: `ical-event-${Date.now()}`,
    calendarId: 'ical',
  };
}

/**
 * Generate iCal content
 */
function generateICalContent(event: CalendarEvent): string {
  const formatDate = (date: Date): string => {
    return date.toISOString().replace(/[-:]/g, '').split('.')[0] + 'Z';
  };

  const endDate = event.endDate || new Date(event.startDate.getTime() + 60 * 60 * 1000);
  
  let ical = 'BEGIN:VCALENDAR\n';
  ical += 'VERSION:2.0\n';
  ical += 'PRODID:-//ERMT Platform//EN\n';
  ical += 'BEGIN:VEVENT\n';
  ical += `UID:${Date.now()}@export-trade-platform.com\n`;
  ical += `DTSTART:${formatDate(event.startDate)}\n`;
  ical += `DTEND:${formatDate(endDate)}\n`;
  ical += `SUMMARY:${event.title}\n`;
  if (event.description) {
    ical += `DESCRIPTION:${event.description.replace(/\n/g, '\\n')}\n`;
  }
  if (event.location) {
    ical += `LOCATION:${event.location}\n`;
  }
  ical += 'END:VEVENT\n';
  ical += 'END:VCALENDAR\n';
  
  return ical;
}

/**
 * Update a calendar event
 */
export async function updateCalendarEvent(
  eventId: string,
  event: Partial<CalendarEvent>
): Promise<CalendarEventResponse> {
  try {
    const provider = process.env.CALENDAR_PROVIDER || 'google';
    
    if (provider === 'google') {
      // Similar to createGoogleCalendarEvent but with PUT/PATCH
      console.log('Google Calendar: Update event (not yet fully implemented)');
      return {
        eventId,
        calendarId: process.env.CALENDAR_ID || 'primary',
      };
    }
    
    throw new Error('Update not implemented for this calendar provider');
  } catch (error) {
    console.error('Error updating calendar event:', error);
    throw error;
  }
}

/**
 * Delete a calendar event
 */
export async function deleteCalendarEvent(eventId: string): Promise<void> {
  try {
    const provider = process.env.CALENDAR_PROVIDER || 'google';
    
    if (provider === 'google') {
      const clientId = process.env.GOOGLE_CALENDAR_CLIENT_ID;
      const clientSecret = process.env.GOOGLE_CALENDAR_CLIENT_SECRET;
      const refreshToken = process.env.GOOGLE_CALENDAR_REFRESH_TOKEN;
      const calendarId = process.env.CALENDAR_ID || 'primary';

      if (!clientId || !clientSecret || !refreshToken) {
        console.log('Google Calendar: Mock event deletion (no credentials configured)');
        return;
      }

      // Get access token and delete event
      // Implementation similar to createGoogleCalendarEvent
      console.log('Google Calendar: Delete event (not yet fully implemented)');
      return;
    }
    
    throw new Error('Delete not implemented for this calendar provider');
  } catch (error) {
    console.error('Error deleting calendar event:', error);
    throw error;
  }
}
