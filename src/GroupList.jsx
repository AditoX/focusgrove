import React, { useEffect, useState } from "react";
import {
  Pin,
  ChevronRight,
  Plus,
  Trees,
  BookOpen,
  Orbit,
  Mountain,
  Coffee,
  Telescope,
} from "lucide-react";
import { pinRoom, watchMembers } from "./cloud";
import "./group-list.css";

const symbols = [Trees, BookOpen, Orbit, Mountain, Coffee, Telescope];

function RoomCard({ room, now, uid, enter, fail }) {
  const [people, setPeople] = useState(null);
  const [unavailable, setUnavailable] = useState(false);
  useEffect(
    () => watchMembers(room.id, setPeople, () => setUnavailable(true)),
    [room.id],
  );
  const active =
    people?.filter(
      (person) =>
        person.focusStart > 0 &&
        person.focusStart <= now &&
        person.focusEnd > now,
    ) || [];
  const index =
    Array.from(room.id).reduce((sum, char) => sum + char.charCodeAt(0), 0) %
    symbols.length;
  const Symbol = symbols[index];
  return (
    <article className="room-card">
      <button className="room-open" onClick={() => enter(room.id)}>
        <span className="room-info">
          <span className={"room-art art-" + index}>
            <Symbol />
          </span>
          <span className="room-title">
            <strong>{room.name}</strong>
            <span>
              {unavailable
                ? "Unavailable"
                : people
                  ? people.length +
                    (people.length === 1 ? " member" : " members")
                  : "Loading…"}
            </span>
          </span>
          <ChevronRight />
        </span>
        <span className="room-presence">
          {unavailable ? (
            "Couldn’t load activity"
          ) : !people ? (
            "Checking activity…"
          ) : active.length ? (
            <>
              <i />
              <span className="room-faces" aria-hidden="true">
                {active.slice(0, 3).map((person) => (
                  <b key={person.id}>
                    {Array.from(person.name.trim())[0]?.toUpperCase()}
                  </b>
                ))}
              </span>
              {active.length} focusing now
            </>
          ) : (
            "Be the first to focus!"
          )}
        </span>
      </button>
      <button
        className="icon room-pin"
        aria-pressed={!!room.pinned}
        aria-label={(room.pinned ? "Unpin " : "Pin ") + room.name}
        onClick={() => pinRoom(uid, room.id, !room.pinned).catch(fail)}
      >
        <Pin fill={room.pinned ? "currentColor" : "none"} />
      </button>
    </article>
  );
}

export default function GroupList({ rooms, action, ...props }) {
  const sorted = [...rooms].sort(
    (a, b) =>
      Number(!!b.pinned) - Number(!!a.pinned) || a.name.localeCompare(b.name),
  );
  return (
    <section className="room-directory">
      <div className="row">
        <h2>Your groups</h2>
        <button className="link" onClick={() => action("create")}>
          <Plus /> Create group
        </button>
        <button className="soft" onClick={() => action("join")}>
          Join group
        </button>
      </div>
      <div className="room-list">
        {sorted.map((room) => (
          <RoomCard key={room.id} room={room} {...props} />
        ))}
      </div>
    </section>
  );
}
