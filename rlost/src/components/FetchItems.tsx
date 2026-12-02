import {useState, useEffect, useMemo} from "react";
import { dataConnect } from "../firebase";
import { listFoundItems, type ListFoundItemsData } from "@dataconnect/generated";
import { listLostItems, type ListLostItemsData } from "@dataconnect/generated"; 
import styles from "./FoundForm.module.css";

export default function FetchFoundItems() {
    const [foundItems, setFoundItems] = useState<ListFoundItemsData['items']>([]);
    const [lostItems, setLostItems] = useState<ListLostItemsData['items']>([]);
    const [loading, setLoading] = useState(true);


    useEffect(() => {
        const fetchAll = async () => {
            try {
                const [foundResult, lostResult] = await Promise.all([
                    listFoundItems(dataConnect),
                    listLostItems(dataConnect)
                ]);
                setFoundItems(foundResult.data.items);
                setLostItems(lostResult.data.items);
            } catch (error) {
                console.error("Error fetching items:", error);
            } finally {
                setLoading(false);
            }
        };
        fetchAll();
    }, []);
   
    const stats = useMemo(() => {
        const now = new Date();
        const currentMonth = now.getMonth();
        const currentYear = now.getFullYear();

        // Lost items use the structured `createdAt` timestamp
        const lostThisMonth = lostItems.filter((item) => {
        if (!item.createdAt) return false;
        const date = new Date(item.createdAt);
        return date.getMonth() === currentMonth && date.getFullYear() === currentYear;
        }).length;

        // Found items parse the free-text `timeFound` string
        const foundThisMonth = foundItems.filter((item) =>
        isTimeFoundThisMonth(item.timeFound, now)
        ).length;

        const allItems = [...lostItems, ...foundItems];

        // Breakdown of item counts per dropdown category
        const categoryBreakdown = Array.from(
        allItems.reduce((acc, item) => {
            const cat = item.category || "Uncategorized";
            acc.set(cat, (acc.get(cat) ?? 0) + 1);
            return acc;
        }, new Map<string, number>())
        ).sort((a, b) => b[1] - a[1]);

        return {
        lostThisMonth,
        foundThisMonth,
        topLostCategory: getMostCommon(lostItems.map((i) => i.category)),
        topLostLocation: getMostCommon(lostItems.map((i) => i.location)),
        topFoundCategory: getMostCommon(foundItems.map((i) => i.category)),
        topFoundLocation: getMostCommon(foundItems.map((i) => i.location)),
        topOverallCategory: getMostCommon(allItems.map((i) => i.category)),
        categoryBreakdown,
        };
    }, [foundItems, lostItems]);
   
    return (
        <div className={styles.statsContainer}>
            <h2>Curious What Things the UCR Community Has Been Losing? </h2>
            <p>Total Amount of Items People Have Reported Lost or Items People Have Found: {stats.lostThisMonth + stats.foundThisMonth}</p>
            <p>Total Amount of Items the UCR Community reported lost this month: {stats.lostThisMonth}</p>
            <p>Total Amount of Items the UCR Community reported found this month: {stats.foundThisMonth}</p>
            <p>Stuff People Are Most Commonly Losing: {stats.topLostCategory?.name || "N/A"} ({stats.topLostCategory?.count || 0})</p>
            <p>Most People Are Losing Their Stuff At: {stats.topLostLocation?.name || "N/A"} ({stats.topLostLocation?.count || 0})</p>
            <p>Stuff People Are Most Commonly Finding: {stats.topFoundCategory?.name || "N/A"} ({stats.topFoundCategory?.count || 0})</p>
            <p>Where People Are Most Commonly Finding Items At: {stats.topFoundLocation?.name || "N/A"} ({stats.topFoundLocation?.count || 0})</p>            
        </div>
    );

}

function getMostCommon(values: (string | null | undefined)[]): { name: string; count: number } | null {
  const counts = new Map<string, number>();
  for (const val of values) {
    if (!val) continue;
    counts.set(val, (counts.get(val) ?? 0) + 1);
  }

  let top: { name: string; count: number } | null = null;
  for (const [name, count] of counts.entries()) {
    if (!top || count > top.count) {
      top = { name, count };
    }
  }
  return top;
}

function isTimeFoundThisMonth(timeFound?: string | null, now = new Date()): boolean {
  if (!timeFound) return false;
  const parsed = new Date(timeFound);
  if (Number.isNaN(parsed.getTime())) return false;

  return (
    parsed.getMonth() === now.getMonth() &&
    parsed.getFullYear() === now.getFullYear()
  );
}