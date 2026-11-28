-- Optional: made-up sample events, so the Events page is not empty.
-- Run after schema.sql. Safe to run again.
insert into public.events (id, title, date, start_time, end_time, place, link, description, visibility)
values
  ('00000000-0000-4000-8000-000000000001', 'Founder Breakfast', '2026-12-05', '09:30', '11:00',
   'Sample Café, Nuremberg', 'https://start-hub.invalid/founder-breakfast',
   'Coffee, short introductions and open conversation.', 'public'),
  ('00000000-0000-4000-8000-000000000002', 'Pitch Practice Night', '2026-12-10', '18:00', '20:30',
   'Sample Room B, Nuremberg', 'https://start-hub.invalid/pitch-night',
   'Practise a three-minute pitch and collect feedback.', 'public'),
  ('00000000-0000-4000-8000-000000000003', 'Member Planning Meeting', '2026-12-15', '19:00', null,
   'Sample Room A, Nuremberg', null, 'Members plan the next semester.', 'members'),
  ('00000000-0000-4000-8000-000000000004', 'Winter Idea Sprint', '2027-01-16', '10:00', '17:00',
   'Sample Workshop Hall, Nuremberg', 'https://start-hub.invalid/idea-sprint',
   'One day from a first idea to a first test.', 'public')
on conflict (id) do nothing;
