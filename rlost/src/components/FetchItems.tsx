import { useEffect, useMemo, useState } from "react";
import { dataConnect } from "../firebase";
import { listFoundItems, type ListFoundItemsData } from "@dataconnect/generated";
import { listLostItems, type ListLostItemsData } from "@dataconnect/generated";
import styles from "./FetchItems.module.css";

export default function FetchFoundItems() {
    const [items, setItems] = useState<{
        found: ListFoundItemsData["items"];
        lost: ListLostItemsData["items"];
    } | null>(null);
    const [error, setError] = useState<string | null>(null);

    useEffect(() => {
        let ignore = false;

        async function fetchItems() {
            try {
                const [foundResult, lostResult] = await Promise.all([
                    listFoundItems(dataConnect),
                listLostItems(dataConnect),
                ]);
            if (!ignore) {
                setItems({
                    found: foundResult.data.items,
                    lost: lostResult.data.items,
                });
            }
            } catch (error) {
            console.error("Community stats failed to load:", error);
            if (!ignore) setError("Community stats are temporarily unavailable.");
            }
        }

        void fetchItems();
        return () => { ignore = true; };
    }, []);

    const stats = useMemo(() => {
        if (!items) return null;

        const now = new Date();
        const currentMonth = now.getMonth();
        const currentYear = now.getFullYear();
        const lostThisMonth = items.lost.filter((item) => {
        if (!item.createdAt) return false;
        const date = new Date(item.createdAt);
        return date.getMonth() === currentMonth && date.getFullYear() === currentYear;
        }).length;
        const foundThisMonth = items.found.filter((item) =>
        isTimeFoundThisMonth(item.timeFound, now)
        ).length;

        return {
        totalReports: items.lost.length + items.found.length,
        lostThisMonth,
        foundThisMonth,
        topLostCategory: getMostCommon(items.lost.map((item) => item.category)),
        topLostLocation: getMostCommon(items.lost.map((item) => item.location)),
        topFoundCategory: getMostCommon(items.found.map((item) => item.category)),
        topFoundLocation: getMostCommon(items.found.map((item) => item.location)),
        };
    }, [items]);

    return (
        <section className={styles.section} aria-labelledby="community-stats-heading">
        <header className={styles.header}>
            <h2 id="community-stats-heading">R’Lost &amp; Stats</h2>
            <p>A snapshot of items reported by the UCR community.</p>
        </header>

        {error && <p className={styles.error} role="alert">{error}</p>}
        {!items && !error && <p className={styles.loading} role="status">Loading community stats…</p>}

        {stats && (
            <>
                <dl className={styles.summary}>
                    <div className={`${styles.stat} ${styles.total}`}>
                        <dt>Total reports</dt>
                        <dd>{stats.totalReports}</dd>
                        <span>Lost and found items</span>
                    </div>
                    <div className={styles.stat}>
                        <dt>Lost this month</dt>
                        <dd>{stats.lostThisMonth}</dd>
                        <span>New lost-item reports</span>
                    </div>
                    <div className={styles.stat}>
                        <dt>Found this month</dt>
                        <dd>{stats.foundThisMonth}</dd>
                        <span>Items found on campus</span>
                    </div>
                </dl>

                <div className={styles.insights}>
                    <section className={styles.insight} aria-labelledby="lost-insights-heading">
                        <h3 id="lost-insights-heading">Lost-item trends</h3>
                        <dl>
                            <div>
                                <dt>Common category</dt>
                                <dd>{formatMostCommon(stats.topLostCategory)}</dd>
                            </div>
                            <div>
                                <dt>Common location</dt>
                                <dd>{formatMostCommon(stats.topLostLocation)}</dd>
                            </div>
                        </dl>
                    </section>
                    <section className={styles.insight} aria-labelledby="found-insights-heading">
                        <h3 id="found-insights-heading">Found-item trends</h3>
                        <dl>
                            <div>
                                <dt>Common category</dt>
                                <dd>{formatMostCommon(stats.topFoundCategory)}</dd>
                            </div>
                            <div>
                                <dt>Common location</dt>
                                <dd>{formatMostCommon(stats.topFoundLocation)}</dd>
                            </div>
                        </dl>
                    </section>
                </div>
            </>
        )}
        </section>
    );
}

function getMostCommon(values: (string | null | undefined)[]): { name: string; count: number } | null {
    const counts = new Map<string, number>();
    for (const value of values) {
        if (value) counts.set(value, (counts.get(value) ?? 0) + 1);
    }

    let top: { name: string; count: number } | null = null;
    for (const [name, count] of counts) {
        if (!top || count > top.count) top = { name, count };
    }
    return top;
}

function formatMostCommon(value: { name: string; count: number } | null) {
    return value ? `${value.name} (${value.count})` : "Not enough data yet";
}

function isTimeFoundThisMonth(timeFound?: string | null, now = new Date()): boolean {
    if (!timeFound) return false;
    const parsed = new Date(timeFound);
    if (Number.isNaN(parsed.getTime())) return false;

    return parsed.getMonth() === now.getMonth() && parsed.getFullYear() === now.getFullYear();
}