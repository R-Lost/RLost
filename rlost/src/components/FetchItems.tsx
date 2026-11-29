import {useState, useEffect} from "react";
import { dataConnect } from "../firebase";
import { listFoundItems, type ListFoundItemsData } from "@dataconnect/generated"; 
import styles from "./FoundForm.module.css";

export default function FetchFoundItems() {
    const [foundItems, setFoundItems] = useState<ListFoundItemsData['items']>([]);

    useEffect(() => {
        const fetchFoundItems = async () => {
            try {
                const result = await listFoundItems(dataConnect);
                setFoundItems(result.data.items);
            } catch (error) {
                console.error("Error fetching found items:", error);
            }
        };

        fetchFoundItems();
    }, []);

    return (
    <>
      <h2>Current Found Items ({foundItems.length})</h2>
      {foundItems.length === 0 ? (
        <p>No found items reported yet.</p>
      ) : (
        <div className={styles.itemSpace}>
          {foundItems.map((item) => (
            <div key={item.id} className={styles.itemList}>
              <h3 style={{ margin: "0 0 0.5rem 0" }}>
                <strong>{item.itemName}</strong>
              </h3>

              {/* Display Status Badge */}
              <p style={{ margin: "0.25rem 0" }}>
                <strong>Status:</strong>{" "}
                <span
                  style={{
                    color: item.lostStatus ? "#d9534f" : "#5cb85c",
                    fontWeight: "bold",
                  }}
                >
                  {item.lostStatus ? "Lost Item" : "Found Item"}
                </span>
              </p>

              {item.description && (
                <p style={{ margin: "0.25rem 0" }}>
                  <strong>Description:</strong> {item.description}
                </p>
              )}
              {item.location && (
                <p style={{ margin: "0.25rem 0" }}>
                  <strong>Location:</strong> {item.location}
                </p>
              )}
              {item.category && (
                <p style={{ margin: "0.25rem 0" }}>
                  <strong>Category:</strong> {item.category}
                </p>
              )}

              {item.imageLink && (
                <div className={styles.image}>
                  <img
                    src={item.imageLink}
                    alt={item.itemName}
                    className={styles.image}
                  />
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </>
  );
}