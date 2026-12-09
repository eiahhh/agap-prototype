-- Who reviewed, edited, archived or caused something is history: it must survive the account
-- being removed (for example by a backup restore), so these columns keep the id without a foreign key.

alter table account_requests drop constraint account_requests_reviewed_by_fkey;
alter table advisories drop constraint advisories_updated_by_fkey;
alter table advisories drop constraint advisories_archived_by_fkey;
alter table notifications drop constraint notifications_actor_id_fkey;
