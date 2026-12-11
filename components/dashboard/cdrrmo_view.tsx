import { Auto_refresh } from "@/components/cdrrmo/auto_refresh";
import { has_permission } from "@/lib/auth/permissions";
import { Inbox_notifications } from "@/components/cdrrmo/inbox_notifications";
import { Pending_advisories } from "@/components/cdrrmo/pending_advisories";
import { Recent_announcements } from "@/components/cdrrmo/recent_announcements";
import { Weather_unavailable, Weather_widgets } from "@/components/cdrrmo/weather_widgets";
import type { demo_user } from "@/lib/auth/demo_users";
import { list_advisories, list_pending_advisories } from "@/lib/cdrrmo/advisories";
import { track_recent_announcements } from "@/lib/cdrrmo/announcement_tracker";
import { count_inbox_unread, list_inbox_notifications } from "@/lib/cdrrmo/notification_preferences";
import { review_queue } from "@/lib/cdrrmo/review_queue";
import { get_live_weather } from "@/lib/weather/store";
import { View_shell } from "./view_shell";
import { request_time } from "@/lib/clock";

export async function Cdrrmo_view({ user }: { user: demo_user }) {
    // One clock for the whole render, so every widget agrees on what "now" is.
    const now = request_time();
    const [{ live, status }, advisories, pending, can_publish, inbox, unread_count] = await Promise.all([
        get_live_weather(now),
        list_advisories(),
        list_pending_advisories(),
        has_permission(user.role, "announcements.publish"),
        list_inbox_notifications(user.id, 6),
        count_inbox_unread(user.id),
    ]);

    return (
        <View_shell
            eyebrow="CDRRMO Personnel"
            title={`Welcome, ${user.name}`}
            description="Monitor weather, manage class suspension advisories, and follow up on notifications."
        >
            <Auto_refresh />
            {live ? (
                <Weather_widgets snapshot={live.snapshot} stale={live.stale} details_href="/dashboard/weather" />
            ) : (
                <Weather_unavailable last_error={status.last_error} />
            )}

            <div className="grid grid-cols-1 gap-x-6 lg:grid-cols-3">
                <div className="min-w-0 lg:col-span-2">
                    <Pending_advisories
                        advisories={pending}
                        to_review_count={review_queue(advisories, "to_review", user.id).length}
                        can_publish={can_publish}
                    />
                    <Recent_announcements announcements={track_recent_announcements(advisories, now)} />
                </div>
                <aside className="min-w-0">
                    <Inbox_notifications
                        notifications={inbox}
                        unread_count={unread_count}
                        now={now}
                    />
                </aside>
            </div>
        </View_shell>
    );
}
