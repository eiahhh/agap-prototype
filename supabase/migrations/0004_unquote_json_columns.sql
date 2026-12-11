-- JSON columns written before the driver fix were saved as quoted text ("{\"a\":1}") instead of objects.
-- Turns each of those back into the object it holds. Rows that are already objects are left alone.
update advisories set revisions = (revisions #>> '{}')::jsonb where jsonb_typeof(revisions) = 'string';
update advisories set review = (review #>> '{}')::jsonb where jsonb_typeof(review) = 'string';
update advisories set review_log = (review_log #>> '{}')::jsonb where jsonb_typeof(review_log) = 'string';
update backups set data = (data #>> '{}')::jsonb where jsonb_typeof(data) = 'string';
update weather_readings set snapshot = (snapshot #>> '{}')::jsonb where jsonb_typeof(snapshot) = 'string';
update weather_readings set stations = (stations #>> '{}')::jsonb where jsonb_typeof(stations) = 'string';
update weather_readings set outlook = (outlook #>> '{}')::jsonb where jsonb_typeof(outlook) = 'string';
