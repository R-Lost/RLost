import { useState, useEffect } from "react";
import emailjs from "@emailjs/browser";
import { getGenerativeModel } from "firebase/ai";
import { dataConnect, ai, auth } from "../firebase";
import { createItem, listFoundItems, listOptInLostItems, type ListFoundItemsData } from "@dataconnect/generated"; 
import styles from "./FoundForm.module.css";
import pageStyles from "../pages/ReportPage.module.css";
import { locations } from "../data/locations";


const GeminiModel = "gemini-3.5-flash-lite";

const model = getGenerativeModel(ai, {
    model: GeminiModel,
});

export function FoundItemForm() {
    const [itemName, setItemName] = useState("");
    const [location, setLocation] = useState("");
    const [locationTurnedIn, setLocationTurnedIn] = useState("");
    const [category, setCategory] = useState("");
    const [imageFile, setImageFile] = useState<File | null>(null);
    const [timeFound, setTimeFound] = useState("");
    const [description, setDescription] = useState("");
    const [uploading, setUploading] = useState(false);
    const [submissionMessage, setSubmissionMessage] = useState<{ type: "success" | "error"; text: string } | null>(null);
    
    // State to store the list of found items
    const [foundItems, setFoundItems] = useState<ListFoundItemsData["items"]>([]);

    // Function to fetch found items from Data Connect
    const fetchFoundItems = async () => {
        try {
            const result = await listFoundItems(dataConnect); 
            setFoundItems(result.data.items);
        } catch (error) {
            console.error("Error fetching found items:", error);
        }
    };

    // Fetch items when the component first loads
    useEffect(() => {
        fetchFoundItems();
    }, []);

    const notifyMatch = async (name: string, desc: string) => {
        try {
            const prompt =
                "This is a lost and found website. The user found an item: " +
                `${name} (${desc}). ` +
                "Give 5-15 keywords to search the database for. " + 
                "Reply with only the keywords, separated by commas.";
            const result = await model.generateContent(prompt);
            const foundKeywords = new Set(
            result.response.text().split(",").map((k) => k.trim().toLowerCase()).filter(Boolean)
            );
            const { data } = await listOptInLostItems(dataConnect);
            const notifyEmail = new Set<string>();

            for (const lostItem of data.items) {
               if (lostItem.user.id === auth.currentUser?.uid) {
                    continue;
                }
                const derivedText  = lostItem.keywords ? (Array.isArray(lostItem.keywords) ? lostItem.keywords.join(",") : lostItem.keywords) : `${lostItem.itemName ?? ""} ${lostItem.description ?? ""}`;
                const lostPotentialMatch = derivedText.toLowerCase();
                for (const keyword of foundKeywords) {
                    if (lostPotentialMatch.includes(keyword)) {
                        if (lostItem.user.email) {
                            notifyEmail.add(lostItem.user.email);
                        }
                        break;
                    }
                }
            }
            const possible_match_url = `${window.location.origin}/search/results?q=${encodeURIComponent(name)}`;
            await Promise.all(Array.from(notifyEmail).map((to_email) => emailjs.send(
                "service_e6mm8k7",
                "template_dmgdmpt",
                { to_email, possible_match_url },
                { publicKey: "EWJpPsIUfBVYGG6uP" } 
            )));
        } catch (notifyError) {
            console.log("Error sending match notification", notifyError);
        }
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setUploading(true);
        setSubmissionMessage(null);
        try {
            let imageURL = "";
            if (imageFile) {
                const reader = new FileReader();
                reader.readAsDataURL(imageFile);
                await new Promise((resolve) => (reader.onload = resolve));
                imageURL = reader.result as string;
            }
            // Save metadata and image URL to Data Connect PostgreSQL
            await createItem(dataConnect, {
                itemName,
                description,
                location,
                locationTurnedIn,
                imageLink: imageURL || null,
                category,
                timeFound,
                lostStatus: false,
            });
            await notifyMatch(itemName, description);

            // Reset form fields
            setItemName("");
            setDescription("");
            setLocation("");
            setLocationTurnedIn("");
            setTimeFound("");
            setImageFile(null);
            setCategory("");
            
            setSubmissionMessage({
                type: "success",
                text: "Your found-item report was created successfully.",
            });

            // Refresh the list immediately so the new item shows up below
            await fetchFoundItems();
        } catch (error) {
            console.error("Error creating item:", error);
            setSubmissionMessage({
                type: "error",
                text: "We couldn't create your report. Please try again.",
            });
        } finally {
            setUploading(false);
        }
    };

  return (
        <div className={pageStyles.page}>
            <header className={pageStyles.header}>
                <span className={pageStyles.eyebrow}>Found item report</span>
                <h1>Report a found item</h1>
                <p>Share a few details so the owner can recognize and reclaim their item.</p>
            </header>

            <form onSubmit={handleSubmit} className={pageStyles.form}>
                <label>
                    Item name
                    <input
                        type="text"
                        placeholder="Example: Black Nike backpack"
                        value={itemName}
                        onChange={(e) => setItemName(e.target.value)}
                        required
                    />
                </label>

                <label>
                    Description
                    <textarea
                        placeholder="Color, brand, or other identifying details"
                        value={description}
                        onChange={(e) => setDescription(e.target.value)}
                        required
                    />
                </label>

                <label>
                    Where was it found?
                    <select value={location} onChange={(e) => setLocation(e.target.value)} required>
                        <option value="" disabled>Select the location</option>
                        {locations.map((itemLocation) => (
                            <option key={itemLocation} value={itemLocation}>{itemLocation}</option>
                        ))}
                        <option value="Other">Location not listed</option>
                    </select>
                </label>

                <label>
                    Where was it turned in?
                    <select value={locationTurnedIn} onChange={(e) => setLocationTurnedIn(e.target.value)} required>
                        <option value="" disabled>Select the drop-off location</option>
                        <option value="UCR Police station">UCR Police Station</option>
                        <option value="The HUB">The HUB (front desk)</option>
                        <option value="SRC">Student Recreation Center (front desk)</option>
                        <option value="Other">Location not listed</option>
                    </select>
                </label>

                <label>
                    When was it found?
                    <input
                        type="datetime-local"
                        value={timeFound}
                        onChange={(e) => setTimeFound(e.target.value)}
                        onClick={(e) => e.currentTarget.showPicker?.()}
                        required
                    />
                </label>

                <label>
                    Category
                    <select value={category} onChange={(e) => setCategory(e.target.value)} required>
                        <option value="" disabled>Select a category</option>
                        <option value="Electronics">Electronics</option>
                        <option value="Clothing">Clothing</option>
                        <option value="Accessories">Accessories</option>
                        <option value="Documents">Documents</option>
                        <option value="Other">Other</option>
                    </select>
                </label>

                <label>
                    Photo <span className={styles.optional}>(optional)</span>
                    <input
                        type="file"
                        accept="image/*"
                        onChange={(e) => setImageFile(e.target.files?.[0] ?? null)}
                    />
                </label>

                {submissionMessage && (
                    <p className={`${pageStyles.notice} ${submissionMessage.type === "success"
                        ? pageStyles.successNotice
                        : pageStyles.errorNotice}`}
                        role={submissionMessage.type === "success" ? "status" : "alert"}>
                        {submissionMessage.text}
                    </p>
                )}

                <button type="submit" disabled={uploading}>
                    {uploading ? "Submitting report..." : "Submit found-item report"}
                </button>
            </form>

            <section className={styles.reportedItems} aria-labelledby="reported-items-heading">
                <header className={styles.listHeader}>
                    <div>
                        <span className={pageStyles.eyebrow}>Community reports</span>
                        <h2 id="reported-items-heading">Recently reported items</h2>
                    </div>
                    <span className={styles.itemCount}>{foundItems.length} items</span>
                </header>
            {foundItems.length === 0 ? (
                <p className={styles.emptyState}>No found items have been reported yet.</p>
            ) : (
                <div className={styles.itemSpace}>
                {foundItems.map((item) => (
                    <article key={item.id} className={styles.itemList}>
                        <header className={styles.itemHeader}>
                            <h3>{item.itemName}</h3>
                            <span className={item.lostStatus ? styles.lostBadge : styles.foundBadge}>
                                {item.lostStatus ? "Lost Item" : "Found Item"}
                            </span>
                        </header>
                        {item.description && <p className={styles.itemDescription}>{item.description}</p>}
                        <dl className={styles.itemDetails}>
                            {item.location && <div><dt>Found near</dt><dd>{item.location}</dd></div>}
                            {item.category && <div><dt>Category</dt><dd>{item.category}</dd></div>}
                            {item.timeFound && <div><dt>Found on</dt><dd>{item.timeFound}</dd></div>}
                        </dl>
                        {item.imageLink && (
                            <img src={item.imageLink} alt={`Found item: ${item.itemName}`} className={styles.itemImage} />
                        )}
                    </article>
                ))}
            </div>
            )}
            </section>
        </div>
    );
} 