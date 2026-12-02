import { useEffect, useState } from "react";
import { onAuthStateChanged, type User as FirebaseUser } from "firebase/auth";
import { dataConnect, auth } from "../firebase";
import { listUserFoundItems, getUserSettings, updateEmailNotification, type ListUserFoundItemsData } from "@dataconnect/generated";
import styles from "./Profile.module.css";

const Profile = () => {
    const [foundItems, setFoundItems] = useState<ListUserFoundItemsData["items"]>([]);
    const [currentUser, setCurrentUser] = useState<FirebaseUser | null>(null);
    const [userEmailNotifications, setUserEmailNotifications] = useState(false);
    const [loading, setLoading] = useState(true);
    useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      setCurrentUser(user);

      if (!user) {
        setFoundItems([]);
        setLoading(false);
        return;
      }

       try {    
        const result = await listUserFoundItems(dataConnect);
        setFoundItems(result.data.items);
        const settingsResult = await getUserSettings(dataConnect, { timestamp: Date.now() });
        console.log("Loaded user settings:", settingsResult.data);
        setUserEmailNotifications(settingsResult.data.user?.emailNotification ?? false);
      } catch (error) {
        console.error("Error fetching found items:", error);
      } finally {
        setLoading(false);
      }
    });

    return () => unsubscribe();
  }, []);

  const handleNotification = async (checked: boolean) => {
    setUserEmailNotifications(checked);
    try {
      const res = await updateEmailNotification(dataConnect, { enabled: checked });
      console.log("Updated notif. setting:", checked, JSON.stringify(res.data)); 
    } catch (error) {
      console.error("Error updating the notifications", error);
      setUserEmailNotifications(!checked);
    }
  };
    
    if (loading) {
        return <p className={styles.pageMessage} role="status">Loading your profile…</p>;
    }
    
    if (!currentUser) {
        return <p className={styles.pageMessage}>Please sign in to view your profile.</p>;
    } 

    return (
        <main className={styles.container}>
            <header className={styles.profileHeader}>
                {currentUser.photoURL ? (
                    <img
                        className={styles.avatar}
                        src={currentUser.photoURL}
                        alt=""
                        referrerPolicy="no-referrer"
                    />
                ) : (
                    <span className={styles.avatarFallback} aria-hidden="true">
                        {currentUser.displayName?.charAt(0) || "?"}
                    </span>
                )}
                <div>
                    <h1>My Profile</h1>
                    <p>{currentUser.displayName || currentUser.email}</p>
                </div>
            </header>

            <section className={styles.settings} aria-labelledby="notification-heading">
                <div>
                    <h2 id="notification-heading">Notification settings</h2>
                    <p>Get notified when a found item may match your report.</p>
                </div>
                <label className={styles.notificationToggle}>
                    <input
                        type="checkbox"
                        checked={userEmailNotifications}
                        onChange={(event) => handleNotification(event.target.checked)}
                    />
                    <span>Enable email notifications</span>
                </label>
            </section>

            <section className={styles.itemsSection} aria-labelledby="reported-items-heading">
                <header className={styles.itemsHeader}>
                    <div>
                        <h2 id="reported-items-heading">My reported items</h2>
                        <p>Items you’ve shared with the R’Lost community.</p>
                    </div>
                    <span className={styles.itemCount}>{foundItems.length}</span>
                </header>

                {foundItems.length === 0 ? (
                    <p className={styles.emptyState}>You haven’t reported any items yet.</p>
                ) : (
                    <div className={styles.itemGrid}>
                        {foundItems.map((item) => (
                            <article className={styles.itemCard} key={item.id}>
                                {item.imageLink ? (
                                    <img
                                        className={styles.itemImage}
                                        src={item.imageLink}
                                        alt={item.itemName}
                                    />
                                ) : (
                                    <div className={styles.imagePlaceholder}>No photo available</div>
                                )}
                                <div className={styles.cardContent}>
                                    <header className={styles.itemHeader}>
                                        <h3>{item.itemName}</h3>
                                        <span className={`${styles.statusBadge} ${item.lostStatus
                                            ? styles.lostStatus
                                            : styles.foundStatus}`}>
                                            {item.lostStatus ? "Lost item" : "Found item"}
                                        </span>
                                    </header>
                                    {item.description && (
                                        <p className={styles.description}>{item.description}</p>
                                    )}
                                    <dl className={styles.itemDetails}>
                                        {item.location && (
                                            <div><dt>Location</dt><dd>{item.location}</dd></div>
                                        )}
                                        {item.locationTurnedIn && (
                                            <div><dt>Turned in</dt><dd>{item.locationTurnedIn}</dd></div>
                                        )}
                                        {item.category && (
                                            <div><dt>Category</dt><dd>{item.category}</dd></div>
                                        )}
                                        {item.timeFound && (
                                            <div><dt>Found on</dt><dd>{formatDate(item.timeFound)}</dd></div>
                                        )}
                                    </dl>
                                </div>
                            </article>
                        ))}
                    </div>
                )}
            </section>
        </main>
    );
};

function formatDate(value: string) {
    const date = new Date(value);
    return Number.isNaN(date.getTime())
        ? value
        : new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "short" }).format(date);
}

export default Profile;