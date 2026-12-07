import { useEffect, useMemo, useState } from "react";
import { useNavigate, useSearchParams } from "react-router";
import { searchFoundItems, type SearchFoundItemsData } from "@dataconnect/generated";
import { auth, dataConnect } from "../firebase";
import { onAuthStateChanged, type User as FirebaseUser } from "firebase/auth";
import { locations } from "../data/locations";
import styles from "./LostSearchResults.module.css";
import pageStyles from "./ReportPage.module.css";

const categories = ["Electronics", "Clothing", "Accessories", "Documents", "Other"];

type FoundItem = SearchFoundItemsData["items"][number];

// Could be made more efficient by having a centralized AuthContext, note for future refactor
function useIsUcrLoggedIn(): boolean {
  const [isUser, setUser] = useState(false);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (user) => {
      setUser(Boolean(user?.email?.endsWith("@ucr.edu")));
    });
    return () => unsubscribe();
  }, []);

  return isUser;
}

function normalize(value: string) {
    return value.toLowerCase().trim();
}

function scoreItem(item: FoundItem, keywords: string[]) {
    const searchableText = normalize([
        item.itemName,
        item.description ?? "",
        item.location ?? "",
        item.category ?? "",
    ].join(" "));

    return keywords.reduce(
        (score, keyword) =>
            score + (searchableText.includes(normalize(keyword)) ? 1 : 0),
        0,
    );
}

function SearchResults() {
    const [searchParams] = useSearchParams();
    const navigate = useNavigate();
    const query = searchParams.get("q")?.trim() ?? "";
    const originalQuery = searchParams.get("original")?.trim() ?? query;
    const isLoggedIn = useIsUcrLoggedIn();
    const [location, setLocation] = useState("");
    const [category, setCategory] = useState("");
    const [results, setResults] = useState<FoundItem[]>([]);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [claimItemId, setClaimItemId] = useState<string | null>(null);

    useEffect(() => {
        let ignore = false;

        async function runSearch() {
            setLoading(true);
            setError(null);

            try {
                const variables = {
                    ...(location ? { location } : {}),
                    ...(category ? { category } : {}),
                };
                const response = await searchFoundItems(dataConnect, variables);
                const keywords = query
                    .split(",")
                    .map((keyword) => keyword.trim())
                    .filter(Boolean);
                const rankedItems = response.data.items
                    .map((item) => ({ item, score: scoreItem(item, keywords) }))
                    .filter(({ score }) => score > 0)
                    .sort((left, right) => right.score - left.score)
                    .map(({ item }) => item);

                if (!ignore) setResults(rankedItems);
            } catch (searchError) {
                console.error("Found-item search failed:", searchError);
                if (!ignore) {
                    setError("Unable to search for found items.");
                    setResults([]);
                }
            } finally {
                if (!ignore) setLoading(false);
            }
        }

        if (query) void runSearch();
        return () => { ignore = true; };
    }, [category, location, query]);

    const reportParams = useMemo(
        () => new URLSearchParams({ itemName: originalQuery }),
        [originalQuery],
    );

    if (!query) {
        return (
            <section className={`${pageStyles.page} ${pageStyles.widePage}`}>
                <header className={pageStyles.header}>
                    <span className={pageStyles.eyebrow}>Lost item search</span>
                    <h1>Search found items</h1>
                    <p>Use the search bar above to find items reported on campus.</p>
                </header>
            </section>
        );
    }

    return (
        <section className={`${pageStyles.page} ${pageStyles.widePage}`}>
            <header className={pageStyles.header}>
                <span className={pageStyles.eyebrow}>Lost item search</span>
                <h1>Found-item matches</h1>
                <p className={styles.searchSummary}>
                    Results for <strong>“{originalQuery}”</strong>
                </p>
            </header>

            <section className={styles.filterPanel} aria-labelledby="filter-heading">
                <div className={styles.filterHeading}>
                    <h2 id="filter-heading">Refine your matches</h2>
                    <p>Filter found items by where they were found or their category.</p>
                </div>
                <form className={styles.filters} onSubmit={(event) => event.preventDefault()}>
                    <label>
                        Location
                        <select className={pageStyles.control} value={location} onChange={(event) => setLocation(event.target.value)}>
                            <option value="">All locations</option>
                            {locations.map((itemLocation) => (
                                <option key={itemLocation} value={itemLocation}>{itemLocation}</option>
                            ))}
                        </select>
                    </label>

                    <label>
                        Category
                        <select className={pageStyles.control} value={category} onChange={(event) => setCategory(event.target.value)}>
                            <option value="">All categories</option>
                            {categories.map((itemCategory) => (
                                <option key={itemCategory} value={itemCategory}>{itemCategory}</option>
                            ))}
                        </select>
                    </label>
                </form>
            </section>

            {loading && <p className={styles.loading} role="status">Searching found items…</p>}
            {error && (
                <p className={`${pageStyles.notice} ${pageStyles.errorNotice}`} role="alert">
                    {error}
                </p>
            )}

            {!loading && !error && results.length === 0 && (
                <div className={styles.emptyState}>
                    <span className={styles.emptyMark} aria-hidden="true">?</span>
                    <div>
                        <h2>No matches just yet</h2>
                        <p>Try changing the filters, or report your lost item so it can be matched with new found-item reports.</p>
                    </div>
                </div>
            )}

            <div className={styles.results}>
                {results.map((item) => (
                    <article className={styles.item} key={item.id}>
                        {item.imageLink && (
                            <img className={styles.image} src={item.imageLink} alt={`Found item: ${item.itemName}`} />
                        )}
                        <div className={styles.itemContent}>
                            <header className={styles.itemHeader}>
                                <div>
                                    <span className={styles.itemEyebrow}>Found item</span>
                                    <h2>{item.itemName}</h2>
                                </div>
                                {item.category && <span className={styles.category}>{item.category}</span>}
                            </header>
                            {item.description && <p className={styles.description}>{item.description}</p>}
                            <dl className={styles.itemDetails}>
                                {item.location && (
                                    <div>
                                        <dt>Found near</dt>
                                        <dd>{item.location}</dd>
                                    </div>
                                )}
                                {isLoggedIn ? ( 
                                    <>
                                    {item.locationTurnedIn && (
                                    <div>
                                        <dt>Turned in at</dt>
                                        <dd>{item.locationTurnedIn}</dd>
                                    </div>
                                )}
                                    </>
                                ) : (
                                    <>
                                    {item.locationTurnedIn && (
                                    <div>
                                        <dt>Turned in at</dt>
                                        <dd>Please sign in with an @ucr.edu email to see turn in location.</dd>
                                    </div>
                                )}
                                    </>
                                )}
                                
                            </dl>
                            <button
                                className={`${pageStyles.secondaryButton} ${styles.claimButton}`}
                                type="button"
                                aria-expanded={claimItemId === item.id}
                                aria-controls={`claim-${item.id}`}
                                onClick={() => setClaimItemId(claimItemId === item.id ? null : item.id)}
                            >
                                {claimItemId === item.id ? "Hide claim instructions" : "How to claim"}
                            </button>
                            <div
                                className={styles.claimInstructions}
                                id={`claim-${item.id}`}
                                hidden={claimItemId !== item.id}
                            >
                                {isLoggedIn ? (
                                    <>
                                    <strong>Claiming this item</strong>
                                <p>
                                    Contact or visit{" "}
                                    {item.locationTurnedIn
                                        ? item.locationTurnedIn
                                        : "the location where it was found"}.
                                    {" "}Bring identification and be ready to describe the item.
                                </p>
                                    </>
                                ) : (
                                <>
                                <strong>Claiming this item</strong>
                                <p>
                                    Please sign in with an @ucr.edu email to see claim instructions, for security purposes.
                                </p>
                                </>
                                )} 
                            </div>
                        </div>
                    </article>
                ))}
            </div>

            {!loading && (
                <aside className={styles.reportPrompt} aria-labelledby="report-prompt-heading">
                    <div>
                        <span className={`${pageStyles.eyebrow} ${styles.reportEyebrow}`}>Keep looking</span>
                        <h2 id="report-prompt-heading">
                            {results.length > 0 ? "None of these quite right?" : "Still looking for your item?"}
                        </h2>
                        <p>
                            {error
                                ? "You can still create a lost-item report while we’re unable to load matches."
                                : "Create a lost-item report and we’ll check it against new found-item reports."}
                        </p>
                    </div>
                    <button
                        className={`${pageStyles.button} ${styles.reportButton}`}
                        type="button"
                        onClick={() => navigate(`/lost/report?${reportParams}`)}
                    >
                        Report my lost item
                    </button>
                </aside>
            )}
        </section>
    );
}

export default SearchResults;
