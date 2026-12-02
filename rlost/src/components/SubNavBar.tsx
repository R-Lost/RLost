import styles from "./SubNavBar.module.css";
import {Link, useLocation} from "react-router";
import Searchbar from "./Searchbar.tsx";
import { animIn } from "../utils/animText.ts";
import {useEffect, useRef} from "react";

const UNIVERSITY_NAME = "University of California, Riverside";

function SubNavBar() {
    const { pathname } = useLocation();
    const headingRef = useRef<HTMLParagraphElement>(null);
    const subHeadingRef = useRef<HTMLParagraphElement>(null);

    useEffect(() => {
        if (pathname == "/"){
            if (headingRef.current)
                animIn(headingRef.current, 400, 0.8)
            if (subHeadingRef.current)
                animIn(subHeadingRef.current, 400, 0.8, 200)
        }
    }, [pathname]);

    return (
        <div className={styles.parent}>
            <div className={pathname == "/" ? `${styles.infoText} ${styles.open}` : styles.infoText}>
                <div>
                    <p className={styles.infoTextHeading} ref={headingRef}>{UNIVERSITY_NAME}'s Lost & Found</p>
                    <p className={styles.infoTextSubHeading} ref={subHeadingRef}> Did you find or lose something on campus? You're at the right spot!</p>
                </div>
            </div>

            <div className={styles.subItemsHolder}>
                <div className={styles.reportButtons}>
                    <Link to="/found/report" className={styles.navbarItem}>
                        Report a Found Item
                    </Link>
                </div>

                <Searchbar />
            </div>
        </div>
    )
}

export default SubNavBar;