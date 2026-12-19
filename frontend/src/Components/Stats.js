import React, { useEffect, useState } from "react";
import axios from "axios";
import "./Stats.css";
import LibraryBooksIcon from "@material-ui/icons/LibraryBooks";
import LocalLibraryIcon from "@material-ui/icons/LocalLibrary";
import BookIcon from "@material-ui/icons/Book";

const useCountUp = (target) => {
    const [value, setValue] = useState(0);

    useEffect(() => {
        let frame;
        let start;
        const duration = 900;
        const safeTarget = Number.isFinite(target) ? target : 0;
        const step = (time) => {
            if (!start) start = time;
            const progress = Math.min((time - start) / duration, 1);
            const eased = 1 - Math.pow(1 - progress, 3);
            setValue(Math.round(safeTarget * eased));
            if (progress < 1) frame = requestAnimationFrame(step);
        };
        frame = requestAnimationFrame(step);
        return () => cancelAnimationFrame(frame);
    }, [target]);

    return value;
};

function StatCard({ icon, label, value, caption, tone }) {
    const display = useCountUp(value);
    return (
        <div className={`stats-block stats-tone-${tone}`}>
            <div className="stats-icon-wrap">{icon}</div>
            <div className="stats-text">
                <p className="stats-count">{display}</p>
                <p className="stats-title">{label}</p>
                <p className="stats-caption">{caption}</p>
            </div>
        </div>
    );
}

function Stats() {
    const API_URL = process.env.REACT_APP_API_URL;
    const [stats, setStats] = useState({
        totalBooks: 0,
        totalCopies: 0,
        totalMembers: 0,
        totalReservations: 0,
        activeReservations: 0,
    });
    const [error, setError] = useState("");

    useEffect(() => {
        let cancelled = false;
        const loadStats = async () => {
            try {
                const response = await axios.get(API_URL + "api/books/stats");
                if (!cancelled) {
                    const data = response.data || {};
                    setStats({
                        totalBooks: data.totalBooks || 0,
                        totalCopies: data.totalCopies || 0,
                        totalMembers: data.totalMembers || 0,
                        totalReservations: data.totalReservations || 0,
                        activeReservations: data.activeReservations || 0,
                    });
                    setError("");
                }
            } catch (err) {
                if (!cancelled) {
                    setError("Library stats are temporarily unavailable.");
                }
            }
        };
        loadStats();
        return () => {
            cancelled = true;
        };
    }, [API_URL]);

    return (
        <section className="stats-section">
            <div className="section-shell">
                {error ? (
                    <p className="home-data-status" role="status">
                        {error}
                    </p>
                ) : (
                    <div className="stats-grid">
                        <StatCard
                            icon={<LibraryBooksIcon />}
                            label="Titles on the shelves"
                            value={stats.totalBooks}
                            caption={`${stats.totalCopies} ${
                                stats.totalCopies === 1 ? "copy" : "copies"
                            } ready to borrow`}
                            tone="violet"
                        />
                        <StatCard
                            icon={<LocalLibraryIcon />}
                            label="Active readers"
                            value={stats.totalMembers}
                            caption="Students & staff members"
                            tone="amber"
                        />
                        <StatCard
                            icon={<BookIcon />}
                            label="Reservations placed"
                            value={stats.totalReservations}
                            caption={`${stats.activeReservations} currently on hold`}
                            tone="emerald"
                        />
                    </div>
                )}
            </div>
        </section>
    );
}

export default Stats;
